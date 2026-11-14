import { describe, expect, it } from "vitest";
import { brandedReceipt, validateReceipt } from "@/lib/receipt-pdf";
import { PDFDocument } from "pdf-lib";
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
  it("adds a branded cover and preserves the bank PDF page", async () => {
    const original = await PDFDocument.create();
    original.addPage([300, 500]);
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
    expect(pdf.getPage(1).getSize()).toEqual({ width: 300, height: 500 });
    expect(pdf.getAuthor()).toBe("Marvex Invest");
  });
  it("restricts upload and attachment to admins of paid withdrawals and reads to owners", () => {
    const sql = readFileSync("drizzle/migrations/0021_private_withdrawal_receipts.sql", "utf8");
    expect(sql).toContain("public.has_role(auth.uid(),'admin')");
    expect(sql).toContain("w.user_id=auth.uid() AND w.status='pago'");
    expect(sql).toContain("REVOKE ALL ON FUNCTION public.attach_withdrawal_receipt(uuid,text) FROM PUBLIC,anon");
    expect(sql).toContain("GRANT SELECT ON public.withdrawal_receipts TO authenticated");
  });
});