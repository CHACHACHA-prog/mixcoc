"""Emit a disposable PostgreSQL test. All fixtures use temporary tables."""
from review_batch import sql, validate, FIELDS

batch = validate()


def literal(value):
    return "null" if value is None else "'" + str(value).replace("'", "''") + "'"


def transaction(undo=False):
    return sql(batch, undo, True).replace("public.", "pg_temp.")


print("""
create temporary table recipes(id int primary key,slug text unique,is_published boolean,
  instructions_ru text,instructions_en text,review_url text,review_note text,verification_status text);
create temporary table ingredients(id int primary key,name_en text);
create temporary table recipe_ingredients(id serial,recipe_id int,ingredient_id int,
  sort_order int,amount numeric,unit text,is_optional boolean);
""")
index = 0
for recipe_id, change in enumerate(batch):
    original = ",".join(literal(change["before"][key]) for key in FIELDS)
    print(f"insert into recipes values ({recipe_id},{literal(change['slug'])},true,{original});")
    for name, amount, unit, optional in change["expected_parts"]:
        index += 1
        print(f"insert into ingredients values ({index},{literal(name)});")
        print(f"insert into recipe_ingredients(recipe_id,ingredient_id,sort_order,amount,unit,is_optional)"
              f" values ({recipe_id},{index},{index},{amount},{literal(unit)},{str(optional).lower()});")
print("create temporary table originals as select * from recipes;")
print(transaction())
print("""
do $$ begin
  if (select count(*) from recipes where verification_status='reviewed') <> 20 then
    raise exception 'Review status mismatch';
  end if;
end $$;
""")
print(transaction(True))
print("""
do $$ begin
  if exists (select * from originals except select * from recipes) then
    raise exception 'Rollback mismatch';
  end if;
end $$;
""")
