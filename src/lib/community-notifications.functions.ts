import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
export const listCommunityNotifications = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.rpc('list_community_notifications');
  if (error) throw new Error('Não foi possível consultar os avisos do chat.');
  return data;
});
export const readCommunityNotifications = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { error } = await context.supabase.rpc('read_community_notifications');
  if (error) throw new Error('Não foi possível marcar os avisos como lidos.');
  return { ok: true };
});