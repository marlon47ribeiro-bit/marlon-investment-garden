import { describe, expect, it } from "vitest";
import { calcularSaldoDisponivel, calcularTaxaSaque, saqueDentroDoHorario, validarSaque, avisoHorarioEspecialVisivel, elegivelSaqueEspecial } from "@/lib/saques";
import { getPlano } from "@/lib/planos";
import { readFileSync } from "node:fs";

const segundaAs14 = new Date("2026-11-09T17:00:00Z");

describe("carteira de saques", () => {
  it("requires both purchase and confirmation on November 14 Brasília for the same paid plan", () => {
    const now = new Date("2026-11-15T08:30:00-03:00");
    const plan = { created_at: "2026-11-15T01:00:00Z", confirmed_at: "2026-11-15T02:59:59Z", status: "ativo", plan_id: "pos-fixado", amount: 100 };
    expect(elegivelSaqueEspecial([plan], now)).toBe(true);
    expect(elegivelSaqueEspecial([{ ...plan, created_at: "2026-11-13T22:00:00-03:00" }], now)).toBe(false);
    expect(elegivelSaqueEspecial([{ ...plan, confirmed_at: "2026-11-15T03:00:00Z" }], now)).toBe(false);
    expect(elegivelSaqueEspecial([{ ...plan, status: "pendente" }], now)).toBe(false);
    expect(elegivelSaqueEspecial([{ ...plan, plan_id: "gratis-3", amount: 0 }], now)).toBe(false);
    expect(elegivelSaqueEspecial([{ ...plan, cancelled_at: "2026-11-14T23:00:00-03:00" }], now)).toBe(false);
    expect(elegivelSaqueEspecial([], now)).toBe(false);
    expect(elegivelSaqueEspecial([], new Date("2026-11-16T10:00:00-03:00"))).toBe(true);
  });
  it("removes the special notice exactly at 11:30 Brasília on November 15", () => {
    expect(avisoHorarioEspecialVisivel(new Date("2026-11-14T22:00:00-03:00"))).toBe(true);
    expect(avisoHorarioEspecialVisivel(new Date("2026-11-15T11:29:59-03:00"))).toBe(true);
    expect(avisoHorarioEspecialVisivel(new Date("2026-11-15T11:30:00-03:00"))).toBe(false);
    expect(avisoHorarioEspecialVisivel(new Date("2026-11-16T08:00:00-03:00"))).toBe(false);
  });
  it("opens only November 15 from 08:30 until before 11:30 Brasília", () => {
    expect(saqueDentroDoHorario(new Date("2026-11-15T08:29:59-03:00"))).toBe(false);
    expect(saqueDentroDoHorario(new Date("2026-11-15T08:30:00-03:00"))).toBe(true);
    expect(saqueDentroDoHorario(new Date("2026-11-15T09:29:59-03:00"))).toBe(true);
    expect(saqueDentroDoHorario(new Date("2026-11-15T09:30:00-03:00"))).toBe(true);
    expect(saqueDentroDoHorario(new Date("2026-11-15T10:00:00-03:00"))).toBe(true);
    expect(saqueDentroDoHorario(new Date("2026-11-15T10:30:00-03:00"))).toBe(true);
    expect(saqueDentroDoHorario(new Date("2026-11-15T11:29:59-03:00"))).toBe(true);
    expect(saqueDentroDoHorario(new Date("2026-11-15T11:30:00-03:00"))).toBe(false);
  });
  it("automatically returns to weekdays 10–17 after November 15", () => {
    expect(saqueDentroDoHorario(new Date("2026-11-16T08:30:00-03:00"))).toBe(false);
    expect(saqueDentroDoHorario(new Date("2026-11-16T10:00:00-03:00"))).toBe(true);
    expect(saqueDentroDoHorario(new Date("2026-11-16T17:00:00-03:00"))).toBe(false);
    expect(saqueDentroDoHorario(new Date("2026-11-22T08:30:00-03:00"))).toBe(false);
  });
  for (const id of ["pos-fixado", "prazo-fixo", "imobiliario", "multimercado", "renda-imobiliaria", "acoes"]) {
    it(`${id} lasts 20 days`, () => expect(getPlano(id)?.liquidezDias).toBe(20));
  }
  it("enforces the window on every inserted withdrawal, including principal redemptions", () => {
    const sql = readFileSync("drizzle/migrations/0016_enforce_withdrawal_hours_brasilia.sql", "utf8");
    expect(sql).toContain("BEFORE INSERT ON public.withdrawals");
    expect(sql).toContain("withdrawal_window_open(clock_timestamp())");
    expect(sql).toContain("AT TIME ZONE 'America/Sao_Paulo'");
    expect(sql).toContain("< time '17:00'");
  });
  it("charges exactly 20% of the requested withdrawal", () => {
    expect(calcularTaxaSaque(10)).toBe(2);
    expect(calcularTaxaSaque(25.55)).toBe(5.11);
  });

  it("credits only unpaid check-in bonuses and subtracts pending and paid withdrawals", () => {
    const saldo = calcularSaldoDisponivel(
      [{ amount: 8, paid: false }, { amount: 4, paid: false }, { amount: 50, paid: true }],
      [{ amount: 2, status: "pendente" }, { amount: 1, status: "pago" }, { amount: 9, status: "recusado" }],
    );
    expect(saldo).toBe(9);
  });
  it("returns rejected withdrawals to the available balance", () => {
    expect(calcularSaldoDisponivel([{ amount: 12, paid: false }], [{ amount: 10, status: "recusado" }])).toBe(12);
  });
  it("accepts weekdays between 10:00 and before 17:00 in São Paulo", () => {
    expect(saqueDentroDoHorario(new Date("2026-11-09T13:00:00Z"))).toBe(true);
    expect(saqueDentroDoHorario(new Date("2026-11-13T19:59:00Z"))).toBe(true);
  });
  it("blocks early morning, closing time, and weekends in São Paulo", () => {
    expect(saqueDentroDoHorario(new Date("2026-11-09T12:59:00Z"))).toBe(false);
    expect(saqueDentroDoHorario(new Date("2026-11-09T20:00:00Z"))).toBe(false);
    expect(saqueDentroDoHorario(new Date("2026-11-08T15:00:00Z"))).toBe(false);
  });
  it("requires a minimum withdrawal of R$ 10", () => {
    expect(validarSaque({ valor: 9.99, saldo: 20, chavePix: "cliente@email.com", agora: segundaAs14 })).toBe("O valor mínimo para saque é R$ 10,00.");
    expect(validarSaque({ valor: 10, saldo: 20, chavePix: "cliente@email.com", agora: segundaAs14 })).toBeNull();
  });
  it("does not allow withdrawals above the balance", () => {
    expect(validarSaque({ valor: 10.01, saldo: 10, chavePix: "cliente@email.com", agora: segundaAs14 })).toBe("Saldo disponível insuficiente para este saque.");
  });
});
