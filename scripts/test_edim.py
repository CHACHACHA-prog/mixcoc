"""R02/R03. Synthetic fixtures only, no remote requests."""
import unittest

from edim_audit import Ingredients, candidates, pages, allowed


class EdimTest(unittest.TestCase):
    def test_sitemap(self):
        root = "https://edim.tv/index.xml"
        child = "https://edim.tv/recipes.xml"
        url = "https://www.edim.tv/cocktails/mojito/"
        docs = {
            root: f'<sitemapindex><sitemap><loc>{child}</loc></sitemap></sitemapindex>',
            child: f'<urlset xmlns="urn:example"><url><loc>{url}</loc></url>'
                   '<url><loc>https://example.org/</loc></url></urlset>',
        }
        self.assertEqual(list(pages(root, docs.__getitem__)), [url])
        self.assertFalse(allowed("https://edim.tv@example.org/"))

    def test_keep_variants(self):
        urls = ["https://edim.tv/a/green-tea/", "https://edim.tv/b/зелёный-чай.html"]
        rows = [dict(slug="gdd-green-tea", name_en="Green Tea", name_ru="Зеленый чай",
                     recipe_ingredients=[])]
        self.assertEqual(next(candidates(rows, urls))["urls"], urls)
        self.assertEqual(next(candidates(rows, [urls[0]+"extra/"]))["urls"], [])

    def test_separate_microdata_variants(self):
        page = Ingredients()
        page.feed('<div itemprop="name">Пример</div>'
                  '<ul itemprop="recipeIngredient"><li itemprop="recipeIngredient">'
                  '<b>Сок</b> &mdash; 30&nbsp;мл</li></ul>'
                  '<ul itemprop="recipeIngredient"><li itemprop="recipeIngredient">Вода</li></ul>')
        self.assertEqual([r["ingredients"] for r in page.results], [["Сок — 30 мл"], ["Вода"]])
        self.assertEqual(page.results[0]["name"], "Пример")

    def test_portions(self):
        page = Ingredients()
        page.feed('<script type="application/ld+json">invalid</script>'
                  '<script type="application/ld+json">{"@graph":[{"@type":"Recipe",'
                  '"recipeIngredient":["40 мл сока"],"recipeYield":2}]}</script>')
        self.assertEqual(page.results, [{"name": None, "yield": 2,
                                         "ingredients": ["40 мл сока"]}])


if __name__ == "__main__":
    unittest.main()
