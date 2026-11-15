import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export const RECEIPT_MAX_BYTES = 10 * 1024 * 1024;
export const RECEIPT_OUTPUT_MAX_BYTES = 20 * 1024 * 1024;
const PREVIEW_MAX_SIDE = 1800;

/** Builds a lighter JPEG copy only for the visible page; the untouched original stays attached. */
async function previewImage(file: Pick<File, "type" | "arrayBuffer">, bytes: Uint8Array) {
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") return null;
  try {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: file.type }));
    const scale = Math.min(1, PREVIEW_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, "image/jpeg", 0.85));
    canvas.width = canvas.height = 0;
    return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
  } catch { return null; }
}
const RECEIPT_BRAND_BLUE = rgb(0.05, 0.28, 0.68);
export function validateReceipt(file: { size: number; type: string }) {
  if (file.size <= 0 || file.size > RECEIPT_MAX_BYTES) return "Envie um arquivo de até 10 MB.";
  if (!["application/pdf", "image/jpeg", "image/png"].includes(file.type)) return "Envie PDF, JPG ou PNG.";
  return null;
}

export async function brandedReceipt(file: Pick<File, "size" | "type" | "arrayBuffer">, _withdrawal: { id: string; net_amount: number; processed_at: string | null }) {
  const error = validateReceipt(file);
  if (error) throw new Error(error);
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const extension = file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg";
  await pdf.attach(bytes, `comprovante-bancario-original.${extension}`, { mimeType: file.type, description: "Documento bancário original, sem alterações" });
  function addHeader(page: ReturnType<typeof pdf.addPage>) {
    const { width, height } = page.getSize();
    page.drawText("Marvex Invest", { x: (width - bold.widthOfTextAtSize("Marvex Invest", 28)) / 2, y: height - 32, size: 28, font: bold, color: RECEIPT_BRAND_BLUE });
    page.drawText("Comprovante de saque", { x: 20, y: height - 50, size: 10, font });
    page.drawLine({ start: { x: 20, y: height - 60 }, end: { x: width - 20, y: height - 60 }, thickness: 1, color: RECEIPT_BRAND_BLUE });
  }
  if (file.type === "application/pdf") {
    const original = await PDFDocument.load(bytes);
    for (const originalPage of original.getPages()) {
      const bankPage = await pdf.embedPage(originalPage);
      const width = Math.max(300, bankPage.width);
      const page = pdf.addPage([width, bankPage.height + 72]);
      addHeader(page);
      page.drawPage(bankPage, { x: (width - bankPage.width) / 2, y: 0, width: bankPage.width, height: bankPage.height });
    }
  } else {
    const light = await previewImage(file, bytes);
    const image = light ? await pdf.embedJpg(light) : file.type === "image/png" ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
    const page = pdf.addPage([595, 842]);
    addHeader(page);
    const scale = Math.min(515 / image.width, 690 / image.height);
    page.drawImage(image, { x: (595 - image.width * scale) / 2, y: 40 + (690 - image.height * scale) / 2, width: image.width * scale, height: image.height * scale });
  }
  pdf.setTitle("Comprovante de saque — Marvex Invest");
  pdf.setAuthor("Marvex Invest");
  const output = await pdf.save();
  if (output.length > RECEIPT_OUTPUT_MAX_BYTES) throw new Error("O comprovante final ultrapassa 20 MB. Envie um arquivo menor.");
  return new Blob([new Uint8Array(output)], { type: "application/pdf" });
}