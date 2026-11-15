import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { isRecoveryVisit, senhaInvalida } from "@/lib/password-reset";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Criar nova senha — Marvex Invest" },
      {
        name: "description",
        content: "Defina uma nova senha para entrar na sua carteira Marvex Invest.",
      },
      { property: "og:title", content: "Criar nova senha — Marvex Invest" },
      {
        property: "og:description",
        content: "Defina uma nova senha para acessar sua conta.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [recuperando, setRecuperando] = useState(false);
  const [pronto, setPronto] = useState(false);
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    const { hash, search } = window.location;
    if (!isRecoveryVisit(hash, search)) return;
    setRecuperando(true);

    // The recovery session arrives after supabase-js exchanges the code.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if ((event === "SIGNED_IN" || event === "USER_UPDATED") && session) setPronto(true);
    });
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setPronto(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    const erro = senhaInvalida(senha, confirmacao);
    if (erro) {
      toast.error(erro);
      return;
    }
    setCarregando(true);
    // Recovery sessions are exempt from the current-password requirement.
    const { error } = await supabase.auth.updateUser({ password: senha });
    if (error) {
      toast.error(error.message);
      setCarregando(false);
      return;
    }
    toast.success("Senha atualizada. Bem-vindo de volta!");
    await navigate({ to: "/carteira" });
  }

  const input = "w-full rounded-xl border bg-card px-4 py-3 outline-none focus:ring-2 focus:ring-ring";

  return (
    <section className="mx-auto max-w-md px-5 py-16">
      <h1 className="text-3xl font-semibold">Criar nova senha</h1>
      {!recuperando && (
        <>
          <p className="mt-2 text-muted-foreground">
            Esse link de recuperação não é válido ou já expirou. Peça um novo para continuar.
          </p>
          <Link
            to="/auth"
            search={{ modo: "entrar" }}
            className="mt-6 inline-block rounded-full bg-primary px-4 py-3 font-medium text-primary-foreground hover:bg-primary/90"
          >
            Solicitar novo link
          </Link>
        </>
      )}
      {recuperando && !pronto && (
        <p className="mt-4 rounded-xl bg-accent p-4 text-sm">
          Validando seu link de recuperação...
        </p>
      )}
      {recuperando && pronto && (
        <form onSubmit={salvar} className="mt-8 space-y-4">
          <input
            className={input}
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            placeholder="Nova senha"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
          />
          <input
            className={input}
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            placeholder="Confirmar nova senha"
            value={confirmacao}
            onChange={(e) => setConfirmacao(e.target.value)}
          />
          <button
            disabled={carregando}
            className="w-full rounded-full bg-primary px-4 py-3 font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
          >
            {carregando ? "Aguarde..." : "Salvar nova senha"}
          </button>
        </form>
      )}
    </section>
  );
}
