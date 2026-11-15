// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, afterAll, it, expect } from "vitest";

const db = new PGlite();
beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE FUNCTION assert_account_access() RETURNS void LANGUAGE plpgsql AS $$ BEGIN IF current_setting('app.allowed',true)<>'true' THEN RAISE EXCEPTION 'Acesso negado'; END IF; END $$;
    CREATE TABLE investments(user_id uuid,amount numeric,status text,confirmed_at timestamptz,plan_id text,cancelled_at timestamptz);
    CREATE TABLE withdrawals(user_id uuid,net_amount numeric,status text,processed_at timestamptz);
    INSERT INTO investments SELECT ('00000000-0000-4000-8000-'||lpad(x::text,12,'0'))::uuid,101,'ativo',date_trunc('week',now() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo'-interval '1 day','pos-fixado',null FROM generate_series(1,7) x;
    INSERT INTO withdrawals SELECT ('00000000-0000-4000-8000-'||lpad(x::text,12,'0'))::uuid,9,'pago',date_trunc('week',now() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo'-interval '1 day' FROM generate_series(1,4) x;
  `);
  await db.exec(readFileSync("drizzle/migrations/0035_privacy_safe_collective_activity.sql","utf8"));
  await db.exec("SET app.allowed='true'; SET ROLE authenticated");
},30000);
afterAll(() => db.close());
it("returns only cohort fields with totals floored to hundreds and customers to fives",async () => {
  const rows=(await db.query<{ amount_floor: number; customers_floor: number }>(`SELECT * FROM collective_activity_banner()`)).rows;
  expect(rows).toHaveLength(1);
  expect(Object.keys(rows[0] ?? {}).sort()).toEqual(['amount_floor','category','customers_floor','week_start']);
  expect(Number(rows[0]?.['amount_floor'])).toBe(700);
  expect(rows[0]?.['customers_floor']).toBe(5);
});
it("suppresses groups below five distinct customers",async () => {
  expect((await db.query(`SELECT * FROM collective_activity_banner() WHERE category='withdrawals'`)).rows).toHaveLength(0);
});
it("excludes the current week, cancelled/free/unconfirmed investments and pending payments",async () => {
  await db.exec("RESET ROLE");
  await db.exec(`INSERT INTO investments VALUES(gen_random_uuid(),999999,'ativo',now(),'pos-fixado',null),(gen_random_uuid(),999999,'ativo',now()-interval '7 days','gratis-3',null),(gen_random_uuid(),999999,'pendente',null,'pos-fixado',null),(gen_random_uuid(),999999,'ativo',now()-interval '7 days','pos-fixado',now()); INSERT INTO withdrawals VALUES(gen_random_uuid(),999999,'pendente',now()-interval '7 days'); SET ROLE authenticated`);
  expect(Number((await db.query<{ amount_floor: number }>(`SELECT amount_floor FROM collective_activity_banner() WHERE category='investments'`)).rows[0]?.amount_floor)).toBe(700);
});
it("suppresses a group with one customer contributing half or more",async () => {
  await db.exec(`RESET ROLE; INSERT INTO investments VALUES('00000000-0000-4000-8000-000000000001',1000,'ativo',date_trunc('week',now() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo'-interval '1 day','pos-fixado',null); SET ROLE authenticated`);
  expect((await db.query(`SELECT * FROM collective_activity_banner()`)).rows).toHaveLength(0);
});
it("rejects anonymous and blocked callers",async () => {
  await db.exec("RESET ROLE; SET ROLE anon");
  await expect(db.query("SELECT * FROM collective_activity_banner()")).rejects.toThrow('permission denied');
  await db.exec("RESET ROLE; SET ROLE authenticated; SET app.allowed='false'");
  await expect(db.query("SELECT * FROM collective_activity_banner()")).rejects.toThrow('Acesso negado');
});