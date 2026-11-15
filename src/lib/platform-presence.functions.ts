import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export const touchPlatformPresence = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { error } = await context.supabase.rpc('touch_platform_presence');
  if (error) throw new Error('Não foi possível atualizar sua presença.');
  return { ok: true };
});
export const getCommunityCounts = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.rpc('community_member_counts');
  if (error) throw new Error('Não foi possível consultar os participantes.');
  return data[0] ?? { members: 0, online: 0 };
});