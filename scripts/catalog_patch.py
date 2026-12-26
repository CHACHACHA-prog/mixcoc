"""R02/R03 — validate the 2.8.1 snapshot and emit guarded SQL."""
import argparse
import json
import re

from review_batch import FIELDS, ROOT, sql


def validate():
    batch = [json.loads(line) for line in
             (ROOT / "catalog-2.8.1.jsonl").read_text(encoding="utf-8").splitlines()]
    if len(batch) != 1067 or len({row["slug"] for row in batch}) != len(batch):
        raise ValueError("Unexpected number of distinct recipes")
    for row in batch:
        old = row["before"]
        if (set(old) != set(FIELDS) or not row["expected_parts"]
                or not re.search("[А-Яа-я]", row["instructions_ru"])
                or re.search("[А-Яа-яЁё]", row["instructions_en"])
                or not row["instructions_en"].strip()
                or row["verification_status"] != old["verification_status"]
                or "$review$" in json.dumps(row)):
            raise ValueError(row["slug"])
        if row["slug"].startswith("gdd-"):
            if (row["verification_status"] != "unverified"
                    or not re.fullmatch(r"https://github\.com/luishenriquemtm/global-drinks-database/blob/"
                                        r"fe253ecc5c5bbc4610678afab1a61b5be45e1f85/database-drinks\.csv#L\d+",
                                        row["review_url"])
                    or any(optional for _, _, _, optional in row["expected_parts"])
                    or ("Double-strain" in row["instructions_en"]) != ("мелкое сито" in row["instructions_ru"])):
                raise ValueError(row["slug"])
        elif any(row[key] != old[key] for key in ("review_url", "review_note")):
            raise ValueError(row["slug"])
    return batch


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sql", choices=["apply", "undo"])
    parser.add_argument("--commit", action="store_true", help="Default SQL rolls back")
    args = parser.parse_args()
    rows = validate()
    if args.sql:
        print(sql(rows, args.sql == "undo", args.commit))
    else:
        print(f"R02/R03: {len(rows)} distinct bilingual updates")
