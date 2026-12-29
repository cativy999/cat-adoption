-- One short video per pet, plus the still picture shown before it plays.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run again.
alter table public.animals add column if not exists video_url text;
alter table public.animals add column if not exists video_poster text;
