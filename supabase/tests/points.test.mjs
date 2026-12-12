// Usage: npm run test:db
// Runs every EcoMap migration + seed.sql on an in-memory Postgres (PGlite) with minimal
// Supabase stubs (auth, storage, roles, publication), then checks the EARTHCARE points rules.
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = process.argv[2] ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const db = new PGlite({ extensions: { pgcrypto } });

const STUBS = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create schema storage; create schema extensions;
create extension pgcrypto schema extensions;
grant usage on schema auth, storage, extensions to anon, authenticated, service_role;
create table auth.users (
  instance_id uuid, id uuid primary key, aud text, role text, email text, encrypted_password text,
  email_confirmed_at timestamptz, raw_app_meta_data jsonb, raw_user_meta_data jsonb,
  created_at timestamptz, updated_at timestamptz, confirmation_token text, email_change text,
  email_change_token_new text, recovery_token text);
create table auth.identities (id uuid primary key, user_id uuid references auth.users on delete cascade,
  provider_id text, identity_data jsonb, provider text, last_sign_in_at timestamptz,
  created_at timestamptz, updated_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', '')::uuid $$;
grant execute on function auth.uid() to anon, authenticated, service_role;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select string_to_array(name, '/') $$;
create publication supabase_realtime;
`;

let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) { pass++; console.log('  PASS', msg); } else { fail++; console.log('  FAIL', msg); } };

async function as(uid, sql, params = []) {
  await db.exec('begin');
  try {
    if (uid === 'anon') {
      await db.exec(`set local role anon`);
    } else {
      await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: uid, role: 'authenticated' })]);
      await db.exec(`set local role authenticated`);
    }
    const r = await db.query(sql, params);
    await db.exec('commit');
    return { rows: r.rows };
  } catch (e) {
    await db.exec('rollback');
    return { error: e };
  }
}

const ADMIN = 'a0000000-0000-4000-8000-000000000001';
const AYSE = 'c0000000-0000-4000-8000-000000000001';
const MEHMET = 'c0000000-0000-4000-8000-000000000002';
const ELIF = 'c0000000-0000-4000-8000-000000000003';

await db.exec(STUBS);
const migDir = path.join(root, 'supabase', 'migrations');
for (const f of fs.readdirSync(migDir).filter((x) => x.endsWith('.sql')).sort()) {
  try {
    await db.exec('begin;\n' + fs.readFileSync(path.join(migDir, f), 'utf8') + '\ncommit;');
    console.log('migration ok:', f);
  } catch (e) {
    console.log('MIGRATION FAILED:', f, e.message);
    process.exit(1);
  }
}
try {
  await db.exec('begin;\n' + fs.readFileSync(path.join(root, 'supabase', 'seed.sql'), 'utf8') + '\ncommit;');
  console.log('seed ok');
} catch (e) {
  console.log('SEED FAILED:', e.message);
  process.exit(1);
}

const bal = async (id) => (await db.query('select total_points from public.profiles where id = $1', [id])).rows[0].total_points;

// My World pays EcoPuan for new levels; switched off here so the other rules are checked alone.
await db.exec(`update public.app_config set value = '0' where key = 'world.level_reward'`);

console.log('\n[seed]');
ok((await bal(AYSE)) === 1250, 'Ayşe 1250');
ok((await bal(MEHMET)) === 450, 'Mehmet 450');
ok((await bal(ELIF)) === 120, 'Elif 120');
ok((await db.query('select count(*)::int n from public.points_audit_log')).rows[0].n === 5, '5 audit rows from seed');

console.log('\n[access flags]');
let r = await as(ADMIN, 'select public.get_my_access() a');
ok(r.rows?.[0].a.is_municipality_admin === true, 'admin is_municipality_admin = true');
r = await as(AYSE, 'select public.get_my_access() a');
ok(r.rows?.[0].a.is_municipality_admin === false, 'citizen is_municipality_admin = false');

console.log('\n[citizen is refused -> 42501 = HTTP 403]');
r = await as(AYSE, `select public.muni_adjust_points($1, 'add', 999, 'hile denemesi')`, [AYSE]);
ok(r.error?.code === '42501', 'citizen adjusting own points: 42501 (' + r.error?.message + ')');
r = await as(AYSE, `select public.muni_adjust_points($1, 'add', 999, 'hile denemesi')`, [MEHMET]);
ok(r.error?.code === '42501', 'citizen adjusting other user: 42501');
r = await as(AYSE, `select * from public.muni_list_citizens()`);
ok(r.error?.code === '42501', 'citizen listing citizens: 42501');
r = await as(AYSE, `update public.profiles set total_points = 99999 where id = $1`, [AYSE]);
ok(r.error?.code === '42501', 'citizen direct UPDATE total_points: permission denied');
r = await as(AYSE, `insert into public.points_transactions (user_id, transaction_type, points) values ($1, 'municipal_adjustment', 500)`, [AYSE]);
ok(!!r.error, 'citizen direct INSERT ledger: denied');
r = await as(AYSE, `insert into public.points_audit_log (actor_id, target_user_id, operation, previous_points, delta, new_points, reason) values ($1,$1,'add',0,5,5,'xxx')`, [AYSE]);
ok(!!r.error, 'citizen direct INSERT audit: denied');
r = await as('anon', `select public.muni_adjust_points($1, 'add', 5, 'anon deneme')`, [AYSE]);
ok(!!r.error, 'anon cannot execute RPC');
ok((await bal(AYSE)) === 1250, 'balance unchanged after all refused attempts');

console.log('\n[citizen reads only own rows]');
r = await as(AYSE, 'select distinct target_user_id from public.points_audit_log');
ok(r.rows.length === 1 && r.rows[0].target_user_id === AYSE, 'audit log: only own rows');
r = await as(AYSE, 'select distinct user_id from public.points_transactions');
ok(r.rows.length === 1 && r.rows[0].user_id === AYSE, 'ledger: only own rows');
r = await as(ADMIN, 'select count(distinct target_user_id)::int n from public.points_audit_log');
ok(r.rows[0].n === 3, 'admin sees all audit rows');

console.log('\n[admin changes]');
r = await as(ADMIN, `select public.muni_adjust_points($1, 'add', 50, 'Geri dönüşüm katkısı') x`, [MEHMET]);
ok(r.rows?.[0].x.new_points === 500 && (await bal(MEHMET)) === 500, 'add 50 -> 500');
r = await as(ADMIN, `select public.muni_adjust_points($1, 'subtract', 20, 'Düzeltme') x`, [MEHMET]);
ok((await bal(MEHMET)) === 480, 'subtract 20 -> 480');
r = await as(ADMIN, `select public.muni_adjust_points($1, 'set', 300, 'Yeni değer atandı') x`, [MEHMET]);
ok(r.rows?.[0].x.delta === -180 && (await bal(MEHMET)) === 300, 'set 300 -> delta -180');
r = await as(ADMIN, `select public.muni_adjust_points($1, 'set', 300, 'Aynı değer') x`, [MEHMET]);
ok(r.rows?.[0].x.delta === 0 && r.rows?.[0].x.transaction_id === null, 'set same value: audit only, no ledger row');
r = await as(ADMIN, `select public.muni_adjust_points($1, 'subtract', 10000, 'Fazla düşüm')`, [MEHMET]);
ok(r.error?.message === 'insufficient_points', 'cannot go below zero');
r = await as(ADMIN, `select public.muni_adjust_points($1, 'add', 10, '')`, [MEHMET]);
ok(r.error?.message === 'reason_required', 'reason required');
r = await as(ADMIN, `select public.muni_adjust_points($1, 'add', 10, 'Kendime puan')`, [ADMIN]);
ok(r.error?.code === '42501', 'admin cannot change own points');
r = await as(ADMIN, `select * from public.points_audit_log where target_user_id = $1 order by id desc limit 1`, [MEHMET]);
const last = r.rows[0];
ok(last.actor_id === ADMIN && last.previous_points === 300 && last.delta === 0 && last.new_points === 300 && last.reason === 'Aynı değer' && last.created_at, 'audit row has actor, target, prev, delta, new, reason, timestamp');
r = await as(ADMIN, 'select * from public.muni_list_citizens()');
ok(r.rows?.length === 3 && !r.rows.some((x) => x.id === ADMIN), 'admin lists 3 citizens (not staff)');
r = await as(ADMIN, `select * from public.muni_list_citizens('ayş')`);
ok(r.rows?.length === 1, 'search by name');
r = await as(MEHMET, `select count(*)::int n from public.notifications where type = 'points_adjusted'`);
ok(r.rows[0].n >= 3, 'citizen got points_adjusted notifications');

console.log('\n[audit log is append-only]');
r = await as(ADMIN, 'update public.points_audit_log set delta = 0');
ok(!!r.error, 'admin cannot UPDATE audit');
try { await db.exec('update public.points_audit_log set reason = $$x$$'); ok(false, 'superuser UPDATE blocked'); }
catch (e) { ok(e.message === 'audit_log_is_append_only', 'even superuser UPDATE blocked by trigger'); }
try { await db.exec('delete from public.points_audit_log'); ok(false, 'superuser DELETE blocked'); }
catch (e) { ok(e.message === 'audit_log_is_append_only', 'even superuser DELETE blocked by trigger'); }

console.log('\n[rewards]');
const cafe = (await db.query(`select id from public.rewards where slug = 'halk_cafe'`)).rows[0].id;
const bike = (await db.query(`select id from public.rewards where slug = 'bike_rental'`)).rows[0].id;
r = await as(ELIF, 'select public.redeem_reward($1) x', [cafe]);
ok(r.rows?.[0].x.remaining === 20 && /^EC-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(r.rows[0].x.code), 'Elif redeems Halk Cafe: 120 -> 20, code ' + r.rows?.[0].x.code);
const code = r.rows?.[0].x.code;
r = await as(ELIF, 'select public.redeem_reward($1) x', [bike]);
ok(r.error?.message === 'insufficient_points', 'insufficient balance refused');
r = await as(ELIF, 'select public.get_my_earthcare_summary() s');
ok(r.rows?.[0].s.total_points === 20 && r.rows[0].s.rewards_used === 1, 'summary: balance 20, 1 reward used');
r = await as(AYSE, 'select count(*)::int n from public.reward_redemptions');
ok(r.rows[0].n === 0, 'Ayşe cannot see Elif redemption');
r = await as(ELIF, 'select public.muni_use_redemption($1) x', [code]);
ok(r.error?.code === '42501', 'citizen cannot mark code used');
r = await as(ADMIN, 'select public.muni_use_redemption($1) x', [code]);
ok(r.rows?.[0].x.status === 'used', 'admin marks code used');
r = await as(ADMIN, 'select public.muni_use_redemption($1) x', [code]);
ok(r.rows?.[0].x.status === 'used', 'second use reports already used');

console.log('\n[realtime publication]');
const pub = (await db.query(`select tablename from pg_publication_tables where pubname = 'supabase_realtime' order by 1`)).rows.map((x) => x.tablename);
ok(['profiles', 'points_transactions', 'points_audit_log', 'reward_redemptions'].every((t) => pub.includes(t)), 'published: ' + pub.join(', '));

console.log('\n[account deletion keeps the audit trail]');
r = await as(ELIF, 'select public.delete_my_account()');
ok(!r.error, 'citizen with audit history can delete account ' + (r.error?.message ?? ''));
ok((await db.query(`select count(*)::int n from public.points_audit_log where target_user_id is null`)).rows[0].n === 2, 'audit rows kept, target set to null');

// ---------------------------------------------------------------------------
// Gizli Hazine (mystery drops)
// ---------------------------------------------------------------------------
console.log('\n[mystery drops]');
const MARMARIS = { lat: 36.8510, lng: 28.2740 };
r = await as(AYSE, `select public.muni_create_mystery_drop('Sahil', null, $1, $2, 500, 'multiplier', 2, 6)`, [MARMARIS.lat, MARMARIS.lng]);
ok(r.error?.code === '42501', 'citizen cannot open a drop (403)');
r = await as(ADMIN, `select public.muni_create_mystery_drop('Sahil Temizliği', 'Kordon boyu', $1, $2, 500, 'multiplier', 2, 6) x`, [MARMARIS.lat, MARMARIS.lng]);
ok(r.rows?.[0].x.label === '2x', 'admin opens a 2x drop: ' + (r.error?.message ?? r.rows?.[0].x.label));
const dropId = r.rows?.[0].x.id;
r = await as(AYSE, `select count(*)::int n from public.notifications where type = 'mystery_drop'`);
ok(r.rows[0].n === 1, 'citizen in Marmaris got an in-app mystery_drop notification');
r = await as('anon', 'select count(*)::int n from public.mystery_drops');
ok(r.rows?.[0].n === 1, 'active drop is visible to everyone (map)');

async function makeReport(userId, lat, lng) {
  const res = await db.query(
    `insert into public.pollution_reports (reporter_id, photo_path, latitude, longitude, ai_analysis_status, user_severity)
     values ($1::uuid, $1::text || '/r.jpg', $2, $3, 'completed', 'medium') returning id`, [userId, lat, lng]);
  return res.rows[0].id;
}
const before = await bal(MEHMET);
const rep1 = await makeReport(MEHMET, MARMARIS.lat + 0.001, MARMARIS.lng); // ~110 m from centre
await db.query(`select private.award_points($1, 'report_reward', 20, $2, null, 'report_accepted')`, [MEHMET, rep1]);
ok((await bal(MEHMET)) === before + 40, 'report inside drop: 20 + 20 bonus (2x)');
r = await db.query(`select reason, mystery_drop_id from public.points_transactions where report_id = $1 and transaction_type = 'mystery_bonus'`, [rep1]);
ok(r.rows[0]?.reason.startsWith('Gizli Hazine 2x Bonusu') && r.rows[0].mystery_drop_id === dropId, 'ledger reason "Gizli Hazine 2x Bonusu…" linked to the drop');
const rep2 = await makeReport(MEHMET, MARMARIS.lat + 0.02, MARMARIS.lng); // ~2.2 km away
await db.query(`select private.award_points($1, 'report_reward', 20, $2, null, 'report_accepted')`, [MEHMET, rep2]);
ok((await bal(MEHMET)) === before + 60, 'report outside drop: no bonus');
await db.query(`select private.reverse_report_reward($1, 'test')`, [rep1]);
ok((await bal(MEHMET)) === before + 20, 'reversing a reward also reverses its drop bonus');
r = await as(AYSE, 'select public.muni_end_mystery_drop($1)', [dropId]);
ok(r.error?.code === '42501', 'citizen cannot end a drop');
r = await as(ADMIN, 'select public.muni_end_mystery_drop($1)', [dropId]);
ok(!r.error, 'admin ends the drop early');
const rep3 = await makeReport(MEHMET, MARMARIS.lat, MARMARIS.lng);
await db.query(`select private.award_points($1, 'report_reward', 20, $2, null, 'report_accepted')`, [MEHMET, rep3]);
ok((await bal(MEHMET)) === before + 40, 'after the drop ended: no bonus');
r = await as(ADMIN, `select public.muni_create_mystery_drop('Park', null, $1, $2, 300, 'bonus', 50, 12) x`, [MARMARIS.lat, MARMARIS.lng]);
ok(r.rows?.[0].x.label === '+50 EC', 'fixed bonus drop label +50 EC');
const rep4 = await makeReport(MEHMET, MARMARIS.lat, MARMARIS.lng);
await db.query(`select private.award_points($1, 'report_reward', 20, $2, null, 'report_accepted')`, [MEHMET, rep4]);
ok((await bal(MEHMET)) === before + 110, 'fixed bonus drop: 20 + 50');
r = await as(ADMIN, `select public.muni_create_mystery_drop('X', null, $1, $2, 300, 'multiplier', 9, 6)`, [MARMARIS.lat, MARMARIS.lng]);
ok(r.error?.message === 'invalid_reward', 'multiplier above 5x refused');

// ---------------------------------------------------------------------------
// Eko-Ulaşım: walking
// ---------------------------------------------------------------------------
console.log('\n[eco walking]');
const ayseStart = await bal(AYSE);
r = await as(AYSE, 'select public.sync_walk_steps(6200) x');
ok(r.rows?.[0].x.steps === 6200 && r.rows[0].x.points_today === 40, '6.200 steps -> 40 EC (2 x 20)');
ok((await bal(AYSE)) === ayseStart + 40, 'balance +40');
r = await as(AYSE, 'select public.sync_walk_steps(6200) x');
ok(r.rows?.[0].x.points_added === 0, 'same steps again: nothing added (idempotent)');
r = await as(AYSE, 'select public.sync_walk_steps(90000) x');
ok(r.rows?.[0].x.steps <= 6200 + 600, 'sudden +84k steps clamped by time (anti-abuse): ' + r.rows?.[0].x.steps);
await db.query(`update public.eco_mobility_logs set updated_at = now() - interval '10 hours' where user_id = $1 and kind = 'walk'`, [AYSE]);
r = await as(AYSE, 'select public.sync_walk_steps(40000) x');
ok(r.rows?.[0].x.points_today === 100, 'daily cap 100 EC reached');
ok((await bal(AYSE)) === ayseStart + 100, 'balance capped at +100 for the day');
r = await as(AYSE, `select count(*)::int n from public.points_transactions where user_id = $1 and transaction_type = 'eco_walk' and reason = 'Eko-Ulaşım: Yürüyüş'`, [AYSE]);
ok(r.rows[0].n >= 2, 'ledger shows "Eko-Ulaşım: Yürüyüş"');

// ---------------------------------------------------------------------------
// Eko-Ulaşım: bikes
// ---------------------------------------------------------------------------
console.log('\n[eco bikes]');
const mStart = await bal(MEHMET);
r = await as(MEHMET, `select public.start_bike_ride('mrm-042', $1, $2) x`, [MARMARIS.lat, MARMARIS.lng]);
const ride1 = r.rows?.[0].x.ride_id;
ok(r.rows?.[0].x.status === 'started' && r.rows[0].x.bike_code === 'MRM-042', 'ride started, bike code normalised');
r = await as(MEHMET, `select public.start_bike_ride('MRM-043', $1, $2) x`, [MARMARIS.lat, MARMARIS.lng]);
ok(r.rows?.[0].x.status === 'already_active', 'only one active ride per user');
await db.query(`update public.bike_rides set started_at = now() - interval '40 minutes' where id = $1`, [ride1]);
r = await as(MEHMET, `select public.finish_bike_ride($1, $2, $3, 9000) x`, [ride1, MARMARIS.lat + 0.05, MARMARIS.lng]);
ok(r.rows?.[0].x.points === 90, '40 min / 9 km ride -> 3 x 30 = 90 EC: ' + JSON.stringify(r.rows?.[0].x ?? r.error?.message));
r = await as(MEHMET, `select public.start_bike_ride('MRM-042', $1, $2) x`, [MARMARIS.lat, MARMARIS.lng]);
const ride2 = r.rows?.[0].x.ride_id;
await db.query(`update public.bike_rides set started_at = now() - interval '10 minutes' where id = $1`, [ride2]);
r = await as(MEHMET, `select public.finish_bike_ride($1, null, null, 80000) x`, [ride2]);
ok(r.rows?.[0].x.distance_m <= 5834, 'claimed 80 km in 10 min cut to max speed: ' + r.rows?.[0].x.distance_m + ' m');
ok(r.rows?.[0].x.points === 30, 'daily bike cap 120 EC: only 30 more given');
ok((await bal(MEHMET)) === mStart + 120, 'balance +120 (cap)');
r = await as(MEHMET, `select public.start_bike_ride('MRM-1', null, null) x`);
r = await as(MEHMET, `select public.finish_bike_ride($1, null, null, 100) x`, [r.rows[0].x.ride_id]);
ok(r.rows?.[0].x.status === 'too_short', 'ride under 1 minute does not count');
r = await as(MEHMET, `select public.record_municipal_bike_ride($1, 'MRM-9', now() - interval '1 hour', now(), 12000)`, [MEHMET]);
ok(!!r.error, 'municipal rental webhook RPC is not callable from the app');
r = await as(AYSE, `select count(*)::int n from public.bike_rides`);
ok(r.rows[0].n === 0, "citizen cannot see someone else's rides");

// ---------------------------------------------------------------------------
// Camera capture metadata
// ---------------------------------------------------------------------------
console.log('\n[photo capture metadata]');
await db.query(`insert into storage.objects (bucket_id, name, owner) values ('report-photos', $1::text || '/cap.jpg', $1::uuid)`, [AYSE]);
r = await as(AYSE, `select public.record_photo_capture('report-photos', $1 || '/cap.jpg', 36.85, 28.27, 6.5, now()) x`, [AYSE]);
ok(r.rows?.[0].x.status === 'ok', 'capture metadata recorded with GPS + server time');
r = await as(AYSE, `select public.record_photo_capture('report-photos', $1 || '/cap.jpg', 1, 1, 1, now()) x`, [MEHMET]);
ok(r.error?.message === 'invalid_photo', "cannot attach metadata to someone else's photo");
r = await as(MEHMET, 'select count(*)::int n from public.photo_captures');
ok(r.rows[0].n === 0, 'other citizens cannot read capture metadata');
r = await as(ADMIN, 'select latitude, server_recorded_at from public.photo_captures');
ok(r.rows?.length === 1 && r.rows[0].server_recorded_at, 'municipal staff see GPS + server timestamp');

// ---------------------------------------------------------------------------
// My World (personal 3D ecosystem)
// ---------------------------------------------------------------------------
console.log('\n[my world]');
const FETHIYE = { lat: 36.62, lng: 29.11 }; // outside every mystery drop
let seq = 0;
async function approvedReport(userId) {
  seq++;
  const res = await db.query(
    `insert into public.pollution_reports (reporter_id, photo_path, latitude, longitude, ai_analysis_status, user_severity)
     values ($1::uuid, $1::text || '/world' || $4::text || '.jpg', $2, $3, 'completed', 'low') returning id`,
    [userId, FETHIYE.lat + seq * 0.001, FETHIYE.lng, String(seq)]);
  // the same call the AI approval path makes (report_accepted)
  await db.query(`select private.award_points($1, 'report_reward', 10, $2, null, 'report_accepted')`, [userId, res.rows[0].id]);
  return res.rows[0];
}
const myWorld = async (uid) => (await as(uid, 'select public.get_my_world() w')).rows?.[0]?.w;
const addContributions = async (uid, n) => { for (let i = 0; i < n; i++) await approvedReport(uid); };

r = await db.query(`select count(*)::int n from public.profiles p where not exists (select 1 from public.user_worlds w where w.user_id = p.id)`);
ok(r.rows[0].n === 0, 'every existing profile has a world');
r = await as(MEHMET, 'select public.get_my_world() w');
const mehmetStart = r.rows?.[0].w;
ok(mehmetStart.approved_contributions >= 3 && mehmetStart.current_level === 2, 'existing user starts at the level of past approved contributions: ' + mehmetStart.approved_contributions);

// a brand-new citizen walks through all four levels
const NEWBIE = 'c0000000-0000-4000-8000-0000000000a1';
await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'world@test.local', '{"full_name":"World Test"}')`, [NEWBIE]);
r = await db.query('select current_level from public.user_worlds where user_id = $1', [NEWBIE]);
ok(r.rows[0]?.current_level === 1, 'new user gets a level 1 world on sign-up');
let w = await myWorld(NEWBIE);
ok(w.approved_contributions === 0 && w.current_level === 1 && w.contributions_to_next === 3, '0 contributions: level 1 (Kirli Dünya), 3 to go');
ok(!w.unlocked_elements.includes('seagrass') && w.unlocked_elements.includes('sea'), 'level 1 elements: sea and shore only');
await db.exec(`update public.app_config set value = '30' where key = 'world.level_reward'`);
await addContributions(NEWBIE, 1);
w = await myWorld(NEWBIE);
ok(w.approved_contributions === 1 && w.current_level === 1 && w.contributions_to_next === 2, '1 contribution (AI approval): counted, still level 1');
await addContributions(NEWBIE, 1);
w = await myWorld(NEWBIE);
ok(w.approved_contributions === 2 && w.current_level === 1 && w.contributions_to_next === 1, '2 contributions: still level 1, 1 to go');
await addContributions(NEWBIE, 1);
w = await myWorld(NEWBIE);
ok(w.current_level === 2 && w.next_level_at === 7 && w.contributions_to_next === 4, '3 contributions: level 2 (Temizlenmeye Başlayan), 4 to go');
ok(w.unlocked_elements.includes('seagrass') && !w.unlocked_elements.includes('fish'), 'level 2 unlocks seagrass, not fish');
ok(w.last_level_up_at !== null, 'level-up time recorded');
await addContributions(NEWBIE, 3);
w = await myWorld(NEWBIE);
ok(w.approved_contributions === 6 && w.current_level === 2, '6 contributions: still level 2');
await addContributions(NEWBIE, 1);
w = await myWorld(NEWBIE);
ok(w.current_level === 3 && w.unlocked_elements.includes('fish') && w.unlocked_elements.includes('seagulls'), '7 contributions: level 3 (Canlanan Dünya) with fish and seagulls');
await addContributions(NEWBIE, 7);
w = await myWorld(NEWBIE);
ok(w.approved_contributions === 14 && w.current_level === 3 && w.contributions_to_next === 1, '14 contributions: still level 3, 1 to go');
await addContributions(NEWBIE, 1);
w = await myWorld(NEWBIE);
ok(w.current_level === 4 && w.contributions_to_next === 0 && w.next_level_at === null, '15 contributions: level 4 (Sağlıklı Ekosistem)');
ok(['sea_turtle', 'sailboat', 'sun_rays'].every((e) => w.unlocked_elements.includes(e)), 'level 4 unlocks the sea turtle, sailboat and sun rays');
const levelRows = async (uid) => (await db.query(`select count(*)::int n, coalesce(sum(points), 0)::int p from public.world_level_rewards where user_id = $1`, [uid])).rows[0];
const rewardNotes = async (uid) => (await db.query(`select count(*)::int n from public.notifications where user_id = $1 and type = 'system' and data->>'kind' = 'world_reward'`, [uid])).rows[0].n;
ok(w.player_level === 7 && w.level_reward_points === 30 && w.item_xp === 0, '15 contributions: My World level 7, a level pays 30');
ok((await levelRows(NEWBIE)).n === 6 && w.level_points_earned === 180, 'levels 2..7 paid 30 EcoPuan each');
ok((await rewardNotes(NEWBIE)) === 6, 'one in-app notification per new level');

