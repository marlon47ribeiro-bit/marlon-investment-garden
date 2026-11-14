import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BadgeCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { listarSaquesBanner } from "@/lib/withdrawal-banner.functions";
import { formatBRL } from "@/lib/planos";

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
  return <section aria-label="Saques pagos" className="border-b border-success/25 bg-success/10">
    <div className="mx-auto max-w-6xl px-5 py-4">
      <div className="flex items-center gap-2 text-success"><BadgeCheck className="size-5" /><h2 className="text-sm font-semibold">Saques pagos</h2></div>
      {isLoading ? <p className="mt-2 text-sm text-muted-foreground">Carregando...</p> : error ? <p className="mt-2 text-sm text-muted-foreground">Saques indisponíveis no momento.</p> : saques.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Nenhum saque pago ainda.</p> :
        <ul className="mt-3 flex gap-3 overflow-x-auto pb-2" aria-label="Últimos saques pagos">
          {saques.map((s, index) => <li key={`${s.client_code}-${index}`} className="flex shrink-0 items-center gap-4 rounded-lg border border-success/25 bg-background px-4 py-3 text-sm"><span className="text-muted-foreground">ID <strong className="text-foreground">{s.client_code}</strong></span><strong className="text-success">{formatBRL(Number(s.amount))}</strong></li>)}
        </ul>}
    </div>
  </section>;
}