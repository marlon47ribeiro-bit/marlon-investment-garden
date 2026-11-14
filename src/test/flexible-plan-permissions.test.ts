import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync("drizzle/migrations/0019_restore_flexible_daily_plan_variants.sql", "utf8");
describe("restored flexible-plan database rules", () => {
  for (const [id, min, max] of [["pos-fixado", 20, 550], ["prazo-fixo", 50, 550], ["imobiliario", 100, 500], ["multimercado", 30, 450], ["renda-imobiliaria", 20, 400], ["acoes", 25, 550]] as const) {
    it(`${id} permits only its previous range under the owner pending policy`, () => {
      expect(migration).toContain(`plan_id='${id}-flexivel' AND amount BETWEEN ${min} AND ${max}`);
      expect(migration).toContain("auth.uid()=user_id AND status='pendente' AND confirmed_at IS NULL");
      expect(migration).toContain(`''${id}-flexivel''`);
    });
  }
});