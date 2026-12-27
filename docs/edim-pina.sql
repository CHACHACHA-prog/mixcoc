-- R02/R03. Keep the original ID for favorites and party plans.
begin;
do $pina$
declare
  original uuid;
  alternative uuid;
  edim constant text := 'https://www.edim.tv/cocktails/pina-colada-trio/';
  iba constant text := 'https://iba-world.com/iba-cocktail/pina-colada/';
  prep constant text := 'Взбей ром, кокосовые сливки и ананасовый сок со льдом в блендере. Перелей в охлаждённый бокал на свежий лёд и укрась листом ананаса.';
begin
  select id into strict original from public.recipes
    where slug='pina' and is_published and review_url=iba
      and updated_at='2026-12-25T21:51:13.887347+00' for update;
  perform 1 from public.recipe_ingredients where recipe_id=original for update;
  if (select jsonb_agg(jsonb_build_array(i.name_en,p.amount,p.unit,p.is_optional) order by p.sort_order)
      from public.recipe_ingredients p join public.ingredients i on i.id=p.ingredient_id
      where p.recipe_id=original) is distinct from
    '[["White rum",50,"мл",false],["Pineapple juice",50,"ml",false],["Coconut cream",30,"мл",false]]'::jsonb
  then raise exception 'Unexpected Pina Colada ingredients'; end if;

  insert into public.recipes(slug,name_ru,name_en,description_ru,description_en,method,
    instructions_ru,instructions_en,style,flavor,strength,difficulty,image_path,source_name,source_url)
  select 'pina-iba','Пина Колада (IBA)','Piña Colada (IBA)',description_ru,
    'White rum, fresh pineapple juice and coconut cream.',instructions_ru,
    instructions_ru,instructions_en,style,flavor,strength,difficulty,image_path,'IBA',iba
  from public.recipes where id=original returning id into alternative;

  insert into public.recipe_ingredients(recipe_id,ingredient_id,amount,unit,is_optional,sort_order,raw_measure)
    select alternative,ingredient_id,amount,unit,is_optional,sort_order,raw_measure
    from public.recipe_ingredients where recipe_id=original;
  update public.recipes set verification_status='verified',review_url=iba,
    review_note='2026-12-27 · IBA',updated_at=now() where id=alternative;

  update public.recipe_ingredients p set amount=v.ml,raw_measure=v.ml||' мл'
    from public.ingredients i join (values ('White rum',30),('Pineapple juice',90)) v(name,ml)
      on i.name_en=v.name
    where p.recipe_id=original and p.ingredient_id=i.id;
  update public.recipes set instructions_ru=prep,method=prep,
    instructions_en='Blend the rum, coconut cream and pineapple juice with ice. Pour over fresh ice in a chilled glass and garnish with a pineapple leaf.',
    description_en='A tropical blend of pineapple, coconut and white rum.',
    garnish='Лист ананаса',strength='low',source_name='Едим ТВ',source_url=edim,
    updated_at=now() where id=original;
  update public.recipes set review_url=edim,verification_status='verified',
    review_note='2026-12-27 · Едим ТВ · Классическая Пина Колада.' where id=original;
end $pina$;
rollback; -- Already applied. Dry run only on the original snapshot.
