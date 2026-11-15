import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn, createServerFn: () => ({}) }));
vi.mock("@/lib/receipts.functions", () => ({ getReceipt: vi.fn(async () => ({ url: "https://files.example/r.pdf" })), attachReceipt: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { WithdrawalReceipt } from "@/components/WithdrawalReceipt";
import { LINK_GRUPO_WHATSAPP, LINK_GRUPO_TELEGRAM } from "@/components/AnuncioWhatsapp";

const saque = { id: "ficticio-1", status: "pago", net_amount: 45, processed_at: "2026-11-15T12:00:00Z" };

describe("receipt group sharing", () => {
  let clicks: string[];
  beforeEach(() => {
    clicks = [];
    globalThis.fetch = vi.fn(async () => new Response(new Blob(["%PDF"], { type: "application/pdf" }))) as typeof fetch;
    URL.createObjectURL = vi.fn(() => "blob:fake");
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) { clicks.push(this.download); });
    window.open = vi.fn();
  });
  it.each([["WhatsApp", LINK_GRUPO_WHATSAPP], ["Telegram", LINK_GRUPO_TELEGRAM]])("%s saves the PDF before offering the group link", async (nome, link) => {
    render(<QueryClientProvider client={new QueryClient()}><WithdrawalReceipt withdrawal={saque} /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole("button", { name: `Enviar no grupo do ${nome}` }));
    const abrir = await screen.findByRole("link", { name: `Abrir grupo do ${nome}` });
    expect(clicks).toEqual(["comprovante-marvex-ficticio-1.pdf"]);
    expect(window.open).not.toHaveBeenCalled();
    expect(abrir.getAttribute("href")).toBe(link);
    expect(abrir.getAttribute("target")).toBe("_blank");
  });
  it("does not offer a group link when saving fails", async () => {
    globalThis.fetch = vi.fn(async () => new Response("x", { status: 403 })) as typeof fetch;
    render(<QueryClientProvider client={new QueryClient()}><WithdrawalReceipt withdrawal={saque} /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole("button", { name: "Enviar no grupo do WhatsApp" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Enviar no grupo do WhatsApp" })).not.toBeDisabled());
    expect(screen.queryByRole("link", { name: /Abrir grupo/ })).toBeNull();
  });
});
