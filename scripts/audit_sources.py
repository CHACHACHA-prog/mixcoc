"""Read-only comparison of the 2.8 GDD selection with a pinned source snapshot."""
import csv
import hashlib
import io
import json
import re
from urllib.request import Request, urlopen

from review_batch import ROOT, read_csv, validate

REVISION = "fe253ecc5c5bbc4610678afab1a61b5be45e1f85"
SOURCE = f"https://raw.githubusercontent.com/luishenriquemtm/global-drinks-database/{REVISION}/database-drinks.csv"
DIGEST = "9eaa32063bd92676da73f846bc1df5b1743c8531ec9cdf0b131cc327732f5730"


def published_recipes():
    app = (ROOT.parent / "app.js").read_text()
    url, key = [re.search(r"const SUPABASE_" + field + r"\s*=\s*'([^']+)'", app)[1]
                for field in ("URL", "KEY")]
    fields = ("slug,name_ru,name_en,method,glassware,instructions_ru,instructions_en,"
              "recipe_ingredients(sort_order,amount,unit,is_optional,ingredients(name_en,name_ru))")
    start = 0
    while True:
        query = f"recipes?is_published=eq.true&select={fields}&order=slug&limit=250&offset={start}"
        with urlopen(Request(url + "/rest/v1/" + query, headers={"apikey": key}), timeout=40) as response:
            page = json.load(response)
        if not page:
            break
        yield from page
        start += len(page)


def audit(snapshot, recipes):
    if hashlib.sha256(snapshot).hexdigest() != DIGEST:
        raise ValueError("Unexpected GDD snapshot")
    source = list(csv.reader(io.StringIO(snapshot.decode())))
    batch = {item["slug"]: item for item in validate()}
    for row in read_csv("review-2.8.csv"):
        slug = row["slug"]
        if not slug.startswith("gdd-"):
            continue
        recipe = recipes[slug]
        line = int(row["source"].split("#L")[1])
        _, photo, composition, glass, preparation, garnish = source[line-1]
        if photo != "pictures/" + slug[4:] + ".webp":
            raise ValueError(f"Wrong source row for {slug}")
        parts = sorted(recipe["recipe_ingredients"], key=lambda p: p["sort_order"])
        measures = composition.split(" | ")
        if len(parts) != len(measures):
            raise ValueError(f"Ingredient count changed for {slug}")
        for part, measure in zip(parts, measures):
            amount, unit, _ = measure.split(" ", 2)
            if (float(amount) != part["amount"] or unit != part["unit"] or part["is_optional"]
                    or re.search("optional|omit if", measure, re.I)):
                raise ValueError(f"Review measurements for {slug}")
        if slug in batch:
            signature = [[p["ingredients"]["name_en"], p["amount"], p["unit"], p["is_optional"]]
                         for p in parts]
            if signature != batch[slug]["expected_parts"]:
                raise ValueError(f"Ingredient changed for {slug}")
        method = preparation.split("How to make:")[-1].strip().split()[0]
        source_method = {"STIR": "stir", "SHAKE": "shake", "POUR": "build"}.get(method)
        flags = []
        if not source_method or source_method != recipe["method"]:
            flags.append("method")
        if not recipe["glassware"] or not glass.lower().startswith(recipe["glassware"].lower()):
            flags.append("glass")
        if not garnish:
            flags.append("garnish")
        if not recipe["instructions_ru"] or not recipe["instructions_en"]:
            flags.append("translation")
        yield slug, ",".join(flags) or "manual_review"


if __name__ == "__main__":
    with urlopen(SOURCE, timeout=60) as response:
        snapshot = response.read()
    recipes = {row["slug"]: row for row in published_recipes()}
    for slug, status in audit(snapshot, recipes):
        print(slug, status)
