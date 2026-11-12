import { MessageCircle } from "lucide-react";

export const LINK_GRUPO_WHATSAPP = "https://chat.whatsapp.com/BSJBur6AKQi3Lr43270kbs?s=cl&p=a&iam=2";

export function AnuncioWhatsapp() {
  return (
    <section className="bg-primary text-primary-foreground">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-5 py-6 text-center sm:flex-row sm:text-left">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary-foreground/15">
          <MessageCircle className="size-7" />
        </span>
        <div className="flex-1">
          <p className="font-display text-xl font-semibold sm:text-2xl">Entre no grupo da Marvex Invest no WhatsApp</p>
          <p className="text-sm opacity-90">Receba o código do dia, novidades e avisos em primeira mão.</p>
        </div>
        <a href={LINK_GRUPO_WHATSAPP} target="_blank" rel="noopener noreferrer"
          className="w-full rounded-xl bg-accent px-6 py-3 text-center font-semibold text-accent-foreground shadow-sm transition hover:opacity-90 sm:w-auto">
          Entrar no grupo
        </a>
      </div>
    </section>
  );
}
