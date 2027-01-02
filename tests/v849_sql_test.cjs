const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {PGlite}=require(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const owner='fd861b25-c47e-444a-adc3-4785d6c41d0b',other='10000000-0000-4000-8000-000000000001',bdsp='20000000-0000-4000-8000-000000000001',ucrpd='20000000-0000-4000-8000-000000000002',candidate='30000000-0000-4000-8000-000000000001',instructor='30000000-0000-4000-8000-000000000002';
(async()=>{const db=new PGlite();await db.exec(`create role anon;create role authenticated;create schema auth;create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated;
create table public.spaces(id uuid primary key,slug text not null);create table public.space_memberships(space_id uuid,user_id uuid,role text,active boolean);grant select on public.spaces,public.space_memberships to authenticated;
insert into spaces values ('${bdsp}','bdsp'),('${ucrpd}','ucrpd');insert into space_memberships values ('${bdsp}','${owner}','admin',true),('${ucrpd}','${owner}','admin',true),('${bdsp}','${other}','admin',true);`);
await db.exec(fs.readFileSync(path.resolve(__dirname,'../supabase/v849_training_assessments.sql'),'utf8'));
async function as(uid){await db.exec('reset role; set role authenticated;');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[uid]);}
async function deny(sql,params=[]){await assert.rejects(db.query(sql,params));}
async function n(table){return (await db.query('select count(*)::int as n from '+table)).rows[0].n;}
await as(owner);
await db.query('insert into training_candidates_v849(id,space_id,course,candidate_name,started_on) values ($1,$2,$3,$4,$5)',[candidate,bdsp,'traceur','Candidat fictif','2026-09-01']);
await db.query('insert into training_candidates_v849(id,space_id,course,candidate_name,started_on) values ($1,$2,$3,$4,$5)',[instructor,bdsp,'instructeur','Instructeur fictif','2026-09-01']);
assert.equal(await n('training_candidates_v849'),2);
await deny('insert into training_candidates_v849(space_id,course,candidate_name,started_on) values($1,$2,$3,$4)',[ucrpd,'traceur','Interdit','2026-09-01']);
await deny("insert into training_candidates_v849(space_id,course,candidate_name,started_on,created_at) values($1,'traceur','Interdit','2026-09-01','2026-01-01')",[bdsp]);
const insert='insert into training_assessments_v849(space_id,candidate_id,course,observed_on,theory,ratings,evidence,sessions_completed,minimum_complete,decision) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)';
const ok=[bdsp,candidate,'traceur','2026-10-01','A',Array(10).fill('A'),'Faits fictifs',10,true,'validated'];
await db.query(insert,ok);assert.equal(await n('training_assessments_v849'),1);
for(const [i,val] of [[0,ucrpd],[1,instructor],[3,'2026-08-01'],[4,'NO'],[5,Array(9).fill('A')],[5,['NO',...Array(9).fill('A')]],[5,['BAD',...Array(9).fill('A')]],[5,[null,...Array(9).fill('A')]],[6,''],[8,false]]){const bad=[...ok];bad[i]=val;await deny(insert,bad);}
await db.query(insert,[...ok.slice(0,5),Array(10).fill('NO'),'À revoir',2,false,'consolidation']);
await deny(insert,[bdsp,instructor,'instructeur','2026-10-01','A',Array(19).fill('A'),'Faits',null,true,'validated']);
await db.query(insert,[bdsp,instructor,'instructeur','2026-11-01','A',Array(19).fill('A'),'Faits',null,true,'validated']);
assert.equal(await n('training_assessments_v849'),3);
await deny("update training_assessments_v849 set evidence='altéré'");await deny('delete from training_assessments_v849');
await as(other);assert.equal(await n('training_candidates_v849'),0);assert.equal(await n('training_assessments_v849'),0);await deny(insert,ok);
await db.exec('reset role;set role anon;');await deny('select * from training_candidates_v849');await deny('select * from training_assessments_v849');
await db.exec("reset role;update space_memberships set active=false where user_id='"+owner+"'");await as(owner);assert.equal(await n('training_candidates_v849'),0);await deny(insert,ok);
await db.close();console.log('PASS SQL: owner, cross-space, other admin, anon, inactive, immutable, timestamps, validation, 2 months');
})().catch(e=>{console.error(e);process.exit(1);});
