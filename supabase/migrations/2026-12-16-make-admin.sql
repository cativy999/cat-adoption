-- Make one account the site admin (sees the Admin page in the menu).
-- Change the email if you log in with a different one, then run in Supabase → SQL Editor.
update public.profiles set is_admin = true
where id = (select id from auth.users where lower(email) = lower('ivoryivy333@gmail.com'));

-- Check: should list exactly one row.
select p.name, u.email, p.is_admin from public.profiles p join auth.users u on u.id = p.id where p.is_admin;
