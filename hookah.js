// H01. Inventory, custom products and favorites stay on this browser, per account.
(() => {
  const root=document.getElementById('hookah');
  const {items,flavors,blends,recommendations,profiles,profileKeys}=hookahData;
  const t=(ru,en)=>lang==='ru'?ru:en;
  const taste=k=>t(...flavors[k]);
  const flavorGroups={
    fruit:['Фрукты','Fruit',['fruit','apple','grape','peach','melon','watermelon','mango','pineapple','cherry','citrus','tropical','pear','banana','kiwi','plum']],
    berries:['Ягоды','Berries',['berry','cherry']],
    citrus:['Цитрусы','Citrus',['citrus']],
    tropical:['Тропики','Tropical',['tropical','mango','pineapple','banana','kiwi']],
    dessert:['Десерты','Desserts',['dessert','cream','nut']],
    cream:['Сливочные','Creamy',['cream']],
    drinks:['Напитки','Drinks',['drink','tea']],
    tea:['Чай','Tea',['tea']],
    fresh:['Мята и холодок','Mint and cooling',['mint','ice']],
    herbs:['Травы и специи','Herbs and spices',['herb','spice']],
    floral:['Цветочные и парфюм','Floral and perfume',['floral','perfume']],
    tobacco:['Табачные','Tobacco notes',['leaf']]
  };
  const groupName=id=>t(flavorGroups[id][0],flavorGroups[id][1]);
  const inGroup=(id,tags)=>tags.some(tag=>flavorGroups[id][2].includes(tag));
  const selectedGroups=new Set();
  const matchesGroups=tags=>!selectedGroups.size||[...selectedGroups].some(id=>inGroup(id,tags));
  const strength=n=>[t('Любая крепость','Any strength'),t('Лёгкий','Light'),t('Средний','Medium'),t('Крепкий','Strong')][n];
  const strengthLabel=n=>n?strength(n):t('Крепость не указана','Strength unknown');
  const norm=s=>s.trim().toLowerCase().replaceAll('ё','е');
  const aliases=new Map([
    ['NАШ','наш nаш nash'],['Black Burn','блэкберн блэк берн blackburn'],['Sebero','себеро'],
    ['Starline','старлайн'],['Spectrum','спектрум'],['DARKSIDE','дарксайд дарк сайд'],['MustHave','мастхэв мастхев маст хэв'],
    ['Tangiers','танж танжирс'],['Starbuzz','старбаз старбазз'],['Fumari','фумари'],
    ['Nakhla','нахла'],['Serbetli','щербетли шербетли'],['Element','элемент']
  ]);
  const profileName=k=>t(profiles[k][0],profiles[k][1]);
  const visibleCount=set=>all().filter(x=>set.has(x.id)).length;
  function productTerms(x){
    return norm([product(x),...(x.notes||[]),aliases.get(x.brand),...x.tags.flatMap(k=>flavors[k]),...profileKeys(x).flatMap(k=>profiles[k].slice(0,2))].join(' '));
  }
  function includesQuery(x){
    return tokens().every(token=>productTerms(x).includes(token));
  }
  function searchTerms(){
    const text=norm(query).replace(/кисло[ -]сладк(?:ие|ий)/g,'кисло-сладкий');
    const negative=[];
    const positive=(mode==='mix'||mode==='likedMix')?text.replace(/(?:^|[\s,;])(?:без\s+|without\s+|-)([^\s,;+/]+)/g,(_,word)=>{
      negative.push(word);
      return ' ';
    }):text;
    return {positive,negative};
  }
  function tokens(){
    const variants={'кислые':'кислый','сладкие':'сладкий','кисло сладкий':'кисло-сладкий',
      'мяту':'мята','мяты':'мята','лимона':'лимон','винограда':'виноград','клубнику':'клубника'};
    return searchTerms().positive.split(/[\s,+/;]+/).filter(k=>k&&!['и','с','and','with'].includes(k)).map(k=>variants[k]||k);
  }
  function excludesTaste(tags,notes=[]){
    const keys=profileKeys({tags,notes});
    if(tags.some(k=>excluded.has(k))||keys.some(k=>excluded.has(k))||
      [...excluded].some(k=>k.startsWith('group:')&&inGroup(k.slice(6),tags)))return true;
    const negative=searchTerms().negative;
    if(!negative.length)return false;
    const label=norm([...notes,...tags.flatMap(k=>flavors[k]),...keys.flatMap(k=>profiles[k].slice(0,2))].join(' '));
    const endings=/^(?:мят[ауы]|лимон[ауы]?|виноград[ауы]?)$/;
    return negative.some(term=>label.includes(endings.test(term)?term.replace(/^(мят|лимон|виноград)[ауы]$/,'$1'):term));
  }
  function mixMatches(tags,pair,title){
    if(partCount&&pair.length!==partCount)return false;
    if(onlyShelf&&(pair.length<2||pair.some(x=>!x?.id||x.archived||!stock.has(x.id))))return false;
    const notes=pair.flatMap(x=>x?.notes||[]);
    const mixTags=[...new Set([...tags,...pair.flatMap(x=>x?.tags||[])])];
    const profilesForMix=profileKeys({tags:mixTags,notes});
    const label=norm([title,...tags.flatMap(k=>flavors[k]),...profilesForMix.flatMap(k=>profiles[k].slice(0,2)),
      ...pair.filter(Boolean).map(productTerms)].join(' '));
    return matchesGroups(mixTags)&&!excludesTaste(mixTags,notes)&&(!profile||profilesForMix.includes(profile))&&tokens().every(token=>label.includes(token));
  }
  let visiblePresets=new Map();
  const mixKey=b=>b.tags.join('/')+':'+b.percent;
  const maxParts=4;
  const personalKey=m=>JSON.stringify([...m.parts].sort(([a],[b])=>a<b?-1:a>b?1:0));
  function validParts(parts){
    return Array.isArray(parts)&&parts.length>=2&&parts.length<=maxParts&&parts.every(p=>
      Array.isArray(p)&&p.length===2&&typeof p[0]==='string'&&p[0]&&Number.isInteger(p[1])&&p[1]>0)&&
      new Set(parts.map(([id])=>id)).size===parts.length&&parts.reduce((sum,[,percent])=>sum+percent,0)===100;
  }
  const mixButton=(action,id,active)=>button(action,active?t('♥ В избранном','♥ Saved'):t('♡ В избранное','♡ Favorite'),active,id);
  const option=(value,label,selected)=>`<option value="${esc(value)}" ${selected===value?'selected':''}>${esc(label)}</option>`;
  const button=(action,label,pressed=false,id='')=>`<button type="button" class="chip" data-action="${action}" ${action==='fav'?'aria-label="'+t('В избранное','Favorite')+'"':''} data-id="${esc(id)}" aria-pressed="${pressed}">${esc(label)}</button>`;
  const product=x=>[x.brand,x.series,x.name].filter(Boolean).join(' · ');
  let source='',recipeFilter='',partCount=0,limit=48,onlyShelf=false;
  const excluded=new Set(),replacements=new Map();
  let key,saved,liked,likedPresets,stock,custom,favorites,warning=false,mode='all',wanted=[],query='',brand='',profile='',level=0,order='name',accepted=false;
  const all=()=>items.concat(custom);
  function reset(){
    onlyShelf=false;excluded.clear();selectedGroups.clear();replacements.clear();
    source='';recipeFilter='';partCount=0;wanted=[];query='';brand='';profile='';level=0;order='name';
  }
  window.hookahSession=uid=>{
    const next='mixlab_hookah_v1_'+(uid||'guest');
    if(next===key)return;
    key=next;
    warning=false;
    let data={};
    try{data=JSON.parse(localStorage.getItem(key))||{}}catch{warning=true}
    liked=new Set(Array.isArray(data.liked)?data.liked:[]);
    saved=[];
    for(const item of Array.isArray(data.saved)?data.saved:[]){
      if(!item)continue;
      const parts=item.parts??[[item.a,item.percent],[item.b,100-item.percent]];
      if(!validParts(parts))continue;
      const mix={parts,name:typeof item.name==='string'?item.name:''};
      if(!item.parts&&liked.delete([item.a,item.b,item.percent].join('|')))liked.add(personalKey(mix));
      saved.push(mix);
    }
    likedPresets=new Map((Array.isArray(data.likedPresets)?data.likedPresets:[]).filter(b=>
      Array.isArray(b?.tags)&&b.tags.length===2&&b.tags.every(k=>Object.hasOwn(flavors,k))&&
      Number.isInteger(b.percent)&&b.percent>0&&b.percent<100).map(({tags,percent,components})=>{
        const b={tags,percent,components:Array.isArray(components)?components.slice(0,2):[]};
        return [mixKey(b),b];
      }));
    stock=new Set(Array.isArray(data.stock)?data.stock:[]);
    favorites=new Set(Array.isArray(data.favorites)?data.favorites:[]);
    custom=Array.isArray(data.custom)?data.custom.filter(x=>x?.id?.startsWith?.('local:')&&
      [x.name,x.brand,x.series].every(v=>typeof v==='string')&&[1,2,3].includes(x.strength)&&
      Array.isArray(x.tags)&&x.tags.length&&x.tags.every(tag=>Object.hasOwn(flavors,tag))).map(({id,name,brand,series,strength,tags})=>({id,name,brand,series,strength,tags})):[];
    mode='all';reset();accepted=false;
    if(activeScreen==='hookah')renderHookah();
  };
  function save(){
    try{localStorage.setItem(key,JSON.stringify({saved,liked:[...liked],likedPresets:[...likedPresets.values()],stock:[...stock],favorites:[...favorites],custom}));warning=false}
    catch{warning=true}
  }
  function select(id,title,options){
    return `<select class="filter" id="hk-${id}" aria-label="${esc(title)}">${options.join('')}</select>`;
  }
  function form(){
    return `<details class="hk-add"><summary>＋ ${t('Добавить свой табак','Add your own tobacco')}</summary>
      <form><input name="brand" maxlength="50" required placeholder="${t('Марка','Brand')}" aria-label="${t('Марка','Brand')}">
      <input name="series" maxlength="50" placeholder="${t('Линейка','Series')}" aria-label="${t('Линейка','Series')}">
      <input name="name" maxlength="70" required placeholder="${t('Название вкуса','Flavor name')}" aria-label="${t('Название вкуса','Flavor name')}">
      <select name="strength" aria-label="${t('Крепость','Strength')}">${[1,2,3].map(n=>option(n,strength(n),2)).join('')}</select>
      <fieldset><legend>${t('Вкусовые ноты','Flavor notes')}</legend>${Object.keys(flavors).map(k=>`<label><input type="checkbox" name="tag" value="${k}"> ${taste(k)}</label>`).join('')}</fieldset>
      <button class="primary">${t('На полку','Add to shelf')}</button><span role="alert"></span></form></details>`;
  }
  function exclusionLabel(id){
    if(id.startsWith('group:'))return groupName(id.slice(6));
    return Object.hasOwn(profiles,id)?profileName(id):taste(id);
  }
  function exclusionControls(){
    const quick=['mint','ice','sweet','sour','spicy','creamy'];
    const chip=k=>button('exclude',(excluded.has(k)?'× ':'')+exclusionLabel(k),excluded.has(k),k);
    const extra=[...new Set([...Object.keys(flavors),...Object.keys(profiles)])]
      .filter(k=>k!=='other'&&!quick.includes(k));
    return `<fieldset class="hk-exclusions"><legend>${t('Исключить вкусы','Exclude flavors')}</legend>
      <div class="hk-row">${quick.map(chip).join('')}</div>
      <details class="hk-add"><summary>${t('Все исключения','More exclusions')}</summary>
        <p>${t('Группы вкусов','Flavor groups')}</p>
        <div class="hk-row">${Object.keys(flavorGroups).map(id=>chip('group:'+id)).join('')}</div>
        <p>${t('Отдельные ноты и профили','Individual notes and profiles')}</p>
        <div class="hk-row">${extra.map(chip).join('')}</div></details></fieldset>`;
  }
  window.renderHookah=(pageSize=48)=>{
    root.innerHTML=`<div class="hk-head"><div class="eyebrow">MIXLAB / 18+</div><h2>${t('Кальян','Hookah')}</h2>
      <p>${t('Табак вызывает зависимость. Курение кальяна вредит здоровью.','Tobacco is addictive. Smoking hookah harms your health.')}</p>
      ${accepted?'':button('accept',t('Мне исполнилось 18 лет','I am 18 or older'))}</div>`;
    if(!accepted)return;
    const brands=[...new Set(all().map(x=>x.brand))].sort((a,b)=>a.localeCompare(b));
    const mix=mode==='mix'||mode==='likedMix';
    const tabs={all:t('Табаки','Tobaccos')+' · '+all().length,stock:t('Моя полка','My shelf')+' · '+visibleCount(stock),
      mix:t('Подобрать микс','Find a blend'),own:t('Добавить свой микс','Add a blend'),
      likedMix:t('♥ Избранные миксы','♥ Favorite blends'),fav:'♥ '+t('Избранное','Favorites')+' · '+visibleCount(favorites)};
    root.insertAdjacentHTML('beforeend',`<div class="hk-row hk-tabs">${Object.entries(tabs).map(([k,v])=>button('mode',v,k===mode,k)).join('')}</div>
      <p class="muted">${warning?t('Не удалось сохранить на устройстве.','Device storage unavailable.'):t('Полка, лайки и свои миксы хранятся в этом браузере.','Shelf, likes and personal blends are stored in this browser.')}</p>
      ${mode==='stock'?button('findShelf',t('Подобрать миксы с моей полки','Find blends from my shelf')):''}
      ${mix||mode==='own'?'':form()}
      ${mode==='own'?'<div id="hk-results"></div>':`
      <div class="hk-tools">
      ${mix?`<input type="search" id="hk-query" aria-label="${t('Поиск миксов','Search blends')}" value="${esc(query)}" placeholder="${t('Кисло-сладкий, без мяты…','Sweet and sour, without mint…')}">`:`<input type="search" id="hk-query" aria-label="${t('Поиск','Search')}" value="${esc(query)}" placeholder="${t('Марка, линейка, вкус…','Brand, line, flavor…')}">
      ${select('brand',t('Марка','Brand'),[option('',t('Все марки','All brands'),brand),...brands.map(b=>option(b,b,brand))])}`}
      ${mix?'':select('source',t('Источник','Source'),[['',t('Все источники','All sources')],['market','Alibaba Market'],['maker',t('Название у производителя','Manufacturer name match')],['base','MixLab']].map(([k,v])=>option(k,v,source)))}
      ${select('profile',t('Профиль вкуса','Taste profile'),[option('',t('Все профили','All profiles'),profile),...Object.keys(profiles).map(k=>option(k,profileName(k),profile))])}
      ${select('level',t('Крепость табака','Tobacco strength'),[0,1,2,3,-1].map(n=>option(n,n===-1?strengthLabel(0):strength(n),level)))}
      ${mix?'':select('order',t('Сортировка','Sort'),[['name',t('По названию','By name')],['taste',t('По вкусу','By flavor')],['strength',t('По крепости','By strength')],...Object.keys(profiles).map(k=>[k,t('Сначала · ','First · ')+profileName(k)])].map(([v,l])=>option(v,l,order)))}
      ${mode==='mix'?select('recipe',t('Подборка миксов','Blend collection'),[
        ['',t('Все миксы','All blends')],['recommended',t('Рекомендуемые','Recommended')],
        ['community',t('Миксы MustHave','MustHave blends')],
        ['venue',t('От кальянных','From lounges and caterers')],['classic',t('Классика','Classics')]
      ].map(([id,label])=>option(id,label,recipeFilter))):''}
      ${mix?select('parts',t('Число компонентов','Number of ingredients'),[
        option(0,t('Любой состав','Any size'),partCount),
        ...[2,3,4].map(n=>option(n,n+t(' компонента',' ingredients'),partCount))
      ]):''}
      ${mix?button('onlyShelf',t('Всё есть на полке','All ingredients on my shelf'),onlyShelf):''}
      ${button('reset',t('Сбросить','Reset'))}</div>
      <fieldset class="hk-groups"><legend>${t('Группы вкусов','Flavor groups')}</legend>
        <div class="hk-row">
        ${button('group',t('Все','All'),!selectedGroups.size)}
        ${Object.keys(flavorGroups).map(id=>button('group',groupName(id),selectedGroups.has(id),id)).join('')}
        </div>
      </fieldset>
      ${mix?exclusionControls():''}
      <h3>${mix?t('Какие вкусы хочется сочетать?','Which flavors would you like to combine?'):t('Вкусы','Flavors')}</h3>
      <div class="hk-row">${Object.keys(flavors).filter(k=>!mix||k!=='other').map(k=>button('taste',taste(k),wanted.includes(k),k)).join('')}</div>
      <p class="muted">${mix?t('Выбери до двух нот. Сначала показываем сочетания с полки. Фильтр крепости относится к каждому компоненту.','Pick up to two notes. Shelf matches come first. Strength filters individual components.'):t('Фото и фасовки — Alibaba Market. Профиль и крепость ориентировочные. Отдельно отмечены совпадения названий у производителя.','Photos and sizes from Alibaba Market. Profiles and strengths are estimates. Manufacturer name matches are marked.')}</p>
      <div id="hk-results"></div>`}`);
    results(pageSize);
  };
  function card(x){
    const owned=stock.has(x.id);
    const photo=x.photo&&x.packs?`<img loading="lazy" decoding="async" referrerpolicy="no-referrer" width="96" height="96" alt="${esc(x.name)}" src="https://alibaba-market.ru${esc(x.photo)}">`:'';
    const notes=lang==='ru'&&x.notes?.length?x.notes:x.tags.map(taste);
    const sizes=[...new Set((x.packs||[]).map(p=>p[1]).filter(Boolean))].join(' / ');
    const rating=x.strengthSource?`<div class="hk-source"><a href="${esc(x.strengthSource.url)}" target="_blank" rel="noopener noreferrer">${t(...x.strengthSource.label)}</a></div>`:'';
    const maker=x.maker&&x.packs?`<a href="https://musthave.ru${esc(x.maker)}" target="_blank" rel="noopener noreferrer">${t('Название в каталоге MustHave','Name listed by MustHave')}</a>`:'';
    return `<article>${photo}<div class="hk-meta">${esc([x.brand,x.series].filter(Boolean).join(' · '))}</div>
      <h3>${esc(x.name)}</h3><div class="hk-profiles">${profileKeys(x).map(k=>`<span>${profileName(k)}</span>`).join('')}</div><p>${esc(notes.join(' · '))}</p><small>${strengthLabel(x.strength)}${x.strength?' · '+'●'.repeat(x.strength)+'○'.repeat(3-x.strength):''}</small>
      ${rating}${x.packs?`<div class="hk-source">Alibaba Market${sizes?' · '+esc(sizes):''} ${maker}</div>`:''}
      <div class="hk-row">${button('stock',owned?t('✓ На полке','✓ On shelf'):t('+ На полку','+ Add to shelf'),owned,x.id)}
      ${button('fav',favorites.has(x.id)?'♥':'♡',favorites.has(x.id),x.id)}
      ${x.id.startsWith('local:')?button('delete',t('Удалить','Delete'),false,x.id):''}</div></article>`;
  }
  function recommendedCards(pool,collection){
    const inventory=new Map(all().map(item=>[item.id,item]));
    const eligible=new Set(pool.map(item=>item.id));
    return collection.flatMap(recipe=>{
      const id='recipe:'+recipe.id;
      if(mode==='likedMix'&&!liked.has(id))return [];
      const community=recipe.category==='community';
      if(recipeFilter==='recommended'&&community)return [];
      if(recipeFilter&&recipeFilter!=='recommended'&&recipeFilter!==recipe.category)return [];
      const pair=recipe.parts.map(part=>{
        const item=inventory.get(part.id);
        return item?{...item,notes:[...(item.notes||[]),part.name],tags:[...new Set([...item.tags,...part.tags])]}:part;
      });
      if(pair.some(item=>item.id?!eligible.has(item.id):level!==0&&level!==-1))return [];
      const tags=pair.flatMap(item=>item.tags);
      const title=t(recipe.ru,recipe.en);
      if(!wanted.every(k=>tags.includes(k))||!mixMatches(tags,pair,title+' '+recipe.credit))return [];
      const count=pair.filter(item=>stock.has(item.id)).length;
      const availability=count===pair.length?t('Всё есть','Ready'):count===0?t('Нет на полке','Not on shelf'):
        t('На полке ','On shelf ')+count+'/'+pair.length;
      const category=recipe.category==='shelf'?t('Подбор по нотам','Flavor match'):community?t('Микс сообщества','Community blend'):
        recipe.category==='classic'?t('Классика','Classic'):t('Рекомендуемый','Recommended');
      const sourceLink=recipe.url?`<a href="${esc(recipe.url)}" target="_blank" rel="noopener noreferrer">${t('Рецепт в источнике','Source recipe')}</a>`:
        `<span>${t('Пропорции MixLab','MixLab proportions')}</span>`;
      return [{size:pair.length,count:count===pair.length?2:count?1:0,render:()=>`<article data-recipe="${esc(recipe.id)}">
        <div class="hk-meta">${availability} · ${category}</div>
        <h3>${esc(title)}</h3><div class="hk-source">${esc(recipe.credit)} ${sourceLink}</div>
        ${recipe.parts.map((part,i)=>`<p><b>${recipe.total===100?part.share+'%':part.share+'/'+recipe.total}</b> · ${esc(part.name)}
          ${stock.has(pair[i].id)?' ✓':''}</p>`).join('')}
        ${mixButton('likeOwn',id,liked.has(id))}</article>`}];
    });
  }
  // Reuse the exact products and proportions when reopening a saved suggestion.
  function shelfBlends(pool){
    if(partCount===2||(recipeFilter&&recipeFilter!=='recommended'))return [];
    const shelf=pool.filter(x=>stock.has(x.id));
    const inventory=new Map(pool.map(x=>[x.id,x]));
    const result=[],seen=new Set();
    if(mode==='mix'&&!recipeFilter){
      for(const recipe of [...recommendations,...musthaveMixes]){
        if(recipe.parts.every(p=>p.id&&stock.has(p.id)))seen.add(JSON.stringify(recipe.parts.map(p=>p.id).sort()));
      }
    }
    function add(parts){
      if(!validParts(parts)||parts.some(([id])=>!inventory.has(id)))return;
      const products=parts.map(([id])=>inventory.get(id));
      const key=mode==='likedMix'?JSON.stringify(parts):JSON.stringify(products.map(x=>x.id).sort());
      if(seen.has(key))return;
      seen.add(key);
      const title=products.map(x=>taste(x.tags[0])).join(' + ');
      result.push({id:'shelf:'+JSON.stringify(parts),category:'shelf',ru:title,en:title,
        credit:'MixLab',total:100,parts:products.map((x,i)=>({
          id:x.id,name:product(x),share:parts[i][1],tags:x.tags
        }))});
    }
    if(mode==='likedMix'){
      for(const id of liked)if(typeof id==='string'&&id.startsWith('recipe:shelf:')){
        try{add(JSON.parse(id.slice('recipe:shelf:'.length)))}catch{continue}
      }
      return result;
    }
    if(shelf.length<3)return [];
    // Prefer products named in the search. Each slot needs a distinct shelf item.
    const terms=tokens();
    const scores=new Map();
    if(terms.length)for(const x of shelf){
      const label=productTerms(x);
      scores.set(x,terms.filter(token=>label.includes(token)).length);
    }
    const byNote=new Map();
    for(const x of shelf)for(const tag of x.tags){
      if(!byNote.has(tag))byNote.set(tag,[]);
      byNote.get(tag).push(x);
    }
    if(terms.length)for(const group of byNote.values())group.sort((a,b)=>scores.get(b)-scores.get(a));
    function suggest(notes,shares){
      if(partCount&&notes.length!==partCount)return;
      const chosen=[];
      for(const tag of notes){
        const x=byNote.get(tag)?.find(item=>!chosen.includes(item));
        if(!x)return;
        chosen.push(x);
      }
      add(chosen.map((x,i)=>[x.id,shares[i]]));
    }
    // Fruit bases with a small fresh accent, plus combinations from published blends.
    const fruit=[...byNote.keys()].filter(k=>inGroup('fruit',[k])||k==='berry');
    const accents=['mint','ice','cream'].filter(tag=>byNote.has(tag));
    for(const [i,a] of fruit.entries())for(const b of fruit.slice(i+1)){
      for(const accent of accents)suggest([a,b,accent],[50,40,10]);
      for(const c of fruit.slice(fruit.indexOf(b)+1)){
        suggest([a,b,c],[50,30,20]);
        for(const accent of accents)suggest([a,b,c,accent],[40,30,20,10]);
      }
    }
    for(const recipe of musthaveMixes){
      const notes=recipe.parts.map(p=>p.tags[0]);
      if(notes.length<3||new Set(notes).size!==notes.length)continue;
      suggest(notes,recipe.parts.map(p=>p.share));
    }
    return result;
  }
  function mixes(pool){
    if(partCount>2)return [];
    const shelf=pool.filter(x=>stock.has(x.id)&&!x.tags.includes('other'));
    const list=(mode==='likedMix'?[...likedPresets.values()]:blends).filter(b=>wanted.every(k=>b.tags.includes(k)));
    if(mode==='mix'&&wanted.length===2&&!list.length)list.push({tags:wanted,percent:50});
    const seen=new Set(list.map(b=>[...b.tags].sort().join('/')));
    function indexByNote(products){
      const index=new Map();
      for(const item of products)for(const tag of item.tags){
        if(tag==='other')continue;
        if(!index.has(tag))index.set(tag,[]);
        index.get(tag).push(item);
      }
      return index;
    }
    const byTag=indexByNote(shelf);
    if(mode==='mix'){
      const search=tokens();
      const ranked=pool.map(item=>{
        const label=search.length?productTerms(item):'';
        return {item,score:search.filter(token=>label.includes(token)).length};
      }).sort((a,b)=>b.score-a.score||Number(stock.has(b.item.id))-Number(stock.has(a.item.id)));
      const known=indexByNote(ranked.map(x=>x.item));
      const notes=Object.keys(flavors).filter(tag=>known.has(tag));
      for(const first of notes)for(const second of notes){
        const tags=[first,second];
        const key=[...tags].sort().join('/');
        if(first===second||seen.has(key)||!wanted.every(k=>tags.includes(k)))continue;
        const left=known.get(first),right=known.get(second);
        const a=left.find(x=>right.some(y=>x!==y));
        if(!a)continue;
        const b=right.find(x=>x!==a);
        const matched=[a,b];
        const title=tags.map(taste).join(' + ');
        if(!mixMatches(tags,matched,title))continue;
        seen.add(key);
        if(likedPresets.has(mixKey({tags:[second,first],percent:50}))){
          tags.reverse();
          matched.reverse();
        }
        list.push({tags,percent:50,matched});
      }
    }
    visiblePresets=new Map();
    const byId=new Map(pool.map(x=>[x.id,x]));
    const catalogIds=new Set(all().map(x=>x.id));
    return list.map(b=>{
      const [left,right]=b.tags.map(k=>byTag.get(k)||[]);
      const a=left.find(x=>right.some(y=>x!==y))||left[0];
      const pair=[a,right.find(x=>x!==a)];
      if(b.components?.some(id=>catalogIds.has(id)&&!byId.has(id)))return null;
      const preset=blends.find(x=>mixKey(x)===mixKey(b));
      const title=preset?t(preset.ru,preset.en):b.tags.map(taste).join(' + ');
      const selection=b.components?.some(Boolean)?b.components.map(id=>byId.get(id)):b.matched;
      const displayed=selection?.some(Boolean)?selection.map((x,i)=>x||(pair[i]!==selection[1-i]?pair[i]:undefined)):pair;
      const id=mixKey(b);
      const changed=replacements.get(id);
      if(changed){
        const swapped=changed.map(component=>byId.get(component));
        if(swapped.every((x,i)=>!changed[i]||x)&&swapped[0]!==swapped[1]&&mixMatches(b.tags,swapped,title)){
          displayed.splice(0,2,...swapped);
        }
      }
      if(!mixMatches(b.tags,displayed,title))return null;
      const shownCount=displayed.filter(x=>x&&stock.has(x.id)).length;
      const status=[t('Нет на полке','Not on shelf'),t('Не хватает одного','Missing one'),t('Всё есть','Ready')][shownCount];
      return {size:2,preset:!!preset,count:shownCount,render:()=>{
        const parts=displayed.map((x,i)=>{
          const tag=b.tags[i];
          const candidates=byTag.get(tag)||[];
          const alternatives=candidates.filter(candidate=>{
            if(candidate===x||candidate===displayed[1-i])return false;
            const revised=[...displayed];
            revised[i]=candidate;
            return mixMatches(b.tags,revised,title);
          });
          const name=x?esc(product(x))+' · '+strengthLabel(x.strength)+(stock.has(x.id)?'':' · '+t('Нет на полке','Not on shelf')):t('Нужен этот вкус','Missing this note');
          const replacement=alternatives.length?`<select class="filter" data-replace="${esc(id)}" data-slot="${i}" aria-label="${t('Заменить компонент','Replace component')} · ${taste(tag)}">
            ${option('',t('Заменить с полки','Replace from shelf'),'')}
            ${alternatives.map(item=>option(item.id,product(item),'')).join('')}
          </select>`:'';
          return `<div class="hk-component"><p><b>${i?100-b.percent:b.percent}% · ${taste(tag)}</b><br>${name}</p>${replacement}</div>`;
        }).join('');
        visiblePresets.set(id,{tags:b.tags,percent:b.percent,components:displayed.map(x=>x?.id||null)});
        return `<article><div class="hk-meta">${status} · ${preset?t('Готовый микс','Preset'):t('Автоподбор','Suggested')}</div>
        <h3>${title}</h3><div class="hk-ratio"><span style="width:${b.percent}%"></span></div>${parts}${mixButton('likePreset',id,likedPresets.has(id))}</article>`;
      }};
    }).filter(Boolean);
  }
  function mixProducts(pool){
    return mode==='own'?[...pool].sort((a,b)=>Number(stock.has(b.id))-Number(stock.has(a.id))||
      product(a).localeCompare(product(b),lang)):pool.filter(x=>stock.has(x.id));
  }
  function manual(pool){
    const products=mixProducts(pool);
    if(products.length<2)return '';
    return `<details class="hk-add hk-manual"><summary>${t('Собрать свой микс','Build a blend')}</summary>
      <form id="hk-manual"><input name="mixName" maxlength="70" aria-label="${t('Название микса','Blend name')}" placeholder="${t('Название микса','Blend name')}">
      <div class="hk-mix-parts">${partFields(products,[[products[0].id,50],[products[1].id,50]])}</div>
      <button class="primary">${t('Сохранить микс','Save blend')}</button><span role="alert"></span></form></details>`;
  }
  function partFields(products,parts){
    const rows=parts.map(([id,percent],i)=>{
      const share=parts.length>2?`<label>${t('Доля, %','Share, %')}
        <input type="number" name="share" required min="1" max="99" step="1" value="${percent}"></label>`:'';
      const remove=parts.length>2?button('removePart',t('Убрать','Remove'),false,String(i)):'';
      return `<div class="hk-mix-part">${select('part'+i,t('Компонент ','Component ')+(i+1),
        products.map(x=>option(x.id,product(x),id)))}${share}${remove}</div>`;
    });
    const shares=parts.map(([,percent])=>percent+'%').join(' / ');
    const ratio=parts.length===2?`<label><output>${shares}</output><input type="range" name="percent"
      min="1" max="99" step="1" value="${parts[0][1]}" aria-label="${t('Доля первого табака','First share')}"></label>`:
      `<output class="hk-mix-total" aria-live="polite">100%</output>`;
    const hint=parts.length>2?`<small>${t('При добавлении или удалении компонента доли распределяются заново.','Adding or removing a component redistributes the shares.')}</small>`:'';
    return rows.join('')+ratio+hint+(parts.length<Math.min(maxParts,products.length)?
      button('addPart',t('+ Добавить компонент','+ Add a component')):'');
  }
  function readParts(form){
    const picks=[...form.querySelectorAll('.hk-mix-part select')].map(el=>el.value);
    const first=Number(form.elements.percent?.value);
    const shares=picks.length===2?[first,100-first]:[...form.querySelectorAll('[name=share]')].map(el=>Number(el.value));
    return picks.map((id,i)=>[id,shares[i]]);
  }
  function resizeMix(form,action,id){
    const ids=readParts(form).map(([productId])=>productId);
    const products=mixProducts(filteredPool());
    if(action==='addPart'){
      const next=products.find(x=>!ids.includes(x.id));
      if(!next||ids.length>=maxParts)return;
      ids.push(next.id);
    }else{
      if(ids.length<=2)return;
      ids.splice(Number(id),1);
    }
    const base=Math.floor(100/ids.length);
    const parts=ids.map((productId,i)=>[productId,base+(i<100%ids.length?1:0)]);
    form.querySelector('.hk-mix-parts').innerHTML=partFields(products,parts);
    form.querySelector('[role=alert]').textContent='';
    form.querySelector('#hk-part'+(action==='addPart'?parts.length-1:Math.min(Number(id),parts.length-1)))?.focus();
  }
  function savedCards(pool){
    const index=new Map(pool.map(x=>[x.id,x]));
    // Keep old saved pairs readable, without restoring retired products to the catalog.
    function lookup(id){
      if(!level&&typeof id==='string'&&/^(Al Fakher|Adalya)\//.test(id)){
        return {id,name:id.split('/').join(' · '),tags:[],archived:true};
      }
      return index.get(id);
    }
    return saved.flatMap((m,i)=>{
      const {parts,name}=m;
      const id=personalKey(m);
      if(mode==='likedMix'&&!liked.has(id))return [];
      const pair=parts.map(([productId])=>lookup(productId));
      if(pair.some(x=>!x)||!mixMatches([],pair,name||'')||!wanted.every(k=>pair.some(x=>x.tags.includes(k))))return [];
      return [`<article><div class="hk-meta">${t('Мой микс','My blend')}</div>${name?`<h3>${esc(name)}</h3>`:''}
        ${pair.map((x,j)=>`<p><b>${parts[j][1]}%</b> · ${esc(product(x))} ${x.archived?t('(архив)','(archived)'):stock.has(x.id)?'✓':t('(нет на полке)','(missing)')}</p>`).join('')}
        ${mixButton('likeOwn',id,liked.has(id))} ${button('removeMix',t('Удалить микс','Remove blend'),false,String(i))}</article>`];
    });
  }
  root.addEventListener('error',e=>{if(e.target.tagName==='IMG')e.target.remove()},true);
  function filteredPool(){
    const mixView=mode==='mix'||mode==='likedMix';
    return all().filter(x=>(!level||x.strength===(level===-1?0:level))&&
      (!mixView||((!onlyShelf||stock.has(x.id))&&!excludesTaste(x.tags,x.notes))));
  }
  function alternate(groups){
    const cards=[];
    for(let i=0;i<Math.max(...groups.map(group=>group.length));i++){
      for(const group of groups)if(group[i])cards.push(group[i]);
    }
    return cards;
  }
  function results(pageSize=48){
    limit=pageSize;
    const mixView=mode==='mix'||mode==='likedMix';
    const pool=filteredPool();
    if(mode==='own'){
      root.querySelector('#hk-results').innerHTML=manual(pool)+`<div class="hk-grid">${savedCards(pool).join('')}</div>`;
      return;
    }
    const matches=mixView?[]:pool.filter(x=>(mode!=='stock'||stock.has(x.id))&&(mode!=='fav'||favorites.has(x.id))&&
      (!source||(source==='market'?x.packs:source==='maker'?x.maker:!x.packs))&&
      (!brand||brand===x.brand)&&(!wanted.length||wanted.some(k=>x.tags.includes(k)))&&
      (!profile||profileKeys(x).includes(profile))&&matchesGroups(x.tags)&&includesQuery(x));
    matches.sort((a,b)=>{
      let priority=0;
      if(order==='strength')priority=(a.strength||4)-(b.strength||4);
      else if(order==='taste')priority=taste(a.tags[0]).localeCompare(taste(b.tags[0]),lang);
      else if(Object.hasOwn(profiles,order))priority=Number(profileKeys(b).includes(order))-Number(profileKeys(a).includes(order));
      return priority||a.name.localeCompare(b.name,lang);
    });
    let matchesToShow=matches;
    if(mixView){
      const recipes=recommendedCards(pool,recommendations);
      recipes.push(...recommendedCards(pool,shelfBlends(pool)));
      const community=recommendedCards(pool,musthaveMixes);
      const generated=recipeFilter?[]:mixes(pool);
      const pairs=alternate([generated.filter(x=>x.preset),generated.filter(x=>!x.preset)]);
      recipes.push(...alternate([community,pairs]));
      // Keep availability first, then alternate sizes within each group.
      const sizes=wanted.length===2?[2,3,4]:[3,4,2];
      const ranked=[2,1,0].flatMap(count=>alternate(
        sizes.map(size=>recipes.filter(x=>x.count===count&&x.size===size))
      )).map(card=>card.render);
      matchesToShow=recipeFilter?ranked:[...savedCards(pool).map(html=>()=>html),...ranked];
    }
    const cards=matchesToShow.slice(0,limit).map(x=>mixView?x():card(x));
    const total=matchesToShow.length;
    const empty=onlyShelf?t('Нет подходящих миксов с полки. Измени фильтры или добавь табак.','No matching blends on your shelf. Change filters or add tobacco.'):t('Пока пусто. Измени фильтры или добавь табак.','Nothing here yet. Change filters or add tobacco.');
    const hint=mode==='mix'&&!visibleCount(stock)?t('Добавь табаки на полку, чтобы увидеть доступные сочетания.','Add tobaccos to your shelf to find available combinations.'):'';
    root.querySelector('#hk-results').innerHTML=`${mode==='mix'?manual(pool):''}<p role="status">${hint} ${cards.length?t('Найдено','Results')+' · '+total:empty}</p><div class="hk-grid">${cards.join('')}</div>${total>cards.length?button('more',t('Показать ещё','Show more')):''}`;
  }
  root.addEventListener('input',e=>{if(e.target.name==='percent'){
      e.target.form.querySelector('output').textContent=e.target.value+'% / '+(100-e.target.value)+'%';
    }
    if(e.target.name==='share'){
      const form=e.target.form;
      const sum=readParts(form).reduce((total,[,percent])=>total+percent,0);
      form.querySelector('output').textContent=t('Итого ','Total ')+sum+'%';
    }
    if(e.target.id==='hk-query'){query=e.target.value;results()}});
  root.addEventListener('change',e=>{
    const el=e.target;
    if(el.dataset.replace){
      const id=el.dataset.replace;
      const current=visiblePresets.get(id);
      if(!current||!el.value)return;
      const components=[...current.components];
      components[Number(el.dataset.slot)]=el.value;
      replacements.set(id,components);
      if(likedPresets.has(id)&&mode==='likedMix'){
        likedPresets.set(id,{...current,components});
        save();
      }
      results(limit);
      [...root.querySelectorAll('[data-replace]')].find(control=>control.dataset.replace===id&&control.dataset.slot===el.dataset.slot)?.focus({preventScroll:true});
      return;
    }
    else if(el.id==='hk-source')source=el.value;
    else if(el.id==='hk-parts')partCount=Number(el.value);
    else if(el.id==='hk-recipe')recipeFilter=el.value;
    else if(el.id==='hk-level')level=Number(el.value);
    else if(el.id==='hk-brand')brand=el.value;
    else if(el.id==='hk-profile')profile=el.value;
    else if(el.id==='hk-order')order=el.value;
    else return;
    results();
  });
  root.addEventListener('click',e=>{
    const btn=e.target.closest('[data-action]');
    if(!btn)return;
    const {action,id}=btn.dataset;
    if(action==='addPart'||action==='removePart'){resizeMix(btn.form,action,id);return}
    if(action==='group'){
      if(!id)selectedGroups.clear();
      else if(selectedGroups.has(id))selectedGroups.delete(id);
      else selectedGroups.add(id);
      for(const control of root.querySelectorAll('[data-action=group]')){
        const key=control.dataset.id;
        control.setAttribute('aria-pressed',String(key?selectedGroups.has(key):!selectedGroups.size));
      }
      results();
      return;
    }
    if(action==='exclude'){
      if(excluded.has(id))excluded.delete(id);else excluded.add(id);
      btn.setAttribute('aria-pressed',String(excluded.has(id)));
      btn.textContent=(excluded.has(id)?'× ':'')+exclusionLabel(id);
      results();
      return;
    }
    if(action==='more'){results(limit+48);return}
    if(action==='onlyShelf'){
      onlyShelf=!onlyShelf;
      btn.setAttribute('aria-pressed',String(onlyShelf));
      results();
      return;
    }
    if(action==='accept')accepted=true;
    if(action==='findShelf'){reset();mode='mix';onlyShelf=true}
    if(action==='mode'){mode=id;reset()}
    if(action==='reset')reset();
    if(action==='taste'){
      wanted=wanted.includes(id)?wanted.filter(k=>k!==id):wanted.concat(id);
      if(mode==='mix'||mode==='likedMix')wanted=wanted.slice(-2);
    }
    if(action==='stock'||action==='fav'){
      const set=action==='stock'?stock:favorites;
      if(set.has(id))set.delete(id);else set.add(id);
      save();
    }
    if(action==='likePreset'){
      if(likedPresets.has(id))likedPresets.delete(id);
      else if(visiblePresets.has(id))likedPresets.set(id,visiblePresets.get(id));
      save();
    }
    if(action==='likeOwn'){
      if(liked.has(id))liked.delete(id);else liked.add(id);
      save();
    }
    if(action==='removeMix'){
      const [removed]=saved.splice(Number(id),1);
      liked.delete(personalKey(removed));save();
    }
    if(action==='delete'&&confirm(t('Удалить табак и миксы с ним?','Remove this tobacco and its blends?'))){
      for(const m of saved)if(m.parts.some(([productId])=>productId===id))liked.delete(personalKey(m));
      saved=saved.filter(m=>m.parts.every(([productId])=>productId!==id));
      custom=custom.filter(x=>x.id!==id);stock.delete(id);favorites.delete(id);save();reset();
    }
    renderHookah(['stock','fav','likePreset','likeOwn'].includes(action)?limit:48);
    const next=Array.from(root.querySelectorAll('[data-action]')).find(b=>b.dataset.action===action&&b.dataset.id===id);
    next?.focus({preventScroll:true});
  });
  root.addEventListener('submit',e=>{
    e.preventDefault();
    const f=new FormData(e.target);
    if(e.target.id==='hk-manual'){
      const parts=readParts(e.target);
      if(!validParts(parts)){
        e.target.querySelector('[role=alert]').textContent=t('Выбери разные табаки и укажи доли на 100%.','Choose distinct tobaccos and make the shares total 100%.');
        return;
      }
      const mix={parts,name:f.get('mixName').trim()};
      const id=personalKey(mix);
      saved=[mix,...saved.filter(m=>personalKey(m)!==id)];
      save();reset();renderHookah();return;
    }
    const [brand,series,name]=['brand','series','name'].map(k=>f.get(k).trim());
    const tags=f.getAll('tag');
    const error=e.target.querySelector('[role=alert]');
    if(!name||!brand||!tags.length){error.textContent=t('Укажи марку, название и вкус.','Enter a brand, name and flavor.');return}
    const item={brand,series,name,tags,strength:Number(f.get('strength')),id:'local:'+crypto.randomUUID()};
    if(all().some(x=>norm(product(x))===norm(product(item)))){error.textContent=t('Такая позиция уже есть.','Already listed.');return}
    custom.push(item);stock.add(item.id);save();reset();mode='stock';query=name;renderHookah();
  });
  window.hookahSession();
})();
