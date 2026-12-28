"""S06: authoring and catalog behavior with synthetic Supabase responses."""
import os
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import expect, sync_playwright

base = os.getenv('MIXLAB_TEST_URL', 'http://127.0.0.1:8000')
owner = '00000000-0000-4000-8000-000000000001'
shot_id = '00000000-0000-4000-8000-000000000002'
legacy_id = '00000000-0000-4000-8000-000000000003'
base_recipe = {'id': 'base', 'name': 'Basic cocktail', 'ru': 'Базовый коктейль',
               'parts': [['White rum', 'Белый ром', '30 ml', False, 30, 'ml']]}
records = {
    legacy_id: {'id': legacy_id, 'owner_id': owner, 'name': 'Old recipe',
                'status': 'approved', 'instructions': 'Mix.',
                'parts': [{'name': 'White rum', 'amount': None, 'unit': 'ml'}]},
}
saved = []

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('MIXLAB_CHROMIUM'))
    page = browser.new_page(viewport={'width': 390, 'height': 850})
    page.set_default_timeout(5000)

    def route(r):
        request = r.request
        url = urlparse(request.url)
        if url.path == "/account.js":
            return r.fulfill(status=200, body="", content_type="application/javascript")
        if request.url.startswith(base + '/'):
            return r.continue_()
        if url.path.endswith('/rpc/mixlab_catalog_v4'):
            return r.fulfill(json={'rows': [base_recipe], 'total': 1})
        if url.path.endswith('/ingredients'):
            return r.fulfill(json=[{'id': 'rum', 'name_en': 'White rum', 'abv_low': 40, 'abv_high': 40}])
        if url.path.endswith('/mixlab_creations'):
            args = parse_qs(url.query)
            item_id = args.get('id', [''])[0].removeprefix('eq.')
            if request.method == 'POST':
                payload = request.post_data_json
                saved.append(payload)
                records[shot_id] = {**payload, 'id': shot_id, 'owner_id': owner}
                return r.fulfill(status=201, json=[{'id': shot_id}])
            if item_id:
                return r.fulfill(json=records[item_id])
            rows = list(records.values())
            if args.get('status') == ['eq.approved']:
                rows = [row for row in rows if row['status'] == 'approved']
            return r.fulfill(json=rows)
        return r.fulfill(json=[])

    page.route('**/*', route)
    page.goto(base + '/#creations')
    page.evaluate('''async uid=>{
      const {createClient}=await import('./supabase-client.js?v=2.6');
      window.testCreationClient=createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:false}});
      creationSession(testCreationClient,uid);
    }''', owner)
    page.wait_for_function("baseCatalog.length === 1")
    page.get_by_role('button',name='Новый рецепт').click()
    form = page.locator('#creationForm')
    form.locator('[name=name]').fill('Test shot')
    form.locator('[name=instructions]').fill('Pour.')
    form.locator('[name=style]').select_option('Shot')
    form.locator('[name=status]').select_option('pending')
    form.get_by_role('button',name='Сохранить').click()
    expect(page.locator('#creationNotice')).to_have_text('Рецепт сохранён.')
    assert saved[0]['style'] == 'Shot' and saved[0]['status'] == 'pending'
    expect(page.get_by_text('Шот · 1 ингр.',exact=False)).to_have_count(1)
    page.evaluate("id=>editCreation(id)", shot_id)
    expect(form.locator('[name=style]')).to_have_value('Shot')
    assert page.evaluate('''id=>{
      const shot=communityCatalog.find(x=>x.id==='custom:'+id);
      return isShot(shot)&&shot.strength==='high'&&shot.customStatus==='pending';
    }''', shot_id)
    page.evaluate('creationSession(testCreationClient,null)')
    page.wait_for_function("communityCatalog.length===1 && communityCatalog[0].name==='Old recipe'")
    assert page.evaluate("communityCatalog[0].style==='Cocktail' && communityCatalog[0].strength===null")
    records[shot_id]['status'] = 'approved'
    page.evaluate('loadCommunityCatalog()')
    assert page.evaluate('''async id=>{
      const recipe=communityCatalog.find(x=>x.id==='custom:'+id);
      const detail=await customRecipeDetails(recipe.id);
      return isShot(recipe)&&recipe.strength==='high'&&abvRange(detail.parts).lo===40;
    }''', shot_id)
    page.locator('nav a[href="#catalog"]').click()
    page.locator('#shotFilter').click()
    expect(page.get_by_role('heading',name='Test shot',exact=True)).to_be_visible()
    expect(page.get_by_role('heading',name='Old recipe',exact=True)).to_have_count(0)
    page.locator('#moreFilterTitle').click()
    page.locator('#strength').select_option('low')
    expect(page.get_by_role('heading',name='Test shot',exact=True)).to_have_count(0)
    page.locator('#strength').select_option('high')
    expect(page.get_by_role('heading',name='Test shot',exact=True)).to_be_visible()
    browser.close()
print('S06: pending-to-public shot, legacy cocktail and ABV passed')
