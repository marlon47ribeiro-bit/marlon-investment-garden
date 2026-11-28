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

  const link = "rounded-full px-3 py-2 text-xs font-semibold text-muted-foreground transition duration-200 hover:bg-primary/10 hover:text-primary sm:text-sm";
  return (
    <header className="sticky top-0 z-40 border-b border-gold/25 bg-background/85 shadow-[0_8px_24px_oklch(0.16_0.055_153/0.08)] backdrop-blur-xl">
      <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <Link to="/" className="group inline-flex items-center gap-2 rounded-xl px-2 py-1 font-display text-lg font-bold text-primary transition hover:-translate-y-0.5 sm:text-xl">
          <span aria-hidden="true" className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-holiday-red to-red-950 text-lg text-gold shadow-[0_4px_0_oklch(0.29_0.11_25),0_8px_18px_oklch(0.18_0.06_150/0.18)] transition group-hover:rotate-6">✦</span>
          Natal Feliz
        </Link>
        <nav className="flex flex-wrap items-center gap-1 sm:gap-2">
          <Link to="/planos" className={link} activeProps={{ className: "bg-primary text-primary-foreground shadow-md" }}>Planos</Link>
          <Link to="/riscos" className={`${link} hidden sm:inline-flex`} activeProps={{ className: "bg-primary text-primary-foreground shadow-md" }}>Riscos</Link>
          {session ? (
            <>
              <Link to="/carteira" className={link} activeProps={{ className: "bg-primary text-primary-foreground shadow-md" }}>Carteira</Link>
              <Link to="/codigo" className={link} activeProps={{ className: "bg-primary text-primary-foreground shadow-md" }}>Código</Link>
              <Link to="/roleta" className={link} activeProps={{ className: "bg-primary text-primary-foreground shadow-md" }}>Roleta</Link>
              <Link to="/chat" className={link} activeProps={{ className: "bg-primary text-primary-foreground shadow-md" }}>Chat</Link>
              <Link to="/saques" className={`${link} relative`} activeProps={{ className: "bg-primary text-primary-foreground shadow-md" }} aria-label={avisos > 0 ? `Saques, ${avisos} novidade(s)` : undefined}>
                Saques
                {avisos > 0 && <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-holiday-red text-[10px] font-semibold text-white shadow">{avisos}</span>}
              </Link>
              {souAdmin && <Link to="/admin" className={link} activeProps={{ className: "bg-primary text-primary-foreground shadow-md" }}>Admin</Link>}
              <button onClick={sair} className={`${link} hover:bg-holiday-red/10 hover:text-holiday-red`}>Sair</button>
            </>
          ) : (
            <Link to="/auth" className="christmas-button inline-flex rounded-full px-5 py-2.5 text-sm font-bold">Entrar</Link>
          )}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="relative mt-24 overflow-hidden border-t border-gold/25 bg-gradient-to-br from-ink via-holiday-pine to-red-950 text-ink-foreground">
      <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 size-64 rounded-full border border-gold/15 shadow-[0_0_80px_oklch(0.78_0.145_82/0.12)]" />
      <div className="relative mx-auto max-w-6xl px-5 py-12 text-sm text-ink-foreground/75">
        <p className="font-display text-2xl font-semibold text-gold">Natal Feliz <span aria-hidden="true">✦</span></p>
        <p className="mt-3 max-w-2xl leading-relaxed">
          A Natal Feliz não é banco, corretora ou instituição autorizada pelo Banco Central ou pela CVM. Percentuais são
          ilustrativos e não garantidos. Investir envolve risco de perda.
        </p>
      </div>
    </footer>
  );
}
