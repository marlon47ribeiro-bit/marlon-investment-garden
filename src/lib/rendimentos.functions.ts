import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { validarRendimento } from "@/lib/rendimentos";
import { validarCorrecao, valorCorrigido } from "@/lib/earning-corrections";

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
    const { data: ajustes, error: adjustmentError } = await context.supabase.from("earning_adjustments").select("*").eq("user_id", context.userId).order("created_at");
    if (adjustmentError) throw new Error(adjustmentError.message);
    return data.map(r => ({ ...r, original_amount: r.amount, amount: valorCorrigido(r.amount, ajustes.filter(a => a.earning_id === r.id)), adjustments: ajustes.filter(a => a.earning_id === r.id) }));
  });

export const listarRendimentosAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: admin, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError || !admin) throw new Error("Acesso negado.");
    const { data, error } = await context.supabase.from("investment_earnings").select("*").order("earning_date", { ascending: false });
    if (error) throw new Error(error.message);
    const { data: ajustes, error: adjustmentError } = await context.supabase.from("earning_adjustments").select("*").order("created_at");
    if (adjustmentError) throw new Error(adjustmentError.message);
    return data.map(r => ({ ...r, original_amount: r.amount, amount: valorCorrigido(r.amount, ajustes.filter(a => a.earning_id === r.id)), adjustments: ajustes.filter(a => a.earning_id === r.id) }));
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

export const corrigirRendimento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { earningId: string; amount: number; expectedAmount: number; reason: string; requestId: string }) => {
    const erro = validarCorrecao(input.amount, input.reason);
    if (erro) throw new Error(erro);
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuid.test(input.earningId) || !uuid.test(input.requestId) || !Number.isFinite(input.expectedAmount)) throw new Error("Correção inválida.");
    return input;
  })
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.rpc("correct_daily_earning", { _earning_id: data.earningId, _corrected_amount: data.amount, _expected_amount: data.expectedAmount, _reason: data.reason, _request_id: data.requestId });
    if (error) throw new Error(error.message);
    return row;
  });