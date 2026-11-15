import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Ban, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { cancelPlan, setAccountBan } from "@/lib/admin-actions.functions";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";

type Props = { label: string } & ({ userId: string; banned: boolean; investmentId?: never } | { investmentId: string; userId?: never; banned?: never });

export function AdminAction(props: Props) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const qc = useQueryClient();
  const ban = useServerFn(setAccountBan);
  const cancel = useServerFn(cancelPlan);
  const title = props.investmentId ? "Cancelar plano" : props.banned ? "Liberar conta" : "Banir conta";
  const mutation = useMutation({
    mutationFn: async () => {
      if (props.investmentId) return cancel({ data: { investmentId: props.investmentId, reason } });
      if (props.userId) return ban({ data: { userId: props.userId, banned: !props.banned, reason } });
      throw new Error("Selecione o cliente.");
    },
    onSuccess: () => { setOpen(false); setReason(""); void qc.invalidateQueries(); toast.success(props.investmentId ? "Plano cancelado. Histórico e valores preservados." : props.banned ? "Conta liberada." : "Conta banida. Histórico e valores preservados."); },
    onError: (error: Error) => { toast.error(error.message); void qc.invalidateQueries({ queryKey: ["account-actions"] }); },
  });
  return <>
    <Button variant={props.banned ? "outline" : "destructive"} size="sm" onClick={() => setOpen(true)}>{props.banned ? <ShieldCheck /> : <Ban />}{title}</Button>
    <AlertDialog open={open} onOpenChange={value => { if (!mutation.isPending) setOpen(value); }}>
      <AlertDialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto">
        <AlertDialogHeader><AlertDialogTitle>{title}?</AlertDialogTitle><AlertDialogDescription className="break-words">{props.label}. {props.investmentId ? "Novos rendimentos e resgates deste plano serão bloqueados. Não haverá devolução automática. Rendimentos já lançados, valores contratados e saques existentes serão preservados." : props.banned ? "O cliente poderá voltar a entrar e realizar operações. Nenhum valor será alterado." : "O cliente não poderá entrar nem realizar operações, inclusive com sessões anteriores. Não serão apagados planos, saldos, saques ou históricos."}</AlertDialogDescription></AlertDialogHeader>
        <label className="text-sm">Motivo<textarea aria-label="Motivo da decisão" maxLength={300} value={reason} onChange={e => setReason(e.target.value)} className="mt-2 min-h-24 w-full rounded-lg border bg-background p-3" /></label>
        <AlertDialogFooter><AlertDialogCancel disabled={mutation.isPending}>Voltar</AlertDialogCancel><Button variant={props.banned ? "default" : "destructive"} disabled={reason.trim().length < 3 || mutation.isPending} onClick={() => mutation.mutate()}>{mutation.isPending ? "Salvando..." : `Confirmar: ${title.toLowerCase()}`}</Button></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </>;
}