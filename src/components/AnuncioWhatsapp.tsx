import { MessageCircle, Send } from "lucide-react";
import { Button } from "@/components/ui/button";

export const LINK_GRUPO_WHATSAPP = "https://chat.whatsapp.com/KNhftVjyV5iIPsyFSenbrX?s=cl&p=a&iam=2";
export const LINK_GRUPO_TELEGRAM = "https://t.me/+OKZC5xquKZZjZTIx";

export function AnuncioWhatsapp() {
  return (
    <section className="bg-primary text-primary-foreground">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-5 py-6 text-center sm:flex-row sm:text-left">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary-foreground/15">
          <MessageCircle className="size-7" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-xl font-semibold sm:text-2xl">Grupos oficiais da Marvex Invest</p>
          <p className="text-sm opacity-90">Receba o código do dia, novidades e avisos em primeira mão.</p>
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:shrink-0">
          <Button asChild className="h-11 bg-accent font-semibold text-accent-foreground hover:bg-accent/90"><a href={LINK_GRUPO_WHATSAPP} target="_blank" rel="noopener noreferrer" aria-label="Grupo oficial da Marvex Invest no WhatsApp"><MessageCircle className="size-4" /> WhatsApp</a></Button>
          <Button asChild variant="outline" className="h-11 border-primary-foreground/40 bg-transparent font-semibold text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground"><a href={LINK_GRUPO_TELEGRAM} target="_blank" rel="noopener noreferrer" aria-label="Grupo oficial da Marvex Invest no Telegram"><Send className="size-4" /> Telegram</a></Button>
        </div>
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
        <h2 className="font-display text-3xl font-semibold sm:text-5xl">Grupos oficiais da Marvex Invest</h2>
        <p className="max-w-2xl text-base opacity-90 sm:text-lg">Entre agora e receba o código do dia, novidades dos planos e avisos importantes em primeira mão.</p>
        <div className="grid w-full gap-3 sm:w-auto sm:grid-cols-2">
          <Button asChild size="lg" className="h-auto min-h-12 whitespace-normal bg-accent px-6 py-3 text-base font-semibold text-accent-foreground hover:bg-accent/90"><a href={LINK_GRUPO_WHATSAPP} target="_blank" rel="noopener noreferrer"><MessageCircle className="size-5" /> Entrar no WhatsApp</a></Button>
          <Button asChild variant="outline" size="lg" className="h-auto min-h-12 whitespace-normal border-primary-foreground/40 bg-transparent px-6 py-3 text-base font-semibold text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground"><a href={LINK_GRUPO_TELEGRAM} target="_blank" rel="noopener noreferrer"><Send className="size-5" /> Entrar no Telegram</a></Button>
        </div>
      </div>
    </section>
  );
}
