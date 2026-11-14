import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Upload, FileDown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { getReceipt, attachReceipt } from "@/lib/receipts.functions";
import { brandedReceipt } from "@/lib/receipt-pdf";

export function WithdrawalReceipt({ withdrawal, admin = false }: { withdrawal: { id: string; status: string; net_amount: number; processed_at: string | null }; admin?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const get = useServerFn(getReceipt);
  const attach = useServerFn(attachReceipt);
  const qc = useQueryClient();
  const { data: receipt, isLoading, error } = useQuery({ queryKey: ["withdrawal-receipt", withdrawal.id], queryFn: () => get({ data: { withdrawalId: withdrawal.id } }), enabled: withdrawal.status === "pago", staleTime: 0, refetchInterval: 120_000 });
  if (withdrawal.status !== "pago") return null;
  async function upload(file: File) {
    setBusy(true);
    try {
      const pdf = await brandedReceipt(file, withdrawal);
      const path = `${withdrawal.id}/${crypto.randomUUID()}.pdf`;
      const { error } = await supabase.storage.from("withdrawal-receipts").upload(path, pdf, { contentType: "application/pdf", upsert: false });
      if (error) throw new Error("Não foi possível enviar o comprovante.");
      await attach({ data: { withdrawalId: withdrawal.id, path } });
      await qc.invalidateQueries({ queryKey: ["withdrawal-receipt", withdrawal.id] });
      toast.success("Comprovante Marvex Invest disponível para o cliente.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível enviar o comprovante."); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  }
  return <div className="mt-3 flex min-w-0 flex-wrap items-center gap-2">
    {receipt && <Button asChild variant="outline" size="sm"><a href={receipt.url} target="_blank" rel="noopener noreferrer"><FileDown className="size-4" />Abrir comprovante</a></Button>}
    {admin && !receipt && <><input ref={input} aria-label="Arquivo do comprovante" type="file" accept="application/pdf,image/jpeg,image/png" className="hidden" onChange={e => { const file = e.target.files?.[0]; if (file) void upload(file); }} /><Button variant="outline" size="sm" disabled={busy || isLoading || Boolean(error)} onClick={() => input.current?.click()}><Upload className="size-4" />{busy ? "Enviando..." : "Anexar comprovante"}</Button></>}
    {error && <p role="alert" className="text-xs text-destructive">Não foi possível carregar o comprovante.</p>}
    {!admin && !receipt && !isLoading && !error && <p className="text-xs text-muted-foreground">Comprovante ainda não anexado.</p>}
  </div>;
}