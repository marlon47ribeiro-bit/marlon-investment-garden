import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const listarMeusGiros = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("referral_spins").select("id,amount,spun_at,created_at").eq("user_id", context.userId).order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data;
  });

export const girarRoleta = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => {
    if (!/^[0-9a-f-]{36}$/i.test(input.id)) throw new Error("Giro inválido");
    return { id: input.id };
  })
  .handler(async ({ data, context }) => {
    const { data: giro, error } = await context.supabase.rpc("spin_referral_roulette", { _spin_id: data.id });
    if (error) throw new Error(error.message);
    return giro;
  });