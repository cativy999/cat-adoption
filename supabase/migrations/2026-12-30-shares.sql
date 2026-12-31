-- How many people shared each pet. Each person counts once per pet; fosters and admins don't count.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run again.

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
