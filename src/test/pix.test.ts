import { describe, expect, it } from "vitest";
import { gerarPixCopiaECola } from "@/lib/pix";
import { PIX_CHAVE } from "@/lib/planos";

describe("Pix copia e cola", () => {
  it("usa a chave marlon.47ribeiro@gmail.com", () => {
    expect(PIX_CHAVE).toBe("marlon.47ribeiro@gmail.com");
  });
  it("inclui a chave e o valor da aplicação", () => {
    const code = gerarPixCopiaECola({ chave: PIX_CHAVE, valor: 100, nome: "Marlon Ribeiro", cidade: "Sao Paulo" });
    expect(code).toContain("0126marlon.47ribeiro@gmail.com");
    expect(code).toContain("5406100.00");
  });
  it("calcula o CRC igual ao exemplo oficial do Banco Central", () => {
    const code = gerarPixCopiaECola({ chave: "123e4567-e12b-12d1-a456-426655440000", valor: 1, nome: "Fulano de Tal", cidade: "BRASILIA" });
    expect(code.slice(-8, -4)).toBe("6304");
    expect(code).toMatch(/^000201/);
  });
});
