import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const meuSaldoSaque = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("my_withdrawal_balance");
    if (error) throw new Error(error.message);
    return Number(data);
  });

async function exigirAdmin(context: { supabase: { rpc: Function }; userId: string }) {
  const { data: ok } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!ok) throw new Error("Acesso negado");
}

export const solicitarSaque = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { amount: number; pixKey: string }) => input)
  .handler(async ({ data, context }) => {
    const { data: saque, error } = await context.supabase.rpc("request_withdrawal", {
      _amount: data.amount,
      _pix_key: data.pixKey,
    });
    if (error) throw new Error(error.message);
    return saque;
  });

export const resgatarInvestimento = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { investmentId: string; pixKey: string }) => input)
  .handler(async ({ data, context }) => {
    const { data: saque, error } = await context.supabase.rpc("request_investment_redemption", {
      _investment_id: data.investmentId,
      _pix_key: data.pixKey,
    });
    if (error) throw new Error(error.message);
    return saque;
  });

export const saquesPausados = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("withdrawals_paused");
    if (error) throw new Error(error.message);
    return Boolean(data);
  });

export const definirSaquesPausados = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { pausado: boolean }) => input)
  .handler(async ({ data, context }) => {
    await exigirAdmin(context);
    const { data: pausado, error } = await context.supabase.rpc("set_withdrawals_paused", { _paused: data.pausado });
    if (error) throw new Error(error.message);
    return Boolean(pausado);
  });

export const listarMeusSaques = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("withdrawals")
      .select("*")
      .eq("user_id", context.userId)
      .order("requested_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return data;
  });

export const listarTodosSaques = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await exigirAdmin(context);
    const { data, error } = await context.supabase
      .from("withdrawals")
      .select("*")
      .order("requested_at", { ascending: false })
      .limit(500);
    if (error) throw new Error(error.message);
    return data;
  });

export const atualizarSaque = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; status: "pago" | "recusado"; motivo?: string }) => {
    const motivo = input.motivo?.trim() ?? "";
    if (motivo.length > 300) throw new Error("O motivo deve ter no máximo 300 caracteres.");
    return { id: input.id, status: input.status, motivo };
  })
  .handler(async ({ data, context }) => {
    await exigirAdmin(context);
    const { data: saque, error } = await context.supabase
      .from("withdrawals")
      .update({
        status: data.status,
        processed_at: new Date().toISOString(),
        rejection_reason: data.status === "recusado" && data.motivo ? data.motivo : null,
        user_seen_at: null,
      })
      .eq("id", data.id)
      .eq("status", "pendente")
      .select()
      .single();
    if (error) throw new Error(error.message);
    return saque;
  });

export const contarNotificacoesSaque = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { count, error } = await context.supabase
      .from("withdrawals")
      .select("id", { count: "exact", head: true })
      .eq("user_id", context.userId)
      .neq("status", "pendente")
      .is("user_seen_at", null);
    if (error) throw new Error(error.message);
    return count ?? 0;
  });

export const marcarNotificacoesSaqueVistas = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase.rpc("mark_withdrawals_seen");
    if (error) throw new Error(error.message);
    return true;
  });
