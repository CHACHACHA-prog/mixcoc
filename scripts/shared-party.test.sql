-- Run in an empty, disposable PostgreSQL database with psql -v ON_ERROR_STOP=1.
create role anon;
create role authenticated;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
create table public.recipes (slug text primary key, is_published boolean not null);
insert into public.recipes values ('mojito', true), ('private-test', false);
insert into auth.users values
  ('10000000-0000-4000-8000-000000000001'),
  ('10000000-0000-4000-8000-000000000002');

\ir ../supabase/migrations/20261226001253_mixlab_shared_party.sql

do $$
begin
  if has_function_privilege('anon','public.mixlab_shared_party_v1(text,uuid,uuid,integer,jsonb)','EXECUTE')
     or has_table_privilege('authenticated','public.mixlab_shared_parties','SELECT,INSERT,UPDATE,DELETE') then
    raise exception 'Unexpected direct access';
  end if;
end;
$$;

set role authenticated;
do $$
declare
  plan jsonb;
  result jsonb;
  room uuid;
  code uuid;
begin
  perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
  plan := public.mixlab_shared_party_v1('own');
  room := (plan->>'id')::uuid;
  code := (plan->>'code')::uuid;
  if room is null or code is null then raise exception 'Owner could not open plan'; end if;
  if public.mixlab_shared_party_v1('own')->>'id' is distinct from room::text then
    raise exception 'Owner did not reopen the same plan';
  end if;
  perform public.mixlab_shared_party_v1('write',room,null,0,'[{"id":"mojito","n":2}]');

  perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
  if public.mixlab_shared_party_v1('read',room) is not null then raise exception 'Plan visible without invitation'; end if;
  result := public.mixlab_shared_party_v1('join',null,code);
  if result->'recipes' is distinct from '[{"id":"mojito","n":2}]'::jsonb
     or result->>'code' is not null then raise exception 'Invalid collaborator view'; end if;
  begin
    perform public.mixlab_shared_party_v1('rotate',room,code);
    raise exception 'Collaborator could rotate invitation';
  exception when insufficient_privilege then null;
  end;
  result := public.mixlab_shared_party_v1('write',room,code,0,'[]');
  if result->>'conflict' is distinct from 'true' then raise exception 'Lost update not prevented'; end if;
  begin
    perform public.mixlab_shared_party_v1('write',room,code,1,'[{"id":"private-test","n":1}]');
    raise exception 'Unpublished recipe accepted';
  exception when invalid_parameter_value then null;
  end;
  result := public.mixlab_shared_party_v1('write',room,code,1,'[{"id":"mojito","n":3}]');
  if result->>'revision' is distinct from '2' then raise exception 'Collaborator update rejected'; end if;

  perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
  result := public.mixlab_shared_party_v1('rotate',room);
  if result->>'code' = code::text then raise exception 'Invitation was not rotated'; end if;
  if result->'recipes' is distinct from '[{"id":"mojito","n":3}]'::jsonb then
    raise exception 'Rotation lost the plan';
  end if;
  perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
  if public.mixlab_shared_party_v1('read',room,code) is not null
     or public.mixlab_shared_party_v1('write',room,code,2,'[]') is not null then
    raise exception 'Revoked invitation still usable';
  end if;
end;
$$;