// persistence: reading again changes nothing (reopening the app loads the same world)
const again = await myWorld(NEWBIE);
ok(again.current_level === 4 && again.approved_contributions === 15 && again.last_updated_at === w.last_updated_at, 'reopening loads the same state without rewriting it');

// reversal removes the contribution
const lastReport = (await db.query(`select report_id from public.points_transactions where user_id = $1 and transaction_type = 'report_reward' order by created_at desc limit 1`, [NEWBIE])).rows[0].report_id;
await db.query(`select private.reverse_report_reward($1, 'test')`, [lastReport]);
w = await myWorld(NEWBIE);
ok(w.approved_contributions === 14 && w.current_level === 3, 'a reversed approval leaves My World (back to level 3)');
ok(w.player_level === 6 && w.level_points_earned === 150 && (await levelRows(NEWBIE)).n === 5, 'the lost level gives its 30 EcoPuan back');

// security
r = await as(MEHMET, 'select count(*)::int n from public.user_worlds');
ok(r.rows[0].n === 1, 'a citizen sees only their own world');
r = await as(ADMIN, 'select count(*)::int n from public.user_worlds');
ok(r.rows[0].n > 1, 'municipal admin sees all worlds');
r = await as(NEWBIE, `update public.user_worlds set current_level = 4 where user_id = $1`, [NEWBIE]);
ok(!!r.error || r.rowCount === 0 || r.affectedRows === 0, 'world cannot be edited from the app');
w = await myWorld(NEWBIE);
ok(w.current_level === 3, 'level unchanged after the attempt');
r = await as(NEWBIE, `insert into public.points_transactions (user_id, points, transaction_type) values ($1, 10, 'report_reward')`, [NEWBIE]);
ok(!!r.error, 'contributions cannot be faked from the app');
r = await as('anon', 'select public.get_my_world()');
ok(!!r.error, 'anon cannot read a world');
r = await db.query(`select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'user_worlds'`);
ok(r.rows.length === 1, 'user_worlds is published over Realtime');

