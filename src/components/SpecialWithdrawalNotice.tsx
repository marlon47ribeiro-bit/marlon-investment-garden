import { Clock3 } from "lucide-react";
import { avisoHorarioEspecialVisivel } from "@/lib/saques";

export function SpecialWithdrawalNotice({ now }: { now: Date }) {
  if (!avisoHorarioEspecialVisivel(now)) return null;
  return <aside aria-label="Horário especial de saques" className="mt-6 flex gap-3 border-l-4 border-gold bg-accent p-4 text-accent-foreground">
    <Clock3 className="mt-0.5 size-5 shrink-0" />
    <div className="min-w-0">
      <p className="text-lg font-semibold">Hoje, 15/11: prazo até às 11:30 de Brasília</p>
      <p className="mt-2 text-sm">Envie sua solicitação antes das 11:30. A janela especial começa às 08:30 e encerra exatamente às 11:30.</p>
      <p className="mt-4 text-sm font-semibold">Condições para solicitar</p>
      <ul className="mt-2 list-disc space-y-2 pl-4 text-sm">
        <li>Ter um plano pago ativo e não cancelado, comprado e com pagamento confirmado ontem, 14/11, no horário de Brasília. As duas datas devem ser do mesmo plano.</li>
        <li>Ter saldo disponível suficiente para o valor solicitado. O saque mínimo é R$ 10,00, com taxa de 10% descontada do valor solicitado.</li>
        <li>Informar uma chave Pix válida para receber.</li>
        <li>O plano grátis não libera saques. Valores ainda bloqueados pelo ciclo do plano não ficam disponíveis por causa deste horário especial.</li>
      </ul>
      <p className="mt-4 text-sm">Este é o prazo para solicitar, não uma garantia de pagamento até esse horário. Depois de hoje, volta o horário normal: segunda a sexta, das 10:00 até antes das 17:00 de Brasília.</p>
    </div>
  </aside>;
}