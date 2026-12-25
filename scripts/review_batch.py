"""Validate the 2.8 review queue and emit SQL for a guarded editorial change."""
import argparse
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "docs"
FIELDS = ("instructions_ru", "instructions_en", "review_url", "review_note", "verification_status")


def read_csv(name):
    with (ROOT / name).open(encoding="utf-8", newline="") as source:
        return list(csv.DictReader(source))


def validate():
    queue = read_csv("review-2.8.csv")
    remaining = read_csv("catalog-followup.csv")
    batch = json.loads((ROOT / "review-2.8-01.json").read_text(encoding="utf-8"))
    if len(queue) != 300 or len(remaining) != 2000 or len(batch) != 20:
        raise ValueError("Unexpected catalog snapshot size")
    if len({r["slug"] for r in queue + remaining}) != 2300:
        raise ValueError("Repeated slug")
    for number, row in enumerate(queue, 1):
        if (int(row["priority"]) != number or int(row["batch"]) != (number-1)//20+1
                or not row["source"].startswith("https://") or not row["slug"]):
            raise ValueError(row)
    for row, change in zip(queue, batch):
        if (row["slug"] != change["slug"] or row["source"] != change["review_url"]
                or change["verification_status"] != "reviewed" or not change["expected_parts"]
                or not all(change[field] for field in FIELDS)
                or set(change["before"]) != set(FIELDS)):
            raise ValueError(row)
    return batch


def sql(batch, undo=False, commit=False):
    changes = []
    for item in batch:
        old, new = item["before"], {field: item[field] for field in FIELDS}
        if undo:
            old, new = new, old
        changes.append(dict(slug=item["slug"], parts=item["expected_parts"], old=old, new=new))
    payload = json.dumps(changes, ensure_ascii=False).replace("'", "''")
    assignments = ",\n      ".join(f"{f} = patch->'new'->>'{f}'" for f in FIELDS)
    conditions = "\n      and ".join(
        f"r.{f} is not distinct from (patch->'old'->>'{f}')" for f in FIELDS
    )
    return f"""begin;
set local standard_conforming_strings = on;
set local lock_timeout = '3s';
lock table public.ingredients, public.recipe_ingredients in share mode;
do $review$
declare changed integer;
begin
  update public.recipes r
    set {assignments}
    from jsonb_array_elements('{payload}'::jsonb) as edits(patch)
    where r.slug = patch->>'slug' and r.is_published
      and {conditions}
      and patch->'parts' = (
        select jsonb_agg(jsonb_build_array(i.name_en, ri.amount, ri.unit, ri.is_optional)
                         order by ri.sort_order, ri.id)
        from public.recipe_ingredients ri
        join public.ingredients i on i.id = ri.ingredient_id
        where ri.recipe_id = r.id
      );
  get diagnostics changed = row_count;
  if changed <> {len(batch)} then
    raise exception 'Expected {len(batch)} recipes, matched %. Recheck snapshot.', changed;
  end if;
  raise notice 'Matched % recipes', changed;
end;
$review$;
{'commit' if commit else 'rollback'};"""


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sql", choices=["apply", "undo"])
    parser.add_argument("--commit", action="store_true", help="Default SQL rolls back")
    args = parser.parse_args()
    batch = validate()
    if args.sql:
        print(sql(batch, args.sql == "undo", args.commit))
    else:
        print("2.8 queue: 300 unique recipes, 20 proposed edits, 2000 follow-ups")
