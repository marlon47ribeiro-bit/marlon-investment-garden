// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, afterAll, expect, it } from "vitest";
const db = new PGlite();
const admin = "00000000-0000-4000-8000-000000000001";
const customer = "00000000-0000-4000-8000-000000000002";
let messageId = "";
beforeAll(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth; CREATE SCHEMA realtime;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('app.uid',true),'')::uuid $$;
    CREATE FUNCTION assert_account_access() RETURNS void LANGUAGE plpgsql AS $$ BEGIN IF auth.uid() IS NULL OR current_setting('app.banned',true)='true' THEN RAISE EXCEPTION 'Acesso negado'; END IF; END $$;
    CREATE FUNCTION account_access_allowed() RETURNS boolean LANGUAGE sql AS $$ SELECT auth.uid() IS NOT NULL $$;
    CREATE FUNCTION has_role(uuid,text) RETURNS boolean LANGUAGE sql AS $$ SELECT $1=auth.uid() AND $1='${admin}'::uuid $$;
    CREATE TABLE realtime.test_events(payload jsonb,event text,topic text,private boolean);
    CREATE FUNCTION realtime.send(jsonb,text,text,boolean) RETURNS void LANGUAGE plpgsql AS $$ BEGIN INSERT INTO realtime.test_events VALUES($1,$2,$3,$4); END $$;
    CREATE FUNCTION realtime.topic() RETURNS text LANGUAGE sql AS $$ SELECT ''::text $$;
    CREATE TABLE realtime.messages(id uuid); ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;
    CREATE TABLE profiles(user_id uuid PRIMARY KEY,code text); CREATE TABLE account_bans(user_id uuid);
    INSERT INTO profiles VALUES('${admin}','ADMIN1'),('${customer}','CLIENT1');`);
  await db.exec(readFileSync('drizzle/migrations/0036_authenticated_community_chat.sql','utf8'));
  await db.exec(`SET ROLE authenticated; SET app.uid='${customer}'; SET app.banned='false'`);
},30000);
afterAll(() => db.close());
it('automatically permits a registered customer to send and read without membership setup',async () => {
  messageId=(await db.query<{ id: string }>(`SELECT send_community_message('Olá comunidade') id`)).rows[0]?.id ?? '';
  expect(messageId).toMatch(/^[0-9a-f-]{36}$/);
  const rows=(await db.query<{ body: string; mine: boolean }>('SELECT * FROM list_community_messages()')).rows;
  expect(rows[0]?.body).toBe('Olá comunidade'); expect(rows[0]?.mine).toBe(true);
});
it('shows another customer only the sender code and message, not account UUID or email',async () => {
  await db.exec(`SET app.uid='${admin}'`);
  const rows=(await db.query<{ sender_code: string; mine: boolean }>('SELECT * FROM list_community_messages()')).rows;
  expect(rows[0]?.sender_code).toBe('CLIENT1'); expect(rows[0]?.mine).toBe(false);
  expect(Object.keys(rows[0] ?? {}).sort()).toEqual(['body','id','mine','sender_code','sent_at']);
});
it('limits a customer to one message per three seconds',async () => {
  await db.exec(`SET app.uid='${customer}'`);
  await expect(db.query(`SELECT send_community_message('Segunda')`)).rejects.toThrow('3 segundos');
});
it('rejects empty or oversized messages',async () => {
  await expect(db.query(`SELECT send_community_message('   ')`)).rejects.toThrow('1.000');
  await expect(db.query(`SELECT send_community_message(repeat('x',1001))`)).rejects.toThrow('1.000');
});
it('blocks direct table reads/writes and customer moderation',async () => {
  await expect(db.query('SELECT * FROM community_messages')).rejects.toThrow('permission denied');
  await expect(db.query(`UPDATE community_messages SET body='Alterado'`)).rejects.toThrow('permission denied');
  await expect(db.query(`SELECT hide_community_message($1)`,[messageId])).rejects.toThrow('Acesso negado');
});
it('lets an administrator hide abuse without deleting the original',async () => {
  await db.exec(`SET app.uid='${admin}'`);
  await db.query('SELECT hide_community_message($1)',[messageId]);
  expect((await db.query('SELECT * FROM list_community_messages()')).rows).toHaveLength(0);
  await db.exec('RESET ROLE');
  expect((await db.query<{ body: string }>('SELECT body FROM community_messages')).rows[0]?.body).toBe('Olá comunidade');
});
it('denies banned and anonymous accounts',async () => {
  await db.exec(`SET ROLE authenticated; SET app.uid='${customer}'; SET app.banned='true'`);
  await expect(db.query('SELECT * FROM list_community_messages()')).rejects.toThrow('Acesso negado');
  await expect(db.query(`SELECT send_community_message('Bloqueado')`)).rejects.toThrow('Acesso negado');
  await db.exec('RESET ROLE; SET ROLE anon');
  await expect(db.query('SELECT * FROM list_community_messages()')).rejects.toThrow('permission denied');
});
it('broadcasts only empty private events to registered recipients',async () => {
  await db.exec('RESET ROLE');
  const events=(await db.query<{payload: object; event: string; topic: string; private: boolean}>('SELECT * FROM realtime.test_events')).rows;
  expect(events).toHaveLength(4);
  expect(events.map(e=>e.topic).sort()).toEqual([`community-chat:${admin}`,`community-chat:${admin}`,`community-chat:${customer}`,`community-chat:${customer}`].sort());
  for(const event of events) {
    expect(event.payload).toEqual({}); expect(event.private).toBe(true); expect(event.event).toBe('chat-changed');
  }
});
it('cannot send a message as an identity without a registered profile',async () => {
  await db.exec("SET ROLE authenticated; SET app.banned='false'; SET app.uid='00000000-0000-4000-8000-000000000099'");
  await expect(db.query("SELECT send_community_message('Sem cadastro')")).rejects.toThrow('foreign key');
});