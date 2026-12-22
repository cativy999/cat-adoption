-- "Apply to foster": people who want to foster, and the private links sent to the coordinator.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run again.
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
