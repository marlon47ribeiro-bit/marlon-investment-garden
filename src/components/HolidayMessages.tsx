import { useEffect, useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Gift, Save, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { isAdmin } from "@/lib/investments.functions";
import { listarMensagensFestivasAdmin, salvarMensagensFestivas, type HolidayMessages } from "@/lib/holiday-messages.functions";

const initialMessages: HolidayMessages = {
  natal: "Neste Natal, agradecemos por fazer parte da nossa história. Que a esperança, a união e a alegria estejam presentes em cada novo começo. Feliz Natal, com carinho, equipe Natal Feliz! 🎄✨",
  anoNovo: "Um novo ano começa, cheio de possibilidades. Obrigado por caminhar com a gente. Que este novo ciclo traga saúde, serenidade e muitas realizações. Feliz Ano Novo! 🥂✨",
  natalAtivo: true,
  anoNovoAtivo: true,
};

type PublicHolidayMessage = { title: string; message: string } | null;

export function HolidayMessageBanner() {
  const { data, error } = useQuery({
    queryKey: ["holiday-message-today"],
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("holiday_message_for_today");
      if (error) throw new Error(error.message);
      return (data ?? null) as PublicHolidayMessage;
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  if (error || !data?.message) return null;

  return (
    <section aria-label={data.title} role="status" className="relative isolate overflow-hidden border-y border-gold/35 bg-gradient-to-r from-ink via-holiday-pine to-red-950 text-ink-foreground">
      <div aria-hidden="true" className="pointer-events-none absolute -left-10 -top-16 size-48 rounded-full border border-gold/20 shadow-[0_0_70px_oklch(0.78_0.145_82/0.18)]" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 -right-8 size-56 rounded-full border border-gold/15" />
      <div className="relative mx-auto flex max-w-5xl items-start gap-4 px-5 py-6 sm:items-center sm:py-8">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl border border-gold/30 bg-gold/10 text-2xl text-gold" aria-hidden="true">
          {data.title.includes("Natal") ? "🎄" : "✨"}
        </span>
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-display text-xl font-semibold text-gold sm:text-2xl">
            <Sparkles className="size-4 shrink-0" aria-hidden="true" /> {data.title}
          </p>
          <p className="mt-2 max-w-4xl whitespace-pre-line text-sm leading-relaxed text-ink-foreground/90 sm:text-base">{data.message}</p>
        </div>
      </div>
    </section>
  );
}

export function HolidayMessageAdmin() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const qc = useQueryClient();
  const checkAdmin = useServerFn(isAdmin);
  const listMessages = useServerFn(listarMensagensFestivasAdmin);
  const saveMessages = useServerFn(salvarMensagensFestivas);
  const { data: allowed } = useQuery({ queryKey: ["isAdmin"], queryFn: () => checkAdmin(), enabled: pathname === "/admin" });
  const { data, isLoading, error } = useQuery({
    queryKey: ["holiday-messages-admin"],
    queryFn: () => listMessages(),
    enabled: pathname === "/admin" && allowed === true,
    staleTime: 30_000,
  });
  const [form, setForm] = useState<HolidayMessages>(initialMessages);

  useEffect(() => {
    if (data) setForm(data);
  }, [data]);

  const mutation = useMutation({
    mutationFn: (messages: HolidayMessages) => saveMessages({ data: messages }),
    onSuccess: (saved) => {
      setForm(saved);
      void qc.invalidateQueries({ queryKey: ["holiday-messages-admin"] });
      void qc.invalidateQueries({ queryKey: ["holiday-message-today"] });
      toast.success("Mensagens festivas salvas. A publicação será automática nas datas configuradas.");
    },
    onError: (cause: Error) => toast.error(cause.message || "Não foi possível salvar as mensagens."),
  });

  if (pathname !== "/admin" || allowed !== true) return null;

  return (
    <section aria-labelledby="holiday-messages-heading" className="mb-8 overflow-hidden rounded-3xl border border-gold/30 bg-card shadow-sm">
      <div className="bg-gradient-to-r from-ink via-holiday-pine to-red-950 px-5 py-5 text-ink-foreground sm:px-7">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-gold/15 text-gold"><Gift className="size-5" /></span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">Comunicação da plataforma</p>
            <h2 id="holiday-messages-heading" className="mt-1 font-display text-2xl font-semibold">Mensagens de Natal e Ano Novo</h2>
          </div>
        </div>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-ink-foreground/80">Prepare as mensagens com antecedência. Quando ativas, aparecem automaticamente no site em 25 de dezembro e 1º de janeiro, pelo horário de Brasília.</p>
      </div>

      <div className="grid gap-5 p-5 sm:p-7 lg:grid-cols-2">
        {isLoading ? <p className="text-sm text-muted-foreground">Carregando mensagens...</p> : error ? <p role="alert" className="text-sm text-destructive">Não foi possível carregar a configuração das mensagens.</p> : null}
        <label className="block text-sm font-medium">
          <span className="flex items-center justify-between gap-3">Mensagem de Natal <span className="text-xs font-normal text-muted-foreground">25 de dezembro</span></span>
          <textarea maxLength={1000} rows={5} value={form.natal} onChange={(event) => setForm((current) => ({ ...current, natal: event.target.value }))} className="mt-2 w-full resize-y rounded-2xl border bg-background px-4 py-3 leading-relaxed outline-none transition focus:ring-2 focus:ring-ring" aria-label="Mensagem de Natal" />
          <span className="mt-1 block text-right text-xs font-normal text-muted-foreground">{form.natal.length}/1000</span>
          <span className="mt-2 flex items-center gap-2 text-sm font-normal"><input type="checkbox" checked={form.natalAtivo} onChange={(event) => setForm((current) => ({ ...current, natalAtivo: event.target.checked }))} className="size-4 accent-primary" /> Publicar automaticamente no Natal</span>
        </label>
        <label className="block text-sm font-medium">
          <span className="flex items-center justify-between gap-3">Mensagem de Ano Novo <span className="text-xs font-normal text-muted-foreground">1º de janeiro</span></span>
          <textarea maxLength={1000} rows={5} value={form.anoNovo} onChange={(event) => setForm((current) => ({ ...current, anoNovo: event.target.value }))} className="mt-2 w-full resize-y rounded-2xl border bg-background px-4 py-3 leading-relaxed outline-none transition focus:ring-2 focus:ring-ring" aria-label="Mensagem de Ano Novo" />
          <span className="mt-1 block text-right text-xs font-normal text-muted-foreground">{form.anoNovo.length}/1000</span>
          <span className="mt-2 flex items-center gap-2 text-sm font-normal"><input type="checkbox" checked={form.anoNovoAtivo} onChange={(event) => setForm((current) => ({ ...current, anoNovoAtivo: event.target.checked }))} className="size-4 accent-primary" /> Publicar automaticamente no Ano Novo</span>
        </label>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-5 lg:col-span-2">
          <p className="text-xs text-muted-foreground">As mensagens são públicas somente na data festiva correspondente.</p>
          <Button type="button" disabled={mutation.isPending || isLoading || !form.natal.trim() || !form.anoNovo.trim()} onClick={() => mutation.mutate(form)} className="rounded-full px-5">
            <Save className="size-4" /> {mutation.isPending ? "Salvando..." : "Salvar mensagens"}
          </Button>
        </div>
      </div>
    </section>
  );
}
