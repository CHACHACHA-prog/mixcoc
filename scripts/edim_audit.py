"""R02/R03. Build a read-only Edim TV comparison queue from sitemap URLs."""
import argparse
import json
import re
import sys
import time
import xml.etree.ElementTree as ET
from collections import defaultdict
from html.parser import HTMLParser
from urllib.parse import unquote, urlsplit
from urllib.request import HTTPRedirectHandler, build_opener

from audit_sources import published_recipes


def allowed(url):
    parsed = urlsplit(url)
    return parsed.scheme == "https" and parsed.netloc in {"edim.tv", "www.edim.tv"}


class EdimRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not allowed(newurl):
            raise ValueError("Unexpected redirect outside Edim TV")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def fetch(url):
    if not allowed(url):
        raise ValueError("Expected an HTTPS Edim TV URL")
    with build_opener(EdimRedirect()).open(url, timeout=25) as response:
        data = response.read(8_000_001)
        if len(data) > 8_000_000:
            raise ValueError("Source exceeds size limit")
        return data


def pages(url, read=fetch):
    pending, seen = [url], set()
    while pending:
        current = pending.pop()
        if current in seen:
            continue
        seen.add(current)
        if len(seen) > 100:
            raise ValueError("Too many nested sitemaps")
        root = ET.fromstring(read(current))
        kind = root.tag.split("}")[-1]
        if kind not in ("sitemapindex", "urlset"):
            raise ValueError("Expected XML sitemap")
        for loc in root.findall("./*/{*}loc"):
            link = (loc.text or "").strip()
            if allowed(link):
                if kind == "sitemapindex":
                    pending.append(link)
                else:
                    yield link


def normalize(value):
    return re.sub("[^а-яa-z0-9]", "", (value or "").casefold().replace("ё", "е"))


def candidates(rows, urls):
    index = defaultdict(set)
    for url in urls:
        tail = unquote(urlsplit(url).path.rstrip("/").split("/")[-1])
        key = normalize(re.sub(r"\.html?$", "", tail, flags=re.I))
        if key:
            index[key].add(url)
    for row in rows:
        keys = [row["slug"].removeprefix("gdd-"), row["name_en"], row["name_ru"]]
        links = sorted(set().union(*(index.get(normalize(k), ()) for k in keys)))
        parts = sorted(row["recipe_ingredients"], key=lambda p: p["sort_order"])
        yield {"slug": row["slug"], "name": row["name_ru"], "urls": links,
               "mixlab": [[p["ingredients"]["name_ru"], p["amount"], p["unit"],
                           p["is_optional"]] for p in parts]}


def recipes(obj):
    if isinstance(obj, list):
        for child in obj:
            yield from recipes(child)
    elif isinstance(obj, dict):
        types = obj.get("@type", [])
        if isinstance(types, str):
            types = [types]
        if isinstance(types, list) and "Recipe" in types:
            yield {"name": obj.get("name"), "yield": obj.get("recipeYield"),
                   "ingredients": obj.get("recipeIngredient", [])}
        yield from recipes(obj.get("@graph"))


class Ingredients(HTMLParser):
    def __init__(self):
        super().__init__()
        self.structured = []
        self.ld = False
        self.groups = []
        self.field = None
        self.name = None

    @property
    def results(self):
        return self.structured or [{"name": self.name, "ingredients": group, "yield": None}
                                   for group in self.groups if group]

    def handle_starttag(self, tag, attrs):
        prop = dict(attrs).get("itemprop")
        if tag == "ul" and prop == "recipeIngredient":
            self.groups.append([])
        if (tag, prop) in (("li", "recipeIngredient"), ("div", "name")):
            self.field = tag
            self.buffer = []
        if tag == "script":
            self.ld = dict(attrs).get("type") == "application/ld+json"

    def handle_endtag(self, tag):
        if tag == self.field:
            value = " ".join("".join(self.buffer).split())
            if tag == "div":
                self.name = value
            elif value:
                if not self.groups:
                    self.groups.append([])
                self.groups[-1].append(value)
            self.field = None
        if tag == "script":
            self.ld = False

    def handle_data(self, data):
        if self.field:
            self.buffer.append(data)
        if self.ld:
            try:
                self.structured.extend(recipes(json.loads(data)))
            except json.JSONDecodeError:
                pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sitemap", default="https://www.edim.tv/sitemap.xml")
    parser.add_argument("--catalog-only", action="store_true")
    parser.add_argument("--details", action="store_true")
    args = parser.parse_args()
    urls = [] if args.catalog_only else list(pages(args.sitemap))
    if not args.catalog_only and not urls:
        sys.exit("No Edim TV pages found")
    cache = {}
    for row in candidates(published_recipes(), urls):
        if args.details:
            for url in row["urls"]:
                if url not in cache:
                    time.sleep(1)
                    page = Ingredients()
                    page.feed(fetch(url).decode("utf-8"))
                    page.close()
                    cache[url] = page.results or "manual_review"
            row["edim"] = {url: cache[url] for url in row["urls"]}
        print(json.dumps(row, ensure_ascii=False))


if __name__ == "__main__":
    main()
