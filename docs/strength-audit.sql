-- Read-only check: classify using the midpoint of the conservative ABV interval,
-- before dilution by ice. Null if a required measurement is unknown.
-- Match the unit factors and abvRange from navigation.js.
-- This is a diagnostic SELECT, not a migration.
with measure as (
  select r.id, r.slug, r.strength, ri.amount, i.abv_low, i.abv_high,
       lower(trim(coalesce(ri.unit,''))) u,
       case
         when lower(trim(coalesce(ri.unit,''))) in ('ml','мл') then 1.0
         when lower(trim(coalesce(ri.unit,''))) in ('dash','дэш','дэша','дэш (опционально)') then .5
         when lower(trim(coalesce(ri.unit,''))) in ('drop','кап.') then .03
         when lower(trim(coalesce(ri.unit,''))) in ('barspoon','барная ложка','бар. л.','ч. л.') then 4.0
       end vmin,
       case
         when lower(trim(coalesce(ri.unit,''))) in ('ml','мл') then 1.0
         when lower(trim(coalesce(ri.unit,''))) in ('dash','дэш','дэша','дэш (опционально)') then 1.2
         when lower(trim(coalesce(ri.unit,''))) in ('drop','кап.') then .07
         when lower(trim(coalesce(ri.unit,''))) in ('barspoon','барная ложка','бар. л.','ч. л.') then 6.0
       end vmax
  from public.recipes r
  join public.recipe_ingredients ri on r.id=ri.recipe_id
  join public.ingredients i on i.id=ri.ingredient_id
  where r.is_published and not ri.is_optional
), calc as (
  select id, slug, strength,
    sum(amount*vmin) minv, sum(amount*vmax) maxv,
    sum(amount*vmin*abv_low/100) lo, sum(amount*vmax*abv_high/100) hi,
    count(*) filter (where amount is null or amount<=0 or abv_low is null or abv_high is null
       or (vmin is null and not (abv_low=0 and abv_high=0 and u in
         ('fresh','pcs','шт.','лайм','slice','ломт.','pinch','листьев','веточки','кусочек')))) bad
  from measure group by id,slug,strength
), classified as (
  select *,case when bad>0 or minv is null or minv<=0 then null
           else (100*lo/maxv+least(100,100*hi/minv))/2 end abv
  from calc
), new as (
  select id,slug,strength,abv,
    case when abv is null then null when abv<12 then 'low'
         when abv<30 then 'medium' else 'high' end candidate
  from classified
)
select slug, strength as stored_strength, candidate as expected_strength,
       round(abv, 2) as midpoint_abv
from new
where strength is distinct from candidate
order by slug;
