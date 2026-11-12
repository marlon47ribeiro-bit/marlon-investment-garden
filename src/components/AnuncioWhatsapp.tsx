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

export function AnuncioWhatsappGrande() {
  return (
    <section className="mx-auto max-w-6xl px-5 pt-16">
      <div className="flex flex-col items-center gap-6 rounded-3xl bg-primary px-6 py-12 text-center text-primary-foreground shadow-lg sm:px-12 sm:py-16">
        <span className="flex size-20 items-center justify-center rounded-full bg-primary-foreground/15">
          <MessageCircle className="size-10" />
        </span>
        <h2 className="font-display text-3xl font-semibold sm:text-5xl">Grupo oficial da Marvex Invest no WhatsApp</h2>
        <p className="max-w-2xl text-base opacity-90 sm:text-lg">Entre agora e receba o código do dia, novidades dos planos e avisos importantes em primeira mão.</p>
        <a href={LINK_GRUPO_WHATSAPP} target="_blank" rel="noopener noreferrer"
          className="w-full rounded-2xl bg-accent px-10 py-4 text-lg font-semibold text-accent-foreground shadow-md transition hover:opacity-90 sm:w-auto">
          Entrar no grupo do WhatsApp
        </a>
      </div>
    </section>
  );
}
