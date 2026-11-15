import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const reason = z.string().trim().min(3, "Informe o motivo (mínimo 3 caracteres).").max(300);

export const listAccountActions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: admin, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError || !admin) throw new Error("Acesso negado.");
    const [bans, actions] = await Promise.all([
      context.supabase.from("account_bans").select("*"),
      context.supabase.from("admin_account_actions").select("*").order("created_at", { ascending: false }),
    ]);
    if (bans.error || actions.error) throw new Error("Não foi possível carregar os bloqueios e o histórico.");
    return { bans: bans.data, actions: actions.data };
  });

export const setAccountBan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ userId: z.string().uuid(), banned: z.boolean(), reason }).parse(input))
  .handler(async ({ context, data }) => {
    const { data: admin, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (error || !admin) throw new Error("Acesso negado.");
    if (data.userId === context.userId) throw new Error("Não é permitido banir sua própria conta.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: targetAdmin, error: targetError } = await supabaseAdmin.rpc("has_role", { _user_id: data.userId, _role: "admin" });
    if (targetError || targetAdmin) throw new Error("Contas administrativas estão protegidas.");
    // Block existing JWTs before changing Auth. Unblocking Auth first is safe:
    // the database ban still denies existing and newly issued sessions.
    const record = (banned: boolean, why: string) => supabaseAdmin.rpc("record_account_ban", { _user_id: data.userId, _banned: banned, _reason: why, _actor: context.userId });
    if (data.banned) {
      const result = await record(true, data.reason);
      if (result.error) throw new Error("Não foi possível bloquear a conta.");
    }
    const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(data.userId, { ban_duration: data.banned ? "876000h" : "none" });
    if (authError) throw new Error(data.banned ? "As operações foram bloqueadas, mas o bloqueio de entrada falhou. Tente banir novamente." : "Não foi possível liberar a entrada. A conta continua bloqueada.");
    if (!data.banned) {
      const result = await record(false, data.reason);
      if (result.error) throw new Error("A conta continua bloqueada para operações. Tente liberar novamente.");
    }
    return { ok: true };
  });

export const cancelPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ investmentId: z.string().uuid(), reason }).parse(input))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.rpc("cancel_customer_plan", { _investment_id: data.investmentId, _reason: data.reason });
    if (error) throw new Error(error.message);
    return { ok: true };
  });