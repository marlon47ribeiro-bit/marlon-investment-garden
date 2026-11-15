import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
export const listCommunityNotifications = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.rpc('list_community_notification_targets');
  if (error) throw new Error('Não foi possível consultar os avisos do chat.');
  return data;
});
export const readCommunityNotification = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => {
    if (!/^[0-9a-f-]{36}$/i.test(input?.id ?? '')) throw new Error('Aviso inválido.');
    return { id: input.id };
  })
  .handler(async ({ data, context }) => {
    const { data: messageId, error } = await context.supabase.rpc('read_community_notification', { _notification_id: data.id });
    if (error || !messageId) throw new Error('Não foi possível abrir este aviso.');
    return { messageId };
  });
export const readCommunityNotifications = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { error } = await context.supabase.rpc('read_community_notifications');
  if (error) throw new Error('Não foi possível marcar os avisos como lidos.');
  return { ok: true };
});
