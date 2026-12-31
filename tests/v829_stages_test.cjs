const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
const db=new PGlite(),id=i=>'00000000-0000-4000-8000-00000000000'+i,owner='fd861b25-c47e-444a-adc3-4785d6c41d0b';
await db.exec(`
create role anon;create role authenticated;create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth to anon,authenticated;
create table auth.users(id uuid primary key);
create table spaces(id uuid primary key,slug text);
create table clients(id uuid primary key,space_id uuid,active bool,archived_at timestamptz,user_id uuid,firstname text,lastname text,email text);
create table space_memberships(space_id uuid,user_id uuid,role text,active bool);
create table dogs(id uuid primary key,client_id uuid,name text,active bool);
create table report_signature_assets_v827(id uuid primary key,space_id uuid,owner_user_id uuid,png_base64 text);
insert into auth.users values ('${owner}'),('${id(2)}'),('${id(3)}');
insert into spaces values ('${id(1)}','bdsp'),('${id(9)}','ucrpd');
insert into clients values ('${id(4)}','${id(1)}',true,null,'${id(2)}','Test','Pupil','pupil@example.invalid'),('${id(5)}','${id(1)}',true,null,'${id(3)}','Other','Pupil','other@example.invalid');
insert into space_memberships values ('${id(1)}','${owner}','admin',true),('${id(1)}','${id(2)}','client',true),('${id(1)}','${id(3)}','client',true);
insert into dogs values ('${id(6)}','${id(4)}','Nox',true),('${id(7)}','${id(5)}','Other',true);
insert into report_signature_assets_v827 values ('${id(8)}','${id(1)}','${owner}',encode(decode('89504e470d0a1a0a000000000000000000000000','hex'),'base64'));
`);
await db.exec(fs.readFileSync('database/v829_stages.sql','utf8'));
async function as(role,uid=''){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[uid]);await db.exec('set role '+role);}
await as('authenticated',owner);
const stage=(await db.query("insert into stages_v829(space_id,title,start_at,end_at,location,capacity,published) values($1,'Stage fictif',now()+interval '1 day',now()+interval '2 days','Terrain',2,true) returning id,token",[id(1)])).rows[0];
await as('anon');
assert.equal((await db.query('select * from stage_public_info_v829($1)',[stage.token])).rows.length,1);
await assert.rejects(db.query('select * from stage_participants_v829'),/permission denied/);
await assert.rejects(db.query('select stage_status_v829($1,$2)',[id(4),'confirmed']),/permission denied/);
await assert.rejects(db.query("select stage_external_signup_v829($1,'Ext','Test','ext@example.invalid','Rex','débutant',false)",[stage.token]),/incomplet/);
for(let i=0;i<2;i++)await db.query("select stage_external_signup_v829($1,'Ext','Test','ext@example.invalid','Rex','débutant',true)",[stage.token]);
await as('authenticated',id(2));
await assert.rejects(db.query("select stage_pupil_signup_v829($1,$2,$3,'')",[stage.id,id(4),id(7)]));
await db.query("select stage_pupil_signup_v829($1,$2,$3,'')",[stage.id,id(4),id(6)]);
assert.equal((await db.query('select * from stage_participants_v829')).rows.length,1);
await assert.rejects(db.query("insert into stages_v829(space_id,title,start_at,end_at,location,capacity) values($1,'Test',now(),now()+interval '1 day','T',1)",[id(1)]),/row-level security/);
await as('authenticated',owner);
let entries=(await db.query('select * from stage_participants_v829 order by email')).rows;assert.equal(entries.length,2);
for(const e of entries)await db.query("select stage_status_v829($1,'confirmed')",[e.id]);
await assert.rejects(db.query("select stage_status_v829($1,'present')",[entries[0].id]),/Transition/);
await db.query("update stages_v829 set start_at=now()-interval '2 day',end_at=now()-interval '1 day' where id=$1",[stage.id]);
for(const e of entries){await db.query("select stage_status_v829($1,'present')",[e.id]);await db.query("select stage_sign_v829($1,'Bilan de test','Bravo',$2)",[e.id,id(8)]);}
assert.equal((await db.query('select * from stage_documents_v829')).rows.length,2);
await as('authenticated',id(2));
assert.equal((await db.query('select * from stage_documents_v829')).rows.length,1);
await as('authenticated',id(3));assert.equal((await db.query('select * from stage_documents_v829')).rows.length,0);
await as('anon');assert.equal((await db.query('select * from stage_public_info_v829($1)',[stage.token])).rows.length,0);
await assert.rejects(db.query('select * from stage_documents_v829'),/permission denied/);
await db.close();console.log('PASS external link, consent, idempotency, pupil without re-registration, RLS isolation, confirmed presence, signed snapshot.');
})().catch(e=>{console.error(e);process.exitCode=1;});
