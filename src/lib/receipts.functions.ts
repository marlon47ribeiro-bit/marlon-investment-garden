import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getReceipt = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { withdrawalId: string }) => input)
  .handler(async ({ data, context }) => {
    const { data: receipt, error } = await context.supabase.from("withdrawal_receipts").select("file_path").eq("withdrawal_id", data.withdrawalId).maybeSingle();
    if (error) throw new Error("Não foi possível carregar o comprovante.");
    if (!receipt) return null;
    const { data: signed, error: signedError } = await context.supabase.storage.from("withdrawal-receipts").createSignedUrl(receipt.file_path, 300);
    if (signedError || !signed) throw new Error("Não foi possível abrir o comprovante.");
    return { url: signed.signedUrl };
  });

export const attachReceipt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { withdrawalId: string; path: string }) => input)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("attach_withdrawal_receipt", { _withdrawal_id: data.withdrawalId, _file_path: data.path });
    if (error) throw new Error(error.message);
    return true;
  });