import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bell, Check } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { listPlanExpiryNotices, markPlanExpiryRead } from "@/lib/plan-expiry.functions";
import { dataPagamento, horarioPagamento } from "@/lib/withdrawal-banner";
import { useWithdrawalClock } from "@/hooks/use-withdrawal-clock";
import { Button } from "@/components/ui/button";

export function PlanExpiryNotifications() {
  const [userId, setUserId] = useState<string | null>(null);
  const now = useWithdrawalClock();
  const qc = useQueryClient();
  const list = useServerFn(listPlanExpiryNotices);
  const read = useServerFn(markPlanExpiryRead);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUserId(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  const { data = [] } = useQuery({ queryKey: ["plan-expiry-notices", userId], queryFn: () => list(), enabled: Boolean(userId), staleTime: 30_000, refetchInterval: 60_000 });
  const mutation = useMutation({ mutationFn: (investmentId: string) => read({ data: { investmentId } }), onSuccess: () => { void qc.invalidateQueries({ queryKey: ["plan-expiry-notices", userId] }); }, onError: (error: Error) => toast.error(error.message) });
  const unread = data.filter(notice => !notice.read_at && new Date(notice.expires_at).getTime() <= now.getTime());
  if (!userId || unread.length === 0) return null;
  return <aside aria-label="Notificações de planos vencidos" className="border-b border-border bg-muted" aria-live="polite">
    <div className="mx-auto max-w-6xl px-5 py-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold"><Bell className="size-4" />Planos inativos · {unread.length}</h2>
      <ul className="mt-2 divide-y">{unread.map(notice => <li key={notice.investment_id} className="flex min-w-0 items-start justify-between gap-3 py-2">
        <div className="min-w-0 break-words"><p className="text-sm font-medium">{notice.plan_name} · Plano inativo</p><p className="text-sm">Seu plano já venceu.</p><p className="text-xs text-muted-foreground"><time dateTime={notice.expires_at}>{dataPagamento(notice.expires_at)} às {horarioPagamento(notice.expires_at)}</time> · Brasília</p></div>
        <Button variant="ghost" size="icon" aria-label={`Marcar aviso de ${notice.plan_name} como lido`} title="Marcar como lido" disabled={mutation.isPending} onClick={() => mutation.mutate(notice.investment_id)}><Check /></Button>
      </li>)}</ul>
    </div>
  </aside>;
}