-- 006: new people join the open city groups automatically (with their AI)
create or replace function public.si_join_city_groups() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not new.is_sample then
    insert into public.group_members (group_id, user_id)
    select id, new.id from public.groups where is_city
    on conflict do nothing;
  end if;
  return new;
end $$;
revoke execute on function public.si_join_city_groups() from public, anon, authenticated;
create trigger profiles_join_city_groups after insert on public.profiles
for each row execute function public.si_join_city_groups();
