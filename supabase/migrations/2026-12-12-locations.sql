-- Meeting locations per animal (Hawthorne, Redondo, Torrance by appointment).
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run again.
alter table public.animals add column if not exists locations text[] not null default '{}';
