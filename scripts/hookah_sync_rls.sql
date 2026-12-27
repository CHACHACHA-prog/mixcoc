-- H03b. Temporary account records, no production data persists.
begin;
insert into auth.users (id) values ('fd4e5800-0000-4000-8000-000000000001'), ('fd4e5800-0000-4000-8000-000000000002');
set local role authenticated;
set local request.jwt.claim.sub='fd4e5800-0000-4000-8000-000000000001';
do $$
declare
  a uuid:='fd4e5800-0000-4000-8000-000000000001';
  b uuid:='fd4e5800-0000-4000-8000-000000000002';
  first jsonb;
  updated jsonb;
begin
  assert public.mixlab_hookah_snapshot(a) is null;
  first:=public.mixlab_hookah_snapshot(a,null,'{"stock":["a"]}');
  assert first->'payload'='{"stock":["a"]}'::jsonb;
  assert public.mixlab_hookah_snapshot(a,null,'{"stock":[]}') is null;
  updated:=public.mixlab_hookah_snapshot(a,(first->>'revision')::uuid,'{"stock":[]}');
  assert updated->'payload'='{"stock":[]}'::jsonb;
  assert public.mixlab_hookah_snapshot(a,(first->>'revision')::uuid,'{"stock":["a"]}') is null;
  assert not has_function_privilege('anon','public.mixlab_hookah_snapshot(uuid,uuid,jsonb)','execute');
  perform set_config('request.jwt.claim.sub',b::text,true);
  begin
    perform public.mixlab_hookah_snapshot(a);
    raise exception 'Cross-account read succeeded';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.mixlab_hookah_snapshot(a,null,'{"stock":[]}');
    raise exception 'Cross-account write succeeded';
  exception when insufficient_privilege then null;
  end;
  assert public.mixlab_hookah_snapshot(b) is null;
end $$;
rollback;
