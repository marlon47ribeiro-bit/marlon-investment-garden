import { formatBRL } from "@/lib/planos";
import { dataPagamento, horarioPagamento } from "@/lib/withdrawal-banner";

type Earning = {
  id: string;
  earning_date: string;
  original_amount: number | string;
  adjustments: Array<{ id: string; amount: number | string; previous_amount: number | string; corrected_amount: number | string; reason: string; created_at: string }>;
};

export function WalletEarnings({ earnings }: { earnings: Earning[] }) {
  if (earnings.length === 0) return null;
  const adjustments = earnings.flatMap(r => r.adjustments.map(a => ({ ...a, earning_date: r.earning_date })))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  return <div className="col-span-2 min-w-0 border-t pt-3">
    <h3 className="text-sm font-semibold">Lançamentos originais</h3>
    <ul className="mt-2 space-y-2">{earnings.map(r => <li key={r.id} className="flex flex-wrap justify-between gap-2 text-xs">
      <time dateTime={r.earning_date} className="text-muted-foreground">{dataPagamento(`${r.earning_date}T12:00:00-03:00`)}</time>
      <span className="whitespace-nowrap font-medium">{formatBRL(Number(r.original_amount))}</span>
    </li>)}</ul>
    <h3 className="mt-4 text-sm font-semibold">Ajustes de rendimentos</h3>
    {adjustments.length === 0 ? <p className="mt-2 text-xs text-muted-foreground">Nenhuma correção registrada.</p> : <ul className="mt-2 divide-y">{adjustments.map(a => <li key={a.id} className="min-w-0 space-y-1 py-3 text-xs">
      <div className="flex flex-wrap justify-between gap-2"><time dateTime={a.created_at} className="text-muted-foreground">{dataPagamento(a.created_at)} às {horarioPagamento(a.created_at)} · Brasília</time><strong className={`whitespace-nowrap ${Number(a.amount) < 0 ? "text-destructive" : "text-success"}`}>{Number(a.amount) > 0 ? "+" : ""}{formatBRL(Number(a.amount))}</strong></div>
      <p className="text-muted-foreground">Rendimento de {dataPagamento(`${a.earning_date}T12:00:00-03:00`)}: {formatBRL(Number(a.previous_amount))} → {formatBRL(Number(a.corrected_amount))}</p>
      <p className="break-words"><span className="font-medium">Motivo: </span>{a.reason}</p>
    </li>)}</ul>}
  </div>;
}