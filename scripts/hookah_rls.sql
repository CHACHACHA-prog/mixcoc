begin;
-- H03/H12. Disposable records and users in one rolled-back transaction.
insert into auth.users(id) values ('00000000-0000-4000-8000-000000001201'),('00000000-0000-4000-8000-000000001202');
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000001201';
insert into public.mixlab_hookah_private(payload) values ('{"stock":["private"]}');
insert into public.mixlab_hookah_posts(title,nickname,parts) values ('test','test','[["a",50],["b",50]]');
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000001202';
do $$
declare pid uuid;
begin
 if exists(select 1 from public.mixlab_hookah_private) or exists(select 1 from public.mixlab_hookah_posts)
 then raise exception 'Private data leak'; end if;
 update public.mixlab_hookah_private set payload='{}';
 if found then raise exception 'Cross-account update'; end if;
 delete from public.mixlab_hookah_posts;
 if found then raise exception 'Cross-account delete'; end if;
 select id into strict pid from public.mixlab_hookah_feed_v2() where title='test' and not mine and author is not null;
 insert into public.mixlab_hookah_votes(post,stars) values(pid,3) on conflict(owner,post) do update set stars=excluded.stars,post=excluded.post;
 insert into public.mixlab_hookah_votes(post,stars) values(pid,4) on conflict(owner,post) do update set stars=excluded.stars,post=excluded.post;
 if not exists(select 1 from public.mixlab_hookah_feed_v2() where id=pid and votes=1 and score=4) then raise exception 'Vote mismatch'; end if;
end $$;
reset role;
set local role anon;
select count(*) from public.mixlab_hookah_feed_v2();
rollback;
