"""H02. Build market.js from Alibaba Market public category pages and MustHave listings."""
import argparse
import html
import json
import re
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
URL = 'https://alibaba-market.ru/api/products/category/tabak-dla-kalana/filter-products?cityId=4&offset={}&limit=100'
MAKER = 'https://musthave.ru/category/tabak-dlya-kalyana/?page={}'
GROUPS = {
    'berry':'ягод малин клубник смородин черник ежевик клюкв голубик брусник земляник барбарис крыжовник бузин',
    'citrus':'цитрус лимон лайм апельсин грейпфрут мандарин помело юзу',
    'mint':'мята мятный', 'ice':'холодок лёд ледяной', 'spice':'прян кориц базилик имбирь специи',
    'cream':'сливоч молоч йогурт морожен', 'dessert':'десерт шоколад карамель мёд мед вафл бисквит ванил конфет жвачк выпечк мармелад печенье сгущен',
    'tropical':'тропи маракуй личи папай гуав кокос питахай фейхоа',
    'drink':'напит кола газиров энергетик лимонад коктейл кофе сок мохито шампанск вино виски алкоголь',
    'tea':'чай', 'floral':'цветоч роза жасмин ромашк лаванд', 'nut':'орех миндаль фисташ арахис',
    'apple':'яблок', 'pear':'груша', 'melon':'дыня', 'watermelon':'арбуз', 'banana':'банан',
    'cherry':'вишн черешн','pineapple':'ананас','peach':'персик','kiwi':'киви','mango':'манго',
    'grape':'виноград','plum':'слива', 'leaf':'табачн сигарн', 'herb':'трав хвойн тархун кипарис алоэ чабрец шалфей',
    'fruit':'фрукт гранат кактус нектарин', 'perfume':'парфюм',
}
# Only explicit retailer line descriptions. Missing and intermediate ratings stay unknown.
STRENGTH = {
    ('DARKSIDE','Core'):2, ('DARKSIDE','Sabotage'):3, ('Sebero','Classic'):1,
    ('Sebero','Sebero Black'):2, ('Sebero','Гид'):2, ('Spectrum','Medium Line'):2,
    ('WTO','Caribbean Blend'):2, ('WTO','Nicaragua'):3, ('Сарма','Основная'):2,
    ('Сарма','360 легкая'):1, ('Северный','Основная'):2, ('NАШ','Black'):3,
    ('NАШ','White'):2, ('NАШ','Основная'):2, ('NАШ','Крепкая'):3, ('Nur','Крепкая'):3,
    ("Trofimoff's",'No Aroma'):3, ("Trofimoff's",'Terror'):3,
}


def norm(value):
    return re.sub(r'[^a-zа-я0-9]', '', value.lower().replace('ё','е'))


def maker_names(read):
    result = {}
    for n in range(1, 10):
        page = read(MAKER.format(n)).decode()
        cards = re.findall(r'<a href="(/[^"]+)" class="goods-card".*?goods-card__name[^>]*>(.*?)</div>',page,re.S)
        if not cards:
            raise ValueError('Unexpected manufacturer layout')
        for url, name in cards:
            for alias in re.findall(r'\(([a-zA-Z][^()]+)\)',html.unescape(name)):
                result.setdefault(norm(alias),set()).add(url)
    return {k:next(iter(v)) for k,v in result.items() if len(v)==1}


def build(rows, maker):
    products = {}
    for row in sorted(rows,key=lambda r:r['id']):
        name = row['name'].strip()
        if not name.startswith('Табак для кальяна '):
            continue
        title = re.sub(r'\s*\([^()]*\d+\s*г[^()]*\)$','',name[18:]).strip()
        brand = ((row['brand'] or {}).get('name') or title.split()[0]).strip()
        if norm(brand) in ('adalya','alfakher','адалия','альфакер'):
            continue
        brand = {'Darkside':'DARKSIDE','Musthave':'MustHave'}.get(brand,brand)
        line = row['line'] or ''
        title = re.sub('^'+re.escape(brand)+r'\s+', '',title,flags=re.I)
        series = '' if line=='Основная' else line
        if series:
            title = re.sub('^'+re.escape(series)+r'\s+', '',title,flags=re.I)
        key = (brand,series,' '.join(title.casefold().split()))
        item = products.setdefault(key,dict(brand=brand,series=series,name=title,
            strength=STRENGTH.get((brand,line),0),notes=[],packs=[],tags=[]))
        item['packs'].append([row['id'],row['weight']])
        for tag in row['tags']:
            if tag['name'] not in item['notes']:
                item['notes'].append(tag['name'])
        for image in row['images']:
            if re.fullmatch(r'/storage/product/[a-f0-9/]+\.(?:webp|png|jpe?g)',image['url']):
                item.setdefault('photo',image['url'])
                break
        if brand=='MustHave':
            alias = norm(re.split('[А-Яа-яЁё]',title)[0])
            if alias and alias in maker:
                item['maker']=maker[alias]
    for item in products.values():
        words=[w.lower() for note in item['notes'] for w in note.split()]
        for tag, roots in GROUPS.items():
            if any(word.startswith(tuple(roots.split())) for word in words):
                item['tags'].append(tag)
        if not item['notes']:
            words=re.findall(r'[а-яё]+',item['name'].lower())
            item['tags']=[k for k,v in GROUPS.items() if any(w.startswith(tuple(v.split())) for w in words)]
        if not item['tags']:
            item['tags']=['other']
    return list(products.values())


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path,required=True)
    args=parser.parse_args()
    args.cache.mkdir(parents=True,exist_ok=True)
    def read(url):
        file=args.cache/(('maker-' if url.startswith(MAKER.split('?')[0]) else 'market-')+re.findall(r'(?:offset|page)=(\d+)',url)[0])
        if not file.exists():
            with urlopen(url,timeout=45) as response:
                file.write_bytes(response.read())
        return file.read_bytes()
    count=json.loads(read(URL.format(0)))['count']
    rows=[r for offset in range(0,count,100) for r in json.loads(read(URL.format(offset)))['products']]
    if not count or len(rows)!=count or len({r['id'] for r in rows})!=count:
        raise ValueError('Incomplete or unstable pagination')
    products=build(rows,maker_names(read))
    if not products:
        raise ValueError('No tobaccos found')
    output=',\n'.join(json.dumps(x,ensure_ascii=False,separators=(',',':')) for x in products)
    (ROOT/'market.js').write_text('// Generated by scripts/import_hookah.py\nconst marketTobaccos=[\n'+output+'\n];\n')
    print(count,len(products),sum(len(x['packs']) for x in products),len({x['brand'] for x in products}))
    print({k:sum(bool(x.get(k)) for x in products) for k in ('photo','maker','strength')})

if __name__=='__main__':
    main()
