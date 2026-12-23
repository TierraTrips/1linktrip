-- checks for supabase/schema-trash.sql (Recently deleted). Run with tests/rls/run.sh after messaging.sql (t_ok / t_fail / t_eq / t_txt).
-- TA owns TA_E1 (published) and TA_E2 (hidden); TB is another account; TX is an account that gets deleted with its page.
\set ON_ERROR_STOP 1
set client_min_messages = notice;
insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000a7', 'ta@x.com', now()), ('00000000-0000-0000-0000-0000000000b7', 'tb@x.com', now()),
  ('00000000-0000-0000-0000-0000000000c7', 'tx@x.com', now());
insert into public.events (id, slug, owner, config, published) values
  ('00000000-0000-0000-0000-0000000007e1', 'japan-trip-t7e1x', '00000000-0000-0000-0000-0000000000a7', '{"title":"Japan Trip","ek":"modes:xfr8ua"}', true),
  ('00000000-0000-0000-0000-0000000007e2', 'hidden-t7e2x', '00000000-0000-0000-0000-0000000000a7', '{"title":"Hidden"}', false),
  ('00000000-0000-0000-0000-0000000007e3', 'gone-user-t7e3x', '00000000-0000-0000-0000-0000000000c7', '{"title":"X"}', true);

-- ===== TB, another account: deleting A's page removes nothing, so nothing goes to the trash
set role authenticated; select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b7","role":"authenticated"}', false);
delete from public.events where id = '00000000-0000-0000-0000-0000000007e1';
reset role;
select t_eq((select count(*) from public.events where id = '00000000-0000-0000-0000-0000000007e1'), 1, 'trash: another account''s delete removes nothing');
select t_eq((select count(*) from public.deleted_events where owner = '00000000-0000-0000-0000-0000000000a7'), 0, 'trash: and copies nothing');

-- ===== TA, the owner: delete → a copy in deleted_events, readable by TA only
set role authenticated; select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a7","role":"authenticated"}', false);
delete from public.events where id in ('00000000-0000-0000-0000-0000000007e1', '00000000-0000-0000-0000-0000000007e2');
select t_eq((select count(*) from public.deleted_events), 2, 'trash: the owner sees both deleted pages');
select t_fail($q$insert into public.deleted_events (id, slug, owner, config) values (gen_random_uuid(), 'x-y-z', '00000000-0000-0000-0000-0000000000a7', '{}')$q$, 'trash: no direct writes');
select t_fail($q$delete from public.deleted_events$q$, 'trash: no direct deletes');
set role authenticated; select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b7","role":"authenticated"}', false);
select t_eq((select count(*) from public.deleted_events), 0, 'trash: another account sees none of them');
select t_fail($q$select public.restore_deleted_event('00000000-0000-0000-0000-0000000007e1')$q$, 'trash: another account can''t restore it');
set role anon; select set_config('request.jwt.claims', '{"role":"anon"}', false);
select t_fail($q$select count(*) from public.deleted_events$q$, 'trash: anon can''t read it');
select t_fail($q$select public.restore_deleted_event('00000000-0000-0000-0000-0000000007e1')$q$, 'trash: anon can''t restore');
-- someone takes the slug meanwhile
reset role;
insert into public.events (slug, owner, config) values ('japan-trip-t7e1x', '00000000-0000-0000-0000-0000000000b7', '{"title":"Squatter"}');
set role authenticated; select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a7","role":"authenticated"}', false);
select t_txt((select r.id::text from public.restore_deleted_event('00000000-0000-0000-0000-0000000007e1') r), '00000000-0000-0000-0000-0000000007e1', 'trash: the owner restores it, same id');
select t_eq((select count(*) from public.events where id = '00000000-0000-0000-0000-0000000007e1' and config->>'ek' = 'modes:xfr8ua' and published and slug <> 'japan-trip-t7e1x' and slug ~ '^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$'), 1, 'trash: back, shared, same page key, a new free short link');
select t_eq((select count(*) from public.events where id = '00000000-0000-0000-0000-0000000007e1' and updated_at > now() - interval '1 minute'), 1, 'trash: restored with a fresh updated_at');
select t_txt((select r.slug from public.restore_deleted_event('00000000-0000-0000-0000-0000000007e2') r), 'hidden-t7e2x', 'trash: a free slug is kept');
select t_eq((select count(*) from public.events where id = '00000000-0000-0000-0000-0000000007e2' and not published), 1, 'trash: a hidden page stays hidden');
select t_eq((select count(*) from public.deleted_events), 0, 'trash: restored pages leave the trash');
select t_fail($q$select public.restore_deleted_event('00000000-0000-0000-0000-0000000007e2')$q$, 'trash: restoring twice is refused');
reset role;
-- an account deleted with its pages: nothing kept, and the user deletion isn't blocked
select t_ok($q$delete from auth.users where id = '00000000-0000-0000-0000-0000000000c7'$q$, 'trash: deleting an account still works');
select t_eq((select count(*) from public.deleted_events where owner = '00000000-0000-0000-0000-0000000000c7'), 0, 'trash: a deleted account''s pages aren''t kept');
-- old copies expire
update public.deleted_events set deleted_at = now() - interval '31 days';
insert into public.events (id, slug, owner, config) values ('00000000-0000-0000-0000-0000000007e4', 'tmp-t7e4x', '00000000-0000-0000-0000-0000000000a7', '{}');
delete from public.events where id = '00000000-0000-0000-0000-0000000007e4';
select t_eq((select count(*) from public.deleted_events), 1, 'trash: only the fresh copy is kept (30 days)');
