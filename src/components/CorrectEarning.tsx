import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";
import { corrigirRendimento } from "@/lib/rendimentos.functions";
import { validarCorrecao } from "@/lib/earning-corrections";
import { formatBRL } from "@/lib/planos";

export function CorrectEarning({ earningId, amount, label, accountBalance }: { earningId: string; amount: number; label: string; accountBalance?: number | undefined }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const [requestId, setRequestId] = useState("");
  const qc = useQueryClient();
  const corrigir = useServerFn(corrigirRendimento);
  const number = Number(value.replace(",", "."));
  const error = value.trim() ? validarCorrecao(number, reason) : "Informe o novo valor.";
  const mutation = useMutation({
    mutationFn: () => corrigir({ data: { earningId, amount: number, expectedAmount: amount, reason, requestId } }),
    onSuccess: async () => {
      await Promise.all(["rendimentos-admin", "meus-rendimentos", "saldos-admin", "saldo-saque"].map(key => qc.invalidateQueries({ queryKey: [key] })));
      setOpen(false); toast.success("Rendimento corrigido. Lançamento original preservado.");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return <>
    <Button variant="outline" size="sm" onClick={() => { setValue(String(amount)); setReason(""); setRequestId(crypto.randomUUID()); setOpen(true); }}><Pencil />Corrigir</Button>
    <AlertDialog open={open} onOpenChange={v => { if (!mutation.isPending) setOpen(v); }}>
      <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
        <AlertDialogHeader><AlertDialogTitle>Corrigir rendimento?</AlertDialogTitle><AlertDialogDescription className="break-words">{label}. O lançamento original e o valor comprado do plano serão preservados.</AlertDialogDescription></AlertDialogHeader>
        <p className="text-sm">Valor atual: <strong>{formatBRL(amount)}</strong></p>
        <p className="text-sm">Saldo disponível para saque da conta: <strong>{accountBalance === undefined ? "Indisponível no momento" : formatBRL(accountBalance)}</strong></p>
        <label className="text-sm">Novo rendimento (R$)<input aria-label="Novo rendimento (R$)" inputMode="decimal" value={value} onChange={e => setValue(e.target.value)} className="mt-1 w-full rounded-lg border bg-background p-3" /></label>
        <label className="text-sm">Motivo da correção<textarea aria-label="Motivo da correção" maxLength={300} value={reason} onChange={e => setReason(e.target.value)} className="mt-1 min-h-24 w-full rounded-lg border bg-background p-3" /></label>
        {value.trim() && Number.isFinite(number) && <p className="text-sm">Diferença no rendimento: <strong>{formatBRL(number - amount)}</strong></p>}
        {mutation.error && <p role="alert" className="text-sm text-destructive">{mutation.error.message}</p>}
        <AlertDialogFooter><AlertDialogCancel disabled={mutation.isPending}>Voltar</AlertDialogCancel><Button disabled={!!error || number === amount || mutation.isPending} onClick={() => mutation.mutate()}>{mutation.isPending ? "Salvando..." : "Confirmar correção"}</Button></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </>;
}