// ---------------------------------------------------------------------------
// World Coins + World Shop (My World's own currency, separate from EcoPuan)
// ---------------------------------------------------------------------------
console.log('\n[world coins + shop]');
const coins = async (uid) => (await db.query('select balance from public.world_wallets where user_id = $1', [uid])).rows[0]?.balance ?? null;
const ecoPuan = bal;

r = await db.query(`select count(*)::int n from public.profiles p where not exists (select 1 from public.world_wallets w where w.user_id = p.id)`);
ok(r.rows[0].n === 0, 'every profile has a World Coins wallet');

// earning: 25 per approved report; a reversal takes the coins back
ok((await coins(NEWBIE)) === 14 * 25, 'World Coins earned from approved contributions (15 x 25 - 25 reversed = 350): ' + (await coins(NEWBIE)));
r = await db.query(`select kind, count(*)::int n from public.world_coin_transactions where user_id = $1 group by kind order by kind`, [NEWBIE]);
ok(JSON.stringify(r.rows) === JSON.stringify([{ kind: 'contribution', n: 15 }, { kind: 'reversal', n: 1 }]), 'coin history: 15 contributions + 1 reversal');
const mehmetRewards = (await db.query(`select count(*)::int n from public.points_transactions pt where pt.user_id = $1 and pt.transaction_type = 'report_reward' and pt.points > 0 and not exists (select 1 from public.points_transactions x where x.related_transaction_id = pt.id and x.transaction_type = 'reversal')`, [MEHMET])).rows[0].n;
const mehmetCleanups = (await db.query(`select count(*)::int n from public.points_transactions pt where pt.user_id = $1 and pt.transaction_type = 'cleanup_reward' and pt.points > 0 and not exists (select 1 from public.points_transactions x where x.related_transaction_id = pt.id and x.transaction_type = 'reversal')`, [MEHMET])).rows[0].n;
ok((await coins(MEHMET)) === mehmetRewards * 25 + mehmetCleanups * 40, `existing user's coins match past approvals (${mehmetRewards} reports, ${mehmetCleanups} cleanups)`);

