import { describe, expect, it } from "vitest";
import { girosDisponiveis, premiosRoleta, setorPremio } from "@/lib/roleta";
import { calcularSaldoDisponivel } from "@/lib/saques";
import { readFileSync } from "node:fs";

const sql = readFileSync("drizzle/migrations/0009_referral_roulette.sql", "utf8");
describe("roleta de indicações", () => {
  it("limita os prêmios de R$ 0,50 a R$ 6,00", () => {
    expect(setorPremio(0.5)).toBe(0);
    expect(setorPremio(6)).toBe(11);
    expect(() => setorPremio(0.49)).toThrow();
    expect(() => setorPremio(6.01)).toThrow();
    expect(sql).toContain("50+floor(random()*551)");
    expect(sql).toContain("amount BETWEEN 0.50 AND 6.00");
  });
  it("cria somente um giro por indicado com plano pago confirmado", () => {
    expect(sql).toMatch(/referred_user_id uuid NOT NULL UNIQUE/);
    expect(sql).toContain("status='ativo' AND confirmed_at IS NOT NULL AND amount>0 AND plan_id <> 'gratis-3'");
    expect(sql).toContain("ON CONFLICT(referred_user_id) DO NOTHING");
  });
  it("não usa giros pendentes como saldo e não reutiliza prêmios em saques", () => {
    const giros = [{ id: "a", amount: null, spun_at: null }, { id: "b", amount: 6, spun_at: "2026-11-13" }];
    expect(girosDisponiveis(giros).map((g) => g.id)).toEqual(["a"]);
    expect(calcularSaldoDisponivel([], [{ amount: 2, status: "pendente" }], premiosRoleta(giros))).toBe(4);
    expect(sql).toContain("IF _row.spun_at IS NOT NULL THEN RETURN _row");
    expect(sql).toContain("WHERE id=_spin_id AND user_id=_uid FOR UPDATE");
    expect(sql).toContain("FROM public.referral_spins WHERE user_id=_uid AND spun_at IS NOT NULL");
  });
});