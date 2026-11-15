// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, afterAll, it, expect } from "vitest";

const db = new PGlite();
const admin = "00000000-0000-4000-8000-000000000001";
const customer = "00000000-0000-4000-8000-000000000002";
const otherAdmin = "00000000-0000-4000-8000-000000000003";
beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    GRANT USAGE ON SCHEMA auth TO authenticated;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('app.uid',true),'')::uuid $$;
    CREATE TYPE public.app_role AS ENUM ('admin','user');
    CREATE TABLE public.user_roles(user_id uuid,role public.app_role);
    INSERT INTO user_roles VALUES('${admin}','admin'),('${otherAdmin}','admin');
    CREATE FUNCTION public.account_access_allowed() RETURNS boolean LANGUAGE sql AS $$ SELECT auth.uid() IS NOT NULL $$;
    CREATE TABLE checkins(id uuid,user_id uuid,user_email text,amount numeric,paid boolean,paid_at timestamptz,created_at timestamptz);
    INSERT INTO checkins VALUES('${admin}','${admin}',null,1,false,null,now()),('${customer}','${customer}',null,2,false,null,now());
    GRANT SELECT,UPDATE ON checkins TO authenticated;
    ALTER TABLE checkins ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "read" ON checkins FOR SELECT TO authenticated USING(true);
    CREATE POLICY "Admins update checkins" ON checkins FOR UPDATE TO authenticated USING(true) WITH CHECK(true);
  `);
  await db.exec(readFileSync("drizzle/migrations/0033_restrict_role_lookup_and_checkin_updates.sql","utf8"));
}, 30000);
afterAll(() => db.close());
it("permits own role checks but conceals another administrator's role", async () => {
  await db.exec(`SET ROLE authenticated; SET app.uid='${admin}'`);
  const r = await db.query<{ own: boolean; other: boolean }>(`SELECT has_role('${admin}','admin') own,has_role('${otherAdmin}','admin') other`);
  expect(r.rows[0]).toEqual({ own: true, other: false });
});
it("blocks anonymous role enumeration", async () => {
  await db.exec("RESET ROLE; SET ROLE anon");
  await expect(db.query(`SELECT has_role('${admin}','admin')`)).rejects.toThrow("permission denied");
});
it("preserves trusted role checks used to protect administrative accounts", async () => {
  await db.exec("RESET ROLE; SET ROLE service_role; SET app.uid=''");
  expect((await db.query<{ ok: boolean }>(`SELECT has_role('${otherAdmin}','admin') ok`)).rows[0]?.ok).toBe(true);
});
it("blocks amount inflation and ownership changes even for administrators", async () => {
  await db.exec(`RESET ROLE; SET ROLE authenticated; SET app.uid='${admin}'`);
  await expect(db.exec(`UPDATE checkins SET amount=999 WHERE user_id='${admin}'`)).rejects.toThrow("permission denied");
  await expect(db.exec(`UPDATE checkins SET user_id='${admin}' WHERE user_id='${customer}'`)).rejects.toThrow("permission denied");
});
it("allows other customers' payment marking but not own payments or reversal", async () => {
  expect((await db.query(`UPDATE checkins SET paid=true,paid_at=now() WHERE user_id='${admin}' RETURNING id`)).rows).toHaveLength(0);
  expect((await db.query(`UPDATE checkins SET paid=true,paid_at=now() WHERE user_id='${customer}' RETURNING id`)).rows).toHaveLength(1);
  expect((await db.query(`UPDATE checkins SET paid=false,paid_at=null WHERE user_id='${customer}' RETURNING id`)).rows).toHaveLength(0);
  await db.exec("RESET ROLE");
  expect(Number((await db.query<{ amount: number }>(`SELECT amount FROM checkins WHERE user_id='${customer}'`)).rows[0]?.amount)).toBe(2);
});
it("blocks customers from changing payment state", async () => {
  await db.exec(`SET ROLE authenticated; SET app.uid='${customer}'`);
  expect((await db.query(`UPDATE checkins SET paid=true,paid_at=now() WHERE user_id='${admin}' RETURNING id`)).rows).toHaveLength(0);
});