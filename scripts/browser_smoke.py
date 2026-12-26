"""S05/S07: run against a local MixLab server, using synthetic catalog responses."""
import os
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

BASE_URL = os.environ.get("MIXLAB_TEST_URL", "http://127.0.0.1:8000")
RECIPES = [
    {"id": "test-mojito", "name": "Mojito", "ru": "Мохито", "style": "Cocktail"},
    {"id": "test-shot", "name": "Test shot", "ru": "Тестовый шот", "style": "Shot"},
]
for recipe in RECIPES:
    recipe["parts"] = [["White rum", "Белый ром", "30 ml", False, 30, "ml"]]

with sync_playwright() as playwright:
    executable = os.environ.get("MIXLAB_CHROMIUM")
    browser = playwright.chromium.launch(executable_path=executable)
    page = browser.new_page(viewport={"width": 320, "height": 800})
    page.set_default_timeout(5000)
    allow_second_page = False

    def route(request_route):
        request = request_route.request
        if request.url.startswith(BASE_URL + "/"):
            return request_route.continue_()
        if request.url.endswith("/rpc/mixlab_catalog_v4"):
            offset = request.post_data_json["p_offset"]
            if offset and not allow_second_page:
                return request_route.fulfill(status=503)
            return request_route.fulfill(json={"rows": RECIPES[offset:offset+1], "total": 2})
        return request_route.fulfill(json=[])

    page.route("**/*", route)
    page.goto(BASE_URL)
    status = page.locator("#catalogStatus")
    expect(status).to_contain_text("Каталог загружен частично")
    page.get_by_role("button", name="EN", exact=True).click()
    expect(status).to_contain_text("Catalog partially loaded")
    allow_second_page = True
    status.get_by_role("button", name="Retry").click()
    expect(status).to_contain_text("Database · 2")
    assert page.evaluate("baseCatalog.map(recipe => recipe.id)") == ["test-mojito", "test-shot"]
    page.locator("#search").fill("Mojito")
    expect(page.get_by_role("heading", name="Mojito", level=3)).to_be_visible()
    expect(page.get_by_role("heading", name="Test shot", level=3)).to_have_count(0)
    page.locator("#search").fill("")
    page.get_by_role("button", name="Shots only", exact=True).click()
    expect(page.get_by_role("heading", name="Test shot", level=3)).to_be_visible()
    expect(page.get_by_role("heading", name="Mojito", level=3)).to_have_count(0)
    page.get_by_role("button", name="Shots only", exact=True).click()
    page.locator("article").filter(has_text="Test shot").get_by_role("button", name="Favorite", exact=True).click()
    page.locator("#catalogSort").select_option("first")
    expect(page.locator("#drinks article").first).to_contain_text("Test shot")
    page.get_by_role("button", name="♥ Favorites · 1", exact=True).click()
    expect(page.get_by_role("heading", name="Test shot", level=3)).to_be_visible()
    expect(page.get_by_role("heading", name="Mojito", level=3)).to_have_count(0)
    page.get_by_role("button", name="♥ Favorites · 1", exact=True).click()
    page.set_viewport_size({"width": 320, "height": 480})
    page.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)")
    top = page.get_by_role("button", name="Back to top")
    expect(top).to_be_visible()
    top.click()
    page.wait_for_function("window.scrollY === 0")
    for width in (320, 768, 1440):
        page.set_viewport_size({"width": width, "height": 800})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width

    page.evaluate("""() => {
        detailCache.set('test-mojito', {parts: []});
        partyPlan = [{id: 'test-mojito', n: 99}];
        recipePortions.set('test-mojito', 2);
        openRecipe('test-mojito');
    }""")
    page.get_by_role("button", name="Add to party plan").click()
    expect(page.locator("#partyBody")).to_contain_text("Servings added: 1 of 2")
    page.reload()
    expect(page.locator("#partyBody input[type=number]")).to_have_value("100")

    page.locator("#combinedNav").click()
    ingredient = page.locator("#barIngredients button").filter(has_text="White rum")
    ingredient.click()
    expect(ingredient).to_have_class("ingredient on")
    page.evaluate("""() => {
        shoppingSelected.add(canonical('White rum'));
        persistState();
        renderShoppingList();
    }""")
    checkbox = page.locator("#shoppingList input[type=checkbox]")
    if not checkbox.is_visible():
        page.evaluate("document.querySelector('#shoppingList input').click()")
    else:
        checkbox.check()
    page.evaluate("renderShoppingList()")
    expect(checkbox).to_be_checked()
    page.reload()
    expect(checkbox).to_be_checked()
    expect(ingredient).to_have_class("ingredient on")

    page.locator("#partyNav").click()
    expect(page.get_by_text("Sign in to plan with others.", exact=True)).to_be_visible()
    page.evaluate("""() => {
        const room = {
            id: 'room', owner: true, revision: 0, recipes: [],
            code: '10000000-0000-4000-8000-000000000001'
        };
        window.mixlabPartySession({id: 'test-owner'}, {
            rpc: async () => ({data: room})
        });
    }""")
    page.get_by_role("button", name="My shared plan", exact=True).click()
    expect(page.locator("#partySharing code")).to_have_text("10000000-0000-4000-8000-000000000001")
    page.get_by_role("button", name="Return to personal plan", exact=True).click()
    expect(page.get_by_role("button", name="My shared plan", exact=True)).to_be_visible()

    # R02. Exercise every proposed bilingual instruction through the recipe modal.
    batch = json.loads((Path(__file__).resolve().parents[1] / "docs/review-2.8-01.json").read_text())
    for item in batch:
        page.evaluate("""item => {
            const example = {...baseCatalog[0], id:item.slug, verified:item.verification_status};
            data.push(example);
            detailCache.set(item.slug, {...item, parts: []});
            openRecipe(item.slug);
        }""", item)
        modal = page.locator("#modalContent")
        expect(modal).to_contain_text(item["instructions_en"])
        expect(modal).not_to_contain_text("measurements and strength unverified")
        expect(modal.locator(".quality-info a")).to_have_attribute("href", item["review_url"])
        page.evaluate("lang='ru'; displayRecipe(activeRecipe)")
        expect(modal).to_contain_text(item["instructions_ru"])
        page.evaluate("closeModal(); lang='en'")

    # R02/R03. Render each changed card in both languages, including its comparison link.
    from catalog_patch import validate
    page.evaluate("""items => {
      const modal = document.getElementById('modalContent');
      for (const item of items) {
        data.push({...baseCatalog[0], id:item.slug, verified:item.verification_status});
        detailCache.set(item.slug, {...item, parts: []});
        for (const locale of ['ru','en']) {
          lang = locale;
          displayRecipe(item.slug);
          if (!modal.textContent.includes(item['instructions_'+locale])) throw Error(item.slug);
          if (item.slug.startsWith('gdd-')) {
            const quality = modal.querySelector('.quality-info');
            if (quality.querySelector('a').href !== item.review_url ||
                !quality.textContent.includes(locale==='en'?'checked automatically':'Автоматическая сверка'))
              throw Error('Review note: '+item.slug);
          }
        }
        data.pop();
        detailCache.delete(item.slug);
      }
    }""", validate())