// EcoPuan changes never touch World Coins
let c0 = await coins(NEWBIE);
await as(ADMIN, `select public.muni_adjust_points($1, 'add', 500, 'Test') x`, [NEWBIE]);
ok((await coins(NEWBIE)) === c0, 'municipal EcoPuan adjustment does not change World Coins');

// shop catalogue
r = await as('anon', 'select public.get_world_shop() s');
const shop = r.rows?.[0].s;
ok(shop && shop.items.length === 9 && shop.signed_in === false && shop.balance === 0, 'anyone can browse the nine garden objects (' + shop?.items.length + ')');
ok(shop.items.find((i) => i.id === 'pine_grove').price === 5, 'a tree costs 5 World Coins');
ok(!shop.items.some((i) => ['fish_school', 'dolphins', 'sky_sunset'].includes(i.id)), 'the old shop items are gone');

// buying spends ONLY World Coins
// objects give XP too; that is tested with the level rewards below, so here they give none
await db.exec('update public.world_shop_items set xp = 0');
const eco0 = await ecoPuan(NEWBIE);
const ledgerRows = async () => (await db.query('select count(*)::int n from public.points_transactions')).rows[0].n;
const ledger0 = await ledgerRows();
const level0 = (await myWorld(NEWBIE)).player_level;
r = await as(NEWBIE, `select public.buy_world_item('pine_grove') x`);
ok(r.rows?.[0].x.status === 'ok' && r.rows[0].x.balance === 345, 'buy a tree: 350 -> 345 World Coins');
ok((await coins(NEWBIE)) === 345, 'wallet balance stored');
ok((await ecoPuan(NEWBIE)) === eco0, 'EcoPuan balance unchanged by the purchase: ' + eco0);
ok((await ledgerRows()) === ledger0, 'no EcoPuan ledger entry written by the purchase');
w = await myWorld(NEWBIE);
ok(w.items.pine_grove === 1 && w.world_coins === 345, 'My World returns the owned object and the coins');
ok(w.player_level === level0 && w.item_xp === 0, 'an object without XP does not change the level');
await db.exec(`update public.world_shop_items set max_quantity = 1 where id = 'garden_bench'`);
await as(NEWBIE, `select public.buy_world_item('garden_bench') x`);
r = await as(NEWBIE, `select public.buy_world_item('garden_bench') x`);
ok(r.error?.message === 'item_limit_reached', 'item limit enforced');
await db.exec(`update public.world_shop_items set max_quantity = 30 where id = 'garden_bench'`);
for (let i = 0; i < 8; i++) await as(NEWBIE, `select public.buy_world_item('wind_turbine') x`);
ok((await myWorld(NEWBIE)).items.wind_turbine === 8 && (await coins(NEWBIE)) === 15, '8 windmills bought: 15 coins left');
r = await as(NEWBIE, `select public.buy_world_item('wind_turbine') x`);
ok(r.error?.message === 'insufficient_world_coins' && (await coins(NEWBIE)) === 15, 'not enough World Coins: refused, nothing spent');
r = await as(NEWBIE, `select public.buy_world_item('golden_yacht') x`);
ok(r.error?.message === 'item_not_found', 'unknown item refused');
r = await as(NEWBIE, `select public.buy_world_item('dolphins') x`);
ok(r.error?.message === 'item_not_found', 'retired item refused');
r = await as('anon', `select public.buy_world_item('pine_grove') x`);
ok(!!r.error, 'anon cannot buy');

