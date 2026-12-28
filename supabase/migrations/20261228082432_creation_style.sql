-- Old clients and existing recipes retain the Cocktail default.
alter table public.mixlab_creations
  add column style text not null default 'Cocktail'
  constraint mixlab_creations_style_check check (style in ('Cocktail', 'Shot'));

grant insert (style), update (style) on public.mixlab_creations to authenticated;
