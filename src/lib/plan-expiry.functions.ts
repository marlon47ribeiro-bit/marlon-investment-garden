import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const listPlanExpiryNotices = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("my_plan_expiry_notices");
    if (error) throw new Error(error.message);
    return data;
  });

export const markPlanExpiryRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { investmentId: string }) => data)
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.rpc("mark_plan_expiry_read", { _investment_id: data.investmentId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });