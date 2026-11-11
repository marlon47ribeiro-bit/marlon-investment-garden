import { describe, expect, it } from "vitest";
import { gerarPixCopiaECola, identificadorPix } from "@/lib/pix";
import { PIX_CHAVE } from "@/lib/planos";

describe("Pix copia e cola", () => {
  it("adiciona identificador por aplicação sem substituir a chave Pix atual", () => {
    const txid = identificadorPix("165bbb79-802d-4e6f-aab0-30d4e25e7e69");
    expect(txid).toBe("165bbb79802d4e6faab030d4e");
    const code = gerarPixCopiaECola({ chave: PIX_CHAVE, valor: 30, nome: "Marlon Invest", cidade: "Sao Paulo", txid });
    expect(code).toContain("0126marlon.47ribeiro@gmail.com");
    expect(code).toContain(`0525${txid}`);
    expect(code).not.toBe(gerarPixCopiaECola({ chave: PIX_CHAVE, valor: 30, nome: "Marlon Invest", cidade: "Sao Paulo", txid: identificadorPix("a436a2df-9e42-45de-9bc6-1babcfd0649d") }));
  });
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
