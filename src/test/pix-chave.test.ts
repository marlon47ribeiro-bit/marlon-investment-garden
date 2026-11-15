import { describe, expect, it } from "vitest";
import { normalizarChavePix, validarChavePix } from "@/lib/saques";

describe("validarChavePix", () => {
  it("aceita CPF com ou sem formatação", () => {
    expect(validarChavePix("cpf", "123.456.789-09")).toBeNull();
    expect(validarChavePix("cpf", "12345678909")).toBeNull();
  });
  it("rejeita CPF com tamanho errado", () => {
    expect(validarChavePix("cpf", "123.456.789-0")).toMatch(/CPF/);
    expect(validarChavePix("cpf", "123456789099")).toMatch(/CPF/);
    expect(validarChavePix("cpf", "abc")).toMatch(/CPF/);
  });
  it("aceita e-mail válido e rejeita inválido", () => {
    expect(validarChavePix("email", "Cliente@Exemplo.com")).toBeNull();
    expect(validarChavePix("email", "sem-arroba")).toMatch(/e-mail/);
    expect(validarChavePix("email", "a@b")).toMatch(/e-mail/);
  });
  it("aceita celular com DDD, com ou sem +55", () => {
    expect(validarChavePix("celular", "+55 11 99999-9999")).toBeNull();
    expect(validarChavePix("celular", "11999999999")).toBeNull();
    expect(validarChavePix("celular", "5511987654321")).toBeNull();
  });
  it("rejeita celular sem DDD ou curto demais", () => {
    expect(validarChavePix("celular", "99999-9999")).toMatch(/celular/);
    expect(validarChavePix("celular", "123")).toMatch(/celular/);
  });
  it("aceita chave aleatória no formato UUID e rejeita texto livre", () => {
    expect(validarChavePix("aleatoria", "A1B2C3D4-E5F6-7890-ABCD-EF1234567890")).toBeNull();
    expect(validarChavePix("aleatoria", "minha-chave")).toMatch(/aleatória/);
    expect(validarChavePix("aleatoria", "a1b2c3d4e5f6")).toMatch(/aleatória/);
  });
});

describe("normalizarChavePix", () => {
  it("remove formatação do CPF e do celular", () => {
    expect(normalizarChavePix("cpf", "123.456.789-09")).toBe("12345678909");
    expect(normalizarChavePix("celular", "+55 (11) 99999-9999")).toBe("+5511999999999");
  });
  it("padroniza e-mail e chave aleatória em minúsculas", () => {
    expect(normalizarChavePix("email", " Cliente@Exemplo.com ")).toBe("cliente@exemplo.com");
    expect(normalizarChavePix("aleatoria", "A1B2C3D4-E5F6-7890-ABCD-EF1234567890")).toBe("a1b2c3d4-e5f6-7890-abcd-ef1234567890");
  });
});
