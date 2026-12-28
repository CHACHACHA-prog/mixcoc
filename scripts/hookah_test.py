"""H01. Local browser only, remote requests disabled."""
import os
import re
from playwright.sync_api import sync_playwright

url = os.getenv('MIXLAB_TEST_URL', 'http://127.0.0.1:8018')
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('MIXLAB_CHROMIUM'))
    p = browser.new_page(viewport={'width':320,'height':800})
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.set_default_timeout(3500)
    p.route('**/*', lambda r: r.continue_() if r.request.url.startswith(url+'/') else r.abort())
    p.goto(url+'/#hookah')
    def reveal(control):
        # Open filter groups through the same summaries the user can click.
        for selector in ('#hk-filters','.hk-filter-notes','.hk-filter-exclude'):
            group=p.locator(selector).filter(has=control)
            if group.count() and group.get_attribute('open') is None:
                group.locator(':scope > summary').click()

    def select(selector, value):
        reveal(p.locator(selector))
        p.select_option(selector,value)

    def click(action, key=None):
        suffix = f'[data-id="{key}"]' if key else ''
        control=p.locator(f'[data-action="{action}"]'+suffix).first
        reveal(control)
        control.click()

    click('accept')
    def total():
        return int(p.locator('#hk-results [role=status]').inner_text().split('·')[-1])
    # H14. Search and results stay visible with the filter panel collapsed.
    assert not p.locator('#hk-profile').is_visible()
    assert p.locator('#hk-query').is_visible()
    assert not p.locator('[data-action=reset]').is_visible()
    assert p.locator('#hk-results article').first.evaluate('el=>el.getBoundingClientRect().top<innerHeight')
    n = total()
    assert p.locator('#hookah article').count()==48
    click('more')
    assert p.locator('#hookah article').count()==96
    last = p.locator('#hookah article [data-action=stock]').last
    last.click()
    assert p.locator('#hookah article').count()==96
    last.click()
    select('#hk-source','market')
    assert total()==1276
    assert p.locator('#hk-filter-label').inner_text()=='Фильтры · 1'
    click('closeFilters')
    assert not p.locator('#hk-source').is_visible() and total()==1276
    assert p.locator('#hk-filters > summary').evaluate('el=>el===document.activeElement')
    select('#hk-level','-1')
    assert total()==762
    click('reset')
    select('#hk-source','maker')
    assert total()==103
    assert p.locator('.hk-source a[href*="tabak-dlya-kalyana"]').first.get_attribute('href').startswith('https://musthave.ru/')
    click('reset')
    print(n)
    assert n == p.evaluate('new Set(hookahData.items.map(x=>x.id)).size')
    assert p.evaluate('hookahData.items.every(x=>x.tags.every(t=>hookahData.flavors[t]))')
    assert p.evaluate('document.body.scrollWidth<=innerWidth')
    p.fill('#hk-query','дарксайд манго')
    assert 'DARKSIDE' in p.locator('#hookah article').first.inner_text()
    p.fill('#hk-query','виноград')
    assert 0 < p.locator('#hookah article').count() < n
    click('reset')
    assert n == 1410 and not p.evaluate("hookahData.items.some(x=>['Al Fakher','Adalya'].includes(x.brand))")
    assert p.evaluate('new Set(marketTobaccos.flatMap(x=>x.packs.map(p=>p[0]))).size===1414')
    click('group','fruit')
    fruit_total = total()
    assert fruit_total == p.evaluate('''()=>hookahData.items.filter(x=>x.tags.some(t=>
        ['fruit','apple','grape','peach','melon','watermelon','mango','pineapple','cherry','citrus','tropical','pear','banana','kiwi','plum'].includes(t))).length''')
    click('group','berries')
    assert fruit_total < total() < n
    select('#hk-level','2')
    p.fill('#hk-query','манго')
    assert 0 < total() < fruit_total
    assert all('Средний' in text for text in p.locator('#hookah article > small').all_inner_texts())
    click('reset')
    assert total()==n
    for key in p.evaluate('Object.keys(hookahData.profiles)'):
        select('#hk-profile',key)
        count = total()
        assert 0 < count < n
        select('#hk-profile','')
        select('#hk-order',key)
        assert total()==n
        assert p.evaluate('''([key,count])=>Array.from(document.querySelectorAll('#hookah article')).every(
            (el,i)=>Array.from(el.querySelectorAll('.hk-profiles span')).some(x=>x.textContent===hookahData.profiles[key][0])===(i<count))''',[key,count])
    click('reset')
    click('mode','mix')
    select('#hk-recipe','community')
    assert total()==500
    assert p.locator('#hk-results article > .hk-blend-art').count()==48
    assert p.evaluate('''()=>{
        const signature=r=>JSON.stringify(r.parts.map(p=>p.name).sort());
        return new Set(musthaveMixes.map(signature)).size===500 &&
          new Set(musthaveMixes.map(r=>r.id)).size===500 &&
          musthaveMixes.every(r=>r.parts.reduce((sum,p)=>sum+p.share,0)===100 &&
          r.parts.every(p=>p.share>0 && p.tags.every(t=>hookahData.flavors[t]) &&
          (!p.id||hookahData.items.some(item=>item.id===p.id))));
    }''')
    # H18. Check coverage across the entire collection, including later pages.
    while p.locator('#hk-results [data-action=more]').count():
        click('more')
    assert p.locator('#hk-results article').count()==500
    portraits=p.locator('#hk-results .hk-portrait img')
    assert portraits.count()==19
    for src in portraits.evaluate_all('images=>images.map(image=>image.src)'):
        assert p.request.get(src).ok
    improved=p.locator('#hk-results article').filter(has=p.locator('.hk-portrait, .hk-atlas-4, .hk-atlas-5')).count()
    print(f'H18: {improved} of 500 community mixes show new art')
    assert improved>350
    # H19. Check exclusions across all pages, including a recipe part with no catalog ID.
    for query, forbidden in [
        ('без клубники и корицы', r'клубни[кч]|кориц'),
        ('without strawberries and cinnamon', r'клубни[кч]|кориц'),
    ]:
        p.fill('#hk-query',query)
        while p.locator('#hk-results [data-action=more]').count():
            click('more')
        assert 0 < total() < 500
        matches=p.locator('#hk-results article > p').filter(has_text=re.compile(forbidden,re.I))
        assert matches.count()==0, (query,matches.all_text_contents())
    p.fill('#hk-query','')
    first_id=p.locator('#hookah article').first.get_attribute('data-recipe')
    click('likeOwn')
    click('mode','likedMix')
    assert p.locator('#hookah article').first.get_attribute('data-recipe')==first_id
    click('likeOwn')
    click('mode','mix')
    select('#hk-recipe','recommended')
    assert total()==21
    recommended_images=p.locator('#hk-results .hk-portrait img')
    assert recommended_images.count()==21
    for src in recommended_images.evaluate_all('images=>images.map(image=>image.src)'):
        assert p.request.get(src).ok
    assert p.evaluate('''()=>hookahData.recommendations.every(r=>
        r.parts.reduce((n,p)=>n+p.share,0)===r.total && r.parts.every(p=>
        p.tags.every(t=>hookahData.flavors[t])&&(!p.id||hookahData.items.some(x=>x.id===p.id))))''')
    select('#hk-recipe','venue')
    assert total()==12
    contest=p.locator('[data-recipe=seoul-night-breeze]')
    assert 'Shisha Nuevo' in contest.inner_text()
    assert contest.locator('.hk-blend-profiles [data-profile=sour]').inner_text()=='Кислый'
    assert 'BAZA Peony' in contest.get_by_role('img').get_attribute('alt')
    contest.locator('.hk-portrait img').evaluate("image=>image.dispatchEvent(new Event('error'))")
    assert contest.get_by_role('img').get_attribute('data-flavors')=='citrus prosecco peony frosty'
    assert contest.locator('.hk-flavor-tile').count()==4
    assert contest.locator('b').all_text_contents()==['35%','35%','20%','10%']
    assert 'hub.hookahbattle.com' in contest.get_by_role('link').get_attribute('href')
    nimbus=p.locator('[data-recipe=nimbus-nights]')
    assert 'Taz Hashemee' in nimbus.inner_text()
    assert nimbus.locator('b').all_text_contents()==['1/3']*3
    palmz=p.locator('[data-recipe=oh-she-nice]')
    assert palmz.get_by_role('link').get_attribute('href').endswith('hookah-master-mix-series-oh-she-nice/')
    assert palmz.locator('b').all_text_contents()==['1/3']*3
    palmz.locator('[data-action=likeOwn]').click()
    click('mode','likedMix')
    assert p.locator('[data-recipe=oh-she-nice]').count()==1
    click('likeOwn')
    click('mode','mix')
    select('#hk-recipe','classic')
    assert total()==4
    select('#hk-recipe','')
    click('group','')
    all_blends = total()
    print(f"All blends without shelf stock: {all_blends}")
    assert all_blends > 96
    assert p.locator('#hk-results article > .hk-blend-profiles').count()==48
    assert p.locator('#hk-results article > .hk-blend-profiles [data-profile=tangy]').count()>0
    assert p.locator('#hk-results article > .hk-blend-art').count()==48
    for asset in ['hookah-flavors-1.webp','hookah-flavors-2.webp','hookah-flavors-3.webp','hookah-flavors-4.webp','hookah-flavors-5.webp']:
        assert p.request.get(url+'/assets/'+asset).ok
    assert p.locator('#hookah article').count()==48
    assert p.locator('#hookah article').filter(has_text='Автоподбор').count()>0
    # H11: alternate sizes without changing the number of published blends.
    assert p.locator('#hookah article').evaluate_all(
        "cards=>cards.slice(0,6).map(c=>c.querySelectorAll('b').length)")==[3,4,2]*2
    click('more')
    assert total()==all_blends and p.locator('#hookah article').count()==96
    click('group','fruit')
    assert 18 < total() < all_blends
    click('group','')
    assert total()==all_blends
    click('onlyShelf')
    assert not p.locator('#hookah article').count()
    click('mode','all')
    p.fill('#hk-query','Grape Core')
    select('#hk-brand','DARKSIDE')
    click('stock','DARKSIDE/Core/Grape Core')
    click('fav')
    click('mode','mix')
    click('group','fruit')
    assert p.locator('#hookah article').count()>0
    click('group','')
    click('group','drinks')
    reveal(p.locator('.hk-exclusions summary'))
    p.click('.hk-exclusions summary')
    click('exclude','group:drinks')
    assert not p.locator('#hookah article').count()
    click('exclude','group:drinks')
    assert p.locator('#hookah article').count()>0
    click('group','')
    click('taste','grape')
    click('taste','mint')
    card = p.locator('#hookah article').first
    assert 'Не хватает одного' in card.inner_text()
    click('onlyShelf')
    assert not p.locator('#hookah article').count()
    click('onlyShelf')
    click('mode','all')
    p.fill('#hk-query','Fumari Mint Chocolate')
    click('stock','Fumari//Mint Chocolate Chill')
    click('mode','mix')
    assert 'Всё есть' in card.inner_text()
    click('onlyShelf')
    assert p.locator('#hookah article').count()>0
    assert all('Всё есть' in text for text in p.locator('#hookah article').all_inner_texts())
    p.fill('#hk-query','без мяты')
    assert not p.locator('#hookah article').count()
    p.fill('#hk-query','')
    click('exclude','mint')
    assert p.locator('[data-action=exclude][data-id=mint]').get_attribute('aria-pressed')=='true'
    assert not p.locator('#hookah article').count()
    click('exclude','mint')
    click('onlyShelf')
    # Add a second mint, keep a recipe that uses it, and reopen that recipe from favorites.
    click('mode','all')
    p.fill('#hk-query','Tangiers Cane Mint')
    click('stock','Tangiers/Noir/Cane Mint')
    click('mode','mix')
    click('taste','grape')
    click('taste','mint')
    mint_menu=card.locator('[data-slot="1"]')
    used_mint=p.evaluate('''()=>JSON.parse(localStorage.getItem('mixlab_hookah_v1_guest')).stock
        .filter(id=>id.includes('Mint'))''')
    assert len(used_mint)==2
    alternative=mint_menu.locator('option').nth(1).get_attribute('value')
    mint_menu.select_option(alternative)
    assert ('Cane Mint' if 'Cane Mint' in alternative else 'Mint Chocolate Chill') in card.inner_text()
    assert '80%' in card.inner_text() and '20%' in card.inner_text()
    card.locator('[data-action=likePreset]').click()
    click('mode','likedMix')
    assert ('Cane Mint' if 'Cane Mint' in alternative else 'Mint Chocolate Chill') in card.inner_text()
    click('likePreset')
    click('mode','all')
    p.fill('#hk-query','Tangiers Cane Mint')
    click('stock','Tangiers/Noir/Cane Mint')
    click('mode','mix')
    p.click('.hk-manual summary')
    p.locator('#hk-manual input[type=range]').fill('65')
    p.click('#hk-manual button.primary')
    assert '65%' in card.inner_text() and '35%' in card.inner_text()
    p.fill('#hk-query','кислый')
    assert p.locator('#hookah article').count()>0
    p.fill('#hk-query','мята лимон')
    assert p.locator('#hookah article').count()>0
    click('likePreset')
    click('mode','likedMix')
    assert p.locator('#hookah article').count()==1
    click('mode','own')
    p.click('.hk-manual summary')
    p.fill('[name=mixName]','Личный микс')
    select('#hk-part0','DARKSIDE/Core/Grape Core')
    select('#hk-part1','Fumari//Mint Chocolate Chill')
    p.locator('#hk-manual input[type=range]').fill('60')
    p.click('#hk-manual button.primary')
    assert 'Личный микс' in card.inner_text()
    assert card.locator('.hk-blend-profiles [data-profile=sweet]').inner_text()=='Сладкий'
    assert card.locator('.hk-blend-art .hk-flavor-tile').count()==2
    click('likeOwn')
    click('mode','likedMix')
    assert p.locator('#hookah article').count()==2
    click('mode','mix')
    select('#hk-level','3')
    assert 'Нет на полке' in card.inner_text()
    p.click('#lang')
    assert 'Not on shelf' in card.inner_text()
    p.set_viewport_size({'width':1440,'height':900})
    assert p.locator('#hk-filter-label').inner_text()=='Filters · 1'
    click('closeFilters')
    assert p.evaluate('document.body.scrollWidth<=innerWidth')
    click('mode','stock')
    p.click('.hk-add:has([name=brand]) summary')
    p.fill('.hk-add [name=brand]','Test')
    p.fill('.hk-add [name=name]','<b>Special</b>')
    p.check('.hk-add [value=tea]')
    p.click('.hk-add:has([name=brand]) button')
    assert '<b>Special</b>' in card.inner_text()
    p.reload()
    click('accept')
    click('mode','stock')
    assert p.locator('#hookah article').count()==3
    click('mode','mix')
    assert '65%' in p.locator('#hookah article').nth(1).inner_text()
    click('mode','likedMix')
    assert p.locator('#hookah article').count()==2
    click('likeOwn')
    assert p.locator('#hookah article').count()==1
    click('mode','own')
    click('removeMix')
    assert p.locator('[data-action=removeMix]').count()==1
    click('mode','fav')
    assert p.locator('#hookah article').count()==1
    click('mode','own')
    p.click('.hk-manual summary')
    p.set_viewport_size({'width':320,'height':800})
    p.fill('[name=mixName]','Four flavors')
    click('addPart')
    assert p.locator('.hk-mix-part').count()==3
    click('addPart')
    assert p.locator('.hk-mix-part').count()==4
    assert not p.locator('[data-action=addPart]').count()
    assert p.evaluate('document.body.scrollWidth<=innerWidth')
    click('removePart','3')
    assert p.locator('.hk-mix-part').count()==3
    click('addPart')
    shares=p.locator('[name=share]')
    shares.first.fill('40')
    assert '115%' in p.locator('.hk-mix-total').inner_text()
    p.click('#hk-manual button.primary')
    assert '100%' in p.locator('#hk-manual [role=alert]').inner_text()
    shares.nth(1).fill('10')
    p.click('#hk-manual button.primary')
    created=p.locator('#hookah article').filter(has_text='Four flavors')
    assert created.count()==1 and '40%' in created.inner_text() and '10%' in created.inner_text()
    created.locator('[data-action=likeOwn]').click()
    p.reload()
    click('accept')
    click('mode','likedMix')
    assert p.locator('#hookah article').filter(has_text='Four flavors').count()==1
    # H11: three fruits and a fresh accent. Start with the shelf shortcut.
    p.evaluate('''()=>{
        const stock=['Grape','Peach','Lemon','Mint'].map(n=>'Nakhla/Classic/'+n);
        localStorage.setItem('mixlab_hookah_v1_h11',JSON.stringify({stock}));
        hookahSession('h11');
    }''')
    click('accept')
    click('mode','stock')
    click('findShelf')
    assert p.locator('[data-action=onlyShelf]').get_attribute('aria-pressed')=='true'
    for size in [2,3,4]:
        select('#hk-parts',str(size))
        assert total()>0
        assert p.locator('#hookah article').evaluate_all('''(cards,n)=>cards.every(c=>
            c.querySelectorAll('b').length===n && c.textContent.includes('Ready'))''',size)
    select('#hk-recipe','recommended')
    assert total()==1
    shelf_id=card.get_attribute('data-recipe')
    p.fill('#hk-query','Peach Mint')
    assert card.get_attribute('data-recipe')==shelf_id
    assert total()==1
    assert card.locator('b').all_text_contents()==['40%','30%','20%','10%']
    assert all(x in card.inner_text() for x in ['Grape','Peach','Lemon','Mint'])
    click('exclude','mint')
    assert not p.locator('#hookah article').count()
    click('exclude','mint')
    click('likeOwn')
    click('mode','stock')
    click('stock','Nakhla/Classic/Mint')
    click('mode','likedMix')
    assert total()==1 and '3/4' in card.inner_text()
    click('onlyShelf')
    assert not p.locator('#hookah article').count()
    click('mode','stock')
    click('findShelf')
    select('#hk-parts','3')
    assert total()>0
    select('#hk-parts','4')
    assert not p.locator('#hookah article').count()
    click('reset')
    assert total()>96 and p.locator("#hk-parts").input_value()=="0"
    assert p.locator("[data-action=onlyShelf]").get_attribute("aria-pressed")=="false"
    p.evaluate("hookahSession('test-user')")
    click('accept')
    click('mode','stock')
    assert not p.locator('#hookah article').count()
    p.evaluate('''()=>{
        const id='Al Fakher/Original/Mint';
        localStorage.setItem('mixlab_hookah_v1_legacy',JSON.stringify({stock:[id],favorites:[id],
          saved:[{a:id,b:'DARKSIDE/Core/Grape Core',percent:40}],liked:[id+'|DARKSIDE/Core/Grape Core|40']}));
        hookahSession('legacy');
    }''')
    click('accept')
    assert p.locator('[data-id=stock]').inner_text().endswith('· 0')
    click('mode','mix')
    assert 'archived' in card.inner_text() or 'архив' in card.inner_text()
    click('mode','likedMix')
    assert '40%' in card.inner_text()
    p.click('a[href="#catalog"]')
    p.wait_for_selector('#hookah',state='hidden')
    assert not errors, errors
    print('H01/H02 OK')
