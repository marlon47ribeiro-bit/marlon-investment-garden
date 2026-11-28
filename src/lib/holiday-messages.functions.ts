import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const mensagensSchema = z.object({
  natal: z.string().trim().min(1, "Escreva a mensagem de Natal.").max(1000, "A mensagem de Natal deve ter no máximo 1.000 caracteres."),
  anoNovo: z.string().trim().min(1, "Escreva a mensagem de Ano Novo.").max(1000, "A mensagem de Ano Novo deve ter no máximo 1.000 caracteres."),
  natalAtivo: z.boolean(),
  anoNovoAtivo: z.boolean(),
});

export type HolidayMessages = {
  natal: string;
  anoNovo: string;
  natalAtivo: boolean;
  anoNovoAtivo: boolean;
};

export const listarMensagensFestivasAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await (context.supabase as any).rpc("holiday_messages_admin");
    if (error) throw new Error(error.message);
    return data as HolidayMessages;
  });

export const salvarMensagensFestivas = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => mensagensSchema.parse(input))
  .handler(async ({ context, data }) => {
    const { data: saved, error } = await (context.supabase as any).rpc("set_holiday_messages", {
      _christmas_message: data.natal,
      _new_year_message: data.anoNovo,
      _christmas_enabled: data.natalAtivo,
      _new_year_enabled: data.anoNovoAtivo,
    });
    if (error) throw new Error(error.message);
    return saved as HolidayMessages;
  });
