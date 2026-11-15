import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Upload, FileDown, MessageCircle, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { getReceipt, attachReceipt } from "@/lib/receipts.functions";
import { LINK_GRUPO_WHATSAPP, LINK_GRUPO_TELEGRAM } from "@/components/AnuncioWhatsapp";

export function WithdrawalReceipt({ withdrawal, admin = false }: { withdrawal: { id: string; status: string; net_amount: number; processed_at: string | null }; admin?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [contaId, setContaId] = useState<string | null>(null);
  useEffect(() => {
    let ativo = true;
    void supabase.auth.getUser().then(({ data }) => { if (ativo) setContaId(data.user?.id ?? null); });
    return () => { ativo = false; };
  }, []);
  // Keyed by account + withdrawal so one customer's choice never leaks into another
  // account on the same device, nor into another withdrawal of the same customer.
  const chaveGrupo = contaId ? `comprovante-grupo-${contaId}-${withdrawal.id}` : null;
  const [grupoPronto, setGrupoPronto] = useState<"whatsapp" | "telegram" | null>(null);
  const [grupoRestaurado, setGrupoRestaurado] = useState(false);
  // Phones often reload this page when the customer returns from WhatsApp/Telegram;
  // remember the saved receipt so "Abrir grupo" stays available without a new download.
  useEffect(() => {
    if (!chaveGrupo) return;
    try {
      const salvo = window.sessionStorage.getItem(chaveGrupo);
      if (salvo === "whatsapp" || salvo === "telegram") { setGrupoPronto(salvo); setGrupoRestaurado(true); }
    } catch { /* armazenamento indisponível */ }
  }, [chaveGrupo]);
  const [erroSalvar, setErroSalvar] = useState<{ grupo: "whatsapp" | "telegram" | "salvar"; mensagem: string } | null>(null);
  const get = useServerFn(getReceipt);
  const attach = useServerFn(attachReceipt);
  const qc = useQueryClient();
  const { data: receipt, isLoading, error } = useQuery({ queryKey: ["withdrawal-receipt", withdrawal.id], queryFn: () => get({ data: { withdrawalId: withdrawal.id } }), enabled: withdrawal.status === "pago", staleTime: 120_000, refetchInterval: 120_000 });
  if (withdrawal.status !== "pago") return null;
  async function downloadReceipt() {
    const current = await get({ data: { withdrawalId: withdrawal.id } });
    if (!current) throw new Error("Comprovante ainda não disponível.");
    const response = await fetch(current.url);
    if (!response.ok) throw new Error("Não foi possível salvar o comprovante. Tente novamente.");
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `comprovante-marvex-${withdrawal.id}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
  // Save first, then show a real link: opening the group app before the download finishes
  // pauses this page on phones (iOS/Android), so the PDF would never be saved.
  function sendToGroup(group: "whatsapp" | "telegram") {
    setSaving(true);
    setGrupoPronto(null);
    setErroSalvar(null);
    downloadReceipt()
      .then(() => {
        setGrupoPronto(group);
        setGrupoRestaurado(false);
        try { if (chaveGrupo) window.sessionStorage.setItem(chaveGrupo, group); } catch { /* armazenamento indisponível */ }
        toast.success("Comprovante salvo. Agora toque em \"Abrir grupo\" e anexe o PDF pelo clipe.");
      })
      .catch(e => setErroSalvar({ grupo: group, mensagem: e instanceof Error ? e.message : "Não foi possível salvar o comprovante." }))
      .finally(() => setSaving(false));
  }
  async function saveReceipt() {
    setSaving(true);
    setErroSalvar(null);
    try {
      const current = await get({ data: { withdrawalId: withdrawal.id } });
      if (!current) throw new Error("Comprovante ainda não disponível.");
      const response = await fetch(current.url);
      if (!response.ok) throw new Error("Não foi possível salvar o comprovante. Tente novamente.");
      const blob = await response.blob();
      const nome = `comprovante-marvex-${withdrawal.id}.pdf`;
      const arquivo = new File([blob], nome, { type: "application/pdf" });
      if (typeof navigator !== "undefined" && "canShare" in navigator && navigator.canShare({ files: [arquivo] })) {
        try {
          await navigator.share({ files: [arquivo], title: "Comprovante de saque Marvex Invest" });
          return;
        } catch (shareError) {
          if (shareError instanceof DOMException && shareError.name === "AbortError") return;
        }
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = nome;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) { setErroSalvar({ grupo: "salvar", mensagem: e instanceof Error ? e.message : "Não foi possível salvar o comprovante." }); }
    finally { setSaving(false); }
  }
  async function upload(file: File) {
    setBusy(true);
    try {
      const { brandedReceipt } = await import("@/lib/receipt-pdf");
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
    {receipt && !admin && <>
      <Button variant="outline" size="sm" disabled={saving} onClick={() => void saveReceipt()}><FileDown className="size-4" />{saving ? "Salvando..." : "Salvar comprovante"}</Button>
      <div className="w-full min-w-0 space-y-2">
        <p className="text-sm font-medium">Toque em "Enviar no grupo" para salvar o comprovante; depois toque em "Abrir grupo" e anexe o PDF no grupo oficial Marvex Invest.</p>
        <p className="text-xs text-muted-foreground">Antes de compartilhar, confira se deseja divulgar os dados pessoais presentes no comprovante.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" disabled={saving} onClick={() => sendToGroup("whatsapp")}><MessageCircle className="size-4" />Enviar no grupo do WhatsApp</Button>
          <Button variant="outline" size="sm" disabled={saving} onClick={() => sendToGroup("telegram")}><Send className="size-4" />Enviar no grupo do Telegram</Button>
        </div>
        {erroSalvar && <div role="alert" className="space-y-2 rounded-md border border-destructive/40 bg-destructive/10 p-3">
          <p className="text-sm font-medium text-destructive">Não foi possível salvar o comprovante</p>
          <p className="text-xs text-destructive">{erroSalvar.mensagem} Você continua nesta tela e nada foi enviado ao grupo.</p>
          <Button variant="outline" size="sm" disabled={saving} onClick={() => { if (erroSalvar.grupo === "salvar") void saveReceipt(); else sendToGroup(erroSalvar.grupo); }}>{saving ? "Salvando..." : "Tentar novamente"}</Button>
        </div>}
        {grupoPronto && <div role="status" className="space-y-2 rounded-md border border-primary/30 bg-primary/5 p-3">
          <p className="text-sm">{grupoRestaurado ? "Comprovante já salvo neste aparelho — não é preciso baixar de novo." : "Comprovante salvo no aparelho."} Abra o grupo e anexe o PDF pelo clipe.</p>
          <Button asChild size="sm"><a href={grupoPronto === "whatsapp" ? LINK_GRUPO_WHATSAPP : LINK_GRUPO_TELEGRAM} target="_blank" rel="noopener noreferrer">{grupoPronto === "whatsapp" ? <MessageCircle className="size-4" /> : <Send className="size-4" />}{grupoPronto === "whatsapp" ? "Abrir grupo do WhatsApp" : "Abrir grupo do Telegram"}</a></Button>
        </div>}
      </div>
    </>}
    {admin && !receipt && <><input ref={input} aria-label="Arquivo do comprovante" type="file" accept="application/pdf,image/jpeg,image/png" className="hidden" onChange={e => { const file = e.target.files?.[0]; if (file) void upload(file); }} /><Button variant="outline" size="sm" disabled={busy || isLoading || Boolean(error)} onClick={() => input.current?.click()}><Upload className="size-4" />{busy ? "Enviando..." : "Anexar comprovante"}</Button></>}
    {error && <p role="alert" className="text-xs text-destructive">Não foi possível carregar o comprovante.</p>}
    {!admin && !receipt && !isLoading && !error && <p className="text-xs text-muted-foreground">Comprovante ainda não anexado.</p>}
  </div>;
}