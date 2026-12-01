import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, FileDown, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { getReceipt, attachReceipt } from "@/lib/receipts.functions";
import { atualizarSaque } from "@/lib/saques.functions";
import { formatBRL } from "@/lib/planos";

type Withdrawal = {
  id: string;
  status: string;
  net_amount: number;
  processed_at: string | null;
  approved_at?: string | null;
  rejection_reason?: string | null;
};

export function WithdrawalReceipt({ withdrawal, admin = false }: { withdrawal: Withdrawal; admin?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const qc = useQueryClient();
  const get = useServerFn(getReceipt);
  const attach = useServerFn(attachReceipt);
  const update = useServerFn(atualizarSaque);
  const { data: receipt, isLoading, error } = useQuery({
    queryKey: ["withdrawal-receipt", withdrawal.id],
    queryFn: () => get({ data: { withdrawalId: withdrawal.id } }),
    enabled: withdrawal.status === "pago",
    staleTime: 30_000,
  });
  const processing = withdrawal.status === "pendente" && Boolean(withdrawal.approved_at);
  const stateLabel = withdrawal.status === "recusado"
    ? "Saque recusado"
    : withdrawal.status === "pago"
      ? "Saque concluído"
      : processing
        ? "Pagamento em processamento"
        : "Saque em análise";

  async function changeStatus(status: "processando" | "pago" | "recusado", motivo?: string) {
    try {
      await update({ data: { id: withdrawal.id, status, motivo } });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["saques-admin"] }),
        qc.invalidateQueries({ queryKey: ["meus-saques"] }),
        qc.invalidateQueries({ queryKey: ["saldo-saque"] }),
        qc.invalidateQueries({ queryKey: ["withdrawal-receipt", withdrawal.id] }),
      ]);
      toast.success(status === "processando" ? "Solicitação aprovada; pagamento em processamento." : status === "pago" ? "Pagamento confirmado. Saque concluído." : "Saque recusado e valor liberado na carteira do cliente.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível atualizar o saque.");
    }
  }

  async function upload(file: File) {
    setBusy(true);
    try {
      const { brandedReceipt } = await import("@/lib/receipt-pdf");
      const pdf = await brandedReceipt(file, withdrawal);
      const path = `${withdrawal.id}/${crypto.randomUUID()}.pdf`;
      const { error: uploadError } = await supabase.storage.from("withdrawal-receipts").upload(path, pdf, { contentType: "application/pdf", upsert: false });
      if (uploadError) throw new Error("Não foi possível enviar o comprovante.");
      await attach({ data: { withdrawalId: withdrawal.id, path } });
      await qc.invalidateQueries({ queryKey: ["withdrawal-receipt", withdrawal.id] });
      toast.success("Comprovante de pagamento disponibilizado ao cliente.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível enviar o comprovante.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function saveReceipt() {
    setSaving(true);
    try {
      const current = await get({ data: { withdrawalId: withdrawal.id } });
      if (!current) throw new Error("Comprovante ainda não disponível.");
      const response = await fetch(current.url);
      if (!response.ok) throw new Error("Não foi possível salvar o comprovante. Tente novamente.");
      const blob = await response.blob();
      const name = `comprovante-saque-${withdrawal.id}.pdf`;
      const file = new File([blob], name, { type: "application/pdf" });
      if (typeof navigator !== "undefined" && "canShare" in navigator && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: "Comprovante de saque concluído" });
          return;
        } catch (shareError) {
          if (shareError instanceof DOMException && shareError.name === "AbortError") return;
        }
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar o comprovante.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      {admin && <style>{`li:has(.withdrawal-admin-workflow) > div.mt-4.flex { display: none !important; }`}</style>}
      <div className={`mt-3 flex min-w-0 flex-wrap items-center gap-2 ${admin ? "withdrawal-admin-workflow" : ""}`}>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${withdrawal.status === "pago" ? "bg-success/10 text-success" : withdrawal.status === "recusado" ? "bg-destructive/10 text-destructive" : processing ? "bg-primary/10 text-primary" : "bg-accent text-accent-foreground"}`}>
          {stateLabel}
        </span>
        {!admin && withdrawal.status !== "recusado" && withdrawal.status !== "pago" && (
          <p className="w-full text-xs text-muted-foreground">Prazo estimado para processamento: de 5 minutos até 24 horas. O limite informado é de até 24 horas.</p>
        )}
        {admin && withdrawal.status === "pendente" && !processing && (
          <div className="withdrawal-admin-actions flex w-full flex-wrap justify-end gap-2">
            <Button size="sm" disabled={busy} onClick={() => void changeStatus("processando")}><Check className="size-4" /> Aprovar solicitação</Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => {
              const motivo = window.prompt("Motivo da recusa (o cliente verá esta mensagem). Deixe em branco se não quiser informar:");
              if (motivo !== null) void changeStatus("recusado", motivo.slice(0, 300));
            }}><X className="size-4" /> Recusar</Button>
          </div>
        )}
        {admin && processing && (
          <div className="w-full rounded-xl border bg-muted/40 p-3">
            <p className="text-sm font-medium">Pagamento em processamento</p>
            <p className="mt-1 text-xs text-muted-foreground">Prazo informado ao cliente: de 5 minutos até 24 horas.</p>
            <Button className="mt-3" size="sm" disabled={busy} onClick={() => void changeStatus("pago")}><Check className="size-4" /> Pagamento feito</Button>
          </div>
        )}
        {admin && withdrawal.status === "pago" && !receipt && (
          <div className="flex w-full flex-wrap items-center gap-2">
            <input ref={input} aria-label="Arquivo do comprovante" type="file" accept="application/pdf,image/jpeg,image/png" className="hidden" onChange={event => { const file = event.target.files?.[0]; if (file) void upload(file); }} />
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => input.current?.click()}><Upload className="size-4" /> {busy ? "Enviando comprovante..." : "Lançar comprovante de pagamento"}</Button>
          </div>
        )}
        {withdrawal.status === "pago" && receipt && (
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="outline"><a href={receipt.url} target="_blank" rel="noopener noreferrer"><FileDown className="size-4" /> Abrir comprovante</a></Button>
            {!admin && <Button size="sm" variant="outline" disabled={saving} onClick={() => void saveReceipt()}><FileDown className="size-4" /> {saving ? "Salvando..." : "Salvar comprovante"}</Button>}
          </div>
        )}
        {error && <p role="alert" className="w-full text-xs text-destructive">Não foi possível carregar o comprovante.</p>}
        {!admin && withdrawal.status === "pago" && !receipt && !isLoading && !error && <p className="w-full text-xs text-muted-foreground">O saque foi concluído; o comprovante ainda não foi anexado.</p>}
      </div>
    </>
  );
}
