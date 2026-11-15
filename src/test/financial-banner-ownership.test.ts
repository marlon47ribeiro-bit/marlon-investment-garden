// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, afterAll, it, expect } from "vitest";

const db = new PGlite();
const admin = "00000000-0000-4000-8000-000000000001";
const customer = "00000000-0000-4000-8000-000000000002";
const other = "00000000-0000-4000-8000-000000000003";
const functions = ["confirmed_investment_banner", "confirmed_investment_banner_with_time", "paid_withdrawal_banner", "paid_withdrawal_banner_with_time"];
beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth TO authenticated;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('app.uid',true),'')::uuid $$;
    CREATE FUNCTION public.has_role(uuid,text) RETURNS boolean LANGUAGE sql AS $$ SELECT $1=auth.uid() AND $1='${admin}'::uuid AND $2='admin' $$;
    CREATE FUNCTION public.assert_account_access() RETURNS void LANGUAGE plpgsql AS $$ BEGIN IF auth.uid() IS NULL OR current_setting('app.banned',true)='true' THEN RAISE EXCEPTION 'Acesso negado'; END IF; END $$;
    CREATE TABLE profiles(user_id uuid,code text);
    CREATE TABLE investments(id uuid DEFAULT gen_random_uuid(),user_id uuid,amount numeric,plan_id text,status text,confirmed_at timestamptz,created_at timestamptz DEFAULT now(),cancelled_at timestamptz);
    CREATE TABLE withdrawals(id uuid DEFAULT gen_random_uuid(),user_id uuid,net_amount numeric,status text,processed_at timestamptz,requested_at timestamptz DEFAULT now());
    INSERT INTO profiles VALUES('${customer}','OWN001'),('${other}','OTHER1');
    INSERT INTO investments(user_id,amount,plan_id,status,confirmed_at) VALUES
      ('${customer}',30,'ciclo-7','ativo',now()),('${other}',50,'ciclo-15','ativo',now()),
      ('${customer}',150,'ciclo-30','pendente',null),('${customer}',0,'gratis-3','ativo',now());
    INSERT INTO investments(user_id,amount,plan_id,status,confirmed_at,cancelled_at) VALUES ('${customer}',100,'pos-fixado','ativo',now(),now());
    INSERT INTO withdrawals(user_id,net_amount,status,processed_at) VALUES ('${customer}',9,'pago',now()),('${other}',18,'pago',now()),('${customer}',27,'pendente',null);
  `);
  await db.exec(readFileSync("drizzle/migrations/0034_owner_scoped_financial_banners.sql","utf8"));
},30000);
afterAll(() => db.close());
for (const fn of functions) {
  it(`${fn}: customer sees only own eligible records`,async () => {
    await db.exec(`RESET ROLE; SET ROLE authenticated; SET app.uid='${customer}'; SET app.banned='false'`);
    const rows = (await db.query<{ client_code: string; amount: number }>(`SELECT * FROM ${fn}()`)).rows;
    expect(rows).toHaveLength(1);
    expect(rows[0]?.client_code).toBe("OWN001");
    expect(Number(rows[0]?.amount)).toBe(fn.startsWith("confirmed") ? 30 : 9);
  });
  it(`${fn}: administrator sees both customers`,async () => {
    await db.exec(`RESET ROLE; SET ROLE authenticated; SET app.uid='${admin}'`);
    expect((await db.query<{ client_code: string }>(`SELECT * FROM ${fn}()`)).rows.map(r => r.client_code).sort()).toEqual(["OTHER1","OWN001"]);
  });
  it(`${fn}: anonymous and banned callers are denied`,async () => {
    await db.exec("RESET ROLE; SET ROLE anon; SET app.uid=''");
    await expect(db.query(`SELECT * FROM ${fn}()`)).rejects.toThrow("permission denied");
    await db.exec(`RESET ROLE; SET ROLE authenticated; SET app.uid='${customer}'; SET app.banned='true'`);
    await expect(db.query(`SELECT * FROM ${fn}()`)).rejects.toThrow("Acesso negado");
    await db.exec("SET app.banned='false'");
  });
}