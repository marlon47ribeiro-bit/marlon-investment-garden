import { describe, expect, it } from "vitest";
import { validarAplicacao, cicloDias, dataLiberacao } from "@/lib/planos";

describe("trava de resgate", () => {
  it("ciclos travam 7, 15 e 30 dias", () => {
    expect(cicloDias("ciclo-7")).toBe(7);
    expect(cicloDias("ciclo-15")).toBe(15);
    expect(cicloDias("ciclo-30")).toBe(30);
  });
  it("planos de rendimento diário não travam", () => {
    expect(cicloDias("pos-fixado")).toBe(0);
  });
  it("libera 7 dias após a confirmação", () => {
    expect(dataLiberacao("ciclo-7", "2026-01-01T12:00:00Z").toISOString()).toBe("2026-01-08T12:00:00.000Z");
  });
});

describe("limites de aplicação por plano", () => {
  it("Pós-fixado aceita R$ 20 e R$ 550", () => {
    expect(validarAplicacao("pos-fixado", 20)).toBeNull();
    expect(validarAplicacao("pos-fixado", 550)).toBeNull();
  });
  it("Pós-fixado recusa R$ 19,99 e R$ 550,01", () => {
    expect(validarAplicacao("pos-fixado", 19.99)).not.toBeNull();
    expect(validarAplicacao("pos-fixado", 550.01)).not.toBeNull();
  });
  it("Prazo Fixo exige no mínimo R$ 50", () => {
    expect(validarAplicacao("prazo-fixo", 49)).not.toBeNull();
    expect(validarAplicacao("prazo-fixo", 50)).toBeNull();
  });
  it("Imobiliário vai de R$ 100 a R$ 500", () => {
    expect(validarAplicacao("imobiliario", 99)).not.toBeNull();
    expect(validarAplicacao("imobiliario", 501)).not.toBeNull();
  });
  it("Multimercado limita a R$ 450", () => {
    expect(validarAplicacao("multimercado", 451)).not.toBeNull();
  });
  it("Renda Imobiliária limita a R$ 400", () => {
    expect(validarAplicacao("renda-imobiliaria", 401)).not.toBeNull();
  });
  it("Ações exige no mínimo R$ 25", () => {
    expect(validarAplicacao("acoes", 24)).not.toBeNull();
    expect(validarAplicacao("acoes", 25)).toBeNull();
  });
  it("Ciclo 7 dias aceita só R$ 30", () => {
    expect(validarAplicacao("ciclo-7", 30)).toBeNull();
    expect(validarAplicacao("ciclo-7", 31)).not.toBeNull();
  });
  it("Ciclo 15 dias aceita só R$ 50", () => {
    expect(validarAplicacao("ciclo-15", 50)).toBeNull();
    expect(validarAplicacao("ciclo-15", 49)).not.toBeNull();
  });
  it("Ciclo 30 dias aceita só R$ 150", () => {
    expect(validarAplicacao("ciclo-30", 150)).toBeNull();
    expect(validarAplicacao("ciclo-30", 100)).not.toBeNull();
  });
  it("recusa plano inexistente", () => {
    expect(validarAplicacao("nao-existe", 100)).not.toBeNull();
  });
});
