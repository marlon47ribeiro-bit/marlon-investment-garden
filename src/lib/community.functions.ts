import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export const communityQueryOptions = () => ({ queryKey: ["community-messages"], queryFn: () => listCommunityMessages(), staleTime: 10_000 });
export const listCommunityMessages = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.rpc("list_community_messages");
  if (error) throw new Error(error.message);
  return data;
});
export const sendCommunityMessage = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ body: z.string().trim().min(1).max(1000) }).parse(input))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.rpc("send_community_message", { _body: data.body });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
export const hideCommunityMessage = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.rpc("hide_community_message", { _id: data.id });
    if (error) throw new Error(error.message);
    return { ok: true };
  });