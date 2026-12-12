-- Count each person once per animal, and never count fosters/admins.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run again.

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

-- Start counting fresh (today's counts were mostly testing).
update public.animal_stats set views = 0;
