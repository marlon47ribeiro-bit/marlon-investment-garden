import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { isAdmin } from "@/lib/investments.functions";
import { contarNotificacoesSaque } from "@/lib/saques.functions";

export function SiteHeader() {
  const [session, setSession] = useState<Session | null>(null);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: souAdmin } = useQuery({
    queryKey: ["isAdmin"],
    queryFn: () => isAdmin(),
    enabled: !!session,
    staleTime: 300_000,
  });

  const { data: avisos = 0 } = useQuery({
    queryKey: ["notificacoes-saque"],
    queryFn: () => contarNotificacoesSaque(),
    enabled: !!session,
    refetchInterval: 60_000,
    staleTime: 60_000,
  });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  async function sair() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const link = "text-xs text-muted-foreground transition-colors hover:text-foreground sm:text-sm";
  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur">
      <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <Link to="/" className="font-display text-lg font-semibold text-primary sm:text-xl">
          Marvex <span className="text-gold">Invest</span>
        </Link>
        <nav className="flex flex-wrap items-center gap-3 sm:gap-6">
          <Link to="/planos" className={link} activeProps={{ className: "text-foreground" }}>Planos</Link>
          <Link to="/riscos" className={`${link} hidden sm:inline`} activeProps={{ className: "text-foreground" }}>Riscos</Link>
          {session ? (
            <>
              <Link to="/carteira" className={link} activeProps={{ className: "text-foreground" }}>Carteira</Link>
              <Link to="/codigo" className={link} activeProps={{ className: "text-foreground" }}>Código</Link>
              <Link to="/roleta" className={link} activeProps={{ className: "text-foreground" }}>Roleta</Link>
              <Link to="/chat" className={link} activeProps={{ className: "text-foreground" }}>Chat</Link>
              <Link to="/saques" className={`${link} relative`} activeProps={{ className: "text-foreground" }} aria-label={avisos > 0 ? `Saques, ${avisos} novidade(s)` : undefined}>
                Saques
                {avisos > 0 && <span className="absolute -right-3 -top-2 flex size-4 items-center justify-center rounded-full bg-destructive text-[10px] font-semibold text-destructive-foreground">{avisos}</span>}
              </Link>
              {souAdmin && <Link to="/admin" className={link} activeProps={{ className: "text-foreground" }}>Admin</Link>}
              <button onClick={sair} className={link}>Sair</button>
            </>
          ) : (
            <Link to="/auth" className="rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
              Entrar
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t bg-ink text-ink-foreground">
      <div className="mx-auto max-w-6xl px-5 py-10 text-sm opacity-80">
        <p className="font-display text-lg text-gold">Marvex Invest</p>
        <p className="mt-2 max-w-2xl">
          A Marvex Invest não é banco, corretora ou instituição autorizada pelo Banco Central ou pela CVM. Percentuais são
          ilustrativos e não garantidos. Investir envolve risco de perda.
        </p>
      </div>
    </footer>
  );
}