// no back doors
r = await as(NEWBIE, `update public.world_wallets set balance = 99999 where user_id = $1`, [NEWBIE]);
ok((await coins(NEWBIE)) === 15, 'wallet cannot be edited from the app');
r = await as(NEWBIE, `insert into public.user_world_items (user_id, item_id) values ($1, 'solar_panel')`, [NEWBIE]);
ok(!!r.error, 'items cannot be inserted from the app');
r = await as(NEWBIE, `insert into public.world_coin_transactions (user_id, amount, kind, balance_after) values ($1, 500, 'contribution', 500)`, [NEWBIE]);
ok(!!r.error, 'coin history cannot be written from the app');
r = await as(NEWBIE, `insert into public.world_level_rewards (user_id, level, points) values ($1, 90, 40)`, [NEWBIE]);
ok(!!r.error, 'level rewards cannot be written from the app');
r = await db.query(`select count(*)::int n from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname ~* '(convert|exchange|transfer).*(coin|point|eco)|(coin|point|eco).*(convert|exchange|transfer)'`);
ok(r.rows[0].n === 0, 'no conversion / transfer function between EcoPuan and World Coins');
r = await as(MEHMET, 'select count(*)::int n from public.world_coin_transactions');
ok(r.rows[0].n === (await db.query('select count(*)::int n from public.world_coin_transactions where user_id = $1', [MEHMET])).rows[0].n, 'a citizen sees only their own coin history');

