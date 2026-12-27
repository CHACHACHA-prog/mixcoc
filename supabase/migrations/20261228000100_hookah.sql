-- H03/H12. No existing account or catalog rows are touched.
create table public.mixlab_hookah_private(
  owner uuid primary key default auth.uid() references auth.users on delete cascade,
  revision uuid not null default gen_random_uuid(),
  payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=1000000)
);
create function public.mixlab_hookah_parts_valid(parts jsonb) returns boolean
language sql immutable set search_path='' as $$
 select count(*) between 2 and 4 and count(distinct v->>0)=count(*)
    and bool_and(jsonb_typeof(v)='array' and jsonb_array_length(v)=2 and jsonb_typeof(v->0)='string'
      and length(v->>0) between 1 and 180 and v->>0 not like 'local:%'
      and jsonb_typeof(v->1)='number' and v->>1 ~ '^[1-9][0-9]?$')
    and sum((v->>1)::numeric)=100
 from jsonb_array_elements(parts) as x(v)
$$;
revoke all on function public.mixlab_hookah_parts_valid(jsonb) from public,anon;
grant execute on function public.mixlab_hookah_parts_valid(jsonb) to authenticated;
create table public.mixlab_hookah_posts(
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  title text not null check(length(trim(title)) between 1 and 70),
  nickname text not null check(length(trim(nickname)) between 1 and 32),
  parts jsonb not null check(jsonb_typeof(parts)='array' and jsonb_array_length(parts) between 2 and 4
    and octet_length(parts::text)<1800 and public.mixlab_hookah_parts_valid(parts)),
  unique(owner,parts)
);
create table public.mixlab_hookah_votes(
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  post uuid not null references public.mixlab_hookah_posts on delete cascade,
  stars smallint not null check(stars between 1 and 5),
  primary key(owner,post)
);
create index mixlab_hookah_votes_post on public.mixlab_hookah_votes(post);
create index mixlab_hookah_posts_created on public.mixlab_hookah_posts(created_at desc);
alter table public.mixlab_hookah_private enable row level security;
alter table public.mixlab_hookah_posts enable row level security;
alter table public.mixlab_hookah_votes enable row level security;
revoke all on public.mixlab_hookah_private, public.mixlab_hookah_posts, public.mixlab_hookah_votes from public,anon,authenticated;
grant select, insert(payload), update(payload,revision) on public.mixlab_hookah_private to authenticated;
grant select, insert(title,nickname,parts), delete on public.mixlab_hookah_posts to authenticated;
grant select, insert(post,stars), update(stars,post) on public.mixlab_hookah_votes to authenticated;
create policy hk_private on public.mixlab_hookah_private for all to authenticated
  using(owner=(select auth.uid())) with check(owner=(select auth.uid()));
create policy hk_posts on public.mixlab_hookah_posts for all to authenticated
  using(owner=(select auth.uid())) with check(owner=(select auth.uid()));
create policy hk_votes on public.mixlab_hookah_votes for all to authenticated
  using(owner=(select auth.uid())) with check(owner=(select auth.uid()));
-- Only opt-in public fields. Private IDs, shelf and notes never appear in the feed.
create function public.mixlab_hookah_feed() returns table(
  id uuid,title text,nickname text,parts jsonb,mine boolean,score numeric,votes bigint,my_vote smallint
) language sql stable security definer set search_path='' as $$
 select p.id,p.title,p.nickname,p.parts,coalesce(p.owner=auth.uid(),false),
   round(avg(v.stars),1),count(v.stars),max(v.stars) filter(where v.owner=auth.uid())
 from public.mixlab_hookah_posts p left join public.mixlab_hookah_votes v on v.post=p.id and p.owner<>v.owner
 group by p.id order by p.created_at desc limit 500
$$;
revoke all on function public.mixlab_hookah_feed() from public;
grant execute on function public.mixlab_hookah_feed() to authenticated,anon;
