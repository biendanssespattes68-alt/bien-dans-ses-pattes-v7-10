const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
const db=new PGlite(),id=i=>'00000000-0000-4000-8000-00000000000'+i;
await db.exec(`
create role anon;create role authenticated;create role service_role;
create table spaces(id uuid primary key,slug text);
create table clients(id uuid primary key,space_id uuid,active bool,archived_at timestamptz);
create table dogs(id uuid primary key,client_id uuid,active bool);
create table sessions(id uuid primary key default gen_random_uuid(),space_id uuid,title text,activity text,start_at timestamptz,end_at timestamptz,capacity int,status text,source text,external_id text,visibility text,sms_reminder_enabled bool,calendar_source_updated_at timestamptz,calendar_last_sync_at timestamptz,calendar_sync_status text,calendar_sync_error text);
create table session_participants(id uuid primary key default gen_random_uuid(),space_id uuid,session_id uuid,client_id uuid,dog_id uuid,status text,session_deducted bool default false,calendar_managed bool,calendar_last_sync_at timestamptz,sms_reminder_sent bool);
insert into spaces values ('${id(1)}','bdsp');
insert into clients values ('${id(2)}','${id(1)}',true,null),('${id(3)}','${id(1)}',true,null);
insert into dogs values ('${id(4)}','${id(2)}',true),('${id(5)}','${id(3)}',true);
`);
if(process.env.V829_ORIGINAL_SYNC)await db.exec(fs.readFileSync(process.env.V829_ORIGINAL_SYNC,'utf8'));
else await db.exec(`create function public.sync_bdsp_calendar_session(p_external_id text,p_title text,p_start_at timestamptz,p_end_at timestamptz,p_capacity integer,p_client_ids uuid[],p_source_updated_at timestamptz) returns uuid language plpgsql as $$ declare v uuid; begin insert into public.sessions(space_id,title,start_at,end_at,status,capacity,calendar_source_updated_at,calendar_sync_status) values ('${id(1)}',p_title,p_start_at,p_end_at,'planned',p_capacity,p_source_updated_at,'synced') returning id into v; insert into public.session_participants(space_id,session_id,client_id,status,calendar_managed) select '${id(1)}',v,x,'confirmed',true from unnest(p_client_ids) x;return v;end $$;`);
await db.exec(fs.readFileSync('database/v829_calendar_quantities.sql','utf8'));
const rows=await db.query("select public.sync_bdsp_calendar_quantities_v829('x','Mantrailing (3/4)',now()+interval '1 day',now()+interval '2 days',4,$1,$2,now()) id",[[id(2),id(3)],[1,2]]);
const v=rows.rows[0].id;
const participants=(await db.query('select client_id,dog_id,session_deducted from session_participants where session_id=$1 order by client_id',[v])).rows;
assert.equal(participants.length,2);assert.equal(participants[0].dog_id,id(4));assert.equal(participants[1].dog_id,null);assert.ok(participants.every(x=>!x.session_deducted));
assert.equal((await db.query('select calendar_sync_status from sessions where id=$1',[v])).rows[0].calendar_sync_status,'review_required');
await assert.rejects(db.query("select public.sync_bdsp_calendar_quantities_v829('y','Mantrailing (4/4)',now()+interval '1 day',now()+interval '2 days',4,$1,$2,now())",[[id(2),id(3)],[1,2]]),/incohérentes/);
assert.equal((await db.query("select has_function_privilege('anon','public.sync_bdsp_calendar_quantities_v829(text,text,timestamptz,timestamptz,integer,uuid[],integer[],timestamptz)','execute') yes")).rows[0].yes,false);
console.log('PASS multiple reservations, unique dog, no deduction, review, no anonymous execute');await db.close();
})().catch(e=>{console.error(e);process.exitCode=1;});