// spending EcoPuan on a municipal reward does not touch World Coins
const cAyse = await coins(AYSE);
r = await as(AYSE, 'select public.redeem_reward($1) x', [cafe]);
ok(!r.error && (await coins(AYSE)) === cAyse, 'redeeming EcoPuan for a reward leaves World Coins as they were');

// history for the page
r = await as(NEWBIE, 'select public.get_world_shop() s');
const mine = r.rows?.[0].s;
ok(mine.signed_in && mine.balance === 15 && mine.items.find((i) => i.id === 'wind_turbine').owned === 8, 'shop shows my balance and owned counts');
ok(mine.history.some((h) => h.kind === 'purchase' && h.amount === -5 && h.item_id === 'pine_grove'), 'purchase recorded with -5 and the object');

// a retired object bought in the old shop is refunded exactly once
const shopSql = fs.readFileSync(path.join(migDir, '20261204110000_world_garden_shop.sql'), 'utf8');
await db.query(`select private.world_wallet_add($1, 200, 'contribution', null, null, 'test')`, [MEHMET]);
const rich = await coins(MEHMET);
await db.query(`select private.world_wallet_add($1, -160, 'purchase', null, 'fish_school', 'test')`, [MEHMET]);
await db.query(`insert into public.user_world_items (user_id, item_id, quantity) values ($1, 'fish_school', 2)`, [MEHMET]);
await db.exec('begin;\n' + shopSql + '\ncommit;');
ok((await coins(MEHMET)) === rich, 'old purchase refunded: ' + rich);
await db.exec('begin;\n' + shopSql + '\ncommit;');
ok((await coins(MEHMET)) === rich, 'and not refunded twice');
ok((await db.query(`select count(*)::int n from public.user_world_items where item_id = 'fish_school'`)).rows[0].n === 0, 'the retired object is no longer owned');
await db.exec('update public.world_shop_items set xp = case when price >= 20 then 40 else 30 end where active');

