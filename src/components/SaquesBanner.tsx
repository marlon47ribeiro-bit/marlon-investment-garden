import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BadgeCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { listarSaquesBanner } from "@/lib/withdrawal-banner.functions";
import { formatBRL } from "@/lib/planos";
import { horarioPagamento } from "@/lib/withdrawal-banner";

export function SaquesBanner() {
  const qc = useQueryClient();
  const [userId, setUserId] = useState<string | null>(null);
  const listar = useServerFn(listarSaquesBanner);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUserId(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!userId) return;
    let disposed = false;
    const channel = supabase.channel(`paid-withdrawals:${userId}`, { config: { private: true } });
    channel.on("broadcast", { event: "paid-withdrawal" }, () => {
      void qc.invalidateQueries({ queryKey: ["saques-banner", userId] });
    });
    void supabase.realtime.setAuth().then(() => {
      if (disposed) return;
      channel.subscribe((status) => {
        if (status === "SUBSCRIBED") void qc.invalidateQueries({ queryKey: ["saques-banner", userId] });
      });
    }).catch(() => { /* Periodic refresh remains available if realtime cannot connect. */ });
    return () => { disposed = true; void supabase.removeChannel(channel); };
  }, [userId, qc]);
  const { data: saques = [], isLoading, error } = useQuery({
    queryKey: ["saques-banner", userId],
    queryFn: () => listar(),
    enabled: Boolean(userId),
    refetchInterval: 30_000,
  });
  if (!userId) return null;
  return <section aria-label="Saques pagos" className="min-w-0 border-b border-success/25 bg-success/10">
    <div className="mx-auto min-w-0 max-w-6xl px-4 py-3 sm:px-5 sm:py-4">
      <div className="flex min-w-0 items-center gap-2 text-success"><BadgeCheck className="size-5 shrink-0" /><h2 className="min-w-0 text-sm font-semibold">Saques pagos</h2></div>
      {isLoading ? <p className="mt-2 text-sm text-muted-foreground">Carregando...</p> : error ? <p className="mt-2 text-sm text-muted-foreground">Saques indisponíveis no momento.</p> : saques.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Nenhum saque pago ainda.</p> :
        <ul className="mt-2 flex min-w-0 max-w-full snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-2 sm:mt-3" tabIndex={0} aria-label="Últimos saques pagos">
          {saques.map((s, index) => {
            const horario = horarioPagamento(s.paid_at);
            return <li key={`${s.client_code}-${index}`} className="grid w-full min-w-0 shrink-0 snap-start grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-lg border border-success/25 bg-background px-3 py-2 text-sm sm:w-64 sm:px-4 sm:py-3">
              <span className="min-w-0 text-muted-foreground">ID <strong className="break-all text-foreground">{s.client_code}</strong></span>
              <strong className="shrink-0 whitespace-nowrap text-success tabular-nums">{formatBRL(Number(s.amount))}</strong>
              <div className="col-span-2 min-w-0 text-xs text-muted-foreground">{horario && s.paid_at ? <>Pago às <time dateTime={s.paid_at} className="tabular-nums">{horario}</time> (Brasília)</> : "Horário não registrado"}</div>
            </li>;
          })}
        </ul>}
    </div>
  </section>;
}