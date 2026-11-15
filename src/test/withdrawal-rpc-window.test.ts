// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, afterAll, beforeEach, afterEach, expect, it } from "vitest";
import { motivoBloqueioEspecial, elegivelSaqueEspecial } from "@/lib/saques";

const db = new PGlite();
const owner = "00000000-0000-4000-8000-000000000002";
beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT '${owner}'::uuid $$;
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$ SELECT '{"email":"fictional@example.test"}'::jsonb $$;
    CREATE FUNCTION public.assert_account_access() RETURNS void LANGUAGE plpgsql AS $$ BEGIN RETURN; END $$;
    CREATE FUNCTION public.has_paid_plan(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;
    CREATE FUNCTION public.my_withdrawal_balance() RETURNS numeric LANGUAGE sql AS $$ SELECT 20::numeric $$;
    CREATE TABLE public.withdrawals(user_id uuid,user_email text,amount numeric,fee numeric,net_amount numeric,pix_key text);
    CREATE TABLE public.investments(user_id uuid,status text,cancelled_at timestamptz,amount numeric,plan_id text,created_at timestamptz,confirmed_at timestamptz);
    INSERT INTO public.investments VALUES('${owner}','ativo',null,100,'pos-fixado','2026-11-14T10:00:00-03:00','2026-11-14T11:00:00-03:00');
    CREATE FUNCTION public.fixture_clock() RETURNS timestamptz LANGUAGE sql AS $$ SELECT current_setting('app.test_time')::timestamptz $$;
    SET app.test_time='2026-11-15T09:29:59-03:00';
  `);
  const atomic = readFileSync("drizzle/migrations/0012_atomic_withdrawal_balance.sql", "utf8");
  await db.exec(atomic.slice(atomic.indexOf("CREATE OR REPLACE FUNCTION public.request_withdrawal")));
  await db.exec(readFileSync("drizzle/migrations/0024_one_day_withdrawal_window_november_15.sql", "utf8"));
  await db.exec(readFileSync("drizzle/migrations/0025_special_withdrawals_require_november_14_purchase.sql", "utf8"));
  // Reproduce the stale Sunday rejection before applying the actual fix.
  await expect(db.query("select request_withdrawal(10,'fictional-pix')")).rejects.toThrow("Saques");
  await db.exec(readFileSync("drizzle/migrations/0040_shared_withdrawal_rpc_window.sql", "utf8"));
  await db.exec(readFileSync("drizzle/migrations/0041_extend_november15_withdrawals_1030.sql", "utf8"));
  await db.exec(readFileSync("drizzle/migrations/0042_extend_november15_withdrawals_1130.sql", "utf8"));
  // Only the isolated database clock is substituted; production keeps clock_timestamp.
  await db.exec(`DO $$ DECLARE f record; BEGIN FOR f IN SELECT oid FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('request_withdrawal','assert_special_withdrawal_eligible','enforce_withdrawal_window') LOOP EXECUTE replace(pg_get_functiondef(f.oid),'clock_timestamp()','public.fixture_clock()'); END LOOP; END $$;
    CREATE TRIGGER withdrawal_hours BEFORE INSERT ON public.withdrawals FOR EACH ROW EXECUTE FUNCTION public.enforce_withdrawal_window();`);
}, 30000);
afterAll(() => db.close());
beforeEach(() => db.exec("BEGIN"));
afterEach(() => db.exec("ROLLBACK"));

it.each(["08:30:00", "09:30:00", "09:37:00", "10:30:00", "11:00:00", "11:29:59"])("accepts yesterday's confirmed paid customer at %s Brasília and reads back the request", async (time) => {
  await db.exec(`SET app.test_time='2026-11-15T${time}-03:00'`);
  await db.query("select request_withdrawal(10,'fictional-pix')");
  const result = await db.query<{ amount: string; fee: string; net_amount: string; user_id: string }>("select amount, fee, net_amount, user_id from withdrawals");
  expect(result.rows).toHaveLength(1);
  expect(Number(result.rows[0]?.amount)).toBe(10);
  expect(Number(result.rows[0]?.fee)).toBe(1);
  expect(Number(result.rows[0]?.net_amount)).toBe(9);
  expect(result.rows[0]?.user_id).toBe(owner);
});
it("rejects at exactly 11:30 Brasília without inserting another withdrawal", async () => {
  await db.exec("SET app.test_time='2026-11-15T11:30:00-03:00'; SAVEPOINT rejected_request");
  await expect(db.query("select request_withdrawal(10,'fictional-pix')")).rejects.toThrow("Saques");
  await db.exec("ROLLBACK TO SAVEPOINT rejected_request");
  const result = await db.query<{ count: number }>("select count(*)::int as count from withdrawals");
  expect(result.rows[0]?.count).toBe(0);
});

it.each([
  ["payment not confirmed", "confirmed_at=NULL"],
  ["confirmation today", "confirmed_at='2026-11-15T00:00:00-03:00'"],
  ["purchase before yesterday", "created_at='2026-11-13T23:59:59-03:00'"],
  ["cancelled plan", "cancelled_at='2026-11-14T12:00:00-03:00'"],
  ["free plan", "plan_id='gratis-3', amount=0"],
  ["another customer's plan", "user_id='00000000-0000-4000-8000-000000000003'"],
])("rejects %s through the actual withdrawal RPC", async (_, changes) => {
  await db.exec(`SET app.test_time='2026-11-15T09:37:00-03:00'; UPDATE investments SET ${changes}`);
  await expect(db.query("select request_withdrawal(10,'fictional-pix')")).rejects.toThrow("comprado e confirmado em 14/11");
});

it("accepts UTC dates on November 15 that are still yesterday in Brasília", async () => {
  await db.exec("SET app.test_time='2026-11-15T09:37:00-03:00'; UPDATE investments SET created_at='2026-11-15T01:00:00Z', confirmed_at='2026-11-15T02:59:59Z'");
  await db.query("select request_withdrawal(10,'fictional-pix')");
  const result = await db.query<{ count: number }>("select count(*)::int as count from withdrawals");
  expect(result.rows[0]?.count).toBe(1);
});

it("still rejects insufficient spendable balance for an otherwise eligible customer", async () => {
  await db.exec("SET app.test_time='2026-11-15T09:37:00-03:00'; CREATE OR REPLACE FUNCTION public.my_withdrawal_balance() RETURNS numeric LANGUAGE sql AS $$ SELECT 9.99::numeric $$");
  await expect(db.query("select request_withdrawal(10,'fictional-pix')")).rejects.toThrow("Saldo disponível insuficiente");
});

it.each([
  ["no purchase", "DELETE FROM investments", "sem_compra_ontem"],
  ["free plan only", "UPDATE investments SET plan_id='gratis-3', amount=0", "sem_compra_ontem"],
  ["unconfirmed deposit", "UPDATE investments SET status='pendente', confirmed_at=NULL", "deposito_nao_confirmado"],
  ["confirmation today", "UPDATE investments SET confirmed_at='2026-11-15T00:00:00-03:00'", "confirmacao_fora_de_ontem"],
  ["purchase before yesterday", "UPDATE investments SET created_at='2026-11-13T10:00:00-03:00'", "sem_compra_ontem"],
  ["cancelled plan", "UPDATE investments SET cancelled_at='2026-11-14T12:00:00-03:00'", "plano_indisponivel"],
  ["refused plan", "UPDATE investments SET status='recusado'", "plano_indisponivel"],
  ["different plans for purchase and confirmation", `UPDATE investments SET confirmed_at='2026-11-15T00:00:00-03:00'; INSERT INTO investments VALUES('${owner}','ativo',NULL,100,'pos-fixado','2026-11-13T10:00:00-03:00','2026-11-14T11:00:00-03:00')`, "confirmacao_fora_de_ontem"],
  ["another account's eligible plan", "UPDATE investments SET user_id='00000000-0000-4000-8000-000000000003'", "sem_compra_ontem"],
  ["eligible customer", "SELECT 1", undefined],
  ["eligible cycle customer", "UPDATE investments SET plan_id='ciclo-7'", undefined],
] as Array<[string, string, string | undefined]>)("notice and database rule agree for fictional %s", async (_, setup, expectedCode) => {
  await db.exec(`SET app.test_time='2026-11-15T09:50:00-03:00'; ${setup}`);
  // A second account exists in every scenario but must never affect the notice.
  await db.exec("INSERT INTO investments VALUES('00000000-0000-4000-8000-000000000004','ativo',NULL,999,'pos-fixado','2026-11-14T10:00:00-03:00','2026-11-14T11:00:00-03:00')");
  type OwnPlan = { user_id: string; created_at: string; confirmed_at: string | null; status: string; cancelled_at: string | null; plan_id: string; amount: string };
  const own = await db.query<OwnPlan>("SELECT user_id, created_at::text, confirmed_at::text, status, cancelled_at::text, plan_id, amount::text FROM investments WHERE user_id=auth.uid()");
  expect(own.rows.every(plan => plan.user_id === owner)).toBe(true);
  const at = new Date("2026-11-15T09:50:00-03:00");
  const notice = motivoBloqueioEspecial(own.rows, at);
  expect(notice?.codigo).toBe(expectedCode);
  const rule = await db.query<{ eligible: boolean }>("SELECT special_withdrawal_eligible(public.fixture_clock()) AS eligible");
  expect(rule.rows[0]?.eligible).toBe(expectedCode === undefined);
  expect(elegivelSaqueEspecial(own.rows, at)).toBe(rule.rows[0]?.eligible);
  if (expectedCode === undefined) {
    expect(notice).toBeNull();
    await db.query("SELECT request_withdrawal(10,'fictional-pix')");
    const saved = await db.query<{ user_id: string; amount: string }>("SELECT user_id, amount::text FROM withdrawals WHERE user_id=auth.uid()");
    expect(saved.rows).toEqual([{ user_id: owner, amount: "10" }]);
  } else {
    await db.exec("SAVEPOINT blocked_attempt");
    await expect(db.query("SELECT request_withdrawal(10,'fictional-pix')")).rejects.toThrow("comprado e confirmado em 14/11");
    await db.exec("ROLLBACK TO SAVEPOINT blocked_attempt");
    const saved = await db.query<{ count: number }>("SELECT count(*)::int AS count FROM withdrawals");
    expect(saved.rows[0]?.count).toBe(0);
  }
});