// ---------------------------------------------------------------------------
// My World level rewards (real EcoPuan)
// ---------------------------------------------------------------------------
console.log('\n[world level rewards]');
const { playerLevel } = await import(pathToFileURL(path.join(root, 'src', 'earthcare', 'world', 'model.ts')).href);
const table = (await db.query('select g * 10 as xp, private.world_player_level(g * 10) as level from generate_series(0, 1200) g order by g')).rows;
ok(table.every((x) => playerLevel(0, x.xp).level === x.level), 'server and app agree on the level for 0..12000 XP');
ok(table.every((x) => x.xp % 100 !== 0 || playerLevel(x.xp / 100).level === x.level), 'and for 0..120 contributions');
const beforeLv = await bal(NEWBIE);
await addContributions(NEWBIE, 1); // 14 -> 15: level 7 again
w = await myWorld(NEWBIE);
const gained = (await bal(NEWBIE)) - beforeLv;
const reportPoints = (await db.query(`select points from public.points_transactions where user_id = $1 and transaction_type = 'report_reward' order by created_at desc, points desc limit 1`, [NEWBIE])).rows[0].points;
ok(w.player_level === 7 && gained === reportPoints + 30, 'winning the level again pays again: +' + gained);
await myWorld(NEWBIE);
await myWorld(NEWBIE);
ok((await bal(NEWBIE)) === beforeLv + gained, 'opening My World again pays nothing');
const levelSql = fs.readFileSync(path.join(migDir, '20261204120100_world_level_rewards.sql'), 'utf8');
await db.exec(`delete from public.world_level_rewards where user_id = '${NEWBIE}'`);
const quiet = await bal(NEWBIE);
await db.exec('begin;\n' + levelSql + '\ncommit;');
ok((await bal(NEWBIE)) === quiet && (await levelRows(NEWBIE)).p === 0 && (await levelRows(NEWBIE)).n === 6, 'levels reached before the reward existed are recorded, not paid');
await addContributions(NEWBIE, 3); // 15 -> 18: level 8
await myWorld(NEWBIE);
ok((await levelRows(NEWBIE)).p === 30, 'the next new level pays 30');

