import { describe, expect, it } from "vitest";
import { validarAplicacao, cicloDias, dataLiberacao, getPlano, PLANOS } from "@/lib/planos";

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
  for (const [base, min, max] of [["pos-fixado", 20, 550], ["prazo-fixo", 50, 550], ["imobiliario", 100, 500], ["multimercado", 30, 450], ["renda-imobiliaria", 20, 400], ["acoes", 25, 550]] as const) {
    it(`${base} restores its previous range with a separate 20-day plan`, () => {
      const id = `${base}-flexivel`;
      expect(getPlano(id)?.liquidezDias).toBe(20);
      expect(validarAplicacao(id, min)).toBeNull();
      expect(validarAplicacao(id, max)).toBeNull();
      expect(validarAplicacao(id, (min + max) / 2)).toBeNull();
      expect(validarAplicacao(id, min - 0.01)).not.toBeNull();
      expect(validarAplicacao(id, max + 0.01)).not.toBeNull();
      expect(cicloDias(id)).toBe(0);
    });
  }
  it("retains all ten existing plans and adds six distinct choices", () => {
    expect(PLANOS).toHaveLength(16);
    expect(new Set(PLANOS.map((p) => p.id)).size).toBe(16);
    expect(getPlano("gratis-3")?.gratis).toBe(true);
  });
  for (const [id, amount] of [["pos-fixado", 100], ["prazo-fixo", 250], ["imobiliario", 400], ["multimercado", 600], ["renda-imobiliaria", 800], ["acoes", 1000]] as const) {
    it(`${id} accepts only its fixed price`, () => {
      expect(validarAplicacao(id, amount)).toBeNull();
      expect(validarAplicacao(id, amount - 1)).not.toBeNull();
      expect(validarAplicacao(id, amount + 1)).not.toBeNull();
    });
  }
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
