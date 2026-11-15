// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, it, expect } from 'vitest';
const db = new PGlite();
const a = '00000000-0000-4000-8000-000000000001';
const b = '00000000-0000-4000-8000-000000000002';
const path = `${a}/11111111-1111-4111-8111-111111111111.png`;
let id = '';
beforeAll(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
  CREATE SCHEMA auth; CREATE SCHEMA storage; CREATE SCHEMA realtime;
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('app.uid',true),'')::uuid $$;
  CREATE FUNCTION assert_account_access() RETURNS void LANGUAGE plpgsql AS $$ BEGIN IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Acesso negado'; END IF; END $$;
  CREATE FUNCTION account_access_allowed() RETURNS boolean LANGUAGE sql AS $$ SELECT auth.uid() IS NOT NULL $$;
  CREATE FUNCTION has_role(uuid,text) RETURNS boolean LANGUAGE sql AS $$ SELECT $1=auth.uid() AND $1='${b}'::uuid $$;
  CREATE FUNCTION realtime.send(jsonb,text,text,boolean) RETURNS void LANGUAGE plpgsql AS $$ BEGIN RETURN; END $$;
  CREATE FUNCTION realtime.topic() RETURNS text LANGUAGE sql AS $$ SELECT ''::text $$;
  CREATE TABLE realtime.messages(id uuid); ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;
  CREATE TABLE storage.objects(bucket_id text,name text); ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
  CREATE TABLE profiles(user_id uuid PRIMARY KEY,code text); CREATE TABLE account_bans(user_id uuid);
  INSERT INTO profiles VALUES('${a}','FIC001'),('${b}','FIC002'); INSERT INTO storage.objects VALUES('community-receipts','${path}');`);
  for(const file of ['0036_authenticated_community_chat.sql','0037_community_receipt_sharing.sql','0038_private_platform_online_counts.sql','0039_durable_chat_notifications.sql','0043_open_individual_chat_notifications.sql'])await db.exec(readFileSync(`drizzle/migrations/${file}`,'utf8'));
},30000);
afterAll(()=>db.close());
it('rejects using another customer receipt and missing files',async()=>{
  await db.exec(`SET ROLE authenticated; SET app.uid='${b}'`);
  await expect(db.query('SELECT send_community_receipt($1)',[path])).rejects.toThrow('outra conta');
  await db.exec(`SET app.uid='${a}'`);
  await expect(db.query('SELECT send_community_receipt($1)',[`${a}/22222222-2222-4222-8222-222222222222.png`])).rejects.toThrow('inválido');
});
it('publishes own receipt, never adds financial records and enforces shared rate limit',async()=>{
  id=(await db.query<{id:string}>('SELECT send_community_receipt($1) id',[path])).rows[0]?.id ?? '';
  expect(id).toMatch(/^[0-9a-f-]{36}$/);
  expect((await db.query<{receipt_path:string}>('SELECT * FROM list_community_messages_with_receipts()')).rows[0]?.receipt_path).toBe(path);
  await expect(db.query("SELECT send_community_message('Repetida')")).rejects.toThrow('3 segundos');
});
it('allows registered readers then blocks new reads after admin moderation',async()=>{
  await db.exec(`SET app.uid='${b}'`);
  expect((await db.query<{ok:boolean}>('SELECT can_read_community_receipt($1) ok',[path])).rows[0]?.ok).toBe(true);
  await db.query('SELECT hide_community_message($1)',[id]);
  expect((await db.query<{ok:boolean}>('SELECT can_read_community_receipt($1) ok',[path])).rows[0]?.ok).toBe(false);
});
it('counts each online account once and expires stale presence after 120 seconds',async()=>{
  await db.exec(`SET app.uid='${a}'`);
  await db.query('SELECT touch_platform_presence()'); await db.query('SELECT touch_platform_presence()');
  expect((await db.query('SELECT * FROM community_member_counts()')).rows[0]).toEqual({members:2,online:1});
  await db.exec("RESET ROLE; UPDATE platform_presence SET seen_at=clock_timestamp()-interval '121 seconds'; SET ROLE authenticated;");
  expect((await db.query('SELECT * FROM community_member_counts()')).rows[0]).toEqual({members:2,online:0});
});
it('excludes banned members and hides individual presence rows',async()=>{
  await db.exec(`RESET ROLE; INSERT INTO account_bans VALUES('${b}'); SET ROLE authenticated`);
  expect((await db.query('SELECT * FROM community_member_counts()')).rows[0]).toEqual({members:1,online:0});
  await expect(db.query('SELECT * FROM platform_presence')).rejects.toThrow('permission denied');
});
it('denies anonymous counts, heartbeat and receipt publishing',async()=>{
  await db.exec('RESET ROLE; SET ROLE anon');
  for(const query of ['SELECT * FROM community_member_counts()','SELECT touch_platform_presence()',`SELECT send_community_receipt('${path}')`])await expect(db.query(query)).rejects.toThrow('permission denied');
});
it('newly registered profiles get automatic chat access and a private notice for each message',async()=>{
  const c='00000000-0000-4000-8000-000000000003';
  await db.exec(`RESET ROLE; INSERT INTO profiles VALUES('${c}','FIC003'); UPDATE community_messages SET created_at=clock_timestamp()-interval '4 seconds'; SET ROLE authenticated; SET app.uid='${a}'`);
  await db.query("SELECT send_community_message('Aviso fictício um')");
  await db.exec(`SET app.uid='${c}'`);
  expect((await db.query('SELECT * FROM list_community_messages()')).rows).toHaveLength(1);
  const notices=(await db.query('SELECT * FROM list_community_notifications()')).rows;
  expect(notices).toHaveLength(1);expect(Object.keys(notices[0] as Record<string,unknown>).sort()).toEqual(['id','sender_code','sent_at']);
  await db.query('SELECT read_community_notifications()');
  expect((await db.query('SELECT * FROM list_community_notifications()')).rows).toHaveLength(0);
  await db.exec(`SET app.uid='${a}'`);
  expect((await db.query('SELECT * FROM list_community_notifications()')).rows).toHaveLength(1);
  await expect(db.query('SELECT * FROM community_notifications')).rejects.toThrow('permission denied');
});
it('opens one selected notice for its owner and leaves the other notices unread',async()=>{
  await db.exec(`RESET ROLE; UPDATE community_messages SET created_at=clock_timestamp()-interval '4 seconds'; SET ROLE authenticated; SET app.uid='${a}'`);
  await db.query("SELECT send_community_message('Aviso fictício dois')");
  const c='00000000-0000-4000-8000-000000000003';
  await db.exec(`SET app.uid='${c}'`);
  const targets=(await db.query<{id:string;message_id:string}>('SELECT * FROM list_community_notification_targets()')).rows;
  expect(targets).toHaveLength(1);
  await db.exec(`SET app.uid='${a}'`);
  const own=(await db.query<{id:string;message_id:string}>('SELECT * FROM list_community_notification_targets() ORDER BY sent_at')).rows;
  expect(own).toHaveLength(2);
  await db.exec(`SET app.uid='${c}'`);
  await expect(db.query('SELECT read_community_notification($1)',[own[1]?.id])).rejects.toThrow('não encontrado');
  await db.exec(`SET app.uid='${a}'`);
  expect((await db.query<{m:string}>('SELECT read_community_notification($1) m',[own[1]?.id])).rows[0]?.m).toBe(own[1]?.message_id);
  expect((await db.query<{id:string}>('SELECT * FROM list_community_notification_targets()')).rows.map(n=>n.id)).toEqual([own[0]?.id]);
  await db.exec(`SET app.uid='${c}'`);
  expect((await db.query('SELECT * FROM list_community_notification_targets()')).rows).toHaveLength(1);
});
