import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Copy, Gift } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { codigoPublicado, listarMeusPremiosCodigo, resgatarCodigo, restantesCodigo } from "@/lib/codigo.functions";
import { formatBRL } from "@/lib/planos";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/codigo")({
  head: () => ({ meta: [{ title: "Código do dia — Natal Feliz" }] }),
  component: Codigo,
});

function braziliaNow() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? 0);
  return hour * 60 + minute;
}

function Codigo() {
  const qc = useQueryClient();
  const listar = useServerFn(listarMeusPremiosCodigo);
  const resgatar = useServerFn(resgatarCodigo);
  const getCode = useServerFn(codigoPublicado);
  const restFn = useServerFn(restantesCodigo);
  const { data: premios = [] } = useQuery({ queryKey: ["premios-codigo"], queryFn: () => listar() });
  const { data: publicado } = useQuery({ queryKey: ["codigo-publicado"], queryFn: () => getCode(), refetchInterval: 30_000 });
  const { data: restantes } = useQuery({ queryKey: ["codigo-restantes"], queryFn: () => restFn(), refetchInterval: 30_000 });
  const [codigo, setCodigo] = useState("");
  const [ganho, setGanho] = useState<number | null>(null);
  const [agoraBrasilia, setAgoraBrasilia] = useState(() => braziliaNow());

  useEffect(() => {
    const timer = window.setInterval(() => setAgoraBrasilia(braziliaNow()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const disponivel = agoraBrasilia >= 10 * 60;

  useEffect(() => {
    if (disponivel && publicado?.code) setCodigo(publicado.code);
    if (!disponivel) setCodigo("");
  }, [disponivel, publicado?.code]);

  const mutation = useMutation({
    mutationFn: () => resgatar({ data: { codigo } }),
    onSuccess: (row) => {
      setGanho(Number(row?.amount ?? 0));
      setCodigo("");
      toast.success("Bônus creditado no seu saldo de saque!");
      void qc.invalidateQueries({ queryKey: ["premios-codigo"] });
      void qc.invalidateQueries({ queryKey: ["codigo-restantes"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <main className="mx-auto max-w-xl px-5 py-10">
      <div className="rounded-3xl border bg-card p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary"><Gift className="size-5" /></span>
          <div><h1 className="font-display text-2xl font-semibold">Código do dia</h1><p className="text-sm text-muted-foreground">Ganhe de R$ 0,50 a R$ 1,50 por resgate diário.</p></div>
        </div>

        {!disponivel ? (
          <p className="mt-5 rounded-xl bg-amber-500/10 p-3 text-sm font-medium text-amber-700">O código será disponibilizado a partir das 10:00 (horário de Brasília).</p>
        ) : publicado?.code ? (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-primary/10 p-4">
            <div><p className="text-xs font-medium text-muted-foreground">Código de hoje</p><p className="font-mono text-2xl font-bold tracking-widest">{publicado.code}</p></div>
            <Button type="button" variant="outline" size="sm" onClick={() => { void navigator.clipboard.writeText(publicado.code); toast.success("Código copiado"); }}><Copy className="size-4" /> Copiar</Button>
          </div>
        ) : (
          <p className="mt-5 rounded-xl bg-muted p-3 text-sm text-muted-foreground">O código de hoje será disponibilizado automaticamente às 10:00.</p>
        )}

        {disponivel && restantes === 0 && <p className="mt-5 text-sm font-medium text-destructive">Código esgotado. Volte amanhã.</p>}

        <form className="mt-4 flex flex-col gap-3 sm:flex-row" onSubmit={(event) => { event.preventDefault(); if (disponivel && codigo.trim()) mutation.mutate(); }}>
          <input value={codigo} onChange={(event) => setCodigo(event.target.value.toUpperCase())} maxLength={32} placeholder={disponivel ? "Digite o código" : "Disponível às 10:00"} disabled={!disponivel} className="min-w-0 flex-1 rounded-xl border bg-background px-4 py-3 font-mono tracking-widest uppercase disabled:cursor-not-allowed disabled:opacity-60" aria-label="Código do dia" />
          <Button type="submit" disabled={!disponivel || mutation.isPending || !codigo.trim() || restantes === 0 || !publicado?.code}>{mutation.isPending ? "Verificando..." : "Resgatar"}</Button>
        </form>

        {ganho !== null && <div className="mt-5 rounded-2xl bg-primary/10 p-4 text-center"><p className="text-sm text-muted-foreground">Você ganhou</p><p class="font-display text-3xl font-semibold text-primary">{formatBRL(ganho)}</p></div>}
      </div>

      {premios.length > 0 && (
        <section className="mt-8"><h2 className="font-display text-lg font-semibold">Seus prêmios</h2><ul className="mt-3 divide-y rounded-2xl border bg-card">
          {premios.map((premio) => <li key={premio.id} className="flex justify-between px-4 py-3 text-sm"><span>{new Date(premio.code_date + "T12:00:00").toLocaleDateString("pt-BR")}</span><span className="font-medium">{formatBRL(Number(premio.amount))}</span></li>)}
        </ul></section>
      )}
    </main>
  );
}
