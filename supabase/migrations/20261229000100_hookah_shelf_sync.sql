-- H03b: compare-and-swap the existing private snapshot under its owner's RLS.
create function public.mixlab_hookah_snapshot(
  account uuid, expected uuid default null, snapshot jsonb default null
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  result public.mixlab_hookah_private;
begin
  if account is null or account is distinct from auth.uid() then
    raise exception 'Account changed' using errcode='42501';
  end if;
  if snapshot is null then
    select * into result from public.mixlab_hookah_private where owner=account;
  elsif expected is null then
    insert into public.mixlab_hookah_private(payload) values(snapshot)
      on conflict do nothing returning * into result;
  else
    update public.mixlab_hookah_private
      set payload=snapshot, revision=gen_random_uuid()
      where owner=account and revision=expected returning * into result;
  end if;
  if result.revision is null then return null; end if;
  return jsonb_build_object('revision',result.revision,'payload',result.payload);
end $$;
revoke all on function public.mixlab_hookah_snapshot(uuid,uuid,jsonb) from public,anon;
grant execute on function public.mixlab_hookah_snapshot(uuid,uuid,jsonb) to authenticated;
