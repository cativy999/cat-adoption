-- Foster to Forever: database setup
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- It is safe to run again.

-- ───────────── Profiles (one per login) ─────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  photo_url text,
  is_foster boolean not null default false,   -- turned on when they post their first pet
  wants_foster boolean not null default false, -- no longer used
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

-- Contact details are only visible to people who are logged in.
create table if not exists public.contacts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  email text,
  phone text,
  prefers text not null default 'email' -- 'email' or 'text'
);

-- Make a profile + contact row automatically when someone signs up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name, photo_url) values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'name', ''), nullif(new.raw_user_meta_data->>'full_name', ''), split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  insert into public.contacts (user_id, email) values (new.id, new.email)
  on conflict (user_id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.is_foster()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_foster or is_admin from public.profiles where id = auth.uid()), false)
$$;

-- Posting a first pet turns is_foster on for yourself. Only admins can change is_admin.
create or replace function public.guard_profile_roles()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.is_admin := old.is_admin;
  end if;
  return new;
end $$;

drop trigger if exists guard_profile_roles on public.profiles;
create trigger guard_profile_roles before update on public.profiles
  for each row execute function public.guard_profile_roles();

-- ───────────── Animals ─────────────
create table if not exists public.animals (
  id uuid primary key default gen_random_uuid(),
  code text unique,                         -- short pet ID like K7Q2
  species text not null check (species in ('cat','dog')),
  name text not null,
  sex text check (sex in ('female','male','unknown')) default 'unknown',
  birthday date,
  birthday_approx boolean not null default true,
  breed text,
  color text,
  good_with text[] not null default '{}',   -- 'cats','dogs','kids'
  spayed text check (spayed in ('yes','no','unsure')) default 'yes',
  vaccinated text check (vaccinated in ('yes','no','unsure')) default 'yes',
  description text,
  status text not null default 'available' check (status in ('available','soon','adopted')),
  photos text[] not null default '{}',
  foster_id uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Short, easy-to-read pet IDs (no 0/O/1/I).
create or replace function public.make_pet_code()
returns trigger language plpgsql as $$
declare
  chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  c text;
begin
  if new.code is not null then return new; end if;
  loop
    c := '';
    for i in 1..4 loop
      c := c || substr(chars, 1 + floor(random() * length(chars))::int, 1);
    end loop;
    exit when not exists (select 1 from public.animals where code = c);
  end loop;
  new.code := c;
  return new;
end $$;

drop trigger if exists make_pet_code on public.animals;
create trigger make_pet_code before insert on public.animals
  for each row execute function public.make_pet_code();

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

drop trigger if exists touch_animals on public.animals;
create trigger touch_animals before update on public.animals
  for each row execute function public.touch_updated_at();

-- Family links (added later; safe to run again)
alter table public.animals add column if not exists mom_id uuid references public.animals(id) on delete set null;
alter table public.animals add column if not exists litter_id uuid;
create index if not exists animals_litter on public.animals(litter_id);
create index if not exists animals_mom on public.animals(mom_id);

-- Meeting locations (added later; safe to run again)
alter table public.animals add column if not exists locations text[] not null default '{}';

-- Personality chips (added later; safe to run again)
alter table public.animals add column if not exists personality text[] not null default '{}';

-- One short video per pet, plus the still picture shown before it plays.
alter table public.animals add column if not exists video_url text;
alter table public.animals add column if not exists video_poster text;

-- ───────────── Comments ─────────────
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null references public.animals(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  parent_id uuid references public.comments(id) on delete cascade,
  body text not null check (length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

-- ───────────── Hearts (likes) ─────────────
create table if not exists public.likes (
  animal_id uuid not null references public.animals(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (animal_id, user_id)
);
alter table public.likes enable row level security;
drop policy if exists "likes readable by all" on public.likes;
create policy "likes readable by all" on public.likes for select using (true);
drop policy if exists "like as yourself" on public.likes;
create policy "like as yourself" on public.likes for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "unlike your own" on public.likes;
create policy "unlike your own" on public.likes for delete to authenticated using (user_id = auth.uid());

-- ───────────── Profile views ─────────────
create table if not exists public.animal_stats (
  animal_id uuid primary key references public.animals(id) on delete cascade,
  views bigint not null default 0
);
alter table public.animal_stats enable row level security;

-- Everyone can read the counts. Nobody writes to the table directly:
-- the only way in is record_view() below, which adds exactly one.
drop policy if exists "stats readable by all" on public.animal_stats;
create policy "stats readable by all" on public.animal_stats for select using (true);

create or replace function public.record_view(p_animal uuid)
returns bigint language plpgsql security definer set search_path = public as $$
declare n bigint;
begin
  insert into public.animal_stats as s (animal_id, views) values (p_animal, 1)
  on conflict (animal_id) do update set views = s.views + 1
  returning views into n;
  return n;
end $$;

revoke all on function public.record_view(uuid) from public;
grant execute on function public.record_view(uuid) to anon, authenticated;

-- Unique views (replaces the simple counter above)
create table if not exists public.animal_views (
  animal_id uuid not null references public.animals(id) on delete cascade,
  viewer text not null,            -- logged-in user id, or a random id saved in the visitor's browser
  created_at timestamptz not null default now(),
  primary key (animal_id, viewer)
);
alter table public.animal_views enable row level security; -- no policies: only record_view() can touch it

drop function if exists public.record_view(uuid);
create or replace function public.record_view(p_animal uuid, p_viewer text)
returns bigint language plpgsql security definer set search_path = public as $$
declare v text; added int;
begin
  if not public.is_foster() then
    v := coalesce(auth.uid()::text, 'anon:' || left(coalesce(p_viewer, ''), 64));
    if v <> 'anon:' then
      insert into public.animal_views (animal_id, viewer) values (p_animal, v) on conflict do nothing;
      get diagnostics added = row_count;
      if added > 0 then
        insert into public.animal_stats as s (animal_id, views) values (p_animal, 1)
        on conflict (animal_id) do update set views = s.views + 1;
      end if;
    end if;
  end if;
  return coalesce((select views from public.animal_stats where animal_id = p_animal), 0);
end $$;

revoke all on function public.record_view(uuid, text) from public;
grant execute on function public.record_view(uuid, text) to anon, authenticated;

-- ───────────── Shares ─────────────
create table if not exists public.animal_shares (
  animal_id uuid not null references public.animals(id) on delete cascade,
  sharer text not null,            -- logged-in user id, or a random id saved in the visitor's browser
  created_at timestamptz not null default now(),
  primary key (animal_id, sharer)
);
alter table public.animal_shares enable row level security; -- no policies: only record_share() can touch it

alter table public.animal_stats add column if not exists shares bigint not null default 0;

create or replace function public.record_share(p_animal uuid, p_sharer text)
returns bigint language plpgsql security definer set search_path = public as $$
declare v text; added int;
begin
  if not public.is_foster() then
    v := coalesce(auth.uid()::text, 'anon:' || left(coalesce(p_sharer, ''), 64));
    if v <> 'anon:' then
      insert into public.animal_shares (animal_id, sharer) values (p_animal, v) on conflict do nothing;
      get diagnostics added = row_count;
      if added > 0 then
        insert into public.animal_stats as s (animal_id, shares) values (p_animal, 1)
        on conflict (animal_id) do update set shares = s.shares + 1;
      end if;
    end if;
  end if;
  return coalesce((select shares from public.animal_stats where animal_id = p_animal), 0);
end $$;

revoke all on function public.record_share(uuid, text) from public;
grant execute on function public.record_share(uuid, text) to anon, authenticated;


-- ───────────── Who can do what (Row Level Security) ─────────────
alter table public.profiles enable row level security;
alter table public.contacts enable row level security;
alter table public.animals  enable row level security;
alter table public.comments enable row level security;

drop policy if exists "profiles readable by all" on public.profiles;
create policy "profiles readable by all" on public.profiles for select using (true);
drop policy if exists "edit own profile" on public.profiles;
create policy "edit own profile" on public.profiles for update
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

drop policy if exists "contacts for logged in" on public.contacts;
-- Logged-in people can see a foster's contact (to message them). Everyone can see their own.
create policy "contacts for logged in" on public.contacts for select to authenticated using (
  user_id = auth.uid() or public.is_admin()
  or exists (select 1 from public.profiles p where p.id = user_id and (p.is_foster or p.is_admin))
);
drop policy if exists "edit own contact" on public.contacts;
create policy "edit own contact" on public.contacts for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "animals readable by all" on public.animals;
create policy "animals readable by all" on public.animals for select using (true);
drop policy if exists "fosters add animals" on public.animals;
create policy "fosters add animals" on public.animals for insert to authenticated
  with check (public.is_foster() and foster_id = auth.uid());
drop policy if exists "fosters edit own animals" on public.animals;
create policy "fosters edit own animals" on public.animals for update to authenticated
  using ((public.is_foster() and foster_id = auth.uid()) or public.is_admin());
drop policy if exists "fosters delete own animals" on public.animals;
create policy "fosters delete own animals" on public.animals for delete to authenticated
  using ((public.is_foster() and foster_id = auth.uid()) or public.is_admin());

drop policy if exists "comments readable by all" on public.comments;
create policy "comments readable by all" on public.comments for select using (true);
drop policy if exists "logged in can comment" on public.comments;
create policy "logged in can comment" on public.comments for insert to authenticated
  with check (user_id = auth.uid());
drop policy if exists "delete own comment" on public.comments;
create policy "delete own comment" on public.comments for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- ───────────── Photos (Storage) ─────────────
insert into storage.buckets (id, name, public)
values ('photos', 'photos', true)
on conflict (id) do update set public = true;

drop policy if exists "photos readable by all" on storage.objects;
create policy "photos readable by all" on storage.objects for select
  using (bucket_id = 'photos');
drop policy if exists "upload own photos" on storage.objects;
create policy "upload own photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "delete own photos" on storage.objects;
create policy "delete own photos" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Make profiles for anyone who signed up before this file was run.
insert into public.profiles (id, name)
  select id, split_part(email, '@', 1) from auth.users on conflict (id) do nothing;
insert into public.contacts (user_id, email)
  select id, email from auth.users on conflict (user_id) do nothing;


-- ───────────── Apply to foster ─────────────
-- Only the server (secret key) reads or writes these tables: no policies on purpose,
-- so names and phone numbers can't be read from the browser, logged in or not.

create table if not exists public.foster_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade, -- one per login
  name text not null check (length(name) between 1 and 60),
  phone text not null check (length(phone) between 7 and 30),
  city text not null check (length(city) between 1 and 60),
  species text not null check (species in ('cats','dogs','both')),
  capacity int not null check (capacity between 1 and 5),   -- 5 means "5 or more"
  home text[] not null default '{}',                        -- 'cats','dogs','other','kids'; empty = none
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One row per link. The token is the hard-to-guess part of the address.
create table if not exists public.foster_shares (
  id uuid primary key default gen_random_uuid(),
  token text not null unique check (length(token) >= 32),
  created_at timestamptz not null default now(),
  turned_off_at timestamptz
);

-- Which people each link shows.
create table if not exists public.foster_share_people (
  share_id uuid not null references public.foster_shares(id) on delete cascade,
  application_id uuid not null references public.foster_applications(id) on delete cascade,
  primary key (share_id, application_id)
);

alter table public.foster_applications enable row level security;
alter table public.foster_shares enable row level security;
alter table public.foster_share_people enable row level security;
revoke all on public.foster_applications, public.foster_shares, public.foster_share_people from anon, authenticated;
grant all on public.foster_applications, public.foster_shares, public.foster_share_people to service_role;
