import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn, createServerFn: () => ({}) }));
vi.mock("@/lib/receipts.functions", () => ({ getReceipt: vi.fn(async () => ({ url: "https://files.example/r.pdf" })), attachReceipt: vi.fn() }));
const contaAtual = { id: "conta-a" };
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getUser: vi.fn(async () => ({ data: { user: { id: contaAtual.id } } })) } } }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { WithdrawalReceipt } from "@/components/WithdrawalReceipt";
import { LINK_GRUPO_WHATSAPP, LINK_GRUPO_TELEGRAM } from "@/components/AnuncioWhatsapp";

const saque = { id: "ficticio-1", status: "pago", net_amount: 45, processed_at: "2026-11-15T12:00:00Z" };

describe("receipt group sharing", () => {
  let clicks: string[];
  beforeEach(() => {
    clicks = [];
    window.sessionStorage.clear();
    contaAtual.id = "conta-a";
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
  it("remembers the group per account and per withdrawal, never reusing another's choice", async () => {
    const outroSaque = { ...saque, id: "ficticio-2" };
    const qc = new QueryClient();
    const tela = render(<QueryClientProvider client={qc}><WithdrawalReceipt withdrawal={saque} /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole("button", { name: "Enviar no grupo do WhatsApp" }));
    await screen.findByRole("link", { name: "Abrir grupo do WhatsApp" });
    // Outro saque da mesma conta não herda a escolha.
    tela.unmount();
    const tela2 = render(<QueryClientProvider client={new QueryClient()}><WithdrawalReceipt withdrawal={outroSaque} /></QueryClientProvider>);
    await screen.findByRole("button", { name: "Enviar no grupo do WhatsApp" });
    expect(screen.queryByRole("link", { name: /Abrir grupo/ })).toBeNull();
    tela2.unmount();
    // Outra conta no mesmo aparelho também não herda a escolha.
    contaAtual.id = "conta-b";
    render(<QueryClientProvider client={new QueryClient()}><WithdrawalReceipt withdrawal={saque} /></QueryClientProvider>);
    await screen.findByRole("button", { name: "Enviar no grupo do WhatsApp" });
    expect(screen.queryByRole("link", { name: /Abrir grupo/ })).toBeNull();
    // A conta original, no mesmo saque, recupera a própria escolha.
    contaAtual.id = "conta-a";
    render(<QueryClientProvider client={new QueryClient()}><WithdrawalReceipt withdrawal={saque} /></QueryClientProvider>);
    expect(await screen.findByRole("link", { name: "Abrir grupo do WhatsApp" })).toBeTruthy();
    // Ao voltar do grupo, um aviso discreto informa que o comprovante já foi salvo.
    expect(screen.getByText(/Comprovante já salvo neste aparelho/)).toBeTruthy();
  });
});
