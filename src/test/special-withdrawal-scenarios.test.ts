import { describe, expect, it } from "vitest";
import { elegivelSaqueEspecial, validarSaque, bloqueiosSaque, motivoBloqueioEspecial } from "@/lib/saques";
import { temPlanoPago } from "@/lib/rendimentos";

// In-memory fixtures only: never insert plans, earnings or withdrawals.
const paid = {
  id: "fictional-plan", plan_id: "pos-fixado", amount: 100, status: "ativo",
  created_at: "2026-11-14T10:00:00-03:00", confirmed_at: "2026-11-14T11:00:00-03:00",
  cancelled_at: null as string | null,
};
type Plan = Omit<typeof paid, "confirmed_at"> & { confirmed_at: string | null };

function validation(plans: Plan[], at: string) {
  const agora = new Date(at);
  return validarSaque({ valor: 10, saldo: 20, chavePix: "ficticio@example.test", agora,
    planoPago: temPlanoPago(plans), elegivelEspecial: elegivelSaqueEspecial(plans, agora) });
}

describe("special withdrawals with fictional customer data", () => {
  it.each([
    [[], "sem_compra_ontem"],
    [[{ ...paid, plan_id: "gratis-3", amount: 0 }], "sem_compra_ontem"],
    [[{ ...paid, status: "pendente", confirmed_at: null }], "deposito_nao_confirmado"],
    [[{ ...paid, confirmed_at: "2026-11-15T00:00:00-03:00" }], "confirmacao_fora_de_ontem"],
    [[{ ...paid, cancelled_at: "2026-11-14T12:00:00-03:00" }], "plano_indisponivel"],
    [[{ ...paid, created_at: "2026-11-13T10:00:00-03:00" }], "sem_compra_ontem"],
    [[paid], undefined],
    [[{ ...paid, plan_id: "ciclo-7" }], undefined],
  ] as Array<[Plan[], string | undefined]>)("identifies own payment/purchase condition %# without changing eligibility", (plans, code) => {
    expect(motivoBloqueioEspecial(plans, new Date("2026-11-15T09:48:00-03:00"))?.codigo).toBe(code);
  });
  it("distinguishes closed hours from missing November 14 eligibility, including simultaneous blocks", () => {
    expect(bloqueiosSaque({ agora: new Date("2026-11-15T08:30:00-03:00"), planoPago: true, elegivelEspecial: false })).toEqual(["sem_compra_confirmada_14_11"]);
    expect(bloqueiosSaque({ agora: new Date("2026-11-15T11:30:00-03:00"), planoPago: true, elegivelEspecial: true })).toEqual(["horario_fechado"]);
    expect(bloqueiosSaque({ agora: new Date("2026-11-15T11:30:00-03:00"), planoPago: false, elegivelEspecial: false })).toEqual(["horario_fechado", "sem_compra_confirmada_14_11"]);
    expect(bloqueiosSaque({ agora: new Date("2026-11-16T10:00:00-03:00"), planoPago: false, elegivelEspecial: true })).toEqual(["sem_plano_pago"]);
  });
  const customers: Array<[string, Plan[], boolean]> = [
    ["paid purchase and confirmation on 14/11", [paid], true],
    ["no plan", [], false],
    ["only free plan", [{ ...paid, plan_id: "gratis-3", amount: 0 }], false],
    ["unconfirmed payment", [{ ...paid, status: "pendente", confirmed_at: null }], false],
    ["purchase on 13/11 and confirmation on 14/11", [{ ...paid, created_at: "2026-11-13T12:00:00-03:00" }], false],
    ["purchase on 14/11 and confirmation on 15/11", [{ ...paid, confirmed_at: "2026-11-15T00:00:00-03:00" }], false],
    ["cancelled plan", [{ ...paid, cancelled_at: "2026-11-14T14:00:00-03:00" }], false],
    ["purchase and confirmation split across different plans", [
      { ...paid, created_at: "2026-11-13T12:00:00-03:00" },
      { ...paid, id: "fictional-other-plan", confirmed_at: "2026-11-15T00:00:00-03:00" },
    ], false],
    ["UTC dates on 15/11 but still 14/11 Brasília", [{ ...paid, created_at: "2026-11-15T01:00:00Z", confirmed_at: "2026-11-15T02:59:59Z" }], true],
  ];
  it.each(customers)("%s: correct eligibility at 08:30", (_, plans, allowed) => {
    expect(validation(plans, "2026-11-15T08:30:00-03:00") === null).toBe(allowed);
  });

  it.each([
    ["2026-11-15T08:29:59-03:00", false],
    ["2026-11-15T08:30:00-03:00", true],
    ["2026-11-15T09:29:59-03:00", true],
    ["2026-11-15T09:30:00-03:00", true],
    ["2026-11-15T10:00:00-03:00", true],
    ["2026-11-15T11:29:59-03:00", true],
    ["2026-11-15T11:30:00-03:00", false],
  ] as const)("eligible customer at %s: allowed=%s", (at, allowed) => {
    expect(validation([paid], at) === null).toBe(allowed);
  });

  const oldPlan = { ...paid, created_at: "2026-11-13T10:00:00-03:00", confirmed_at: "2026-11-13T11:00:00-03:00" };
  it.each([
    ["2026-11-16T08:30:00-03:00", false],
    ["2026-11-16T09:59:59-03:00", false],
    ["2026-11-16T10:00:00-03:00", true],
    ["2026-11-16T16:59:59-03:00", true],
    ["2026-11-16T17:00:00-03:00", false],
    ["2026-11-22T08:30:00-03:00", false],
  ] as const)("older paid customer returns to normal rules at %s: allowed=%s", (at, allowed) => {
    expect(validation([oldPlan], at) === null).toBe(allowed);
  });
  it("still requires a paid plan after the special day", () => {
    expect(validation([], "2026-11-16T10:00:00-03:00")).not.toBeNull();
  });
});