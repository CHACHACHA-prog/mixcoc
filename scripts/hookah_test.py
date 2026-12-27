"""H01. Local browser only, remote requests disabled."""
import os
from playwright.sync_api import sync_playwright

url = os.getenv('MIXLAB_TEST_URL', 'http://127.0.0.1:8018')
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('MIXLAB_CHROMIUM','/usr/bin/chromium'))
    p = browser.new_page(viewport={'width':320,'height':800})
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.set_default_timeout(3500)
    p.route('**/*', lambda r: r.continue_() if r.request.url.startswith(url+'/') else r.abort())
    p.goto(url+'/#hookah')
    def click(action, key=None):
        suffix = f'[data-id="{key}"]' if key else ''
        p.locator(f'#hookah [data-action="{action}"]'+suffix).first.click()

    click('accept')
    n = p.locator('#hookah article').count()
    print(n)
    assert n == p.evaluate('new Set(hookahData.items.map(x=>x.id)).size')
    assert p.evaluate('hookahData.items.every(x=>x.tags.every(t=>hookahData.flavors[t]))')
    assert p.evaluate('document.body.scrollWidth<=innerWidth')
    p.fill('#hk-query','дарксайд манго')
    assert 'DARKSIDE' in p.locator('#hookah article').first.inner_text()
    p.fill('#hk-query','виноград')
    assert 0 < p.locator('#hookah article').count() < n
    p.select_option('#hk-brand','Al Fakher')
    click('stock','Al Fakher/Original/Grape with Mint')
    click('fav')
    click('mode','mix')
    click('taste','grape')
    click('taste','mint')
    card = p.locator('#hookah article').first
    assert 'Не хватает одного' in card.inner_text()
    click('mode','all')
    click('stock','Al Fakher/Original/Mint')
    click('mode','mix')
    assert 'Всё есть' in card.inner_text()
    p.click('.hk-manual summary')
    p.locator('#hk-manual input').fill('65')
    p.click('#hk-manual button')
    assert '65%' in card.inner_text() and '35%' in card.inner_text()
    p.select_option('#hk-level','3')
    assert 'Нет на полке' in card.inner_text()
    p.click('#lang')
    assert 'Not on shelf' in card.inner_text()
    p.set_viewport_size({'width':1440,'height':900})
    click('mode','stock')
    p.click('.hk-add summary')
    p.fill('.hk-add [name=brand]','Test')
    p.fill('.hk-add [name=name]','<b>Special</b>')
    p.check('.hk-add [value=tea]')
    p.click('.hk-add button')
    assert '<b>Special</b>' in card.inner_text()
    p.reload()
    click('accept')
    click('mode','stock')
    assert p.locator('#hookah article').count()==3
    click('mode','mix')
    assert '65%' in card.inner_text()
    click('removeMix')
    assert not p.locator('[data-action=removeMix]').count()
    click('mode','fav')
    assert p.locator('#hookah article').count()==1
    p.evaluate("hookahSession('test-user')")
    click('accept')
    click('mode','stock')
    assert not p.locator('#hookah article').count()
    p.click('a[href="#catalog"]')
    p.wait_for_selector('#hookah',state='hidden')
    assert not errors, errors
    print('H01 OK')
