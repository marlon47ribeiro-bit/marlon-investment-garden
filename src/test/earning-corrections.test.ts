import { describe, expect, it } from "vitest";
import { validarCorrecao, valorCorrigido } from "@/lib/earning-corrections";
import { readFileSync } from "node:fs";

const sql = readFileSync("drizzle/migrations/0031_immutable_earning_corrections.sql", "utf8");
describe("Correções de rendimentos", () => {
  it("preserva original e aplica diferenças uma vez por registro", () => {
    const original = 10;
    expect(valorCorrigido(original, [{ amount: -3 }, { amount: 2 }])).toBe(9);
    expect(original).toBe(10);
  });
  it("aceita zerar um rendimento", () => expect(validarCorrecao(0, "Lançamento incorreto")).toBeNull());
  it("rejeita valores negativos e frações de centavo", () => {
    expect(validarCorrecao(-1, "Correção")).not.toBeNull();
    expect(validarCorrecao(1.001, "Correção")).not.toBeNull();
  });
  it("exige motivo", () => expect(validarCorrecao(5, " ")).not.toBeNull());
  it("protege acesso e impede correção própria", () => {
    expect(sql).toContain("NOT public.has_role(auth.uid(),'admin')");
    expect(sql).toContain("IF _e.user_id=auth.uid() THEN RAISE EXCEPTION");
    expect(sql).toContain("REVOKE ALL ON FUNCTION public.earnings_account_balance(uuid) FROM PUBLIC, anon, authenticated");
  });
  it("serializa com saques, impede saldo negativo e detecta dados antigos", () => {
    expect(sql).toContain("pg_advisory_xact_lock(hashtextextended(_e.user_id::text,0))");
    expect(sql).toContain("public.earnings_account_balance(_e.user_id)+_delta<0");
    expect(sql).toContain("_expected_amount<>_current");
  });
  it("mantém trilha imutável e repetição idempotente", () => {
    expect(sql).toContain("BEFORE UPDATE OR DELETE ON public.earning_adjustments");
    expect(sql).toContain("request_id uuid NOT NULL UNIQUE");
    expect(sql).toContain("RETURN _a; END IF;");
  });
  it("inclui diferenças no saldo respeitando ciclos e principal separado", () => {
    expect(sql).toContain("sum(a.amount) FROM public.earning_adjustments");
    expect(sql).toContain("UNION ALL SELECT a.user_id,a.amount");
    expect(sql).toContain("w.investment_id IS NULL AND w.status IN ('pendente','pago')");
  });
});