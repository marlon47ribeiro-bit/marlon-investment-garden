import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { UsersRound, TrendingUp, BadgeCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { listCollectiveActivity } from "@/lib/collective-activity.functions";
import { formatBRL } from "@/lib/planos";

export function CollectiveActivityBanner() {
  const [userId, setUserId] = useState<string | null>(null);
  const list = useServerFn(listCollectiveActivity);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUserId(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  const { data = [], isLoading, error } = useQuery({
    queryKey: ["collective-activity", userId], queryFn: () => list(),
    enabled: Boolean(userId), staleTime: 300_000, refetchInterval: 300_000,
  });
  if (!userId) return null;
  return <section aria-label="Atividade coletiva" className="min-w-0 border-b bg-muted/50">
    <div className="mx-auto max-w-6xl px-4 py-3 sm:px-5">
      <h2 className="flex items-center gap-2 text-sm font-semibold"><UsersRound className="size-5 text-primary" />Atividade coletiva</h2>
      <p className="mt-1 text-xs text-muted-foreground">Semanas encerradas · totais aproximados · Brasília</p>
      {isLoading ? <p className="mt-3 text-sm text-muted-foreground">Carregando...</p> : error ? <p role="alert" className="mt-3 text-sm text-muted-foreground">Atividade coletiva indisponível no momento.</p> : data.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">Ainda não há um grupo suficiente nas semanas encerradas.</p> :
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">{data.map(row => <li key={`${row.category}-${row.week_start}`} className="min-w-0 rounded-lg border bg-background p-3">
          <div className="flex items-center gap-2 text-sm font-medium">{row.category === "investments" ? <TrendingUp className="size-4 text-primary" /> : <BadgeCheck className="size-4 text-success" />}{row.category === "investments" ? "Investimentos confirmados" : "Saques pagos"}</div>
          <p className="mt-1 text-xs text-muted-foreground">Semana de {new Date(`${row.week_start}T12:00:00-03:00`).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</p>
          <p className="mt-2 break-words text-lg font-semibold text-primary">{formatBRL(Number(row.amount_floor))} ou mais</p>
          <p className="text-xs text-muted-foreground">{row.customers_floor} ou mais clientes</p>
        </li>)}</ul>}
    </div>
  </section>;
}