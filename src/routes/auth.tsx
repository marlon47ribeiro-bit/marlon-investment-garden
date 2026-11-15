import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { resetRedirectUrl } from "@/lib/password-reset";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { modo?: "cadastro" | "entrar" | undefined; ref?: string | undefined } => ({
    ref: typeof s["ref"] === "string" ? s["ref"].slice(0, 20) : undefined,
    modo: s["modo"] === "cadastro" ? "cadastro" : s["modo"] === "entrar" ? "entrar" : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Entrar ou criar conta — Marvex Invest" },
      { name: "description", content: "Acesse sua carteira ou crie sua conta gratuita na Marvex Invest." },
      { property: "og:title", content: "Entrar — Marvex Invest" },
      { property: "og:description", content: "Acesse sua carteira ou crie sua conta gratuita." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { modo, ref } = Route.useSearch();
  const [cadastro, setCadastro] = useState(modo === "cadastro");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => { if (ref) localStorage.setItem("ref_indicacao", ref); }, [ref]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { if (data.session) navigate({ to: "/carteira" }); });
    const { data } = supabase.auth.onAuthStateChange((e, s) => { if (s && e === "SIGNED_IN") navigate({ to: "/carteira" }); });
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setCarregando(true);
    setAviso(null);
    if (cadastro) {
      const { data, error } = await supabase.auth.signUp({ email, password: senha, options: { data: ref ? { ref } : {}, emailRedirectTo: window.location.origin + "/carteira" } });
      if (error) toast.error(error.message);
      else if (!data.session) setAviso("Enviamos um link de confirmação para o seu e-mail. Confirme para entrar.");
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
      if (error) toast.error("E-mail ou senha incorretos.");
    }
    setCarregando(false);
  }

  async function recuperarSenha() {
    if (!email) {
      toast.error("Digite seu e-mail primeiro para receber o link.");
      return;
    }
    setCarregando(true);
    setAviso(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: resetRedirectUrl(window.location.origin),
    });
    if (error) toast.error(error.message);
    else setAviso("Enviamos um link de recuperação para o seu e-mail. Abra o link e crie uma nova senha.");
    setCarregando(false);
  }

  async function google() {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin + "/auth" });
    if (r.error) toast.error("Não foi possível entrar com o Google.");
  }

  const input = "w-full rounded-xl border bg-card px-4 py-3 outline-none focus:ring-2 focus:ring-ring";
  return (
    <section className="mx-auto max-w-md px-5 py-16">
      <h1 className="text-4xl font-semibold">{cadastro ? "Crie sua conta" : "Entrar"}</h1>
      <p className="mt-2 text-muted-foreground">{cadastro ? "Gratuita, em menos de um minuto." : "Acesse sua carteira."}</p>
      <button onClick={google} className="mt-8 w-full rounded-full border bg-card px-4 py-3 font-medium hover:bg-muted">Continuar com Google</button>
      <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />ou<span className="h-px flex-1 bg-border" /></div>
      <form onSubmit={enviar} className="space-y-4">
        <input className={input} type="email" required placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className={input} type="password" required minLength={6} placeholder="Senha" value={senha} onChange={(e) => setSenha(e.target.value)} />
        <button type="button" onClick={recuperarSenha} disabled={carregando} className="text-sm text-primary underline disabled:opacity-60">
          Esqueci minha senha — receber link de recuperação
        </button>
        <button disabled={carregando} className="w-full rounded-full bg-primary px-4 py-3 font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
          {carregando ? "Aguarde..." : cadastro ? "Criar conta" : "Entrar"}
        </button>
      </form>
      {ref && <p className="mt-4 text-sm text-muted-foreground">Indicado pelo ID <strong>{ref}</strong></p>}
      {aviso && <p className="mt-4 rounded-xl bg-accent p-4 text-sm">{aviso}</p>}
      <button onClick={() => setCadastro(!cadastro)} className="mt-6 text-sm text-primary underline">
        {cadastro ? "Já tenho conta — entrar" : "Não tem conta? Cadastre-se"}
      </button>
    </section>
  );
}
