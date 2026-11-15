import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useNavigate } from '@tanstack/react-router';
import { Bell, Check } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { listCommunityNotifications, readCommunityNotification, readCommunityNotifications } from '@/lib/community-notifications.functions';
import { Button } from '@/components/ui/button';

export function CommunityNotifications() {
  const [userId,setUserId] = useState<string|null>(null);
  const qc = useQueryClient(); const list = useServerFn(listCommunityNotifications); const read = useServerFn(readCommunityNotifications); const readOne = useServerFn(readCommunityNotification); const navigate = useNavigate();
  const seen = useRef(new Set<string>());
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event,session) => setUserId(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  },[]);
  const { data = [] } = useQuery({ queryKey: ['community-notifications',userId], queryFn: () => list(), enabled: Boolean(userId), staleTime: 10_000, refetchInterval: 15_000 });
  useEffect(() => { seen.current = new Set(); },[userId]);
  useEffect(() => {
    if (!userId) return;
    let disposed = false;
    const channel = supabase.channel(`community-notices:${userId}`,{ config: { private: true } });
    channel.on('broadcast',{event:'chat-notice'},() => { void qc.invalidateQueries({queryKey:['community-notifications',userId]}); });
    void supabase.realtime.setAuth().then(() => { if (!disposed) channel.subscribe(); }).catch(() => {});
    return () => { disposed = true; void supabase.removeChannel(channel); };
  },[userId,qc]);
  const mutation = useMutation({ mutationFn: () => read(), onSuccess: () => qc.invalidateQueries({queryKey:['community-notifications',userId]}), onError: (e:Error) => toast.error(e.message) });
  const opening = useMutation({ mutationFn: (id: string) => readOne({ data: { id } }), onSuccess: async ({ messageId }) => { await qc.invalidateQueries({queryKey:['community-notifications',userId]}); await navigate({ to: '/chat', search: { mensagem: messageId } }); }, onError: (e:Error) => toast.error(e.message) });
  const open = (id: string) => { if (!opening.isPending) opening.mutate(id); };
  useEffect(() => {
    if (!userId) return;
    for(const notice of data) if (!seen.current.has(notice.id)) {
      seen.current.add(notice.id);
      toast('Nova mensagem na comunidade', { description: `Cliente ${notice.sender_code}`, action: { label: 'Abrir', onClick: () => open(notice.id) } });
    }
  });
  if (!userId || !data.length) return null;
  return <aside aria-label="Notificações do chat" className="border-b bg-muted">
    <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3">
      <div className="min-w-0 flex-1"><p className="flex items-center gap-2 text-sm font-medium"><Bell className="size-4 shrink-0" />Comunidade · {data.length === 100 ? '100+' : data.length} {data.length === 1 ? 'mensagem não lida' : 'mensagens não lidas'}</p>
        <ul className="mt-2 flex gap-2 overflow-x-auto pb-1">{data.slice(0,5).map(notice => <li key={notice.id} className="shrink-0"><Button variant="outline" size="sm" disabled={opening.isPending} aria-label={`Abrir mensagem de Cliente ${notice.sender_code}`} onClick={() => open(notice.id)}>Cliente {notice.sender_code} · {new Date(notice.sent_at).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'})}</Button></li>)}</ul></div>
      <Button variant="ghost" size="icon" aria-label="Marcar avisos do chat como lidos" title="Marcar como lidos" disabled={mutation.isPending} onClick={() => mutation.mutate()}><Check /></Button>
    </div>
  </aside>;
}