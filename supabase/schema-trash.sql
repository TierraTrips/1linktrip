-- Recently deleted pages (Dylan 12/22): every deleted events row is copied into deleted_events first, so a page deleted
-- by mistake (or by a bug) can be put back. Paste into Dashboard → SQL Editor → New query → Run. Safe to run more than once.
--
--   deleted_events            a copy of each deleted page row (id, slug, owner, config, published, created_at, updated_at),
--                             plus when it was deleted and by whom; kept 30 days
--   restore_deleted_event(id) the owner puts their page back: same id, same short link (?e=<slug>) when it's still free,
--                             else a new one; unpublished pages stay unpublished
--
-- What is NOT kept: the rows that hang off a page and go with it (replies, updates, messages, guest lists, its page name…,
-- all "on delete cascade"). Restore brings back the page itself.
-- Pages deleted because their owner's account is deleted (auth.users cascade) are not copied: the account is gone.
-- The app works the same without this file; its Recently deleted list then shows this device's copies only.

create table if not exists public.deleted_events (
  id          uuid primary key,
  slug        text not null,
  owner       uuid not null,               -- no foreign key: the copy must not block (or follow) the account's deletion
  config      jsonb not null,
  published   boolean not null default false,
  created_at  timestamptz,
  updated_at  timestamptz,
  deleted_at  timestamptz not null default now(),
  deleted_by  uuid
);
create index if not exists deleted_events_owner_idx on public.deleted_events (owner, deleted_at desc);

-- copy the row before it goes (and drop copies older than 30 days)
create or replace function public.events_to_trash() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from auth.users u where u.id = old.owner) then
    insert into public.deleted_events (id, slug, owner, config, published, created_at, updated_at, deleted_at, deleted_by)
    values (old.id, old.slug, old.owner, old.config, old.published, old.created_at, old.updated_at, now(), auth.uid())
    on conflict (id) do update set slug = excluded.slug, owner = excluded.owner, config = excluded.config, published = excluded.published,
      created_at = excluded.created_at, updated_at = excluded.updated_at, deleted_at = excluded.deleted_at, deleted_by = excluded.deleted_by;
  end if;
  delete from public.deleted_events where deleted_at < now() - interval '30 days';
  return old;
end $$;
revoke all on function public.events_to_trash() from public, anon, authenticated;
drop trigger if exists events_to_trash on public.events;
create trigger events_to_trash before delete on public.events
  for each row execute function public.events_to_trash();

-- the owner reads their own deleted pages; nobody writes the table directly (the trigger and the restore function do)
alter table public.deleted_events enable row level security;
revoke all on public.deleted_events from anon, authenticated;
grant select on public.deleted_events to authenticated;
drop policy if exists "deleted_events_select_own" on public.deleted_events;
create policy "deleted_events_select_own" on public.deleted_events
  for select to authenticated
  using (owner = (select auth.uid()) and deleted_at > now() - interval '30 days');

-- put a deleted page back (owner only); returns the restored row's id and slug
create or replace function public.restore_deleted_event(p_id uuid) returns table (id uuid, slug text)
language plpgsql security definer set search_path = '' as $$
declare d public.deleted_events; s text;
begin
  select * into d from public.deleted_events x where x.id = p_id;
  if d.id is null or d.owner is distinct from auth.uid() or d.deleted_at <= now() - interval '30 days' then
    raise exception 'Not found' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.events e where e.id = d.id) then raise exception 'Already restored' using errcode = '23505'; end if;
  s := d.slug;
  if exists (select 1 from public.events e where e.slug = s) then -- the short link was taken meanwhile: a fresh one
    s := left(rtrim(left(d.slug, 41), '-'), 41) || '-' || substr(md5(random()::text), 1, 6);
  end if;
  insert into public.events (id, slug, owner, config, published, created_at, updated_at)
  values (d.id, s, d.owner, d.config, d.published, coalesce(d.created_at, now()), now()); -- updated_at now: devices that deleted it see it's back
  delete from public.deleted_events x where x.id = d.id;
  return query select d.id, s;
end $$;
revoke all on function public.restore_deleted_event(uuid) from public, anon;
grant execute on function public.restore_deleted_event(uuid) to authenticated;
