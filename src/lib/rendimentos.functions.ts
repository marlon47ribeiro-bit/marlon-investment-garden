import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { validarRendimento } from "@/lib/rendimentos";

export const ativarPlanoGratis = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("activate_free_plan");
    if (error) throw new Error(error.message);
    return data;
  });

export const listarMeusRendimentos = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("investment_earnings").select("*").eq("user_id", context.userId).order("earning_date", { ascending: false });
    if (error) throw new Error(error.message);
    return data;
  });

export const listarRendimentosAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: admin, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError || !admin) throw new Error("Acesso negado.");
    const { data, error } = await context.supabase.from("investment_earnings").select("*").order("earning_date", { ascending: false });
    if (error) throw new Error(error.message);
    return data;
  });

export const lancarRendimento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { investmentId: string; amount: number; date: string }) => {
    const erro = validarRendimento(input.amount);
    if (erro) throw new Error(erro);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) throw new Error("Informe uma data válida.");
    return input;
  })
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.rpc("credit_daily_earning", { _investment_id: data.investmentId, _amount: data.amount, _date: data.date });
    if (error) throw new Error(error.message);
    return row;
  });