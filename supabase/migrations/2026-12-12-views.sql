-- Profile view counts. Paste into Supabase → SQL Editor → New query → Run.
-- Safe to run again. (Hearts already have their own "likes" table.)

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
