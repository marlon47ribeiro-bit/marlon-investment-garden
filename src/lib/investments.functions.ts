import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { validarAplicacao } from "@/lib/planos";

export const createInvestment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { planId: string; amount: number }) => input)
  .handler(async ({ data, context }) => {
    const amount = Math.round(Number(data.amount) * 100) / 100;
    const erro = validarAplicacao(data.planId, amount);
    if (erro) throw new Error(erro);
    if (data.planId === "gratis-3") throw new Error("Use a ativação do plano grátis.");
    const email = (context.claims as { email?: string })?.email ?? null;
    const { data: row, error } = await context.supabase
      .from("investments")
      .insert({ user_id: context.userId, user_email: email, plan_id: data.planId, amount, status: "pendente" })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const listMyInvestments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("investments")
      .select("*")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data;
  });

export const isAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    return Boolean(data);
  });

export const listAllInvestments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: ok } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!ok) throw new Error("Acesso negado");
    const { data, error } = await context.supabase
      .from("investments")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data;
  });

export const setInvestmentStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; status: "ativo" | "recusado" }) => {
    if (input.status !== "ativo" && input.status !== "recusado") throw new Error("Status inválido");
    return input;
  })
  .handler(async ({ data, context }) => {
    const { data: ok } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!ok) throw new Error("Acesso negado");
    const { error } = await context.supabase
      .from("investments")
      .update({ status: data.status, confirmed_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("status", "pendente")
      .is("cancelled_at", null)
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { ok: true };
  });
