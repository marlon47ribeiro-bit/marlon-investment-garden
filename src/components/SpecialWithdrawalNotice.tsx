import { Clock3 } from "lucide-react";
import { avisoHorarioEspecialVisivel } from "@/lib/saques";

export function SpecialWithdrawalNotice({ now }: { now: Date }) {
  if (!avisoHorarioEspecialVisivel(now)) return null;
  return <aside aria-label="Horário especial de saques" className="mt-6 flex gap-3 border-l-4 border-gold bg-accent p-4 text-accent-foreground">
    <Clock3 className="mt-0.5 size-5 shrink-0" />
    <div className="min-w-0"><p className="font-semibold">Saques especiais para quem ajudou no caixa da plataforma</p><p className="mt-1 text-sm">Em 15/11, das 8h30 às 11h30 de Brasília. Somente para quem comprou um plano pago e teve o pagamento confirmado em 14/11. Solicitações encerram às 11h30. Depois, volta o horário normal: segunda a sexta, das 10h às 17h.</p></div>
  </aside>;
}