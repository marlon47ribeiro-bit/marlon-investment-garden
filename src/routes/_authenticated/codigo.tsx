import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Gift, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { codigoPublicado, listarMeusPremiosCodigo, resgatarCodigo, restantesCodigo } from "@/lib/codigo.functions";
import { formatBRL } from "@/lib/planos";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/codigo")({
  head: () => ({
    meta: [
      { title: "Código do dia — Marvex Invest" },
      { name: "description", content: "Digite o código do dia e ganhe um bônus aleatório para saque." },
      { property: "og:title", content: "Código do dia — Marvex Invest" },
      { property: "og:description", content: "Use o código diário e ganhe de R$ 0,50 a R$ 1,50." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Codigo,
});

function Codigo() {
  const qc = useQueryClient();
  const listar = useServerFn(listarMeusPremiosCodigo);
  const resgatar = useServerFn(resgatarCodigo);
  const getCode = useServerFn(codigoPublicado);
  const { data: premios = [] } = useQuery({ queryKey: ["premios-codigo"], queryFn: () => listar() });
  const { data: codigoPublicadoHoje } = useQuery({ queryKey: ["codigo-publicado"], queryFn: () => getCode(), refetchInterval: 60_000 });
  const restFn = useServerFn(restantesCodigo);
  const { data: restantes } = useQuery({ queryKey: ["codigo-restantes"], queryFn: () => restFn(), refetchInterval: 30_000 });
  const [codigo, setCodigo] = useState("");
  const [ganho, setGanho] = useState<number | null>(null);
  const m = useMutation({
    mutationFn: () => resgatar({ data: { codigo } }),
    onSuccess: (row) => {
      setGanho(Number(row?.amount ?? 0));
      setCodigo("");
      toast.success("Bônus creditado no seu saldo de saque!");
      qc.invalidateQueries({ queryKey: ["premios-codigo"] });
      qc.invalidateQueries({ queryKey: ["codigo-restantes"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  useEffect(() => {
    if (codigoPublicadoHoje?.code) setCodigo(codigoPublicadoHoje.code);
  }, [codigoPublicadoHoje?.code]);

  return (
    <main className="mx-auto max-w-xl px-5 py-10">
      <div className="rounded-3xl border bg-card p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary"><Gift className="size-5" /></span>
          <div>
            <h1 className="font-display text-2xl font-semibold">Código do dia</h1>
            <p className="text-sm text-muted-foreground">Um código novo todo dia. Ganhe de R$ 0,50 a R$ 1,50.</p>
          </div>
        </div>
        {codigoPublicadoHoje?.code ? (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-primary/10 p-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Código publicado hoje</p>
              <p className="font-mono text-2xl font-bold tracking-widest" aria-label="Código publicado do dia">{codigoPublicadoHoje.code}</p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => { void navigator.clipboard.writeText(codigoPublicadoHoje.code); toast.success("Código copiado"); }}>
              <Copy className="size-4" /> Copiar código
            </Button>
          </div>
        ) : (
          <p className="mt-5 rounded-xl bg-muted p-3 text-sm text-muted-foreground">O administrador ainda não publicou o código de hoje.</p>
        )}
        {restantes === 0 && (
          <p className="mt-5 text-sm font-medium text-destructive">Código esgotado. Volte amanhã.</p>
        )}
        <form className="mt-4 flex flex-col gap-3 sm:flex-row" onSubmit={(e) => { e.preventDefault(); if (codigo.trim()) m.mutate(); }}>
          <input value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} maxLength={32} placeholder="Digite o código"
            className="min-w-0 flex-1 rounded-xl border bg-background px-4 py-3 font-mono tracking-widest uppercase" aria-label="Código do dia" />
          <Button type="submit" disabled={m.isPending || !codigo.trim() || restantes === 0}>{m.isPending ? "Verificando..." : "Resgatar"}</Button>
        </form>
        {ganho !== null && (
          <div className="mt-5 rounded-2xl bg-primary/10 p-4 text-center">
            <p className="text-sm text-muted-foreground">Você ganhou</p>
            <p className="font-display text-3xl font-semibold text-primary">{formatBRL(ganho)}</p>
          </div>
        )}
        <p className="mt-4 text-xs text-muted-foreground">O valor entra no seu saldo de saque, junto com o bônus do check-in. Um resgate por dia.</p>
      </div>
      {premios.length > 0 && (
        <section className="mt-8">
          <h2 className="font-display text-lg font-semibold">Seus prêmios</h2>
          <ul className="mt-3 divide-y rounded-2xl border bg-card">
            {premios.map((p) => (
              <li key={p.id} className="flex justify-between px-4 py-3 text-sm">
                <span>{new Date(p.code_date + "T12:00:00").toLocaleDateString("pt-BR")}</span>
                <span className="font-medium">{formatBRL(Number(p.amount))}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
