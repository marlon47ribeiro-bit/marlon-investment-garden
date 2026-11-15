import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { TrendingUp, BadgeCheck, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { listarInvestimentosBanner } from "@/lib/investment-banner.functions";
import { formatBRL } from "@/lib/planos";
import { dataPagamento, horarioPagamento } from "@/lib/withdrawal-banner";

export function InvestimentosBanner() {
  const qc = useQueryClient();
  const [userId, setUserId] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const interactionRef = useRef(false);
  const resumeAtRef = useRef(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const listar = useServerFn(listarInvestimentosBanner);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUserId(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!userId) return;
    let disposed = false;
    const channel = supabase.channel(`confirmed-investments:${userId}`, { config: { private: true } });
    channel.on("broadcast", { event: "confirmed-investment" }, () => {
      void qc.invalidateQueries({ queryKey: ["investimentos-banner", userId] });
    });
    void supabase.realtime.setAuth().then(() => {
      if (disposed) return;
      channel.subscribe((status) => {
        if (status === "SUBSCRIBED") void qc.invalidateQueries({ queryKey: ["investimentos-banner", userId] });
      });
    }).catch(() => { /* Periodic refresh remains available if realtime cannot connect. */ });
    return () => { disposed = true; void supabase.removeChannel(channel); };
  }, [userId, qc]);
  const { data: investimentos = [], isLoading, error } = useQuery({
    queryKey: ["investimentos-banner", userId],
    queryFn: () => listar(),
    enabled: Boolean(userId),
    refetchInterval: 30_000,
    staleTime: 30_000,
  });
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (paused || reducedMotion || investimentos.length < 2) return;
    const timer = window.setInterval(() => {
      const list = listRef.current;
      if (!list || document.hidden || interactionRef.current || Date.now() < resumeAtRef.current || list.contains(document.activeElement)) return;
      const items = Array.from(list.children);
      const start = items[0];
      if (!(start instanceof HTMLElement)) return;
      const maxScroll = list.scrollWidth - list.clientWidth;
      const next = items.find(item => item instanceof HTMLElement && item.offsetLeft - start.offsetLeft > list.scrollLeft + 2);
      const target = list.scrollLeft >= maxScroll - 2 || !(next instanceof HTMLElement) ? 0 : next.offsetLeft - start.offsetLeft;
      list.scrollTo({ left: target, behavior: "smooth" });
    }, 4_000);
    return () => window.clearInterval(timer);
  }, [paused, reducedMotion, investimentos.length, userId]);
  if (!userId) return null;
  return <section aria-label="Investimentos confirmados" className="min-w-0 border-b border-primary/25 bg-primary/10">
    <div className="mx-auto min-w-0 max-w-6xl px-4 py-3 sm:px-5 sm:py-4">
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-primary">
        <div className="flex min-w-0 items-center gap-2"><TrendingUp className="size-5 shrink-0" /><h2 className="min-w-0 text-sm font-semibold">Investimentos confirmados</h2></div>
        {investimentos.length > 1 && !reducedMotion && <Button variant="ghost" size="icon" className="shrink-0" aria-label={paused ? "Retomar passagem dos investimentos" : "Pausar passagem dos investimentos"} title={paused ? "Retomar passagem dos investimentos" : "Pausar passagem dos investimentos"} onClick={() => setPaused(value => !value)}>{paused ? <Play /> : <Pause />}</Button>}
      </div>
      {isLoading ? <p className="mt-2 text-sm text-muted-foreground">Carregando...</p> : error ? <p className="mt-2 text-sm text-muted-foreground">Saques indisponíveis no momento.</p> : investimentos.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Nenhum investimento confirmado ainda.</p> :
        <ul ref={listRef} className="relative mt-2 flex min-w-0 max-w-full snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-2 sm:mt-3" tabIndex={0} aria-label="Últimos investimentos confirmados" onPointerEnter={event => { if (event.pointerType === "mouse") interactionRef.current = true; }} onPointerLeave={() => { interactionRef.current = false; }} onPointerDown={() => { interactionRef.current = true; }} onPointerUp={() => { interactionRef.current = false; resumeAtRef.current = Date.now() + 4_000; }} onPointerCancel={() => { interactionRef.current = false; resumeAtRef.current = Date.now() + 4_000; }} onWheel={() => { resumeAtRef.current = Date.now() + 4_000; }}>
          {investimentos.map((s, index) => {
            const data = dataPagamento(s.invested_at);
            const horario = horarioPagamento(s.invested_at);
            return <li key={`${s.client_code}-${index}`} className="grid w-full min-w-0 shrink-0 snap-start grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-lg border border-primary/25 bg-background px-3 py-2 text-sm sm:w-64 sm:px-4 sm:py-3">
              <span className="min-w-0 text-muted-foreground">ID <strong className="break-all text-foreground">{s.client_code}</strong></span>
              <strong className="shrink-0 whitespace-nowrap text-primary tabular-nums">{formatBRL(Number(s.amount))}</strong>
              <span className="col-span-2 inline-flex items-center gap-1 text-xs font-semibold text-primary"><BadgeCheck className="size-3.5 shrink-0" />Investiu · Confirmado</span>
              <span className="col-span-2 min-w-0 text-xs text-muted-foreground">{data && horario && s.invested_at ? <time dateTime={s.invested_at} className="block tabular-nums"><span className="block">{data} às {horario}</span><span className="block">Horário de Brasília</span></time> : "Data e horário não registrados"}</span>
            </li>;
          })}
        </ul>}
    </div>
  </section>;
}