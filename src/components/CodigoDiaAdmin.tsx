import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Copy, Gift } from "lucide-react";
import { toast } from "sonner";
import { codigoDoDiaAdmin, publicarCodigoDoDia, restantesCodigo } from "@/lib/codigo.functions";
import { Button } from "@/components/ui/button";

export function CodigoDiaAdmin() {
  const qc = useQueryClient();
  const fn = useServerFn(codigoDoDiaAdmin);
  const publicar = useServerFn(publicarCodigoDoDia);
  const restFn = useServerFn(restantesCodigo);
  const { data } = useQuery({ queryKey: ["codigo-dia-admin"], queryFn: () => fn(), refetchInterval: 30_000 });
  const { data: restantes } = useQuery({ queryKey: ["codigo-restantes"], queryFn: () => restFn(), refetchInterval: 30_000 });

  const mutation = useMutation({
    mutationFn: () => publicar(),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["codigo-dia-admin"] });
      void qc.invalidateQueries({ queryKey: ["codigo-publicado"] });
      toast.success("Código publicado e notificação enviada aos usuários.");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (!data) return null;

  const publicado = Boolean(data.published_at);
  return (
    <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-4">
      <Gift className="size-5 text-primary" />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-muted-foreground">
          Código do dia ({new Date(data.code_date + "T12:00:00").toLocaleDateString("pt-BR")})
        </p>
        <p className="font-mono text-2xl font-semibold tracking-widest">{data.code}</p>
        {restantes !== undefined && (
          <p className={`text-sm font-medium ${restantes === 0 ? "text-destructive" : "text-muted-foreground"}`}>
            {restantes === 0 ? "Código esgotado — 50 clientes já resgataram." : `${restantes} resgate(s) restante(s) hoje.`}
          </p>
        )}
        <p className={`mt-1 text-sm font-medium ${publicado ? "text-success" : "text-muted-foreground"}`}>
          {publicado ? "Publicado para todos os usuários" : "Ainda não publicado"}
        </p>
      </div>
      <Button variant="outline" size="sm" onClick={() => { void navigator.clipboard.writeText(data.code); toast.success("Código copiado"); }}>
        <Copy className="size-4" /> Copiar
      </Button>
      <Button size="sm" disabled={mutation.isPending || publicado} onClick={() => mutation.mutate()}>
        <Gift className="size-4" /> {mutation.isPending ? "Publicando..." : publicado ? "Já publicado" : "Publicar para todos"}
      </Button>
    </div>
  );
}
