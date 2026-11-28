import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type CodigoDoDia = {
  code: string;
  code_date: string;
  created_at: string;
  published_at: string | null;
};

export const resgatarCodigo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { codigo: string }) => ({ codigo: String(input.codigo ?? "").slice(0, 32) }))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.rpc("redeem_daily_code", { _code: data.codigo });
    if (error) throw new Error(error.message);
    return row;
  });

export const listarMeusPremiosCodigo = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("code_rewards").select("*").eq("user_id", context.userId)
      .order("code_date", { ascending: false }).limit(60);
    if (error) throw new Error(error.message);
    return data;
  });

export const codigoDoDiaAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("admin_daily_code");
    if (error) throw new Error(error.message);
    return data as CodigoDoDia;
  });

export const publicarCodigoDoDia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("publish_daily_code");
    if (error) throw new Error(error.message);
    if (!data) throw new Error("Não foi possível publicar o código do dia.");
    return data as CodigoDoDia;
  });

export const codigoPublicado = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("published_daily_code");
    if (error) throw new Error(error.message);
    return data as CodigoDoDia | null;
  });

export const restantesCodigo = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("daily_code_remaining");
    if (error) throw new Error(error.message);
    return Number(data ?? 0);
  });
