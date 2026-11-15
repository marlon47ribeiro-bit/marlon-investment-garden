import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Link } from '@tanstack/react-router';
import { Bell, Check } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { listCommunityNotifications, readCommunityNotifications } from '@/lib/community-notifications.functions';
import { Button } from '@/components/ui/button';

export function CommunityNotifications() {
  const [userId,setUserId] = useState<string|null>(null);
  const qc = useQueryClient(); const list = useServerFn(listCommunityNotifications); const read = useServerFn(readCommunityNotifications);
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
  useEffect(() => {
    if (!userId) return;
    for(const notice of data) if (!seen.current.has(notice.id)) {
      seen.current.add(notice.id);
      toast('Nova mensagem na comunidade', { description: `Cliente ${notice.sender_code}` });
    }
  },[data,userId]);
  const mutation = useMutation({ mutationFn: () => read(), onSuccess: () => qc.invalidateQueries({queryKey:['community-notifications',userId]}), onError: (e:Error) => toast.error(e.message) });
  if (!userId || !data.length) return null;
  return <aside aria-label="Notificações do chat" className="border-b bg-muted">
    <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3">
      <Link to="/chat" className="flex min-w-0 items-center gap-2 text-sm font-medium"><Bell className="size-4 shrink-0" />Comunidade · {data.length === 100 ? '100+' : data.length} {data.length === 1 ? 'mensagem não lida' : 'mensagens não lidas'}</Link>
      <Button variant="ghost" size="icon" aria-label="Marcar avisos do chat como lidos" title="Marcar como lidos" disabled={mutation.isPending} onClick={() => mutation.mutate()}><Check /></Button>
    </div>
  </aside>;
}