// buying an object gives its XP; enough XP is a new level, paid like any other
await db.query(`select private.world_wallet_add($1, 100, 'contribution', null, null, 'test')`, [NEWBIE]);
r = await as(NEWBIE, `select public.buy_world_item('rocky_shore') x`);
w = await myWorld(NEWBIE);
ok(r.rows?.[0].x.xp === 30 && w.item_xp === 30 && w.player_level === 8, 'a rock gives 30 XP (1830 XP, still level 8)');
ok((await db.query(`select xp from public.world_shop_items where id = 'wind_turbine'`)).rows[0].xp === 40, 'a windmill gives 40 XP');
await db.exec(`update public.world_shop_items set xp = 400 where id = 'rocky_shore'`);
const ecoBeforeXp = await bal(NEWBIE);
await as(NEWBIE, `select public.buy_world_item('rocky_shore') x`);
w = await myWorld(NEWBIE);
ok(w.item_xp === 430 && w.player_level === 9 && (await bal(NEWBIE)) === ecoBeforeXp + 30, 'XP from objects reaches level 9 and pays 30 EcoPuan');
await db.exec(`update public.world_shop_items set xp = 30 where id = 'rocky_shore'`);
r = await as(NEWBIE, `update public.user_worlds set item_xp = 99999 where user_id = $1`, [NEWBIE]);
ok((await myWorld(NEWBIE)).item_xp === 430, 'XP cannot be edited from the app');
r = await as(MEHMET, 'select count(*)::int n from public.world_level_rewards where user_id = $1', [NEWBIE]);
ok(r.rows[0].n === 0, 'a citizen sees only their own level rewards');

// the migration is idempotent and backfills users who have no coins yet
await db.exec(`delete from public.world_coin_transactions where user_id = '${MEHMET}'; update public.world_wallets set balance = 0, lifetime_earned = 0 where user_id = '${MEHMET}';`);
const coinsBeforeRerun = await coins(NEWBIE);
await db.exec('begin;\n' + fs.readFileSync(path.join(migDir, '20261202090000_world_coins_shop.sql'), 'utf8') + '\ncommit;');
ok((await coins(MEHMET)) === mehmetRewards * 25 + mehmetCleanups * 40, 'backfill restores coins for past approvals');
ok((await coins(NEWBIE)) === coinsBeforeRerun, 're-running the migration pays nobody twice');

// ---------------------------------------------------------------------------
// Report chats: report a message, block its sender, moderators hide it
// ---------------------------------------------------------------------------
console.log('\n[chat safety]');
const anyReport = (await db.query('select id from public.pollution_reports order by created_at limit 1')).rows[0].id;
await db.query('insert into public.report_chat_rooms (report_id) values ($1) on conflict do nothing', [anyReport]);
const room = (await db.query('select id from public.report_chat_rooms where report_id = $1', [anyReport])).rows[0].id;
const msg = (await db.query(`insert into public.chat_messages (room_id, sender_id, body) values ($1, $2, 'kaba mesaj') returning id`, [room, MEHMET])).rows[0].id;
const sees = async (uid) => (await as(uid, 'select count(*)::int n from public.chat_messages where id = $1', [msg])).rows[0].n === 1;
ok(await sees(AYSE), 'a chat message is visible to others');
r = await as(AYSE, `insert into public.content_reports (reporter_id, target_type, target_id, reason) values ($1, 'chat_message', $2, 'flagged_in_chat')`, [AYSE, msg]);
ok(!r.error, 'a user can report a chat message');
r = await as(AYSE, 'insert into public.user_blocks (blocker_id, blocked_id) values ($1, $2)', [AYSE, MEHMET]);
ok(!r.error && !(await sees(AYSE)), "after blocking, the sender's messages are hidden from the blocker");
ok(await sees(NEWBIE), 'and still visible to everyone else');
const flagId = (await db.query(`select id from public.content_reports where target_type = 'chat_message' and target_id = $1`, [msg])).rows[0].id;
r = await as(AYSE, 'select public.resolve_content_report($1, true)', [flagId]);
ok(r.error?.message === 'forbidden', 'only moderators close content reports');
await db.query(`insert into public.staff_roles (user_id, role) values ($1, 'moderator') on conflict do nothing`, [ADMIN]);
r = await as(ADMIN, 'select public.resolve_content_report($1, true)', [flagId]);
ok(!r.error && !(await sees(NEWBIE)), 'a moderator hides the reported message for everyone');
ok((await db.query('select status from public.content_reports where id = $1', [flagId])).rows[0].status === 'resolved', 'and the report is closed');
r = await as(AYSE, 'delete from public.user_blocks where blocker_id = $1 and blocked_id = $2', [AYSE, MEHMET]);
ok(!r.error, 'a block can be undone');

console.log('\n[report anyway]');
const spot = async (force) => {
  const p = AYSE + '/' + crypto.randomUUID() + '.jpg';
  return (await db.query('select public.submit_report($1,$2,null,$3,$4,$5,null,null,null,null,$6,null' + (force ? ',true' : '') + ') as r',
    [AYSE, p, 'image/jpeg', 36.5, 28.5, 'low'])).rows[0].r;
};
const firstAtSpot = await spot(false);
ok(firstAtSpot.status === 'created', 'first report at a new spot is published');
ok((await spot(false)).status === 'duplicate', 'a second one at the same spot is warned about');
const balanceBefore = await bal(AYSE);
const forced = await spot(true);
ok(forced.status === 'pending_review' && forced.report_id !== firstAtSpot.report_id,
  '"report anyway" saves it for a moderator');
ok((await bal(AYSE)) === balanceBefore, 'and pays nothing until approved');
r = await as(AYSE, 'select public.submit_report($1,$2,null,$3,$4,$5,null,null,null,null,$6,null,true)', [AYSE, AYSE + '/x.jpg', 'image/jpeg', 36.5, 28.5, 'low']);
ok(!!r.error, 'the app still cannot call submit_report itself');


console.log('\n[unchecked photo]');
const balanceUnchecked = await bal(AYSE);
const unchecked = (await db.query('select public.submit_report($1,$2,1000,$3,$4,$5,null,null,null,null,$6,null) as r',
  [AYSE, AYSE + '/' + crypto.randomUUID() + '.jpg', 'image/jpeg', 36.9, 28.9, 'low'])).rows[0].r;
ok(unchecked.status === 'pending_review', 'a pollution photo the AI could not check waits for a moderator');
ok(unchecked.points === 0 && (await bal(AYSE)) === balanceUnchecked, 'and pays nothing yet');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
