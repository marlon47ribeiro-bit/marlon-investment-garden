import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync("drizzle/migrations/0051_withdrawal_approval_processing.sql", "utf8");

describe("withdrawal approval and payment workflow", () => {
  it("records approval separately from the paid status", () => {
    expect(migration).toContain("ADD COLUMN IF NOT EXISTS approved_at timestamptz");
    expect(migration).toContain("SET approved_at = clock_timestamp()");
    expect(migration).toContain("SET status = 'pago', processed_at = clock_timestamp()");
  });

  it("requires approval before payment and protects admin self-actions", () => {
    expect(migration).toContain("Aprove a solicitação antes de confirmar o pagamento.");
    expect(migration).toContain("_row.user_id = _admin_id");
    expect(migration).toContain("Um saque aprovado não pode ser recusado nesta etapa.");
  });

  it("documents the requested estimate in the client workflow component", () => {
    const component = readFileSync("src/components/WithdrawalReceipt.tsx", "utf8");
    expect(component).toContain("Prazo estimado para processamento: de 5 minutos até 24 horas.");
    expect(component).toContain("Pagamento em processamento");
    expect(component).toContain("Saque concluído");
  });
});
