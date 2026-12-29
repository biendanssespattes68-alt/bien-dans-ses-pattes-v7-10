// Run separately from production: install exact @electric-sql/pglite@0.6.4 in a test-only folder.
// This uses a minimal synthetic fixture, not a copy of any live client records.
import { PGlite } from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const db=new PGlite();
const migration=process.argv[2]||new URL('../database/v742_preparation.sql',import.meta.url);
const uid=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const [a,b,admin,otherAdmin,space,otherSpace,ca,cb,cc,dog,pkg,pkgB,session,participant,cert,certB,certC,legacy,legacySession]=Array.from({length:19},(_,i)=>uid(i+1));
const q=s=>db.exec(s);
const rows=async s=>(await db.query(s)).rows;
const fmt=v=>`'${v}'`;
async function role(name,id){await q(`RESET ROLE; SET ROLE ${name}; SELECT set_config('request.jwt.claim.sub','${id||''}',false);`)}
await q(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth; CREATE SCHEMA storage;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
GRANT USAGE ON SCHEMA auth,storage TO anon,authenticated;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon,authenticated;
CREATE TABLE spaces(id uuid PRIMARY KEY,slug text);
CREATE TABLE clients(id uuid PRIMARY KEY,space_id uuid,user_id uuid,firstname text,lastname text,active boolean DEFAULT true,archived_at timestamptz,access_disabled_by_archive boolean DEFAULT false);
CREATE TABLE space_memberships(space_id uuid,user_id uuid,role text,active boolean);
CREATE TABLE dogs(id uuid PRIMARY KEY,client_id uuid,name text);
CREATE TABLE packages(id uuid PRIMARY KEY,space_id uuid,client_id uuid,total_sessions integer NOT NULL,used_sessions integer NOT NULL,remaining_sessions integer GENERATED ALWAYS AS(total_sessions-used_sessions) STORED,expiry_date date,active boolean DEFAULT true);
CREATE TABLE sessions(id uuid PRIMARY KEY,space_id uuid,start_at timestamptz,title text);
CREATE TABLE session_participants(id uuid PRIMARY KEY,space_id uuid,client_id uuid,session_id uuid,package_id uuid,status text,session_deducted boolean DEFAULT false);
CREATE TABLE certifications(id uuid PRIMARY KEY,space_id uuid,client_id uuid,dog_id uuid,certification_name text,issuing_organization text,level text,exam_date date,result text,attempt_number integer,examiner_name text,certificate_number text,expiry_date date,created_at timestamptz DEFAULT now());
CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
CREATE TABLE storage.objects(id uuid DEFAULT gen_random_uuid() PRIMARY KEY,bucket_id text,name text,created_at timestamptz DEFAULT now(),UNIQUE(bucket_id,name));
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON storage.objects TO authenticated,anon;
-- Simulate legacy permissive policies to verify the restrictive isolation guards.
CREATE POLICY prior_storage_policy ON storage.objects FOR ALL TO authenticated,anon USING (true) WITH CHECK (true);
CREATE FUNCTION public.can_access_own_client(target_client_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT EXISTS(SELECT 1 FROM public.clients c JOIN public.space_memberships m ON m.space_id=c.space_id WHERE c.id=target_client_id AND c.user_id=auth.uid() AND c.active AND c.archived_at IS NULL AND NOT c.access_disabled_by_archive AND m.user_id=auth.uid() AND m.active) $$;
-- Equivalent V7.41 deduction semantics for this test fixture.
CREATE FUNCTION manage_package_deduction() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN
IF TG_OP='UPDATE' AND OLD.session_deducted THEN
 IF NEW.package_id IS DISTINCT FROM OLD.package_id OR NEW.status<>'present' THEN UPDATE packages SET used_sessions=used_sessions-1 WHERE id=OLD.package_id AND used_sessions>0; IF NOT FOUND THEN RAISE EXCEPTION 'restore failed'; END IF; NEW.session_deducted=false;
 ELSE NEW.session_deducted=true;RETURN NEW;END IF;
END IF;
NEW.session_deducted=false;IF NEW.status='present' AND NEW.package_id IS NOT NULL THEN UPDATE packages SET used_sessions=used_sessions+1 WHERE id=NEW.package_id AND client_id=NEW.client_id AND space_id=NEW.space_id AND active AND used_sessions<total_sessions;IF NOT FOUND THEN RAISE EXCEPTION 'unavailable'; END IF; NEW.session_deducted=true;END IF; RETURN NEW; END$$;
CREATE TRIGGER automatic_package_deduction BEFORE UPDATE OR INSERT ON session_participants FOR EACH ROW EXECUTE FUNCTION manage_package_deduction();
INSERT INTO spaces VALUES('${space}','bdsp'),('${otherSpace}','ucrpd');
INSERT INTO clients(id,space_id,user_id,firstname,lastname) VALUES('${ca}','${space}','${a}','Élève','A'),('${cb}','${space}','${b}','Élève','B'),('${cc}','${otherSpace}','${a}','Élève','A');
INSERT INTO space_memberships VALUES('${space}','${a}','client',true),('${space}','${b}','client',true),('${space}','${admin}','admin',true),('${otherSpace}','${otherAdmin}','admin',true),('${otherSpace}','${a}','client',true);
INSERT INTO dogs VALUES('${dog}','${ca}','Chien fictif');
INSERT INTO packages(id,space_id,client_id,total_sessions,used_sessions,expiry_date) VALUES('${pkg}','${space}','${ca}',5,0,'2030-01-01'),('${pkgB}','${space}','${cb}',10,0,'2030-01-01');
INSERT INTO sessions VALUES('${session}','${space}','2026-12-29T12:00Z','Séance fictive'),('${legacySession}','${space}','2026-12-22T12:00Z','Ancienne séance');
INSERT INTO session_participants VALUES('${legacy}','${space}','${ca}','${legacySession}','${pkg}','present',false),('${participant}','${space}','${ca}','${session}',NULL,'pending',false);
INSERT INTO certifications(id,space_id,client_id,dog_id,certification_name,issuing_organization,level,exam_date,result) VALUES('${cert}','${space}','${ca}','${dog}','Certification A','AMI','MT1','2026-12-20','passed'),('${certB}','${space}','${cb}',NULL,'Certification B','AMI',NULL,'2026-12-20','passed'),('${certC}','${otherSpace}','${cc}',NULL,'Certification C','AMI',NULL,'2026-12-21','passed');
`);
await q(await readFile(migration,'utf8'));
// Test signed-in reads through the actual public RPC wrappers.
const history=(p=pkg,s=space)=>rows(`SELECT * FROM get_package_history_v742('${s}','${p}')`);
const certificates=(s=space)=>rows(`SELECT * FROM get_my_certifications_v742('${s}')`);
await role('authenticated',a);let h=await history();assert.equal(h.length,2);assert.equal(h.find(x=>x.action==='legacy_session').recorded_at,null);assert.equal(h.find(x=>x.action==='baseline').after_remaining,4);assert.deepEqual(await history(pkgB),[]);assert.deepEqual(await history(pkg,otherSpace),[]);assert.equal((await certificates()).length,1);assert.equal((await certificates(otherSpace))[0].certification_id,certC);assert.equal((await certificates())[0].has_pdf,false);await assert.rejects(rows('SELECT * FROM bdsp_v742_private.package_movement'));
// Reproduce real role-based admin writes on the existing tables using a test grant.
await q('RESET ROLE; GRANT UPDATE, SELECT ON packages,session_participants TO authenticated;');
await role('authenticated',admin);
await q(`UPDATE session_participants SET status='present',package_id='${pkg}' WHERE id='${participant}'`);
await q(`UPDATE session_participants SET status='present',package_id='${pkg}' WHERE id='${participant}'`);
h=await history();assert.equal(h.filter(x=>x.action==='deduction').length,1);let m=h.find(x=>x.action==='deduction');assert.equal(m.before_remaining,4);assert.equal(m.after_remaining,3);assert.equal(m.actor_user_id,admin);assert.equal(m.session_title,'Séance fictive');assert.ok(m.recorded_at);assert.ok(m.session_start);
await q(`UPDATE session_participants SET status='pending',package_id=NULL WHERE id='${participant}'`);
await q(`UPDATE packages SET used_sessions=used_sessions+1 WHERE id='${pkg}'; UPDATE packages SET expiry_date='2031-01-01' WHERE id='${pkg}'`);
h=await history();assert.equal(h.find(x=>x.action==='restoration').after_remaining,4);assert.equal(h.find(x=>x.action==='balance').after_remaining,3);assert.ok(h.find(x=>x.action==='state'));
const ownPath=`${space}/${ca}/${cert}/${dog}/certificate.pdf`,otherPath=`${space}/${cb}/${certB}/conducteur/certificate.pdf`;
await q(`INSERT INTO storage.objects(bucket_id,name) VALUES('student-certificates','${ownPath}'),('student-certificates','${otherPath}')`);
await assert.rejects(q(`INSERT INTO storage.objects(bucket_id,name) VALUES('student-certificates','${otherSpace}/${cc}/${certC}/conducteur/certificate.pdf')`));
await role('authenticated',a);assert.equal((await certificates())[0].has_pdf,true);assert.ok((await certificates())[0].pdf_added_at);h=await history();assert.ok(h.every(x=>x.actor_user_id===null));assert.equal((await rows("SELECT name FROM storage.objects WHERE bucket_id='student-certificates'")).length,1);assert.equal((await rows(`SELECT name FROM storage.objects WHERE name='${otherPath}'`)).length,0);
await assert.rejects(q(`INSERT INTO storage.objects(bucket_id,name) VALUES('student-certificates','${otherSpace}/${cc}/${certC}/conducteur/certificate.pdf')`));
await q(`UPDATE storage.objects SET name='modified' WHERE name='${ownPath}'; DELETE FROM storage.objects WHERE name='${ownPath}'`);assert.equal((await rows(`SELECT name FROM storage.objects WHERE name='${ownPath}'`)).length,1);
await role('authenticated',b);assert.ok((await history(pkg)).length===0);assert.equal((await certificates())[0].certification_id,certB);assert.equal((await rows(`SELECT name FROM storage.objects WHERE name='${ownPath}'`)).length,0);
await role('authenticated',otherAdmin);assert.deepEqual(await history(),[]);assert.deepEqual(await rows("SELECT name FROM storage.objects WHERE bucket_id='student-certificates'"),[]);
await role('anon','');await assert.rejects(history());await assert.rejects(certificates());assert.deepEqual(await rows("SELECT name FROM storage.objects WHERE bucket_id='student-certificates'"),[]);
await q('RESET ROLE');await assert.rejects(q(`UPDATE certifications SET client_id='${cb}' WHERE id='${cert}'`));await assert.rejects(q(`DELETE FROM certifications WHERE id='${cert}'`));
await q(`UPDATE clients SET active=false WHERE id='${ca}'`);await role('authenticated',a);assert.deepEqual(await history(),[]);assert.deepEqual(await certificates(),[]);assert.deepEqual(await rows(`SELECT name FROM storage.objects WHERE name='${ownPath}'`),[]);assert.equal((await certificates(otherSpace)).length,1);
await db.close();console.log('PASS: migration, balance, deduction idempotence, restoration, manual correction, historical date semantics, scoped RPCs, private PDF, cross-user/space/anon isolation, archival, actor redaction.');
