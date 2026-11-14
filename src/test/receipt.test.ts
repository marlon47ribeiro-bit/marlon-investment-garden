import { describe, expect, it } from "vitest";
import { brandedReceipt, validateReceipt } from "@/lib/receipt-pdf";
import { PDFDocument, PDFName, PDFArray, PDFDict, PDFRawStream, decodePDFRawStream } from "pdf-lib";
import { readFileSync } from "node:fs";
import { File as NodeFile } from "node:buffer";

describe("withdrawal receipts", () => {
  it("accepts only PDF and supported images up to 10 MB", () => {
    expect(validateReceipt({ type: "application/pdf", size: 10 * 1024 * 1024 })).toBeNull();
    expect(validateReceipt({ type: "application/pdf", size: 10 * 1024 * 1024 + 1 })).not.toBeNull();
    expect(validateReceipt({ type: "text/html", size: 100 })).not.toBeNull();
    expect(validateReceipt({ type: "image/png", size: 100 })).toBeNull();
    expect(validateReceipt({ type: "image/jpeg", size: 100 })).toBeNull();
  });
  it("places branding outside the bank page and attaches the exact original bytes", async () => {
    const original = await PDFDocument.create();
    original.addPage([300, 500]).drawText("BANK ORIGINAL", { x: 20, y: 450 });
    const bytes = await original.save();
    const file = new NodeFile([new Uint8Array(bytes)], "receipt.pdf", { type: "application/pdf" });
    const result = await brandedReceipt(file, { id: "example", net_amount: 9, processed_at: "2026-11-13T15:00:00Z" });
    const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => reader.result instanceof ArrayBuffer ? resolve(reader.result) : reject(new Error("Invalid PDF"));
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(result);
    });
    const pdf = await PDFDocument.load(buffer);
    expect(pdf.getPageCount()).toBe(2);
    expect(pdf.getPage(1).getSize()).toEqual({ width: 300, height: 572 });
    expect(pdf.getAuthor()).toBe("Marvex Invest");
    const names = pdf.catalog.lookup(PDFName.of("Names"), PDFDict);
    const embeddedFiles = names.lookup(PDFName.of("EmbeddedFiles"), PDFDict);
    const entries = embeddedFiles.lookup(PDFName.of("Names"), PDFArray);
    const attachment = entries.lookup(1, PDFDict).lookup(PDFName.of("EF"), PDFDict).lookup(PDFName.of("F"));
    if (!(attachment instanceof PDFRawStream)) throw new Error("Original attachment missing");
    expect(Array.from(decodePDFRawStream(attachment).decode())).toEqual(Array.from(bytes));
  });
  it("restricts upload and attachment to admins of paid withdrawals and reads to owners", () => {
    const sql = readFileSync("drizzle/migrations/0021_private_withdrawal_receipts.sql", "utf8");
    expect(sql).toContain("public.has_role(auth.uid(),'admin')");
    expect(sql).toContain("w.user_id=auth.uid() AND w.status='pago'");
    expect(sql).toContain("REVOKE ALL ON FUNCTION public.attach_withdrawal_receipt(uuid,text) FROM PUBLIC,anon");
    expect(sql).toContain("GRANT SELECT ON public.withdrawal_receipts TO authenticated");
  });
});