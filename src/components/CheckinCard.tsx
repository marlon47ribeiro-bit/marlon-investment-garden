import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { formatBRL } from "@/lib/planos";
import { CHECKIN_MAX, CHECKIN_MIN, formatarEspera, proximoCheckin } from "@/lib/checkin";
import { fazerCheckin, listarMeusCheckins } from "@/lib/checkin.functions";
import { calcularSaldoDisponivel } from "@/lib/saques";
import { listarMeusSaques } from "@/lib/saques.functions";

export function CheckinCard() {
  const qc = useQueryClient();
  const listar = useServerFn(listarMeusCheckins);
  const listarSaques = useServerFn(listarMeusSaques);
  const checkin = useServerFn(fazerCheckin);
  const { data: lista = [] } = useQuery({ queryKey: ["checkins"], queryFn: () => listar() });
  const { data: saques = [] } = useQuery({ queryKey: ["meus-saques"], queryFn: () => listarSaques() });
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  const mut = useMutation({
    mutationFn: () => checkin(),
    onSuccess: (r) => {
      toast.success(`Check-in feito! ${formatBRL(Number(r?.amount ?? 0))} entraram na sua carteira de saques.`);
      qc.invalidateQueries({ queryKey: ["checkins"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const libera = proximoCheckin(lista[0]?.created_at, agora);
  const saldo = calcularSaldoDisponivel(lista, saques);
  const totalNaCarteira = lista.filter((c) => !c.paid).reduce((s, c) => s + Number(c.amount), 0);

  return (
    <div className="rounded-2xl border bg-card p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold">Check-in diário</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            A cada 24 horas, ganhe um bônus de {formatBRL(CHECKIN_MIN)} a {formatBRL(CHECKIN_MAX)}. O valor entra automaticamente na sua carteira de saques.
          </p>
        </div>
        <button
          onClick={() => mut.mutate()}
          disabled={!!libera || mut.isPending}
          className="rounded-full bg-primary px-6 py-3 font-medium text-primary-foreground disabled:opacity-60"
        >
          {mut.isPending ? "Fazendo check-in..." : libera ? `Volte em ${formatarEspera(libera.getTime() - agora.getTime())}` : "Fazer check-in"}
        </button>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-muted p-4"><p className="text-xs text-muted-foreground">Saldo disponível</p><p className="font-display text-2xl text-primary">{formatBRL(saldo)}</p></div>
        <div className="rounded-xl bg-muted p-4"><p className="text-xs text-muted-foreground">Bônus acumulados</p><p className="font-display text-2xl">{formatBRL(totalNaCarteira)}</p></div>
        <div className="rounded-xl bg-muted p-4"><p className="text-xs text-muted-foreground">Check-ins feitos</p><p className="font-display text-2xl">{lista.length}</p></div>
      </div>
      <Link to="/saques" className="mt-5 inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-medium text-primary transition hover:bg-muted">
        Ir para a carteira de saques <ArrowRight className="size-4" />
      </Link>
      {lista.length > 0 && (
        <ul className="mt-4 divide-y text-sm">
          {lista.slice(0, 5).map((c) => (
            <li key={c.id} className="flex flex-wrap justify-between gap-2 py-2">
              <span className="text-muted-foreground">{new Date(c.created_at).toLocaleString("pt-BR")}</span>
              <span>{formatBRL(Number(c.amount))} · <span className={c.paid ? "text-success" : "text-muted-foreground"}>{c.paid ? "Pago antes da carteira" : "Na carteira"}</span></span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
