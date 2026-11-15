import { useEffect, useRef, useState } from "react";
import { Paperclip, Undo2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { sendCommunityReceipt } from "@/lib/community.functions";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type Rect = { x: number; y: number; width: number; height: number };
export function CommunityReceiptComposer({ onSent }: { onSent: () => Promise<unknown> }) {
  const input = useRef<HTMLInputElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const source = useRef<HTMLCanvasElement | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [rects, setRects] = useState<Rect[]>([]);
  const [ready, setReady] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const send = useServerFn(sendCommunityReceipt);
  function paint(masks: Rect[]) {
    const target = canvas.current; const original = source.current;
    if (!target || !original) return;
    const ctx = target.getContext('2d'); if (!ctx) return;
    target.width = original.width; target.height = original.height;
    ctx.drawImage(original, 0, 0);
    // Opaque pixel replacement: not an overlay on the original document.
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--foreground').trim() || 'CanvasText';
    masks.forEach(r => ctx.fillRect(r.x, r.y, r.width, r.height));
  }
  useEffect(() => { if (ready) paint(rects); }, [ready, rects]);
  async function load(file: File) {
    setBusy(true); setConfirmed(false); setReady(false); setRects([]);
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error('Envie um comprovante de até 5 MB.');
      const original = document.createElement('canvas');
      if (file.type === 'application/pdf') {
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
        const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
        const pdf = await task.promise;
        try {
          if (pdf.numPages !== 1) throw new Error('Envie uma imagem da página do comprovante; PDFs com várias páginas não podem ser compartilhados.');
          const page = await pdf.getPage(1); const viewport = page.getViewport({ scale: 1.5 });
          original.width = Math.ceil(viewport.width); original.height = Math.ceil(viewport.height);
          const ctx = original.getContext('2d'); if (!ctx) throw new Error('Não foi possível abrir o arquivo.');
          await page.render({ canvasContext: ctx, canvas: original, viewport }).promise;
        } finally { await task.destroy(); }
      } else {
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error('Envie uma imagem PNG, JPG, WebP ou PDF de uma página.');
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
        original.width = Math.round(bitmap.width * scale); original.height = Math.round(bitmap.height * scale);
        original.getContext('2d')?.drawImage(bitmap, 0, 0, original.width, original.height); bitmap.close();
      }
      source.current = original; setReady(true);
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Não foi possível abrir o comprovante.'); }
    finally { setBusy(false); if (input.current) input.current.value = ''; }
  }
  async function share() {
    if (!confirmed || !rects.length || !canvas.current) return;
    setBusy(true);
    try {
      const blob = await new Promise<Blob>((resolve, reject) => canvas.current?.toBlob(b => b ? resolve(b) : reject(new Error('Falha ao preparar imagem.')), 'image/png'));
      if (blob.size > 5 * 1024 * 1024) throw new Error('A imagem final ultrapassa 5 MB. Envie uma imagem menor.');
      const { data } = await supabase.auth.getSession(); if (!data.session) throw new Error('Entre na sua conta.');
      const path = `${data.session.user.id}/${crypto.randomUUID()}.png`;
      const { error } = await supabase.storage.from('community-receipts').upload(path, blob, { contentType: 'image/png', upsert: false });
      if (error) throw new Error('Não foi possível enviar o comprovante.');
      await send({ data: { path, reviewed: true } });
      setReady(false); source.current = null; setRects([]); await onSent();
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Falha no envio.'); }
    finally { setBusy(false); }
  }
  return <div className="mt-3">
    <input ref={input} type="file" className="hidden" accept="image/png,image/jpeg,image/webp,application/pdf" aria-label="Arquivo do comprovante" onChange={e => { const file = e.target.files?.[0]; if (file) void load(file); }} />
    <Button type="button" variant="outline" disabled={busy} onClick={() => input.current?.click()}><Paperclip className="size-4" />Comprovante de saque</Button>
    {ready && <div className="mt-3 space-y-3 border-y py-4">
      <p className="text-sm font-medium">Oculte o CPF e a chave Pix antes de compartilhar.</p>
      <p className="text-sm text-muted-foreground">Marque as áreas no comprovante e confira a cópia. Todos os cadastrados poderão vê-la. O arquivo original não será enviado.</p>
      <canvas ref={canvas} aria-label="Comprovante em revisão" className="h-auto w-full touch-none border" onPointerDown={e => {
        if (busy) return; const bounds = e.currentTarget.getBoundingClientRect();
        start.current = { x: (e.clientX-bounds.left)*e.currentTarget.width/bounds.width, y: (e.clientY-bounds.top)*e.currentTarget.height/bounds.height };
        e.currentTarget.setPointerCapture(e.pointerId);
      }} onPointerUp={e => {
        if (!start.current || busy) return; const bounds = e.currentTarget.getBoundingClientRect();
        const x = (e.clientX-bounds.left)*e.currentTarget.width/bounds.width; const y = (e.clientY-bounds.top)*e.currentTarget.height/bounds.height;
        const r = { x: Math.min(x,start.current.x), y: Math.min(y,start.current.y), width: Math.abs(x-start.current.x), height: Math.abs(y-start.current.y) }; start.current = null;
        if (r.width < 3 || r.height < 3) return;
        const next = [...rects,r]; setRects(next); setConfirmed(false); paint(next);
      }} />
      <Button variant="ghost" size="icon" aria-label="Desfazer ocultação" title="Desfazer ocultação" disabled={busy || !rects.length} onClick={() => { const next = rects.slice(0,-1); setRects(next); setConfirmed(false); paint(next); }}><Undo2 /></Button>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" disabled={busy || !rects.length} checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />Conferi que nenhum CPF nem chave Pix está visível e autorizo compartilhar esta cópia no grupo.</label>
      <div className="flex flex-wrap gap-2"><Button disabled={busy || !confirmed || !rects.length} onClick={() => void share()}>{busy ? 'Enviando…' : 'Compartilhar cópia'}</Button><Button variant="outline" disabled={busy} onClick={() => { setReady(false); source.current = null; }}>Cancelar</Button></div>
    </div>}
  </div>;
}