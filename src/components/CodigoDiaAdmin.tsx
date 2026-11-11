import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Copy, Gift } from "lucide-react";
import { toast } from "sonner";
import { codigoDoDiaAdmin, restantesCodigo } from "@/lib/codigo.functions";
import { Button } from "@/components/ui/button";

export function CodigoDiaAdmin() {
  const fn = useServerFn(codigoDoDiaAdmin);
  const { data } = useQuery({ queryKey: ["codigo-dia-admin"], queryFn: () => fn() });
  const restFn = useServerFn(restantesCodigo);
  const { data: restantes } = useQuery({ queryKey: ["codigo-restantes"], queryFn: () => restFn() });
  if (!data) return null;
  return (
    <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-4">
      <Gift className="size-5 text-primary" />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-muted-foreground">Código do dia ({new Date(data.code_date + "T12:00:00").toLocaleDateString("pt-BR")}) — divulgue para os clientes</p>
        <p className="font-mono text-2xl font-semibold tracking-widest">{data.code}</p>
        {restantes !== undefined && <p className={`text-sm font-medium ${restantes === 0 ? "text-destructive" : "text-muted-foreground"}`}>{restantes === 0 ? "Código esgotado — 50 clientes já resgataram" : `Faltam ${restantes} de 50 resgates`}</p>}
      </div>
      <Button variant="outline" size="sm" onClick={() => { void navigator.clipboard.writeText(data.code); toast.success("Código copiado"); }}>
        <Copy className="size-4" /> Copiar
      </Button>
    </div>
  );
}
