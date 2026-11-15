import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  broadcast: undefined as (() => void) | undefined,
  authChange: undefined as ((event: string, session: { user: { id: string } } | null) => void) | undefined,
  channel: vi.fn(),
  remove: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => mocks.list }));
vi.mock("@/lib/investment-banner.functions", () => ({ listarInvestimentosBanner: {} }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { onAuthStateChange: (callback: typeof mocks.authChange) => {
      mocks.authChange = callback;
      callback?.("INITIAL_SESSION", { user: { id: "fictional-viewer" } });
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    } },
    realtime: { setAuth: async () => {} },
    channel: mocks.channel,
    removeChannel: mocks.remove,
  },
}));
import { InvestimentosBanner } from "@/components/InvestimentosBanner";

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><InvestimentosBanner /></QueryClientProvider>);
  return client;
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.broadcast = undefined;
  mocks.list.mockResolvedValue([{ client_code: "FIC001", amount: 100 }]);
  mocks.channel.mockImplementation(() => ({
    on: (_type: string, _filter: unknown, callback: () => void) => { mocks.broadcast = callback; },
    subscribe: (callback: (status: string) => void) => callback("SUBSCRIBED"),
  }));
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("investment banner with isolated fictitious data", () => {
  it("refreshes the mounted banner after a data-free private confirmation event", async () => {
    mount();
    await screen.findByText("FIC001");
    expect(mocks.channel).toHaveBeenCalledWith("confirmed-investments:fictional-viewer", { config: { private: true } });
    mocks.list.mockResolvedValue([{ client_code: "FIC008", amount: 1000 }]);
    act(() => { mocks.broadcast?.(); });
    await screen.findByText("FIC008");
    expect(screen.queryByText("FIC001")).not.toBeInTheDocument();
    expect(mocks.list.mock.calls.every(call => call.length === 0)).toBe(true);
  });
  it("never renders personal fields even if a fictitious response contains them", async () => {
    mocks.list.mockResolvedValue([{ client_code: "FIC001", amount: 100, name: "Pessoa Fictícia", email: "private@example.invalid", phone: "11999990000", user_id: "private-owner-uuid" }]);
    mount();
    await screen.findByText("FIC001");
    for (const personal of ["Pessoa Fictícia", "private@example.invalid", "11999990000", "private-owner-uuid"]) {
      expect(document.body.textContent).not.toContain(personal);
    }
  });
  it("removes a cancelled investment on the next private event", async () => {
    mount();
    await screen.findByText("FIC001");
    mocks.list.mockResolvedValue([]);
    act(() => { mocks.broadcast?.(); });
    await waitFor(() => expect(screen.queryByText("FIC001")).not.toBeInTheDocument());
  });
  it("hides investment data after sign-out and removes the channel", async () => {
    mount();
    await screen.findByText("FIC001");
    act(() => { mocks.authChange?.("SIGNED_OUT", null); });
    await waitFor(() => expect(screen.queryByText("FIC001")).not.toBeInTheDocument());
    expect(mocks.remove).toHaveBeenCalled();
  });
});