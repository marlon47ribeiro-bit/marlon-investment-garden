import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { aplicarIndicacao, meuPerfil, minhasIndicacoes } from "@/lib/perfis.functions";

export const linkIndicacao = (code: string) =>
  `${typeof window !== "undefined" ? window.location.origin : ""}/auth?modo=cadastro&ref=${code}`;

export function IndicacaoCard() {
  const buscar = useServerFn(meuPerfil);
  const aplicar = useServerFn(aplicarIndicacao);
  const { data: perfil } = useQuery({ queryKey: ["meuPerfil"], queryFn: () => buscar() });
  const statsFn = useServerFn(minhasIndicacoes);
  const { data: stats } = useQuery({ queryKey: ["minhasIndicacoes"], queryFn: () => statsFn() });

  useEffect(() => {
    const ref = localStorage.getItem("ref_indicacao");
    if (ref) { localStorage.removeItem("ref_indicacao"); aplicar({ data: { code: ref } }).catch(() => {}); }
  }, [aplicar]);

  if (!perfil) return null;
  const link = linkIndicacao(perfil.code);
  return (
    <div className="rounded-2xl border bg-card p-5">
      <p className="text-sm text-muted-foreground">Seu ID</p>
      <p className="font-display text-2xl text-primary">{perfil.code}</p>
      <p className="mt-3 text-sm text-muted-foreground">Seu link de indicação</p>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <code className="min-w-0 flex-1 break-all rounded-lg bg-muted px-3 py-2 text-xs">{link}</code>
        <button onClick={() => navigator.clipboard.writeText(link).then(() => toast.success("Link copiado"))} className="rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground hover:bg-primary/90">Copiar link</button>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-muted p-3 text-center">
          <p className="font-display text-2xl font-semibold">{stats?.cadastrados ?? 0}</p>
          <p className="text-xs text-muted-foreground">Entraram pelo seu link</p>
        </div>
        <div className="rounded-xl bg-muted p-3 text-center">
          <p className="font-display text-2xl font-semibold text-primary">{stats?.ativados ?? 0}</p>
          <p className="text-xs text-muted-foreground">Ativaram um plano pago</p>
        </div>
      </div>
    </div>
  );
}
