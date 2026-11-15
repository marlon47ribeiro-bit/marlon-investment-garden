import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { MessageCircle, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { communityQueryOptions, sendCommunityMessage, hideCommunityMessage } from "@/lib/community.functions";
import { isAdmin } from "@/lib/investments.functions";
import { supabase } from "@/integrations/supabase/client";
import { CommunityReceiptComposer } from "@/components/CommunityReceiptComposer";
import { CommunityCounts } from "@/components/CommunityCounts";

export const Route = createFileRoute("/_authenticated/chat")({
  head: () => ({ meta: [
    { title: "Comunidade — Marvex Invest" },
    { name: "description", content: "Conversa da comunidade Marvex Invest para clientes cadastrados." },
    { property: "og:title", content: "Comunidade — Marvex Invest" },
    { property: "og:description", content: "Grupo de conversa dos clientes Marvex Invest." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" },
  ] }),
  validateSearch: (search: Record<string, unknown>): { mensagem?: string } => typeof search["mensagem"] === "string" && /^[0-9a-f-]{36}$/i.test(search["mensagem"]) ? { mensagem: search["mensagem"] } : {},
  loader: ({ context }) => context.queryClient.ensureQueryData(communityQueryOptions()),
  component: CommunityChat,
});

function CommunityChat() {
  const qc = useQueryClient();
  const { data } = useSuspenseQuery({ ...communityQueryOptions(), refetchInterval: 15_000 });
  const { data: admin } = useQuery({ queryKey: ["isAdmin"], queryFn: () => isAdmin(), staleTime: 300_000 });
  const { mensagem } = Route.useSearch();
  const [body, setBody] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const send = useServerFn(sendCommunityMessage);
  const hide = useServerFn(hideCommunityMessage);
  const mutation = useMutation({ mutationFn: () => send({ data: { body } }), onSuccess: async () => { setBody(""); await qc.invalidateQueries({ queryKey: ["community-messages"] }); }, onError: (e: Error) => toast.error(e.message) });
  const removal = useMutation({ mutationFn: (id: string) => hide({ data: { id } }), onSuccess: () => qc.invalidateQueries({ queryKey: ["community-messages"] }), onError: (e: Error) => toast.error(e.message) });
  const targetFound = !mensagem || data.some(message => message.id === mensagem);
  useEffect(() => {
    if (!mensagem) { end.current?.scrollIntoView({ block: "nearest" }); return; }
    if (!targetFound) return;
    // Wait for navigation scroll restoration so the opened notice stays in view.
    const timer = window.setTimeout(() => document.getElementById(`mensagem-${mensagem}`)?.scrollIntoView({ block: "center" }), 150);
    return () => window.clearTimeout(timer);
  }, [data.length, mensagem, targetFound]);
  useEffect(() => {
    let disposed = false;
    let channel: ReturnType<typeof supabase.channel> | undefined;
    void supabase.auth.getSession().then(async ({ data: sessionData }) => {
      if (disposed || !sessionData.session) return;
      channel = supabase.channel(`community-chat:${sessionData.session.user.id}`, { config: { private: true } });
      channel.on("broadcast", { event: "chat-changed" }, () => { void qc.invalidateQueries({ queryKey: ["community-messages"] }); });
      await supabase.realtime.setAuth();
      if (!disposed) channel.subscribe(status => { if (status === "SUBSCRIBED") void qc.invalidateQueries({ queryKey: ["community-messages"] }); });
    }).catch(() => { /* Periodic refresh covers reconnects. */ });
    return () => { disposed = true; if (channel) void supabase.removeChannel(channel); };
  }, [qc]);
  return <div className="mx-auto max-w-3xl px-4 py-6 sm:px-5">
    <h1 className="flex items-center gap-2 text-2xl font-semibold"><MessageCircle className="size-6 text-primary" />Comunidade Marvex Invest</h1>
    <p className="mt-1 text-sm text-muted-foreground">Grupo dos clientes · Horário de Brasília</p>
    <CommunityCounts />
    {mensagem && !targetFound && <p role="status" className="mt-3 text-sm text-muted-foreground">O aviso foi marcado como lido, mas esta mensagem não está entre as mensagens recentes ou não está mais disponível.</p>}
    <div role="log" aria-label="Mensagens da comunidade" aria-live="polite" className="mt-5 h-[55dvh] min-h-64 overflow-y-auto border-y py-4">
      {data.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Ainda não há mensagens na comunidade.</p>}
      <ul className="space-y-4">{[...data].reverse().map(message => <li key={message.id} id={`mensagem-${message.id}`} aria-current={message.id === mensagem ? "true" : undefined} className={`flex ${message.mine ? "justify-end" : "justify-start"}`}>
        <div className={`min-w-0 max-w-[90%] rounded-lg border p-3 ${message.id === mensagem ? "ring-2 ring-primary" : ""} ${message.mine ? "border-primary/25 bg-primary/10" : "bg-muted/50"}`}>
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground"><strong className="text-foreground">{message.mine ? "Você" : `Cliente ${message.sender_code}`}</strong><time dateTime={message.sent_at}>{new Date(message.sent_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</time>{admin && <Button variant="ghost" size="icon" className="size-6" aria-label="Ocultar mensagem" title="Ocultar mensagem" disabled={removal.isPending} onClick={() => { if (window.confirm("Ocultar esta mensagem da comunidade?")) removal.mutate(message.id); }}><Trash2 className="size-3.5" /></Button>}</div>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm [overflow-wrap:anywhere]">{message.body}</p>
          {message.receipt_url && <a href={message.receipt_url} target="_blank" rel="noreferrer"><img src={message.receipt_url} alt="Cópia compartilhada do comprovante de saque" className="mt-2 h-auto max-h-96 w-full object-contain" /></a>}
        </div>
      </li>)}</ul><div ref={end} />
    </div>
    <form className="mt-3 flex items-end gap-2" onSubmit={e => { e.preventDefault(); if (body.trim() && !mutation.isPending) mutation.mutate(); }}>
      <label className="min-w-0 flex-1"><span className="sr-only">Mensagem</span><textarea aria-label="Mensagem" placeholder="Sua mensagem" maxLength={1000} value={body} onChange={e => setBody(e.target.value)} className="min-h-20 w-full resize-none rounded-lg border bg-background p-3 text-sm" /></label>
      <Button type="submit" size="icon" className="mb-1 shrink-0" title="Enviar mensagem" aria-label="Enviar mensagem" disabled={!body.trim() || mutation.isPending}><Send /></Button>
    </form>
    {mutation.error && <p role="alert" className="mt-2 text-sm text-destructive">{mutation.error.message}</p>}
    <CommunityReceiptComposer onSent={() => qc.invalidateQueries({ queryKey: ["community-messages"] })} />
  </div>;
}