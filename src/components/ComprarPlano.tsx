import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { QRCodeSVG } from "qrcode.react";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { createInvestment } from "@/lib/investments.functions";
import { ativarPlanoGratis } from "@/lib/rendimentos.functions";
import { PIX_CHAVE, PIX_CIDADE, PIX_NOME, formatBRL, validarAplicacao, type Plano } from "@/lib/planos";
import { gerarPixCopiaECola, identificadorPix } from "@/lib/pix";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function ComprarPlano({ plano, onClose }: { plano: Plano; onClose: () => void }) {
  const qc = useQueryClient();
  const criar = useServerFn(createInvestment);
  const ativar = useServerFn(ativarPlanoGratis);
  const [autenticado, setAutenticado] = useState(false);
  const [verificando, setVerificando] = useState(true);
  const [cadastro, setCadastro] = useState(false);
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [entrando, setEntrando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [valor, setValor] = useState(String(plano.min));
  const [concluido, setConcluido] = useState(false);
  const [valorPix, setValorPix] = useState(0);
  const [txid, setTxid] = useState("");
  useEffect(() => {
    let ativo = true;
    supabase.auth.getSession().then(({ data }) => { if (ativo) { setAutenticado(Boolean(data.session)); setVerificando(false); } });
    return () => { ativo = false; };
  }, []);
  const numero = Number(valor.replace(",", "."));
  const erro = validarAplicacao(plano.id, numero);
  const pixCode = gerarPixCopiaECola({ chave: PIX_CHAVE, valor: valorPix, nome: PIX_NOME, cidade: PIX_CIDADE, txid });
  const mut = useMutation({
    mutationFn: async () => {
      if (plano.gratis) return ativar();
      return criar({ data: { planId: plano.id, amount: numero } });
    },
    onSuccess: (aplicacao) => { setTxid(identificadorPix(aplicacao.id)); setValorPix(numero); setConcluido(true); qc.invalidateQueries({ queryKey: ["minhas"] }); toast.success(plano.gratis ? "Plano grátis ativado por 3 dias." : "Aplicação registrada. Pague o Pix para ativar."); },
    onError: (e: Error) => toast.error(e.message),
  });
  async function entrar(e: React.FormEvent) {
    e.preventDefault(); setEntrando(true); setAviso("");
    const resultado = cadastro
      ? await supabase.auth.signUp({ email, password: senha, options: { emailRedirectTo: `${window.location.origin}/planos`, data: localStorage.getItem("ref_indicacao") ? { ref: localStorage.getItem("ref_indicacao") } : {} } })
      : await supabase.auth.signInWithPassword({ email, password: senha });
    if (resultado.error) setAviso(cadastro ? resultado.error.message : "E-mail ou senha incorretos.");
    else if (resultado.data.session) setAutenticado(true);
    else setAviso("Confirme seu cadastro pelo link enviado ao seu e-mail.");
    setEntrando(false);
  }
  async function google() {
    sessionStorage.setItem("plano_compra", plano.id);
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: `${window.location.origin}/planos` });
    if (r.error) toast.error("Não foi possível entrar com o Google.");
    else { const { data } = await supabase.auth.getSession(); setAutenticado(Boolean(data.session)); }
  }
  async function copiar(texto: string) {
    try { await navigator.clipboard.writeText(texto); toast.success("Pix copiado."); }
    catch { toast.error("Não foi possível copiar o Pix."); }
  }
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-lg">
      <DialogHeader><DialogTitle className="pr-6 text-2xl">{plano.nome}</DialogTitle><DialogDescription>{plano.descricao}</DialogDescription></DialogHeader>
      {verificando ? <p className="text-sm text-muted-foreground">Aguarde...</p> : !autenticado ? <div>
        <h2 className="font-semibold">{cadastro ? "Criar conta" : "Entrar para adquirir"}</h2>
        <Button variant="outline" className="mt-4 w-full" onClick={google}>Continuar com Google</Button>
        <form onSubmit={entrar} className="mt-4 space-y-3">
          <label className="block text-sm">E-mail<input aria-label="E-mail" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-lg border bg-card p-3" /></label>
          <label className="block text-sm">Senha<input aria-label="Senha" type="password" required minLength={6} autoComplete={cadastro ? "new-password" : "current-password"} value={senha} onChange={(e) => setSenha(e.target.value)} className="mt-1 w-full rounded-lg border bg-card p-3" /></label>
          {aviso && <p role="alert" className="text-sm text-destructive">{aviso}</p>}
          <Button className="w-full" disabled={entrando}>{entrando ? "Aguarde..." : cadastro ? "Criar conta" : "Entrar"}</Button>
        </form>
        <Button variant="link" onClick={() => { setCadastro(!cadastro); setAviso(""); }}>{cadastro ? "Já tenho conta" : "Criar uma conta"}</Button>
      </div> : concluido ? plano.gratis ? <p role="status" className="text-success">Plano grátis ativado por 3 dias.</p> : <div className="text-center">
        <p className="font-semibold">Pague {formatBRL(valorPix)} via Pix</p>
        <div className="mx-auto mt-4 w-fit rounded-lg bg-card p-4"><QRCodeSVG value={pixCode} size={180} /></div>
        <p className="mt-3 break-all text-sm">{PIX_CHAVE}</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2"><Button onClick={() => copiar(pixCode)}><Copy />Copiar Pix</Button><Button variant="outline" onClick={() => copiar(PIX_CHAVE)}><Copy />Copiar chave</Button></div>
        <p className="mt-4 text-sm text-muted-foreground">Aguardando confirmação do pagamento pelo administrador.</p>
      </div> : <form onSubmit={(e) => { e.preventDefault(); if (!erro) mut.mutate(); }} className="space-y-4">
        {!plano.gratis && <label className="block text-sm">Valor da aplicação ({formatBRL(plano.min)}{plano.min !== plano.max ? ` a ${formatBRL(plano.max)}` : ""})<input aria-label="Valor da aplicação" inputMode="decimal" readOnly={plano.min === plano.max} value={valor} onChange={(e) => setValor(e.target.value)} className="mt-1 w-full rounded-lg border bg-card p-3" /></label>}
        {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
        <Button className="w-full" disabled={Boolean(erro) || mut.isPending}>{mut.isPending ? "Aguarde..." : plano.gratis ? "Ativar plano grátis" : "Gerar Pix"}</Button>
      </form>}
    </DialogContent>
  </Dialog>;
}