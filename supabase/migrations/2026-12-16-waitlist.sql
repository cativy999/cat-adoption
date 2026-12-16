-- Weekly "new pets" waiting list. Run once in Supabase → SQL Editor.
-- Only the server (service role key) reads or writes this table: no policies on purpose,
-- so nobody can read the email list from the browser.
create table if not exists public.waitlist (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  categories text[] not null default '{}',          -- 'kittens','cats','puppies','dogs'
  token uuid not null unique default gen_random_uuid(), -- used in confirm / unsubscribe links
  confirmed_at timestamptz,
  unsubscribed_at timestamptz,
  confirm_sent_at timestamptz,
  last_sent_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.waitlist enable row level security;
