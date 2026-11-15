// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, afterAll, expect, it } from "vitest";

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

it("accepts yesterday's confirmed paid customer at 11:29:59 Brasília through the RPC and insertion guard", async () => {
  await db.exec("SET app.test_time='2026-11-15T11:29:59-03:00'");
  const result = await db.query<{ amount: string }>("select (request_withdrawal(10,'fictional-pix')).amount");
  expect(Number(result.rows[0]?.amount)).toBe(10);
});
it("rejects at exactly 11:30 Brasília without inserting another withdrawal", async () => {
  await db.exec("SET app.test_time='2026-11-15T11:30:00-03:00'");
  await expect(db.query("select request_withdrawal(10,'fictional-pix')")).rejects.toThrow("Saques");
  const result = await db.query<{ count: number }>("select count(*)::int as count from withdrawals");
  expect(result.rows[0]?.count).toBe(1);
});