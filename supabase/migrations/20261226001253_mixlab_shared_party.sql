begin;

create table public.mixlab_shared_parties (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  invite_code uuid not null unique default gen_random_uuid(),
  revision integer not null default 0,
  recipes jsonb not null default '[]'::jsonb
);
alter table public.mixlab_shared_parties enable row level security;
revoke all on public.mixlab_shared_parties from public, anon, authenticated;

create function public.mixlab_shared_party_v1(
  p_action text,
  p_id uuid default null,
  p_code uuid default null,
  p_revision integer default null,
  p_recipes jsonb default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  room public.mixlab_shared_parties%rowtype;
  conflict boolean := false;
begin
  if actor is null then
    raise exception 'Sign-in required' using errcode = '42501';
  end if;

  if p_action = 'own' then
    insert into public.mixlab_shared_parties (owner_id) values (actor)
    on conflict (owner_id) do nothing;
    select * into strict room from public.mixlab_shared_parties where owner_id = actor;
  elsif p_action = 'join' then
    select * into room from public.mixlab_shared_parties where invite_code = p_code;
  elsif p_action in ('read', 'write', 'rotate') then
    select * into room from public.mixlab_shared_parties
      where id = p_id and (owner_id = actor or invite_code = p_code)
      for update;
    if not found then return null; end if;

    if p_action = 'rotate' then
      if room.owner_id <> actor then
        raise exception 'Owner required' using errcode = '42501';
      end if;
      update public.mixlab_shared_parties set invite_code = pg_catalog.gen_random_uuid()
        where id = room.id returning * into room;
    elsif p_action = 'write' then
      if p_revision is distinct from room.revision then
        conflict := true;
      else
        if pg_catalog.jsonb_typeof(p_recipes) is distinct from 'array' then
          raise exception 'Invalid plan' using errcode = '22023';
        end if;
        if pg_catalog.jsonb_array_length(p_recipes) > 100 or exists (
          select 1 from pg_catalog.jsonb_array_elements(p_recipes) as item(value)
          where pg_catalog.jsonb_typeof(value) is distinct from 'object'
            or pg_catalog.jsonb_typeof(value->'id') is distinct from 'string'
            or pg_catalog.jsonb_typeof(value->'n') is distinct from 'number'
            or not coalesce((value->>'n') ~ '^([1-9][0-9]?|100)$', false)
            or not exists (
              select 1 from public.recipes r where r.slug = value->>'id' and r.is_published
            )
        ) or exists (
          select 1 from pg_catalog.jsonb_array_elements(p_recipes) as item(value)
          group by value->>'id' having count(*) > 1
        ) then
          raise exception 'Invalid plan' using errcode = '22023';
        end if;

        update public.mixlab_shared_parties
          set recipes = coalesce((
            select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id', value->'id', 'n', value->'n') order by position)
            from pg_catalog.jsonb_array_elements(p_recipes) with ordinality as item(value, position)
          ), '[]'::jsonb), revision = revision + 1
          where id = room.id returning * into room;
      end if;
    end if;
  end if;

  if room.id is null then return null; end if;
  return pg_catalog.jsonb_build_object(
    'id', room.id, 'owner', room.owner_id = actor, 'revision', room.revision,
    'recipes', room.recipes, 'conflict', conflict,
    'code', case when room.owner_id = actor then room.invite_code end
  );
end;
$$;

revoke all on function public.mixlab_shared_party_v1(text,uuid,uuid,integer,jsonb) from public, anon, authenticated;
grant execute on function public.mixlab_shared_party_v1(text,uuid,uuid,integer,jsonb) to authenticated;

commit;
