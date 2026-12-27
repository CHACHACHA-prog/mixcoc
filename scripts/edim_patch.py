"""R02/R03. Print guarded SQL for the reviewed Edim TV batch. No DB connection."""
import json
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
batch = [json.loads(line) for line in (root/'docs/edim-01.jsonl').read_text().splitlines()]
undo = '--undo' in sys.argv
print("begin;")
print("""do $patch$
declare
  entry jsonb;
  old_data jsonb;
  target jsonb;
  actual jsonb;
  rid uuid;
  part jsonb;
  pos int;
begin
  for entry in select * from jsonb_array_elements('%s'::jsonb) loop
    old_data := entry->'%s';
    target := entry->'%s';
    select id into rid from public.recipes
      where slug=entry->'after'->>'slug' and is_published for update;
    if old_data='null'::jsonb then
      if rid is not null or target->>'slug'<>'ferrari' then raise exception 'Unexpected new recipe'; end if;
      insert into public.recipes(slug,name_ru,name_en,description_ru,description_en,
          instructions_ru,instructions_en,style,flavor,difficulty,is_published)
        values ('ferrari','Феррари','Ferrari','Горький дуэт Кампари и Фернет-Бранка.',
          'A bitter pairing of Campari and Fernet Branca.',target->>'instructions_ru',
          target->>'instructions_en','Spirit-forward','bitter','Легко',true)
        returning id into rid;
    else
      perform 1 from public.recipe_ingredients where recipe_id=rid for update;
      select to_jsonb(s) into actual from (
        select r.slug,r.source_url,r.source_name,r.method,r.glassware,r.garnish,r.strength,r.instructions_ru,r.instructions_en,r.review_url,r.review_note,r.verification_status,(select json_agg(json_build_array(i.name_en,p.amount,p.unit,p.is_optional,p.raw_measure,p.note_ru,p.note_en) order by p.sort_order) from public.recipe_ingredients p join public.ingredients i on i.id=p.ingredient_id where recipe_id=r.id) parts from public.recipes r
        where r.id=rid
      ) s;
      if actual is distinct from old_data then raise exception 'Changed recipe %%', old_data->>'slug'; end if;
    end if;
    if target='null'::jsonb then
      -- Keep the new ID and references when undoing publication.
      update public.recipes set is_published=false,updated_at=now() where id=rid;
      continue;
    end if;
    update public.recipes set instructions_ru=target->>'instructions_ru',instructions_en=target->>'instructions_en',
      method=target->>'method',glassware=target->>'glassware',garnish=target->>'garnish',
      strength=target->>'strength',
      source_name=target->>'source_name',source_url=target->>'source_url',
      updated_at=now() where id=rid;
    pos:=0;
    for part in select * from jsonb_array_elements(target->'parts') loop
      pos:=pos+1;
      if old_data='null'::jsonb then
        insert into public.recipe_ingredients(recipe_id,ingredient_id,sort_order)
          select rid,id,pos from public.ingredients where name_en=part->>0;
      end if;
      update public.recipe_ingredients set amount=(part->>1)::numeric,unit=part->>2,
        is_optional=(part->>3)::boolean,raw_measure=part->>4
        where recipe_id=rid and ingredient_id=(select id from public.ingredients where name_en=part->>0);
      if not found then raise exception 'Missing ingredient %%',part->>0; end if;
    end loop;
    -- Ingredient edits invalidate earlier reviews via a trigger.
    update public.recipes set review_url=target->>'review_url',review_note=target->>'review_note',
      verification_status=target->>'verification_status' where id=rid;
  end loop;
end $patch$;""" % (json.dumps(batch,ensure_ascii=False).replace("'", "''"),
                   'after' if undo else 'before', 'before' if undo else 'after'))
print("commit;" if '--commit' in sys.argv else "rollback;")
