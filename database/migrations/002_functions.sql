-- Small helpers the Edge Function calls. SECURITY INVOKER: only the service role can run them,
-- because anon and authenticated have no table access.
create or replace function public.si_bump_reach(ids bigint[]) returns void
language sql set search_path = public as $$
  update public.info_items set reach = reach + 1 where id = any(ids);
$$;
create or replace function public.si_like_thought(tid bigint, owner uuid, delta int) returns void
language sql set search_path = public as $$
  update public.thoughts set likes = greatest(0, likes + delta) where id = tid and user_id = owner;
$$;
revoke execute on function public.si_bump_reach(bigint[]) from public, anon, authenticated;
revoke execute on function public.si_like_thought(bigint, uuid, int) from public, anon, authenticated;
