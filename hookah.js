// H01. Inventory, custom products and favorites stay on this browser, per account.
(() => {
  const root=document.getElementById('hookah');
  const {items,flavors,blends,profiles,profileKeys}=hookahData;
  const t=(ru,en)=>lang==='ru'?ru:en;
  const taste=k=>t(...flavors[k]);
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
    if(tags.some(k=>excluded.has(k))||keys.some(k=>excluded.has(k)))return true;
    const negative=searchTerms().negative;
    if(!negative.length)return false;
    const label=norm([...notes,...tags.flatMap(k=>flavors[k]),...keys.flatMap(k=>profiles[k].slice(0,2))].join(' '));
    const endings=/^(?:мят[ауы]|лимон[ауы]?|виноград[ауы]?)$/;
    return negative.some(term=>label.includes(endings.test(term)?term.replace(/^(мят|лимон|виноград)[ауы]$/,'$1'):term));
  }
  function mixMatches(tags,pair,title){
    if(onlyShelf&&pair.filter(x=>x&&stock.has(x.id)).length!==2)return false;
    const notes=pair.flatMap(x=>x?.notes||[]);
    const mixTags=[...new Set([...tags,...pair.flatMap(x=>x?.tags||[])])];
    const profilesForMix=profileKeys({tags:mixTags,notes});
    const label=norm([title,...tags.flatMap(k=>flavors[k]),...profilesForMix.flatMap(k=>profiles[k].slice(0,2)),
      ...pair.filter(Boolean).map(productTerms)].join(' '));
    return !excludesTaste(mixTags,notes)&&(!profile||profilesForMix.includes(profile))&&tokens().every(token=>label.includes(token));
  }
  let visiblePresets=new Map();
  const mixKey=b=>b.tags.join('/')+':'+b.percent;
  const personalKey=m=>[m.a,m.b,m.percent].join('|');
  const mixButton=(action,id,active)=>button(action,active?t('♥ В избранном','♥ Saved'):t('♡ В избранное','♡ Favorite'),active,id);
  const option=(value,label,selected)=>`<option value="${esc(value)}" ${selected===value?'selected':''}>${esc(label)}</option>`;
  const button=(action,label,pressed=false,id='')=>`<button type="button" class="chip" data-action="${action}" ${action==='fav'?'aria-label="'+t('В избранное','Favorite')+'"':''} data-id="${esc(id)}" aria-pressed="${pressed}">${esc(label)}</button>`;
  const product=x=>[x.brand,x.series,x.name].filter(Boolean).join(' · ');
  let source='',limit=48,onlyShelf=false;
  const excluded=new Set(),replacements=new Map();
  let key,saved,liked,likedPresets,stock,custom,favorites,warning=false,mode='all',wanted=[],query='',brand='',profile='',level=0,order='name',accepted=false;
  const all=()=>items.concat(custom);
  function reset(){
    onlyShelf=false;excluded.clear();replacements.clear();
    source='';wanted=[];query='';brand='';profile='';level=0;order='name';
  }
  window.hookahSession=uid=>{
    const next='mixlab_hookah_v1_'+(uid||'guest');
    if(next===key)return;
    key=next;
    warning=false;
    let data={};
    try{data=JSON.parse(localStorage.getItem(key))||{}}catch{warning=true}
    saved=Array.isArray(data.saved)?data.saved.filter(m=>m&&Number.isInteger(m.percent)&&m.percent>0&&m.percent<100&&m.a!==m.b):[];
    liked=new Set(Array.isArray(data.liked)?data.liked:[]);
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
      ${mix||mode==='own'?'':form()}
      ${mode==='own'?'<div id="hk-results"></div>':`
      <div class="hk-tools">
      ${mix?`<input type="search" id="hk-query" aria-label="${t('Поиск миксов','Search blends')}" value="${esc(query)}" placeholder="${t('Кисло-сладкий, без мяты…','Sweet and sour, without mint…')}">`:`<input type="search" id="hk-query" aria-label="${t('Поиск','Search')}" value="${esc(query)}" placeholder="${t('Марка, линейка, вкус…','Brand, line, flavor…')}">
      ${select('brand',t('Марка','Brand'),[option('',t('Все марки','All brands'),brand),...brands.map(b=>option(b,b,brand))])}`}
      ${mix?'':select('source',t('Источник','Source'),[['',t('Все источники','All sources')],['market','Alibaba Market'],['maker',t('Название у производителя','Manufacturer name match')],['base','MixLab']].map(([k,v])=>option(k,v,source)))}
      ${select('profile',t('Профиль вкуса','Taste profile'),[option('',t('Все профили','All profiles'),profile),...Object.keys(profiles).map(k=>option(k,profileName(k),profile))])}
      ${select('level',t('Крепость табака','Tobacco strength'),[0,1,2,3,-1].map(n=>option(n,n===-1?strengthLabel(0):strength(n),level)))}
      ${mix?'':select('order',t('Сортировка','Sort'),[['name',t('По названию','By name')],['taste',t('По вкусу','By flavor')],['strength',t('По крепости','By strength')],...Object.keys(profiles).map(k=>[k,t('Сначала · ','First · ')+profileName(k)])].map(([v,l])=>option(v,l,order)))}
      ${mix?button('onlyShelf',t('Только с моей полки','On my shelf only'),onlyShelf):''}
      ${button('reset',t('Сбросить','Reset'))}</div>
      ${mix?`<details class="hk-add hk-exclusions"><summary>${t('Исключить вкусы','Exclude flavors')}${excluded.size?' · '+excluded.size:''}</summary>
        <fieldset><legend>${t('Не добавлять в микс','Keep out of the blend')}</legend>
        ${[...new Set([...Object.keys(flavors).filter(k=>k!=='other'),...Object.keys(profiles)])].map(k=>`<label><input type="checkbox" name="hk-exclude" value="${k}" ${excluded.has(k)?'checked':''}> ${Object.hasOwn(profiles,k)?profileName(k):taste(k)}</label>`).join('')}
        </fieldset></details>`:''}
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
  function mixes(pool){
    const shelf=pool.filter(x=>stock.has(x.id)&&!x.tags.includes('other'));
    const list=(mode==='likedMix'?[...likedPresets.values()]:blends).filter(b=>wanted.every(k=>b.tags.includes(k)));
    if(mode==='mix'&&wanted.length===2&&!list.length)list.push({tags:wanted,percent:50});
    // Add combinations from stock when the requested pairing has no preset.
    const seen=new Set(list.map(b=>[...b.tags].sort().join('/')));
    const byTag=new Map();
    for(const item of shelf)for(const tag of item.tags){
      if(!byTag.has(tag))byTag.set(tag,[]);
      byTag.get(tag).push(item);
    }
    if(mode==='mix'&&(query.trim()||profile)){
      const search=tokens();
      const textMatches=new Set(pool.filter(x=>search.some(token=>productTerms(x).includes(token))).map(x=>x.id));
      const available=[...new Set(pool.flatMap(x=>x.tags))].filter(k=>k!=='other');
      const searchPool=[...shelf,...pool.filter(x=>!stock.has(x.id))];
      const known=new Map(available.map(k=>[k,searchPool.filter(x=>x.tags.includes(k))]));
      for(const [first,left] of known)for(const [second,right] of known){
        const id=[first,second].sort().join('/');
        if(first===second||seen.has(id)||!wanted.every(k=>k===first||k===second))continue;
        const tags=[first,second];
        const matchedLeft=left.find(x=>textMatches.has(x.id));
        const matchedRight=right.find(x=>x!==matchedLeft&&textMatches.has(x.id));
        if(!mixMatches(tags,[matchedLeft,matchedRight],''))continue;
        seen.add(id);list.push({tags,percent:50,matched:[matchedLeft,matchedRight]});
      }
    }
    if(mode==='mix')pairs: for(const [first,left] of byTag)for(const [second,right] of byTag){
      if(list.length>=24)break pairs;
      const tags=[first,second];
      const id=[...tags].sort().join('/');
      if(first===second||seen.has(id)||!wanted.every(k=>tags.includes(k)))continue;
      if(left.length===1&&right.length===1&&left[0]===right[0])continue;
      seen.add(id);list.push({tags,percent:50});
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
      return {count:shownCount,html:`<article><div class="hk-meta">${status} · ${preset?t('Готовый микс','Preset'):t('Конструктор','Custom')}</div>
        <h3>${title}</h3><div class="hk-ratio"><span style="width:${b.percent}%"></span></div>${parts}${mixButton('likePreset',id,likedPresets.has(id))}</article>`};
    }).filter(Boolean).sort((a,b)=>b.count-a.count).map(m=>m.html);
  }
  function manual(pool){
    const shelf=(mode==='own'?[...pool].sort((a,b)=>Number(stock.has(b.id))-Number(stock.has(a.id))||product(a).localeCompare(product(b),lang)):pool.filter(x=>stock.has(x.id)));
    if(shelf.length<2)return '';
    const choices=i=>select('part'+i,t('Компонент ','Component ')+(i+1),shelf.map(x=>option(x.id,product(x),shelf[i].id)));
    return `<details class="hk-add hk-manual"><summary>${t('Собрать свой микс','Build a blend')}</summary>
      <form id="hk-manual"><input name="mixName" maxlength="70" aria-label="${t('Название микса','Blend name')}" placeholder="${t('Название микса','Blend name')}">${choices(0)}${choices(1)}
      <label><output>50% / 50%</output><input type="range" name="percent" min="5" max="95" step="5" value="50" aria-label="${t('Доля первого табака','First share')}"></label>
      <button class="primary">${t('Сохранить микс','Save blend')}</button><span role="alert"></span></form></details>`;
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
      const {a,b,percent,name}=m;
      const id=personalKey(m);
      if(mode==='likedMix'&&!liked.has(id))return [];
      const pair=[lookup(a),lookup(b)];
      if(pair.some(x=>!x)||!mixMatches([],pair,name||'')||!wanted.every(k=>pair.some(x=>x.tags.includes(k))))return [];
      return [`<article><div class="hk-meta">${t('Мой микс','My blend')}</div>${name?`<h3>${esc(name)}</h3>`:''}
        ${pair.map((x,j)=>`<p><b>${j?100-percent:percent}%</b> · ${esc(product(x))} ${x.archived?t('(архив)','(archived)'):stock.has(x.id)?'✓':t('(нет на полке)','(missing)')}</p>`).join('')}
        ${mixButton('likeOwn',id,liked.has(id))} ${button('removeMix',t('Удалить микс','Remove blend'),false,String(i))}</article>`];
    });
  }
  root.addEventListener('error',e=>{if(e.target.tagName==='IMG')e.target.remove()},true);
  function results(pageSize=48){
    limit=pageSize;
    const mixView=mode==='mix'||mode==='likedMix';
    const pool=all().filter(x=>(!level||x.strength===(level===-1?0:level))&&
      (!mixView||((!onlyShelf||stock.has(x.id))&&!excludesTaste(x.tags,x.notes))));
    if(mode==='own'){
      root.querySelector('#hk-results').innerHTML=manual(pool)+`<div class="hk-grid">${savedCards(pool).join('')}</div>`;
      return;
    }
    const matches=mixView?[]:pool.filter(x=>(mode!=='stock'||stock.has(x.id))&&(mode!=='fav'||favorites.has(x.id))&&
      (!source||(source==='market'?x.packs:source==='maker'?x.maker:!x.packs))&&
      (!brand||brand===x.brand)&&(!wanted.length||wanted.some(k=>x.tags.includes(k)))&&
      (!profile||profileKeys(x).includes(profile))&&includesQuery(x));
    matches.sort((a,b)=>{
      let priority=0;
      if(order==='strength')priority=(a.strength||4)-(b.strength||4);
      else if(order==='taste')priority=taste(a.tags[0]).localeCompare(taste(b.tags[0]),lang);
      else if(Object.hasOwn(profiles,order))priority=Number(profileKeys(b).includes(order))-Number(profileKeys(a).includes(order));
      return priority||a.name.localeCompare(b.name,lang);
    });
    const matchesToShow=mixView?[...savedCards(pool),...mixes(pool)]:matches;
    const cards=matchesToShow.slice(0,limit).map(x=>mixView?x:card(x));
    const total=matchesToShow.length;
    const empty=onlyShelf?t('С полки не нашлось пары. Измени фильтры или добавь табак.','No matching pair on your shelf. Change filters or add tobacco.'):t('Пока пусто. Измени фильтры или добавь табак.','Nothing here yet. Change filters or add tobacco.');
    const hint=mode==='mix'&&!visibleCount(stock)?t('Добавь табаки на полку, чтобы увидеть доступные сочетания.','Add tobaccos to your shelf to find available combinations.'):'';
    root.querySelector('#hk-results').innerHTML=`${mode==='mix'?manual(pool):''}<p role="status">${hint} ${cards.length?t('Найдено','Results')+' · '+total:empty}</p><div class="hk-grid">${cards.join('')}</div>${total>cards.length?button('more',t('Показать ещё','Show more')):''}`;
  }
  root.addEventListener('input',e=>{if(e.target.name==='percent'){
      e.target.form.querySelector('output').textContent=e.target.value+'% / '+(100-e.target.value)+'%';
    }
    if(e.target.id==='hk-query'){query=e.target.value;results()}});
  root.addEventListener('change',e=>{
    const el=e.target;
    if(el.name==='hk-exclude'){
      if(el.checked)excluded.add(el.value);else excluded.delete(el.value);
      el.closest('details').querySelector('summary').textContent=t('Исключить вкусы','Exclude flavors')+(excluded.size?' · '+excluded.size:'');
    }
    else if(el.dataset.replace){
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
    if(action==='more'){results(limit+48);return}
    if(action==='onlyShelf'){
      onlyShelf=!onlyShelf;
      btn.setAttribute('aria-pressed',String(onlyShelf));
      results();
      return;
    }
    if(action==='accept')accepted=true;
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
      for(const m of saved)if(m.a===id||m.b===id)liked.delete(personalKey(m));
      saved=saved.filter(m=>m.a!==id&&m.b!==id);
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
      const a=root.querySelector('#hk-part0').value,b=root.querySelector('#hk-part1').value;
      const percent=Number(f.get('percent'));
      if(a===b){
        e.target.querySelector('[role=alert]').textContent=t('Выбери два разных табака.','Choose two different tobaccos.');
        return;
      }
      const previous=saved.find(m=>m.a===a&&m.b===b&&m.percent===percent||m.a===b&&m.b===a&&m.percent===100-percent);
      if(previous){saved=saved.filter(m=>m!==previous);if(liked.delete(personalKey(previous)))liked.add(personalKey({a,b,percent}));}
      const name=f.get('mixName').trim();
      saved.unshift({a,b,percent,name});save();reset();renderHookah();return;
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
