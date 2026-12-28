"""H03/H12. Isolated browser, synthetic account and remote responses."""
import os
import json
from urllib.parse import quote
from playwright.sync_api import sync_playwright

url = os.getenv('MIXLAB_TEST_URL', 'http://127.0.0.1:8018')
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('MIXLAB_CHROMIUM','/usr/bin/chromium'))
    p = browser.new_page(viewport={'width':320,'height':820})
    errors=[]
    p.on('pageerror',lambda err:errors.append(str(err)))
    p.on('dialog',lambda d:d.accept('Lab') if d.type=='prompt' else d.accept())
    p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url+'/') else r.abort())
    p.set_default_timeout(4000)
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

    def click(action,key=''):
        control=p.locator(f'[data-action="{action}"]'+(f'[data-id="{key}"]' if key else '')).first
        reveal(control)
        control.click()

    def shelf(uid,ids):
        p.evaluate("""([k,stock])=>{
          localStorage.setItem('mixlab_hookah_v1_'+k,JSON.stringify({stock}));
          hookahSession(k)
        }""",[uid,ids])
        click('accept')
        click('mode','stock')
        click('findShelf')

    cards=p.locator('#hk-results article')
    click('accept')
    click('mode','mix')
    select('#hk-recipe','community')
    p.fill('#hk-query','Кислая вишня')
    select('#hk-profile','sour')
    assert cards.count()==16
    assert p.evaluate("musthaveMixes.filter(r=>r.parts.every(p=>p.id)).length")==461
    shelf('fum',['Fumari//'+x for x in ['Blueberry Muffin','Spiced Chai','Mint Chocolate Chill','Lemon Loaf']])
    signatures=p.locator('.hk-detail').evaluate_all('els=>els.map(el=>el.dataset.signature)')
    assert len(signatures)==len(set(signatures)) and len(signatures)>5
    assert p.evaluate('document.body.scrollWidth<=innerWidth')
    shelf('ds',['DARKSIDE/Core/'+x for x in ['Grape Core','Cola','Red Tea','Supernova','Lemonblast','Bounty Hunter']])
    assert cards.filter(has_text='Supernova').count()
    p.fill('#hk-query','без холода')
    assert cards.count() and not cards.filter(has_text='Supernova').count()
    p.fill('#hk-query','')
    for key in ['grape','tea','citrus','ice']:
        click('taste',key)
    assert p.locator('[data-action=taste][aria-pressed=true]').count()==4
    shelf('trial',['Nakhla/Classic/'+s for s in ['Grape','Lemon','Peach','Mint']])
    reveal(p.locator('.hk-options summary'))
    p.locator('.hk-options summary').click()
    select('#hk-require','Nakhla/Classic/Mint')
    assert cards.count() and all('Mint' in text for text in cards.all_inner_texts())
    select('#hk-blockedBrand','Nakhla')
    assert not cards.count()
    select('#hk-blockedBrand','')
    select('[data-target=sour]','7')
    select('#hk-parts','4')
    first=cards.first
    first.locator('.hk-detail summary').click()
    first.locator('[data-stars]').select_option('5')
    first.locator('[data-note]').fill('private text')
    first.locator('[data-note]').blur()
    click('tried')
    select('#hk-scope','history')
    assert cards.count()==1 and first.locator('[data-note]').input_value()=='private text'
    first.locator('.hk-detail summary').click()
    click('compare')
    assert p.locator('[data-action=uncompare]').count()==1
    first.locator('.hk-detail summary').click()
    click('hide')
    select('#hk-scope','hidden')
    assert cards.count()==1
    first.locator('.hk-detail summary').click()
    click('hide')
    assert not cards.count()
    select('#hk-scope','')
    first.locator('.hk-detail summary').click()
    click('copyBlend')
    assert p.locator('.hk-mix-part').count()==4
    p.fill('[name=mixName]','Test blend')
    p.click('#hk-manual button.primary')
    click('mode','stock')
    p.locator('[data-grams]').first.fill('8.5')
    p.locator('[data-grams]').first.blur()
    first.locator('[data-trait=sour]').evaluate("el=>el.closest('details').open=true")
    first.locator('[data-trait=sour]').select_option('8')
    p.evaluate("""()=>{
        const client={from(table){
          const op={insert(body){window.sent=body;return this},select(){return this},maybeSingle(){return this},
            throwOnError(){return Promise.resolve({data:{revision:'rev',payload:sent.payload}})}};
          return op
        },rpc(name,args){
          if(name==='mixlab_hookah_snapshot'){
            if(args.snapshot)window.sent={revision:'rev',payload:args.snapshot};
            return Promise.resolve({data:window.sent});
          }
          return {throwOnError:async()=>({data:[{id:'public',author:'test-author',mine:true,votes:0,...sent}]})}
        }};
        hookahCloud.session(client,'trial');renderHookah();
    }""")
    p.click('.hk-tools-panel summary')
    click('upload')
    p.wait_for_function("window.sent?.payload?.grams?.length===1")
    assert p.evaluate("sent.payload.traits[0][1].sour===8 && sent.payload.grams[0][1]===8.5")
    click('download')
    p.wait_for_function("!!localStorage.getItem('mixlab_hookah_v1_trial_backup')")
    click('mode','own')
    first.locator('.hk-detail summary').click()
    click('publish')
    p.wait_for_selector('[data-recipe=post-public] > .hk-blend-profiles')
    assert p.evaluate("Object.keys(sent).sort().join()==='nickname,parts,title'")
    click('author')
    assert p.locator('[data-action=backFeed]').count()==1
    # H03b: exercise bootstrap and save through the actual shelf buttons.
    p.evaluate('''()=>{
      const uid='sync-test', id='Nakhla/Classic/Mint';
      window.cloudRow={revision:'first',payload:{stock:[id],grams:[[id,17]],saved:[]}};
      hookahCloud.session({async rpc(name,args){
        if(name!=='mixlab_hookah_snapshot')throw Error(name);
        if(args.snapshot)cloudRow={revision:'next',payload:args.snapshot};
        return {data:cloudRow};
      }},uid);
      hookahSession(uid);
    }''')
    click('accept')
    p.wait_for_function("JSON.parse(localStorage.getItem('mixlab_hookah_v1_sync-test')||'{}').stock?.length===1")
    click('mode','stock')
    assert p.locator('[data-grams]').input_value()=='17'
    click('stock','Nakhla/Classic/Mint')
    p.wait_for_function("cloudRow.revision==='next' && cloudRow.payload.stock.length===0")
    assert not errors, errors
    # Guest links must not replace the local shelf or bypass age confirmation.
    ids=['Nakhla/Classic/Grape','Nakhla/Classic/Mint']
    for payload in [{'shelf':ids},{'parts':[[ids[0],60],[ids[1],40]]}]:
        page=browser.new_page()
        page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url+'/') else r.abort())
        page.goto(url+'/#hookah!'+quote(json.dumps(payload)))
        page.click('[data-action=accept]')
        if 'parts' in payload:
            assert page.locator('#hk-part0').input_value()==ids[0]
            assert page.locator('#hk-part1').input_value()==ids[1]
        else:
            assert page.locator('[data-action=onlyShelf]').get_attribute('aria-pressed')=='true'
            assert page.locator('#hookah article').count()>0
            assert page.locator('[data-id=stock]').inner_text().endswith('· 0')
        page.close()
    browser.close()
    print('H03/H12 browser OK')
