-- Public author handles are random. Never expose account IDs or join by display name.
create table public.mixlab_hookah_authors(
  owner uuid primary key references auth.users on delete cascade,
  handle uuid unique not null default gen_random_uuid()
);
alter table public.mixlab_hookah_authors enable row level security;
revoke all on public.mixlab_hookah_authors from public,authenticated,anon;
create function public.mixlab_hookah_register_author() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into public.mixlab_hookah_authors(owner) values(new.owner) on conflict(owner) do nothing;
  return new;
end $$;
revoke all on function public.mixlab_hookah_register_author() from public,authenticated,anon;
create trigger hk_author after insert on public.mixlab_hookah_posts for each row
  execute function public.mixlab_hookah_register_author();
insert into public.mixlab_hookah_authors(owner) select distinct owner from public.mixlab_hookah_posts on conflict do nothing;
create function public.mixlab_hookah_feed_v2() returns table(
  id uuid,author uuid,title text,nickname text,parts jsonb,mine boolean,score numeric,votes bigint,my_vote smallint
) language sql stable security definer set search_path='' as $$
 select p.id,a.handle,p.title,p.nickname,p.parts,coalesce(p.owner=auth.uid(),false),
   round(avg(v.stars),1),count(v.stars),max(v.stars) filter(where v.owner=auth.uid())
 from public.mixlab_hookah_posts p join public.mixlab_hookah_authors a using(owner)
 left join public.mixlab_hookah_votes v on v.post=p.id and p.owner<>v.owner
 group by p.id,a.handle order by p.created_at desc limit 500
$$;
revoke all on function public.mixlab_hookah_feed_v2() from public;
grant execute on function public.mixlab_hookah_feed_v2() to authenticated,anon;
