import { PDFDocument, StandardFonts } from "pdf-lib";
import { formatBRL } from "@/lib/planos";

export const RECEIPT_MAX_BYTES = 10 * 1024 * 1024;
export function validateReceipt(file: { size: number; type: string }) {
  if (file.size <= 0 || file.size > RECEIPT_MAX_BYTES) return "Envie um arquivo de até 10 MB.";
  if (!["application/pdf", "image/jpeg", "image/png"].includes(file.type)) return "Envie PDF, JPG ou PNG.";
  return null;
}

export async function brandedReceipt(file: Pick<File, "size" | "type" | "arrayBuffer">, withdrawal: { id: string; net_amount: number; processed_at: string | null }) {
  const error = validateReceipt(file);
  if (error) throw new Error(error);
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const cover = pdf.addPage([595, 842]);
  cover.drawText("Marvex Invest", { x: 40, y: 775, size: 28, font: bold });
  cover.drawText("Comprovante de pagamento de saque", { x: 40, y: 730, size: 18, font });
  cover.drawText(`Saque: ${withdrawal.id}`, { x: 40, y: 685, size: 11, font });
  cover.drawText(`Valor enviado: ${formatBRL(withdrawal.net_amount)}`, { x: 40, y: 655, size: 16, font: bold });
  if (withdrawal.processed_at) cover.drawText(`Pagamento: ${new Date(withdrawal.processed_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })} (Brasília)`, { x: 40, y: 625, size: 12, font });
  cover.drawText("Documento bancário anexado nas páginas seguintes, sem alterações.", { x: 40, y: 570, size: 12, font });
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (file.type === "application/pdf") {
    const original = await PDFDocument.load(bytes);
    const pages = await pdf.copyPages(original, original.getPageIndices());
    for (const page of pages) pdf.addPage(page);
  } else {
    const image = file.type === "image/png" ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
    const page = pdf.addPage([595, 842]);
    const scale = Math.min(515 / image.width, 762 / image.height);
    page.drawImage(image, { x: (595 - image.width * scale) / 2, y: (842 - image.height * scale) / 2, width: image.width * scale, height: image.height * scale });
  }
  pdf.setTitle("Comprovante de saque — Marvex Invest");
  pdf.setAuthor("Marvex Invest");
  const output = await pdf.save();
  if (output.length > RECEIPT_MAX_BYTES) throw new Error("O comprovante final ultrapassa 10 MB. Envie um arquivo menor.");
  return new Blob([new Uint8Array(output)], { type: "application/pdf" });
}