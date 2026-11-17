import { describe, expect, it } from "vitest";
import { AVISO_SAQUES_PAUSADOS, AVISO_SAQUE_EM_ANDAMENTO, bloqueioLimiteSaque } from "@/lib/saques";

describe("bloqueioLimiteSaque", () => {
  it("bloqueia como 'pausado' quando os saques estão suspensos, mesmo sem pedido em andamento", () => {
    expect(bloqueioLimiteSaque({ pausado: true, temPendente: false })).toBe("pausado");
  });

  it("a suspensão geral tem prioridade sobre o pedido em andamento", () => {
    expect(bloqueioLimiteSaque({ pausado: true, temPendente: true })).toBe("pausado");
  });

  it("bloqueia como 'em_andamento' quando o cliente já tem um saque pendente", () => {
    expect(bloqueioLimiteSaque({ pausado: false, temPendente: true })).toBe("em_andamento");
  });

  it("não bloqueia quando os saques estão liberados e não há pedido em andamento", () => {
    expect(bloqueioLimiteSaque({ pausado: false, temPendente: false })).toBeNull();
  });
});

describe("avisos de limite de saque", () => {
  it("o aviso de suspensão informa que os saques serão liberados no lançamento", () => {
    expect(AVISO_SAQUES_PAUSADOS).toContain("liberados no lançamento");
  });

  it("o aviso de saque em andamento informa o limite de um saque por cliente", () => {
    expect(AVISO_SAQUE_EM_ANDAMENTO).toContain("apenas um saque em andamento");
  });
});
