import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const meuPerfil = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("profiles").select("*").eq("user_id", context.userId).maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  });

export const aplicarIndicacao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { code: string }) => ({ code: String(input.code).slice(0, 20) }))
  .handler(async ({ data, context }) => {
    const { data: ok } = await context.supabase.rpc("set_referrer", { _code: data.code });
    return Boolean(ok);
  });

export const listarUsuarios = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: ok } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!ok) throw new Error("Acesso negado");
    const { data, error } = await context.supabase.from("profiles").select("*").order("created_at", { ascending: false }).limit(1000);
    if (error) throw new Error(error.message);
    return data;
  });

export const listarSaldosAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("admin_customer_balances");
    if (error) throw new Error("Não foi possível carregar os saldos.");
    return data;
  });

export const listarIndicacoesAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: admin, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError || !admin) throw new Error("Acesso negado.");
    const { data, error } = await context.supabase.from("referral_spins").select("*").order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data;
  });

export const minhasIndicacoes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("my_referral_stats");
    if (error) throw new Error(error.message);
    const r = Array.isArray(data) ? data[0] : data;
    return { cadastrados: Number(r?.cadastrados ?? 0), ativados: Number(r?.ativados ?? 0) };
  });
