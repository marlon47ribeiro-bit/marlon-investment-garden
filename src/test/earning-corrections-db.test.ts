// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, it } from "vitest";

const db = new PGlite();
const admin = "00000000-0000-4000-8000-000000000001";
const owner = "00000000-0000-4000-8000-000000000002";
const inv = "00000000-0000-4000-8000-000000000003";
const earning = "00000000-0000-4000-8000-000000000004";
const request = "00000000-0000-4000-8000-000000000005";
const correction = (amount: number, expected: number, id = request) => db.query(`select * from public.correct_daily_earning($1,$2,$3,'Correção fictícia',$4)`, [earning, amount, expected, id]);
beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('app.uid',true),'')::uuid $$;
    CREATE FUNCTION public.has_role(uuid,text) RETURNS boolean LANGUAGE sql AS $$ SELECT $1='${admin}'::uuid AND $2='admin' $$;
    CREATE FUNCTION public.account_access_allowed() RETURNS boolean LANGUAGE sql AS $$ SELECT auth.uid() IS NOT NULL $$;
    CREATE FUNCTION public.assert_account_access() RETURNS void LANGUAGE plpgsql AS $$ BEGIN IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Acesso negado'; END IF; END $$;
    CREATE FUNCTION public.notify_admin_balance_change() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NULL; END $$;
    CREATE FUNCTION public.investment_cycle_days(text) RETURNS integer LANGUAGE sql AS $$ SELECT CASE WHEN $1='ciclo-7' THEN 7 ELSE 0 END $$;
    CREATE TABLE public.profiles(user_id uuid PRIMARY KEY);
    CREATE TABLE public.investments(id uuid PRIMARY KEY,user_id uuid,confirmed_at timestamptz,status text,plan_id text,cancelled_at timestamptz);
    CREATE TABLE public.investment_earnings(id uuid PRIMARY KEY,investment_id uuid,user_id uuid,amount numeric);
    CREATE TABLE public.checkins(user_id uuid,amount numeric,paid boolean);
    CREATE TABLE public.code_rewards(user_id uuid,amount numeric);
    CREATE TABLE public.referral_spins(user_id uuid,amount numeric,spun_at timestamptz);
    CREATE TABLE public.withdrawals(user_id uuid,investment_id uuid,amount numeric,status text);
    CREATE TABLE public.account_bans(user_id uuid);
    INSERT INTO profiles VALUES('${admin}'),('${owner}');
    INSERT INTO investments VALUES('${inv}','${owner}',now()-interval '1 day','ativo','gratis-3',null);
    INSERT INTO investment_earnings VALUES('${earning}','${inv}','${owner}',10);
  `);
  await db.exec(readFileSync("drizzle/migrations/0031_immutable_earning_corrections.sql", "utf8"));
  await db.exec(readFileSync("drizzle/migrations/0032_restrict_earning_adjustment_writes.sql", "utf8"));
  await db.exec(`SET app.uid='${admin}'`);
}, 30000);
afterAll(() => db.close());

it("executes correction and retry only once, preserving original and balances", async () => {
  await correction(7, 10);
  await correction(7, 10);
  const result = await db.query<{ original: number; count: number; balance: number }>(`select (select amount from investment_earnings where id='${earning}') as original,(select count(*)::int from earning_adjustments) as count, earnings_account_balance('${owner}') as balance`);
  expect(Number(result.rows[0]?.original)).toBe(10);
  expect(result.rows[0]?.count).toBe(1);
  expect(Number(result.rows[0]?.balance)).toBe(7);
});
it("rejects stale corrections", async () => {
  await expect(correction(8, 10, "00000000-0000-4000-8000-000000000006")).rejects.toThrow("O rendimento mudou");
});
it("rejects reductions below reserved withdrawal amounts", async () => {
  await db.exec(`INSERT INTO withdrawals VALUES('${owner}',null,6,'pendente')`);
  await expect(correction(0, 7, "00000000-0000-4000-8000-000000000007")).rejects.toThrow("A redução ultrapassa");
  expect(Number((await db.query<{ balance: number }>(`select earnings_account_balance('${owner}') as balance`)).rows[0]?.balance)).toBe(1);
});
it("excludes unreleased cycle corrections", async () => {
  await db.exec(`UPDATE investments SET plan_id='ciclo-7' WHERE id='${inv}'`);
  expect(Number((await db.query<{ balance: number }>(`select earnings_account_balance('${owner}') as balance`)).rows[0]?.balance)).toBe(-6);
  await db.exec(`UPDATE investments SET plan_id='gratis-3' WHERE id='${inv}'`);
});
it("rejects non-administrators and the administrator's own earnings", async () => {
  await db.exec(`SET app.uid='${owner}'`);
  await expect(correction(8, 7)).rejects.toThrow("Acesso negado");
  await db.exec(`SET app.uid='${admin}'; UPDATE investment_earnings SET user_id='${admin}' WHERE id='${earning}'`);
  await expect(correction(8, 7)).rejects.toThrow("própria conta");
  await db.exec(`UPDATE investment_earnings SET user_id='${owner}' WHERE id='${earning}'`);
});
it("makes adjustments immutable and disallows direct customer writes", async () => {
  await expect(db.exec(`UPDATE earning_adjustments SET reason='Alterado'`)).rejects.toThrow("Correções preservadas");
  const permissions = await db.query<{ allowed: boolean }>(`select has_table_privilege('authenticated','public.earning_adjustments','INSERT') as allowed`);
  expect(permissions.rows[0]?.allowed).toBe(false);
});