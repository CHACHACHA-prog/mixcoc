create extension if not exists pgcrypto;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(), slug text not null unique,
  name_en text not null, name_ru text not null,
  description_en text, description_ru text,
  instructions_en text not null, instructions_ru text not null,
  method text, glassware text, garnish text, strength text, flavor text, style text, difficulty text,
  image_path text, source_name text, source_url text,
  verification_status text not null default 'unverified' check (verification_status in ('unverified','reviewed','verified')),
  is_published boolean not null default true, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.ingredients (
  id uuid primary key default gen_random_uuid(), name_en text not null unique, name_ru text not null unique,
  category text, aliases_en text[] not null default '{}', aliases_ru text[] not null default '{}', created_at timestamptz not null default now()
);
create table if not exists public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(), recipe_id uuid not null references public.recipes(id) on delete cascade,
  ingredient_id uuid not null references public.ingredients(id) on delete restrict,
  amount numeric(10,3), unit text, raw_measure text, is_optional boolean not null default false,
  note_en text, note_ru text, sort_order integer not null default 0, unique(recipe_id,ingredient_id)
);
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade, display_name text,
  preferred_language text not null default 'ru' check (preferred_language in ('ru','en','both')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.user_bar (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  ingredient_id uuid not null references public.ingredients(id) on delete cascade, quantity numeric(10,3), unit text, notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(user_id,ingredient_id)
);
create table if not exists public.shopping_items (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  ingredient_id uuid references public.ingredients(id) on delete set null, custom_name text, quantity numeric(10,3), unit text,
  is_purchased boolean not null default false, source_recipe_id uuid references public.recipes(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  constraint shopping_item_has_name check (ingredient_id is not null or custom_name is not null), unique(user_id,ingredient_id)
);
create table if not exists public.favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  recipe_id uuid not null references public.recipes(id) on delete cascade, created_at timestamptz not null default now(),
  primary key(user_id,recipe_id)
);
create index if not exists recipe_ingredients_recipe_idx on public.recipe_ingredients(recipe_id);
create index if not exists recipe_ingredients_ingredient_idx on public.recipe_ingredients(ingredient_id);
create index if not exists user_bar_user_idx on public.user_bar(user_id);
create index if not exists shopping_items_user_created_idx on public.shopping_items(user_id,created_at desc);
create index if not exists favorites_user_idx on public.favorites(user_id);
create index if not exists recipes_name_ru_idx on public.recipes(name_ru);
create index if not exists recipes_name_en_idx on public.recipes(name_en);

create or replace function private.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id,display_name) values (new.id,coalesce(new.raw_user_meta_data->>'display_name',new.raw_user_meta_data->>'name'));
  return new;
end; $$;
revoke all on function private.handle_new_user() from public,anon,authenticated;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.handle_new_user();

alter table public.recipes enable row level security;
alter table public.ingredients enable row level security;
alter table public.recipe_ingredients enable row level security;
alter table public.profiles enable row level security;
alter table public.user_bar enable row level security;
alter table public.shopping_items enable row level security;
alter table public.favorites enable row level security;
drop policy if exists "Published recipes are readable by everyone" on public.recipes;
create policy "Published recipes are readable by everyone" on public.recipes for select to anon,authenticated using(is_published=true);
drop policy if exists "Ingredients are readable by everyone" on public.ingredients;
create policy "Ingredients are readable by everyone" on public.ingredients for select to anon,authenticated using(true);
drop policy if exists "Recipe ingredients are readable by everyone" on public.recipe_ingredients;
create policy "Recipe ingredients are readable by everyone" on public.recipe_ingredients for select to anon,authenticated using(exists(select 1 from public.recipes r where r.id=recipe_id and r.is_published=true));
drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile" on public.profiles for select to authenticated using((select auth.uid())=id);
drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile" on public.profiles for update to authenticated using((select auth.uid())=id) with check((select auth.uid())=id);
drop policy if exists "Users manage their own bar" on public.user_bar;
create policy "Users manage their own bar" on public.user_bar for all to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
drop policy if exists "Users manage their own shopping list" on public.shopping_items;
create policy "Users manage their own shopping list" on public.shopping_items for all to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
drop policy if exists "Users manage their own favorites" on public.favorites;
create policy "Users manage their own favorites" on public.favorites for all to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
grant select on public.recipes,public.ingredients,public.recipe_ingredients to anon,authenticated;
grant select,update on public.profiles to authenticated;
grant select,insert,update,delete on public.user_bar,public.shopping_items,public.favorites to authenticated;
