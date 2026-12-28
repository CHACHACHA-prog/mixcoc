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
    dessert:['Десерты','Desserts',['dessert','cream','nut','candy','chocolate','pastry']],
    cream:['Сливочные','Creamy',['cream']],
    drinks:['Напитки','Drinks',['drink','tea']],
    tea:['Чай','Tea',['tea']],
    fresh:['Мята и холодок','Mint and cooling',['mint','ice','menthol']],
    coffee:['Кофе','Coffee',['coffee']],pine:['Хвоя','Pine',['pine']],candy:['Сладости','Candy',['candy']],
    pastry:['Выпечка','Pastry',['pastry']],chocolate:['Шоколад','Chocolate',['chocolate']],
    cocktail:['Коктейли','Cocktails',['cocktail']],soda:['Газировки','Sodas',['soda']],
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
  const excludedIngredientForms=[
    /^(?:клубник[аиуе]|клубничн[а-я]+|strawberr(?:y|ies))$/,
    /^(?:малин[аиуе]|малинов[а-я]+|raspberr(?:y|ies))$/,
    /^(?:вишн(?:я|и|ю|е|ей)|вишнев[а-я]+|cherr(?:y|ies))$/,
    /^(?:лимон(?:[ау]|ом|н[а-я]+)?|lemons?)$/,
    /^(?:виноград(?:[ау]|ом|н[а-я]+)?|grapes?)$/,
    /^(?:шоколад(?:[ау]|ом|н[а-я]+)?|chocolate)$/,
    /^(?:кориц(?:[аыуе]|ей)|cinnamon)$/
  ];
  function searchTerms(){
    const text=norm(query).replace(/кисло[ -]сладк(?:ие|ий)/g,'кисло-сладкий');
    const negative=[];
    const excludeWords={холода:'cool',холодка:'cool',охлаждения:'cool',холод:'cool',cooling:'cool',
      мяты:'mint',мяту:'mint',ментола:'menthol',льда:'ice',сладости:'sweet',кислинки:'sour',приторности:'sweet'};
    const positive=(mode==='mix'||mode==='likedMix')?text.replace(/не\s+приторн[а-я]*/g,'без десерт').replace(/(?:^|[\s,;])(?:без\s+|without\s+|-)([^\s,;+/]+(?:\s+(?:и|and)\s+(?!(?:без|without)\s|[-])[^\s,;+/]+)*)/g,(_,list)=>{
      for(const word of list.split(/\s+(?:и|and)\s+/))negative.push(excludeWords[word]||word);
      return ' ';
    }):text;
    return {positive,negative};
  }
  function tokens(){
    const variants={'кислое':'кислый','кисленькое':'кислый','сладкое':'сладкий','кисло-сладкое':'кисло-сладкий','ягодное':'ягоды','фруктовое':'фрукты','вишней':'вишня','вишню':'вишня','вишни':'вишня','лимоном':'лимон','мятой':'мята','прохладное':'прохладный','холодное':'прохладный','кислые':'кислый','сладкие':'сладкий','кисло сладкий':'кисло-сладкий',
      'мяту':'мята','мяты':'мята','лимона':'лимон','винограда':'виноград','клубнику':'клубника'};
    return searchTerms().positive.split(/[\s,+/;]+/).filter(k=>k&&!['хочу','что-нибудь','пожалуйста','и','с','and','with'].includes(k)).map(k=>variants[k]||k);
  }
  function excludesTaste(tags,notes=[],names=[]){
    const keys=profileKeys({tags,notes});
    if(tags.some(k=>excluded.has(k))||keys.some(k=>excluded.has(k))||
      [...excluded].some(k=>k.startsWith('group:')&&inGroup(k.slice(6),tags)))return true;
    const negative=searchTerms().negative;
    if(!negative.length)return false;
    const label=norm([...names,...notes,...tags.flatMap(k=>flavors[k]),...keys.flatMap(k=>profiles[k].slice(0,2))].join(' '));
    const words=label.match(/[\p{L}]+/gu)||[];
    return negative.some(term=>{
      const forms=excludedIngredientForms.find(pattern=>pattern.test(term));
      return keys.includes(term)||tags.includes(term)||(forms?words.some(word=>forms.test(word)):label.includes(term));
    });
  }
  function mixFlavor(tags,parts){
    const mixTags=[...new Set([...tags,...parts.flatMap(part=>part?.tags||[])])];
    const notes=parts.flatMap(part=>part?.notes||[]);
    return {mixTags,notes,keys:profileKeys({tags:mixTags,notes})};
  }
  function mixFlavorBadges(tags,parts){
    const {keys}=mixFlavor(tags,parts);
    // A combined profile already communicates both sides of the taste.
    const display=keys.includes('tangy')?keys.filter(key=>key!=='sour'&&key!=='sweet'):keys;
    return `<div class="hk-profiles hk-blend-profiles" aria-label="${t('Ориентировочный вкусовой профиль','Estimated flavor profile')}">
      ${display.length?display.map(key=>`<span data-profile="${key}">${profileName(key)}</span>`).join(''):
        `<span>${t('Вкусовой профиль не определён','Flavor profile unknown')}</span>`}
    </div>`;
  }
  function mixMatches(tags,pair,title){
    if(required&&!pair.some(x=>x?.id===required))return false;
    if(pair.some(x=>x&&((blocked&&x.id===blocked)||(blockedBrand&&(x.brand===blockedBrand||(!x.brand&&x.name.startsWith(blockedBrand+' ')))))))return false;
    if(scope==='one'&&pair.filter(x=>!owned(x?.id)).length>1)return false;
    if(partCount&&pair.length!==partCount)return false;
    if(onlyShelf&&(pair.length<2||pair.some(x=>!x?.id||x.archived||!owned(x.id))))return false;
    const {mixTags,notes,keys:profilesForMix}=mixFlavor(tags,pair);
    const label=norm([title,...tags.flatMap(k=>flavors[k]),...profilesForMix.flatMap(k=>profiles[k].slice(0,2)),
      ...pair.filter(Boolean).map(productTerms)].join(' '));
    return matchesGroups(mixTags)&&!excludesTaste(mixTags,notes,pair.filter(Boolean).map(product))&&(!profile||profilesForMix.includes(profile))&&tokens().every(token=>label.includes(token));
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
    scope='';author='';required='';blocked='';blockedBrand='';target={};sortMix='';draft=null;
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
    grams=cleanMap(data.grams);traits=cleanMap(data.traits);feedback=cleanMap(data.feedback);
    historyLog=Array.isArray(data.historyLog)?data.historyLog.slice(0,100):[];
    friends=new Set();useFriends=false;comparisons=[];posts=[];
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
    custom=customProducts(data.custom);
    mode='all';reset();accepted=false;
    if(activeScreen==='hookah')renderHookah();
    cloud.connectShelf(uid,key,()=>warning?null:snapshot(),applyShelf,showShelfStatus);
  };
  function customProducts(list){
    return Array.isArray(list)?list.filter(x=>x?.id?.startsWith?.('local:')&&
      [x.name,x.brand,x.series].every(v=>typeof v==='string')&&[1,2,3].includes(x.strength)&&
      Array.isArray(x.tags)&&x.tags.length&&x.tags.every(tag=>Object.hasOwn(flavors,tag))).map(({id,name,brand,series,strength,tags})=>({id,name,brand,series,strength,tags})):[];
  }
  function applyShelf(data){
    // Keep the open view, filters, and personal recipe data during a background refresh.
    localStorage.setItem(key,JSON.stringify({...snapshot(),...data}));
    stock=new Set(data.stock);
    grams=cleanMap(data.grams);
    custom=customProducts(data.custom);
    const input=root.contains(document.activeElement)&&document.activeElement.matches('input,textarea,select');
    if(activeScreen==='hookah'&&accepted&&!input&&!root.querySelector('.hk-manual[open]'))renderHookah(limit);
  }
  function save(){
    try{localStorage.setItem(key,JSON.stringify(snapshot()));warning=false;cloud.queueShelf()}
    catch{warning=true}
  }
  // H12: inferred notes are distinct from the user's own sensory scores.
  const dimensions={sweet:['Сладость','Sweetness'],sour:['Кислотность','Sourness'],cool:['Прохлада','Cooling'],
    dry:['Терпкость','Astringency'],bitter:['Горечь','Bitterness'],creamy:['Сливочность','Creaminess'],
    spicy:['Пряность','Spice'],intensity:['Интенсивность','Intensity'],leaf:['Табачность','Leaf'],natural:['Натуральность','Naturalness']};
  const axes=Object.keys(dimensions), catalog=new Map(items.map(x=>[x.id,x]));
  const cloud=window.hookahCloud;
  let grams,feedback,traits,historyLog,posts=[],friends=new Set(),useFriends=false,comparisons=[],draft=null;
  let author='',required='',blocked='',blockedBrand='',scope='',sortMix='',target={},roll=0;
  const owned=id=>!!id&&(stock.has(id)||(useFriends&&friends.has(id)));
  const cleanMap=x=>new Map(Array.isArray(x)?x.filter(p=>Array.isArray(p)&&typeof p[0]==='string'):[]);
  const scoreOptions=value=>[option('',t('Не указано','Unset'),value),...Array.from({length:11},(_,i)=>option(i,String(i),value))].join('');
  function sensory(x){
    const own=traits.get(x.id)||{},keys=profileKeys(x);
    return Object.fromEntries(axes.map(k=>[k,own[k]??(keys.includes(k)||x.tags.includes(k)?7:null)]));
  }
  function passport(x){
    const own=traits.get(x.id)||{};
    return `<details class="hk-add"><summary>${t('Мой вкусовой паспорт','My taste profile')}</summary>
      <small>${t('Личные оценки 0–10. Цветные метки выше определены по описанию.','Personal scores 0–10. Badges above are inferred from descriptions.')}</small>
      ${axes.map(k=>`<label>${t(...dimensions[k])} <select data-trait="${k}" data-product="${esc(x.id)}">${scoreOptions(own[k]??'')}</select></label>`).join('')}</details>`;
  }
  function preferences(){
    const products=all().slice().sort((a,b)=>Number(owned(b.id))-Number(owned(a.id))||product(a).localeCompare(product(b),lang));
    const choices=(key,title,value)=>select(key,title,[option('',title,value),...products.map(x=>option(x.id,product(x),value))]);
    return `<details class="hk-add hk-options"><summary>${t('Уточнить состав и вкус','Refine ingredients and taste')}</summary>
      <div class="hk-tools">${choices('require',t('Обязательный табак','Required tobacco'),required)}
      ${choices('exclude',t('Исключить табак','Exclude tobacco'),blocked)}
      ${select('blockedBrand',t('Исключить марку','Exclude brand'),[option('',t('Исключить марку','Exclude brand'),blockedBrand),
        ...[...new Set(products.map(x=>x.brand))].sort().map(b=>option(b,b,blockedBrand))])}</div>
      <small>${t('Пожелания 0–10 меняют порядок. Используем твои оценки и ориентировочные метки. Пропуски не считаем нулём.','Preferences 0–10 affect ranking using your scores and inferred tags. Missing values are unknown.')}</small>
      <div class="hk-row">${axes.map(k=>`<label>${t(...dimensions[k])} <select data-target="${k}">${scoreOptions(target[k]??'')}</select></label>`).join('')}</div>
      </details>`;
  }
  function identity(products,shares,fallback){
    if(products.some(x=>!x?.id))return fallback;
    return personalKey({parts:products.map((x,i)=>[x.id,shares[i]])});
  }
  function plan(products,shares,title,fallback){
    const signature=identity(products,shares,fallback);
    const parts=products.map((x,i)=>[x?.id,shares[i]]);
    const user=feedback.get(signature)||{};
    const missing=products.filter(x=>!owned(x?.id)).length;
    let score=0,weight=0;
    for(const [axis,value] of Object.entries(target)){
      let sum=0,known=0;
      products.forEach((x,i)=>{
        const v=x&&sensory(x)[axis];
        if(v!=null){sum+=v*shares[i];known+=shares[i]}
      });
      if(known){score+=5-Math.abs(value-sum/known);weight++}
    }
    const affinity=products.reduce((sum,x)=>sum+(x?Math.max(0,...x.tags.map(k=>preferred.get(k)||0)):0),0)/products.length;
    const points=(weight?score/weight:0)+(user.stars?(user.stars-3)*3:0)+affinity;
    return {signature,parts,products,title,user,points,missing,weight,affinity};
  }
  const visibleCards=new Map(),preferred=new Map();
  function details(m,post){
    const {signature,parts,products,title,user}=m;
    visibleCards.set(signature,m);
    const canEdit=validParts(parts)&&products.every(x=>!x.archived);
    const shareable=canEdit&&parts.every(([id])=>catalog.has(id));
    const act=(key,label,on=false)=>button(key,label,on,signature);
    const stars=(attr,value)=>`<select ${attr}><option value="">☆</option>${[1,2,3,4,5].map(n=>option(n,n+' ★',value)).join('')}</select>`;
    const past=historyLog.find(h=>h.signature===signature);
    const notes=[...new Set(products.flatMap(x=>x?profileKeys(x):[]))].map(profileName);
    return `${post?`<div class="hk-row">${post.votes?'★ '+Number(post.score)+' · '+Number(post.votes):t('Нет голосов','No votes')}
      ${post.mine?button('withdraw',t('Снять с публикации','Unpublish'),false,post.id):cloud.signedIn?`<label>${t('Публичная оценка','Public rating')}${stars('data-vote="'+esc(post.id)+'"',post.my_vote)}</label>`:''}</div>`:''}
      ${m.thirds?`<small>${t('При копировании доли округлены до 34/33/33%.','Copies round thirds to 34/33/33%.')}</small>`:''}
      ${m.alternative?`<details class="hk-add"><summary>${t('Возможна замена по ноте','Possible flavor swap')}</summary>${m.swaps.map(x=>`<p>${esc(x)}</p>`).join('')}${act('swap',t('Открыть вариацию','Open variation'))}</details>`:''}
      <details class="hk-add hk-detail"  data-signature="${esc(signature)}"><summary>${t('Состав, оценка и заметки','Details, rating and notes')}${user.stars?' · ★ '+Number(user.stars):''}</summary>
      ${past?`<div>${t('В истории','Logged')} · ${new Date(past.time).toLocaleDateString(lang)}</div>`:''}
      <small>${esc(notes.join(' · '))} ${m.affinity?t('· Похож на понравившиеся','· Similar to your favorites'):''} ${m.weight?t('· Учтены пожелания','· Preference match'):''}</small>
      ${products.map((x,i)=>x?`<div>${parts[i][1]>=Math.max(...parts.map(p=>p[1]))?t('Основа','Base'):parts[i][1]<=15?t('Акцент','Accent'):t('Дополнение','Support')} · ${esc(x.name)}${!owned(x.id)?' · '+t('Нет на полке','Missing'):!stock.has(x.id)?' · '+t('У друга','Friend'):grams.has(x.id)?' · '+Number(grams.get(x.id))+t(' г',' g'):''}</div>`:'').join('')}
      <label>${t('Моя оценка','My rating')} ${stars('data-stars',user.stars)}</label>
      <textarea data-note maxlength="400" placeholder="${t('Личная заметка','Private note')}">${esc(user.note||'')}</textarea>
      <div class="hk-row">${act('tried',t('В историю','Log blend'))}${act('hide',user.hidden?t('Вернуть','Restore'):t('Скрыть','Hide'))}
      ${act('compare',t('Сравнить','Compare'),comparisons.some(x=>x.signature===signature))}
      ${canEdit?act('copyBlend',t('Сделать свою версию','Make a variation')):''}
      ${shareable?act('shareBlend',t('Ссылка','Share link')):''}
      ${shareable&&m.personal&&cloud.signedIn?act('publish',t('Опубликовать','Publish')):''}</div></details>`;
  }
  function comparePanel(){
    if(!comparisons.length)return '';
    return `<fieldset><legend>${t('Сравнение','Compare')}</legend><div class="hk-grid">${comparisons.map(m=>
      `<div><strong>${esc(m.title)}</strong>${m.products.map((x,i)=>`<div>${m.parts[i][1]}% · ${esc(x?product(x):'—')}</div>`).join('')}${button('uncompare','×',false,m.signature)}</div>`).join('')}</div></fieldset>`;
  }
  function shelfStatusText(status){
    if(status==='offline')return t('Полка сохранена на устройстве. Повторим синхронизацию.','Shelf saved on device. Sync will retry.');
    if(status==='ready')return t('Полка синхронизирована','Shelf synced');
    return t('Синхронизация полки…','Syncing shelf…');
  }
  function showShelfStatus(status){
    const line=root.querySelector('[data-shelf-status]');
    if(line)line.textContent=shelfStatusText(status);
  }
  function toolsPanel(){
    const signed=cloud.signedIn;
    return `<details class="hk-add hk-tools-panel"><summary>${t('Полка друзей, облако и сообщество','Friends, cloud and community')}</summary>
    <p>${t('Ссылка передаёт только список каталожных позиций. Остатки и заметки остаются личными.','Shelf links include catalog items only. Quantities and notes stay private.')}</p>
    <div class="hk-row">${button('shareShelf',t('Скопировать полку','Copy shelf link'))}
      ${button('import',t('Открыть ссылку друга','Open friend link'))}
      ${friends.size?button('friends',t('Учитывать полку друга','Include friend shelf')+' · '+friends.size,useFriends):''}
      ${button('feed',t('Миксы сообщества','Community blends'))}</div>
    ${signed?`<p data-shelf-status role="status">${shelfStatusText(cloud.shelfStatus)}</p>
      <p>${t('Полка и остатки синхронизируются автоматически. Для избранного, миксов и заметок доступна ручная копия.','Shelf and quantities sync automatically. A manual backup is available for favorites, blends and notes.')}</p><div class="hk-row">
      ${button('upload',t('В облако','Upload'))}${button('download',t('Из облака','Download'))}${button('restore',t('Восстановить локальную копию','Restore backup'))}</div>`:
      `<p>${t('Войди для облачной копии и публикации.','Sign in for cloud backup and publishing.')}</p>`}
    </details>`;
  }
  function setPosts(rows){
    posts=rows.filter(p=>validParts(p.parts)&&p.parts.every(([id])=>catalog.has(id))).map(p=>({
      ...p,id:'post-'+p.id,post:p,ru:p.title,en:p.title,credit:p.nickname,total:100,category:'public',
      parts:p.parts.map(([id,share])=>({id,share,name:product(catalog.get(id)),tags:catalog.get(id).tags}))
    }));
  }
  function refreshPosts(rows){
    setPosts(rows);reset();mode='mix';recipeFilter='public';renderHookah();
  }
  function snapshot(){
    return {saved,liked:[...liked],likedPresets:[...likedPresets.values()],stock:[...stock],favorites:[...favorites],custom,
      grams:[...grams],traits:[...traits],feedback:[...feedback],historyLog};
  }
  function restore(data){
    if(!data||!Array.isArray(data.stock))throw Error('Invalid snapshot');
    localStorage.setItem(key,JSON.stringify(data));
    const uid=key.slice('mixlab_hookah_v1_'.length);
    key=null;hookahSession(uid);accepted=true;mode='stock';renderHookah();
  }
  async function share(payload){
    const url=location.origin+location.pathname+'#hookah!'+encodeURIComponent(JSON.stringify(payload));
    try{await navigator.clipboard.writeText(url);alert(t('Ссылка скопирована','Link copied'))}
    catch{prompt(t('Скопируй ссылку','Copy link'),url)}
  }
  function importLink(hash){
    try{
      const payload=JSON.parse(decodeURIComponent(hash.split('#hookah!')[1]));
      if(Array.isArray(payload.shelf)){
        friends=new Set(payload.shelf.filter(id=>catalog.has(id)));
        useFriends=true;mode='mix';reset();onlyShelf=true;
      }else if(validParts(payload.parts)&&payload.parts.every(([id])=>catalog.has(id))){
        reset();mode='own';draft={parts:payload.parts,name:''};
      }else throw Error();
      renderHookah();
    }catch{alert(t('Некорректная ссылка','Invalid link'))}
  }
  function handleAction(action,id){
    const m=visibleCards.get(id);
    if(action==='backFeed'){author='';results()}
    else if(action==='author'){
      reset();mode='mix';recipeFilter='public';author=id;renderHookah();
    }else if(action==='shareShelf'){
      const shelf=[...stock].filter(x=>catalog.has(x));
      if(!shelf.length)alert(t('Добавь табак из каталога','Add catalog items first'));
      else share({shelf});
    }else if(action==='shareBlend')share({parts:m.parts});
    else if(action==='friends'){useFriends=!useFriends;renderHookah()}
    else if(action==='import'){
      const link=prompt(t('Ссылка MixLab','MixLab link'));if(link)importLink(link);
    }else if(action==='upload'||action==='download'){
      if(action==='upload')save();
      if(warning)alert(t('Нет доступа к локальным данным.','Local storage unavailable.'));
      else cloud.transfer(action==='upload',key,localStorage.getItem(key)||'{}',restore);
    }else if(action==='restore'){
      const backup=localStorage.getItem(key+'_backup');
      if(!backup)alert(t('Нет копии','No backup'));
      else if(confirm(t('Вернуть предыдущие данные?','Restore previous data?')))restore(JSON.parse(backup));
    }else if(action==='feed'||action==='withdraw'){
      if(action==='withdraw'&&!confirm(t('Снять с публикации?','Unpublish?')))return true;
      if(!cloud.available)alert(t('Нет подключения','Offline'));
      else cloud.posts(action,id,refreshPosts);
    }else if(action==='publish'){
      const nickname=prompt(t('Публичный псевдоним до 32 символов','Public nickname, max 32 characters'))?.trim();
      if(nickname?.length>32)alert(t('Псевдоним слишком длинный','Nickname is too long'));
      if(nickname&&nickname.length<=32&&confirm(t('Опубликовать название, состав и псевдоним для всех? Все твои публикации объединятся в открытом профиле.','Publish title, ingredients and nickname? Your posts will be grouped in a public profile.')))
        cloud.posts('publish',{nickname,title:m.title.slice(0,70),parts:m.parts},refreshPosts);
    }else if(action==='copyBlend'||action==='swap'){
      reset();draft={name:m.title.slice(0,70),parts:action==='swap'?m.alternative:m.parts};mode='own';renderHookah();
      root.querySelector('.hk-manual')?.scrollIntoView();
    }else if(action==='compare'||action==='uncompare'){
      comparisons=comparisons.some(x=>x.signature===id)?comparisons.filter(x=>x.signature!==id):[...comparisons.slice(-2),m];
      results(limit);root.querySelector('#hk-results').scrollIntoView();
    }else if(action==='tried'||action==='hide'){
      if(action==='tried'){
        historyLog=[{title:m.title,signature:id,parts:m.parts,time:Date.now()},...historyLog].slice(0,100);
      }else feedback.set(id,{...feedback.get(id),parts:m.parts,hidden:!feedback.get(id)?.hidden});
      save();results(limit);
    }else if(action==='shuffle'){roll=Math.random();sortMix='random';renderHookah()}
    else return false;
    return true;
  }
  function extraChange(el){
    if(el.hasAttribute('data-grams')){
      if(!el.reportValidity())return true;
      const id=el.dataset.grams;
      if(!el.value)grams.delete(id);
      else if(+el.value===0){stock.delete(id);grams.delete(id)}
      else grams.set(id,+el.value);
      save();if(el.value&&+el.value===0)renderHookah();return true;
    }
    if(el.dataset.vote){if(el.value)cloud.posts('vote',{post:el.dataset.vote,stars:+el.value},refreshPosts);return true}
    if(el.dataset.trait){
      const id=el.dataset.product,values={...traits.get(id)};
      if(el.value)values[el.dataset.trait]=+el.value;else delete values[el.dataset.trait];
      traits.set(id,values);save();return true;
    }
    if(el.hasAttribute('data-note')||el.hasAttribute('data-stars')){
      const id=el.closest('[data-signature]').dataset.signature;
      const user=feedback.get(id)||{};
      user.parts=visibleCards.get(id)?.parts;
      if(el.hasAttribute('data-note'))user.note=el.value;
      else user.stars=Number(el.value);
      feedback.set(id,user);save();
      if(el.hasAttribute('data-stars')){
        el.closest('details').querySelector('summary').textContent=t('Состав, оценка и заметки','Details, rating and notes')+(user.stars?' · ★ '+user.stars:'');
      }
      return true;
    }
    if(el.dataset.target){
      if(el.value)target[el.dataset.target]=+el.value;else delete target[el.dataset.target];
    }else if(el.id==='hk-require')required=el.value;
    else if(el.id==='hk-exclude')blocked=el.value;
    else if(el.id==='hk-blockedBrand')blockedBrand=el.value;
    else if(el.id==='hk-scope'){scope=el.value;if(['one','replace'].includes(scope)){onlyShelf=false;root.querySelector('[data-action=onlyShelf]').setAttribute('aria-pressed','false')}}
    else if(el.id==='hk-sortMix'){
      sortMix=el.value;
      if(sortMix==='popular'&&cloud.available){
        cloud.posts('feed',null,rows=>{refreshPosts(rows);sortMix='popular';renderHookah()});return true;
      }
    }
    else return false;
    results();return true;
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
  function updateFilterSummary(){
    const count=[brand,source,profile,level,order!=='name',recipeFilter,partCount,scope,sortMix,
      required,blocked,blockedBrand,author].filter(Boolean).length
      + wanted.length + selectedGroups.size + excluded.size + Object.keys(target).length;
    const summary=root.querySelector('#hk-filter-label');
    if(!summary)return;
    summary.textContent=t('Фильтры','Filters')+(count?' · '+count:'');
    root.querySelector('.hk-filter-bar [data-action=reset]').hidden=!(count||query||onlyShelf);
  }
  window.renderHookah=(pageSize=48)=>{
    const previous=root.querySelector('#hk-filters');
    const filtersOpen=previous?.dataset.mode===mode&&previous.open;
    const openGroups=filtersOpen
      ? new Set([...previous.querySelectorAll('details[open]')].map(section=>section.className))
      : new Set();
    root.innerHTML=`<div class="hk-head ${accepted?'hk-head-compact':''}"><div class="eyebrow">MIXLAB / 18+</div><h2>${t('Кальян','Hookah')}</h2>
      <p>${t('Табак вызывает зависимость. Курение кальяна вредит здоровью.','Tobacco is addictive. Smoking hookah harms your health.')}</p>
      ${accepted?'':button('accept',t('Мне исполнилось 18 лет','I am 18 or older'))}</div>`;
    if(!accepted)return;
    const brands=[...new Set(all().map(x=>x.brand))].sort((a,b)=>a.localeCompare(b));
    const mix=mode==='mix'||mode==='likedMix';
    const tabs={all:t('Табаки','Tobaccos')+' · '+all().length,stock:t('Моя полка','My shelf')+' · '+visibleCount(stock),
      mix:t('Подобрать микс','Find a blend'),own:t('Добавить свой микс','Add a blend'),
      likedMix:t('♥ Избранные миксы','♥ Favorite blends'),fav:'♥ '+t('Избранное','Favorites')+' · '+visibleCount(favorites)};
    root.insertAdjacentHTML('beforeend',`<div class="hk-row hk-tabs">${Object.entries(tabs).map(([k,v])=>button('mode',v,k===mode,k)).join('')}</div>
      ${warning?`<p role="status">${t('Не удалось сохранить на устройстве.','Device storage unavailable.')}</p>`:''}
      ${toolsPanel()}
      ${useFriends?`<p>${t('Учитываем полку друга','Including friend shelf')} · ${friends.size} ${button('friends',t('Отключить','Disconnect'))}</p>`:''}
      ${mode==='stock'?button('findShelf',t('Подобрать миксы с моей полки','Find blends from my shelf')):''}
      ${mix||mode==='own'?'':form()}
      ${mode==='own'?'<div id="hk-results"></div>':`
      <div class="hk-filter-bar">${queryBar(mix)}
      <details id="hk-filters" data-mode="${mode}" ${filtersOpen?'open':''}>
        <summary><span id="hk-filter-label">${t('Фильтры','Filters')}</span></summary>
        <div class="hk-filter-body">
        <div class="hk-tools hk-filter-selects">
      ${mix?'':`
      ${select('brand',t('Марка','Brand'),[option('',t('Все марки','All brands'),brand),...brands.map(b=>option(b,b,brand))])}`}
      ${mix?'':select('source',t('Источник','Source'),[['',t('Все источники','All sources')],['market','Alibaba Market'],['maker',t('Название у производителя','Manufacturer name match')],['base','MixLab']].map(([k,v])=>option(k,v,source)))}
      ${select('profile',t('Профиль вкуса','Taste profile'),[option('',t('Все профили','All profiles'),profile),...Object.keys(profiles).map(k=>option(k,profileName(k),profile))])}
      ${select('level',t('Крепость табака','Tobacco strength'),[0,1,2,3,-1].map(n=>option(n,n===-1?strengthLabel(0):strength(n),level)))}
      ${mix?'':select('order',t('Сортировка','Sort'),[['name',t('По названию','By name')],['taste',t('По вкусу','By flavor')],['strength',t('По крепости','By strength')],...Object.keys(profiles).map(k=>[k,t('Сначала · ','First · ')+profileName(k)])].map(([v,l])=>option(v,l,order)))}
      ${mode==='mix'?select('recipe',t('Подборка миксов','Blend collection'),[
        ['',t('Все миксы','All blends')],['recommended',t('Рекомендуемые','Recommended')],
        ['public',t('Миксы пользователей','User blends')],['publishedOnly',t('С первоисточником','With original source')],
        ['shelf',t('Подбор по нотам','Flavor match')],['community',t('Миксы MustHave','MustHave blends')],
        ['venue',t('От мастеров и кальянных','From masters and lounges')],['classic',t('Классика','Classics')]
      ].map(([id,label])=>option(id,label,recipeFilter))):''}
      ${mix?select('parts',t('Число компонентов','Number of ingredients'),[
        option(0,t('Любой состав','Any size'),partCount),
        ...[2,3,4].map(n=>option(n,n+t(' компонента',' ingredients'),partCount))
      ]):''}
      ${mix?select('scope',t('Доступность и история','Availability and history'),[
        ['',t('Все доступные варианты','All options')],['one',t('Не хватает не более одного','At most one missing')],
        ['replace',t('Возможны замены','Possible swaps')],['history',t('История','History')],['hidden',t('Скрытые','Hidden')],['rated',t('Мои оценки','My ratings')]
      ].map(([k,v])=>option(k,v,scope)))+select('sortMix',t('Сортировать','Sort'),[
        ['',t('По наличию','Availability')],['personal',t('Для меня','For me')],['stars',t('Мои любимые','My top rated')],
        ['popular',t('По голосам сообщества','Community votes')],['random',t('Вперемешку','Random')]
      ].map(([k,v])=>option(k,v,sortMix)))+button('shuffle',t('Удиви меня','Surprise me')):''}
      </div>
      <details class="hk-filter-notes hk-add"><summary>${t('Группы и ноты','Groups and notes')}</summary>
      <fieldset class="hk-groups"><legend>${t('Группы вкусов','Flavor groups')}</legend>
        <div class="hk-row">
        ${button('group',t('Все','All'),!selectedGroups.size)}
        ${Object.keys(flavorGroups).map(id=>button('group',groupName(id),selectedGroups.has(id),id)).join('')}
        </div>
      </fieldset>
      <p>${mix?t('До четырёх нот','Up to four notes'):t('Ноты','Notes')}</p>
      <div class="hk-row">${Object.keys(flavors).filter(k=>!mix||k!=='other').map(k=>button('taste',taste(k),wanted.includes(k),k)).join('')}</div>
      </details>
      ${mix?`<details class="hk-filter-exclude hk-add"><summary>${t('Исключения','Exclusions')}</summary>${exclusionControls()}</details>`+preferences():''}
      ${button('closeFilters',t('Показать результаты','Show results'))}
      </div></details></div>
      <div id="hk-results"></div>`}`);
    for(const section of root.querySelectorAll('#hk-filters details')){
      if(openGroups.has(section.className))section.open=true;
    }
    results(pageSize);
  };
  function queryBar(mix){
    return `<input type="search" id="hk-query"
      aria-label="${mix?t('Поиск миксов','Search blends'):t('Поиск табаков','Search tobaccos')}"
      value="${esc(query)}" placeholder="${mix?t('Поиск миксов','Search blends'):t('Марка, линейка, вкус…','Brand, line, flavor…')}">
      ${mix?button('onlyShelf',t('Всё есть на полке','All ingredients on my shelf'),onlyShelf):''}
      ${button('reset',t('Сбросить','Reset'))}`;
  }
  function card(x){
    const onShelf=stock.has(x.id);
    const photo=x.photo&&x.packs?`<img loading="lazy" decoding="async" referrerpolicy="no-referrer" width="96" height="96" alt="${esc(x.name)}" src="https://alibaba-market.ru${esc(x.photo)}">`:'';
    const notes=lang==='ru'&&x.notes?.length?x.notes:x.tags.map(taste);
    const sizes=[...new Set((x.packs||[]).map(p=>p[1]).filter(Boolean))].join(' / ');
    const rating=x.strengthSource?`<div class="hk-source"><a href="${esc(x.strengthSource.url)}" target="_blank" rel="noopener noreferrer">${t(...x.strengthSource.label)}</a></div>`:'';
    const maker=x.maker?`<a href="https://musthave.ru${esc(x.maker)}" target="_blank" rel="noopener noreferrer">${t('Название в каталоге MustHave','Name listed by MustHave')}</a>`:'';
    return `<article>${photo}<div class="hk-meta">${esc([x.brand,x.series].filter(Boolean).join(' · '))}</div>
      <h3>${esc(x.name)}</h3><div class="hk-profiles">${profileKeys(x).map(k=>`<span>${profileName(k)}</span>`).join('')}</div><p>${esc(notes.join(' · '))}</p><small>${strengthLabel(x.strength)}${x.strength?' · '+'●'.repeat(x.strength)+'○'.repeat(3-x.strength):''}</small>
      ${passport(x)}${onShelf?`<label>${t('Остаток, г','Remaining, g')} <input type="number" min="0" max="100000" step="0.1" data-grams="${esc(x.id)}" placeholder="—" value="${esc(String(grams.get(x.id)??''))}"></label>`:''}
      ${rating}${!x.packs?maker:''}${x.packs?`<div class="hk-source">Alibaba Market${sizes?' · '+esc(sizes):''} ${maker}</div>`:''}
      <div class="hk-row">${button('stock',onShelf?t('✓ На полке','✓ On shelf'):t('+ На полку','+ Add to shelf'),onShelf,x.id)}
      ${button('fav',favorites.has(x.id)?'♥':'♡',favorites.has(x.id),x.id)}
      ${x.id.startsWith('local:')?button('delete',t('Удалить','Delete'),false,x.id):''}</div></article>`;
  }
  // The 4×4 atlases contain shared illustrations for the catalog's flavor notes.
  const namedFlavors={
    prosecco:['Просекко','Prosecco',/prosecco|просекко/],
    peony:['Пион','Peony',/peon|пион/],
    strawberry:['Клубника','Strawberry',/strawberr|клубник|земляник/],
    blueberry:['Черника или голубика','Blueberry',/blueberr|черник|голубик/],
    raspberry:['Малина','Raspberry',/raspberr|razzberr|малин/],
    blackberry:['Ежевика','Blackberry',/blackberr|ежевик/],
    currant:['Чёрная смородина','Blackcurrant',/black\s*currant|черная смородина/],
    cranberry:['Клюква','Cranberry',/cranberr|клюкв/],
    grapefruit:['Грейпфрут','Grapefruit',/grapefruit|грейпфрут/],
    orange:['Апельсин или мандарин','Orange or mandarin',/\borange\b|tangelo|mandarin|апельсин|мандарин/],
    vanillaIceCream:['Ванильное мороженое','Vanilla ice cream',/vanilla ice cream|ванильн\S* морожен/],
    cheesecake:['Чизкейк','Cheesecake',/cheesecake|чизкейк/],
    guava:['Гуава','Guava',/\bguava\b|гуав/],
    feijoa:['Фейхоа','Feijoa',/feijoa|фейхоа/],
    pomegranate:['Гранат','Pomegranate',/pomegranate|\bgranat\b|(?:^|\s)гранат(?:$|[а-я\s,·])/],
    caramel:['Карамель','Caramel',/caramel|карамел/]
  };
  const moreNamedFlavors={
    lemon:['Лимон','Lemon',/лимон(?!ад)|\blemon\b/],
    lime:['Лайм','Lime',/лайм|\blime\b/],
    rice:['Рисовая каша','Rice pudding',/рисов.{0,4} каш|milky rice|rice pudding/],
    cucumber:['Огурец','Cucumber',/огур|cucunade|cucumber/],
    cinnamon:['Корица','Cinnamon',/кориц|cinnamon/],
    cinnamonRoll:['Булочка с корицей','Cinnamon roll',/булочка с кориц|cinnabon|cinnamon roll/],
    cookie:['Печенье','Cookie',/печень[ея]|cookie/],
    cola:['Кола','Cola',/кол[ауы](?:$|[\s,])|\bcola\b/],
    pistachio:['Фисташка','Pistachio',/фисташ|pistachio/],
    quince:['Айва','Quince',/айв|quince/],
    lychee:['Личи','Lychee',/личи|lychee/],
    passionFruit:['Маракуйя','Passion fruit',/мараку|passion[ -]?(fruit|plum)/],
    honey:['Мёд','Honey',/медов|(?:^|\s)мед(?:$|[\s,])|honey/],
    seaBuckthorn:['Облепиха','Sea buckthorn',/облепих|sea buckthorn/],
    gooseberry:['Крыжовник','Gooseberry',/крыжовник|gooseberr/],
    champagne:['Шампанское','Champagne',/шампан|champagne/]
  };
  const signatureFlavors={
    frosty:['Холодок','Cooling ice',/охлаждающ|\bfrosty\b/],
    pineappleRings:['Ананасовые колечки','Pineapple rings',/ананасов.{0,4} колеч|pineapple rings/],
    coconutShake:['Кокосовый шейк','Coconut shake',/кокосов.{0,4} шейк|coconut shake/],
    kiwiSmoothie:['Киви-смузи','Kiwi smoothie',/киви[ -]смузи|kiwi smoothie/],
    pinkman:['Цитрусы и ягоды','Citrus and berries',/пинкман|pinkman/],
    barberryCandy:['Барбарисовые конфеты','Barberry candy',/барбарисов.{0,4} конфет|barberry candy/],
    mangoSling:['Манго-слинг','Mango sling',/манго[ -]слинг|mango sling/],
    tropicalJuice:['Тропический сок','Tropical juice',/тропическ.{0,4} сок|tropical juice/],
    appleCandy:['Яблочные леденцы','Apple candy',/яблочн.{0,4} леден|apple candy/],
    berryCandy:['Ягодные леденцы','Berry candy',/ягодн.{0,4} леден|berry candy/],
    tarragon:['Эстрагон','Tarragon',/эстрагон|estragon|tarragon/],
    forestHerbs:['Лесные травы и хвоя','Forest herbs and pine',/лесные травы и хвоя/],
    strawberryLychee:['Земляника и личи','Strawberry and lychee',/земляника и личи|strawberry[ -]lychee/],
    chocoMint:['Шоколад и мята','Chocolate and mint',/шоколад и мята|choco(?:late)? mint/],
    moroccanTea:['Марокканский чай','Moroccan tea',/марокканск.{0,4} чай|moroccan tea/],
    caribbeanRum:['Карибский ром','Caribbean rum',/карибск.{0,4} ром|caribbean rum/]
  };
  const flavorAtlases=[
    ['apple','grape','peach','melon','watermelon','mango','pineapple','cherry','berry','citrus','mint','ice','pear','banana','kiwi','plum'],
    ['coconut','coffee','pine','candy','pastry','chocolate','cocktail','soda','leaf','herb','floral','tropical','cream','spice','tea','nut'],
    Object.keys(namedFlavors),Object.keys(moreNamedFlavors),Object.keys(signatureFlavors)
  ];
  // Prefer the whole pastry when both the pastry and its spice match.
  const namedNotes={...signatureFlavors,cinnamonRoll:moreNamedFlavors.cinnamonRoll,...namedFlavors,...moreNamedFlavors};
  const portraitIds=new Set([
    'bekethelltbc-2026', 'cali-cruisin', 'chill-potion', 'classic-grape-mint', 'classic-lemon-mint',
    'dont-be-chai', 'double-apple-mint', 'green-detox', 'holly-berry', 'jam-boozy', 'just-cozy',
    'malibu-bliss', 'mh-1004', 'mh-1030', 'mh-1151', 'mh-1317', 'mh-1457', 'mh-270', 'mh-30',
    'mh-321', 'mh-502', 'mh-51', 'mh-519', 'mh-7', 'mh-82', 'mh-85', 'mh-895', 'mh-9', 'mh-931',
    'mh-972', 'mh-99', 'nimbus-nights', 'oh-she-nice', 'pina-colada', 'secret-oasis',
    'seoul-night-breeze', 'shishafame-2026', 'sour-gum', 'spiced-punch', 'tropic-hot'
  ]);
  const flavorTiles=new Map(flavorAtlases.flatMap((atlas,group)=>
    atlas.map((note,index)=>[note,{group:group+1,x:(index%4)*100/3,y:Math.floor(index/4)*100/3}])
  ));
  const flavorAliases={
    menthol:'ice',tart:'citrus',bitter:'coffee',fruit:'pear',perfume:'floral',dessert:'pastry',drink:'soda'
  };
  function blendArt(components,recipe){
    if(recipe && portraitIds.has(recipe.id)){
      const description=t('Иллюстрация состава','Ingredient illustration')+' · '+recipe.parts.map(part=>part.name).join(' + ');
      return `<div class="hk-blend-art hk-portrait"><img src="assets/hookah-mixes/${recipe.id}.webp" loading="lazy" decoding="async" alt="${esc(description)}"><template>${blendArt(components)}</template></div>`;
    }
    const used=new Set();
    const notes=components.map(({name='',tags})=>{
      const exact=Object.keys(namedNotes).filter(key=>namedNotes[key][2].test(norm(name)));
      const specific=tags.filter(tag=>flavorTiles.has(tag));
      const choices=[...exact,...specific,...tags.filter(tag=>Object.hasOwn(flavorAliases,tag))];
      const note=choices.find(tag=>!used.has(flavorAliases[tag]||tag))||choices[0]||'other';
      used.add(flavorAliases[note]||note);
      return note;
    });
    const label=t('Иллюстрация вкусов','Flavor illustration')+' · '+notes.map(note=>namedNotes[note]?t(...namedNotes[note].slice(0,2)):taste(note)).join(' + ');
    return `<div class="hk-blend-art" role="img" aria-label="${esc(label)}" data-flavors="${notes.join(' ')}">
      ${notes.map(note=>{
        const tile=flavorTiles.get(flavorAliases[note]||note);
        return tile?`<span aria-hidden="true" class="hk-flavor-tile hk-atlas-${tile.group}"
          style="--hk-x:${tile.x}%;--hk-y:${tile.y}%"></span>`:
          '<span aria-hidden="true" class="hk-flavor-tile hk-flavor-unknown"></span>';
      }).join('')}
    </div>`;
  }
  function recommendedCards(pool,collection){
    const inventory=new Map(all().map(item=>[item.id,item]));
    const shelf=pool.filter(x=>owned(x.id));
    const eligible=new Set(pool.map(item=>item.id));
    return collection.flatMap(recipe=>{
      if(author&&recipe.post?.author!==author)return [];
      const id='recipe:'+recipe.id;
      if(mode==='likedMix'&&!liked.has(id))return [];
      const community=recipe.category==='community';
      if(recipeFilter==='publishedOnly'&&!recipe.url)return [];
      if(recipeFilter==='recommended'&&(community||recipe.post))return [];
      if(recipeFilter&&!['recommended','publishedOnly'].includes(recipeFilter)&&recipeFilter!==recipe.category)return [];
      const pair=recipe.parts.map(part=>{
        const item=inventory.get(part.id);
        return item?{...item,notes:[...(item.notes||[]),part.name],tags:[...new Set([...item.tags,...part.tags])]}:part;
      });
      if(pair.some(item=>item.id?!eligible.has(item.id):level!==0&&level!==-1))return [];
      const tags=pair.flatMap(item=>item.tags);
      const title=t(recipe.ru,recipe.en);
      if(!wanted.every(k=>tags.includes(k))||!mixMatches(tags,pair,title+' '+recipe.credit))return [];
      const count=pair.filter(item=>owned(item.id)).length;
      const availability=count===pair.length?t('Всё есть','Ready'):count===0?t('Нет на полке','Not on shelf'):
        t('На полке ','On shelf ')+count+'/'+pair.length;
      const category=recipe.post?t('Микс пользователя','User blend'):recipe.category==='shelf'?t('Подбор по нотам','Flavor match'):community?t('Микс сообщества','Community blend'):
        recipe.category==='classic'?t('Классика','Classic'):t('Рекомендуемый','Recommended');
      const sourceLink=recipe.post?button('author',t('Профиль автора','Author profile'),false,recipe.post.author):recipe.url?`<a href="${esc(recipe.url)}" target="_blank" rel="noopener noreferrer">${t('Рецепт в источнике','Source recipe')}</a>`:
        `<span>${t('Пропорции MixLab','MixLab proportions')}</span>`;
      const shares=recipe.parts.map((p,i)=>recipe.total===100?p.share:i===0?34:33);
      const meta=plan(pair,shares,title,id);
      meta.thirds=recipe.total===3;
      const canSubstitute=count<pair.length&&shelf.length>=pair.length;
      if(scope==='replace'&&!canSubstitute)return [];
      if(canSubstitute){
        const used=new Set(pair.filter(x=>owned(x.id)).map(x=>x.id));
        const alternatives=pair.map((x,i)=>{
          if(owned(x.id))return x;
          const found=shelf.find(p=>!used.has(p.id)&&p.tags.includes(x.tags[0]));
          if(found)used.add(found.id);
          return found;
        });
        if(alternatives.every(Boolean)&&mixMatches([],alternatives,title)){
          meta.alternative=alternatives.map((x,i)=>[x.id,shares[i]]);
          meta.swaps=alternatives.map((x,i)=>x.id===pair[i].id?'':pair[i].name+' → '+product(x)).filter(Boolean);
        }
      }
      if(scope==='replace'&&!meta.alternative)return [];
      return [{meta,post:recipe.post,size:pair.length,count:count===pair.length?2:count?1:0,render:()=>`<article data-recipe="${esc(recipe.id)}">
        ${blendArt(recipe.parts.map((part,i)=>({name:part.name+' '+pair[i].name,tags:[...part.tags,...pair[i].tags]})),recipe)}
        <div class="hk-meta">${availability} · ${category}</div>
        <h3>${esc(title)}</h3>${mixFlavorBadges(tags,pair)}<div class="hk-source">${esc(recipe.credit)} ${sourceLink}</div>
        ${recipe.parts.map((part,i)=>`<p><b>${recipe.total===100?part.share+'%':part.share+'/'+recipe.total}</b> · ${esc(part.name)}
          ${owned(pair[i].id)?' ✓':''}</p>`).join('')}
        ${mixButton('likeOwn',id,liked.has(id))}${details(meta,recipe.post)}</article>`}];
    });
  }
  // Reuse the exact products and proportions when reopening a saved suggestion.
  function shelfBlends(pool){
    if(required&&!owned(required))return [];
    if((partCount===2&&!['history','hidden','rated'].includes(scope))||(recipeFilter&&!['recommended','shelf'].includes(recipeFilter)))return [];
    const shelf=pool.filter(x=>owned(x.id));
    const inventory=new Map(pool.map(x=>[x.id,x]));
    const result=[],seen=new Set();
    if(mode==='mix'&&!recipeFilter){
      for(const recipe of [...recommendations,...musthaveMixes]){
        if(recipe.parts.every(p=>p.id&&owned(p.id)))seen.add(JSON.stringify(recipe.parts.map(p=>p.id).sort()));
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
    if(['history','hidden','rated'].includes(scope)){
      for(const entry of [...historyLog,...feedback.values()])if(validParts(entry.parts))add(entry.parts);
    }
    if(mode==='likedMix'){
      for(const id of liked)if(typeof id==='string'&&id.startsWith('recipe:shelf:')){
        try{add(JSON.parse(id.slice('recipe:shelf:'.length)))}catch{continue}
      }
      return result;
    }
    if(shelf.length<3)return result;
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
    for(const group of byNote.values())group.sort((a,b)=>Number(b.id===required)-Number(a.id===required)||(scores.get(b)||0)-(scores.get(a)||0));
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
      if(notes.length<3)continue;
      suggest(notes,recipe.parts.map(p=>p.share));
    }
    return result;
  }
  function mixes(pool){
    if(partCount>2||wanted.length>2)return [];
    const shelf=pool.filter(x=>owned(x.id)&&!x.tags.includes('other'));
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
    const terms=tokens();
    if(required||terms.length){
      const scores=new Map(shelf.map(x=>[x,(x.id===required?100:0)+terms.filter(k=>productTerms(x).includes(k)).length]));
      shelf.sort((a,b)=>scores.get(b)-scores.get(a));
    }
    const byTag=indexByNote(shelf);
    if(mode==='mix'){
      const search=tokens();
      const ranked=pool.map(item=>{
        const label=search.length?productTerms(item):'';
        return {item,score:(item.id===required?100:0)+search.filter(token=>label.includes(token)).length};
      }).sort((a,b)=>b.score-a.score||Number(owned(b.item.id))-Number(owned(a.item.id)));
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
      const shownCount=displayed.filter(x=>x&&owned(x.id)).length;
      const status=[t('Нет на полке','Not on shelf'),t('Не хватает одного','Missing one'),t('Всё есть','Ready')][shownCount];
      const meta=plan(displayed,[b.percent,100-b.percent],title,'preset:'+id);
      return {meta,size:2,preset:!!preset,count:shownCount,render:()=>{
        const parts=displayed.map((x,i)=>{
          const tag=b.tags[i];
          const candidates=byTag.get(tag)||[];
          const alternatives=candidates.filter(candidate=>{
            if(candidate===x||candidate===displayed[1-i])return false;
            const revised=[...displayed];
            revised[i]=candidate;
            return mixMatches(b.tags,revised,title);
          });
          const name=x?esc(product(x))+' · '+strengthLabel(x.strength)+(owned(x.id)?'':' · '+t('Нет на полке','Not on shelf')):t('Нужен этот вкус','Missing this note');
          const replacement=alternatives.length?`<select class="filter" data-replace="${esc(id)}" data-slot="${i}" aria-label="${t('Заменить компонент','Replace component')} · ${taste(tag)}">
            ${option('',t('Заменить с полки','Replace from shelf'),'')}
            ${alternatives.map(item=>option(item.id,product(item),'')).join('')}
          </select>`:'';
          return `<div class="hk-component"><p><b>${i?100-b.percent:b.percent}% · ${taste(tag)}</b><br>${name}</p>${replacement}</div>`;
        }).join('');
        visiblePresets.set(id,{tags:b.tags,percent:b.percent,components:displayed.map(x=>x?.id||null)});
        return `<article>${blendArt(displayed.map((item,i)=>({name:item?.name,tags:[b.tags[i],...(item?.tags||[])]})))}<div class="hk-meta">${status} · ${preset?t('Готовый микс','Preset'):t('Автоподбор','Suggested')}</div>
        <h3>${title}</h3>${mixFlavorBadges(b.tags,displayed)}<div class="hk-ratio"><span style="width:${b.percent}%"></span></div>${parts}${mixButton('likePreset',id,likedPresets.has(id))}${details(meta)}</article>`;
      }};
    }).filter(Boolean);
  }
  function mixProducts(pool){
    return mode==='own'?[...pool].sort((a,b)=>Number(owned(b.id))-Number(owned(a.id))||
      product(a).localeCompare(product(b),lang)):pool.filter(x=>owned(x.id));
  }
  function manual(pool){
    const products=mixProducts(pool);
    if(products.length<2)return '';
    return `<details class="hk-add hk-manual" ${draft?'open':''}><summary>${t('Собрать свой микс','Build a blend')}</summary>
      <form id="hk-manual"><input name="mixName" maxlength="70" value="${esc(draft?.name||'')}" aria-label="${t('Название микса','Blend name')}" placeholder="${t('Название микса','Blend name')}">
      <div class="hk-mix-parts">${partFields(products,draft?.parts||[[products[0].id,50],[products[1].id,50]])}</div>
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
    if(handleAction(action,id))return;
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
      const meta=plan(pair,parts.map(p=>p[1]),name||pair.map(x=>x.name).join(' + '),id);
      meta.personal=true;
      if(mode!=='own'&&!inScope(meta))return [];
      return [`<article>${blendArt(pair)}<div class="hk-meta">${t('Мой микс','My blend')}</div>${name?`<h3>${esc(name)}</h3>`:''}${mixFlavorBadges([],pair)}
        ${pair.map((x,j)=>`<p><b>${parts[j][1]}%</b> · ${esc(product(x))} ${x.archived?t('(архив)','(archived)'):owned(x.id)?'✓':t('(нет на полке)','(missing)')}</p>`).join('')}
        ${mixButton('likeOwn',id,liked.has(id))} ${button('removeMix',t('Удалить микс','Remove blend'),false,String(i))}${details(meta)}</article>`];
    });
  }
  root.addEventListener('error',e=>{
    const image=e.target;
    if(image.tagName!=='IMG')return;
    const portrait=image.closest('.hk-portrait');
    const fallback=portrait?.querySelector('template');
    if(fallback)portrait.replaceWith(fallback.content);
    else image.remove();
  },true);
  function filteredPool(){
    const mixView=mode==='mix'||mode==='likedMix';
    return all().filter(x=>(!level||x.strength===(level===-1?0:level))&&
      (!mixView||(x.id!==blocked&&x.brand!==blockedBrand&&(!onlyShelf||owned(x.id))&&!excludesTaste(x.tags,x.notes,[product(x)]))));
  }
  function alternate(groups){
    const cards=[];
    for(let i=0;i<Math.max(...groups.map(group=>group.length));i++){
      for(const group of groups)if(group[i])cards.push(group[i]);
    }
    return cards;
  }
  const historyIndex=m=>historyLog.findIndex(x=>x.signature===m.signature);
  function inScope(m){
    if(scope==='replace'&&!m.alternative)return false;
    if(scope==='hidden')return !!m.user.hidden;
    if(scope==='history')return historyIndex(m)>=0;
    if(scope==='rated')return !!m.user.stars;
    return !m.user.hidden;
  }
  function shuffleCards(cards){
    let seed=roll||0.67;
    for(let i=cards.length-1;i>0;i--){
      seed=(seed*16807)%1;
      const j=Math.floor(seed*(i+1));
      [cards[i],cards[j]]=[cards[j],cards[i]];
    }
  }
  function results(pageSize=48){
    updateFilterSummary();
    visibleCards.clear();preferred.clear();limit=pageSize;
    for(const value of feedback.values())if(value.stars>=4&&validParts(value.parts)){
      for(const [id] of value.parts)for(const k of catalog.get(id)?.tags||[])preferred.set(k,value.stars-3);
    }
    const mixView=mode==='mix'||mode==='likedMix';
    const pool=filteredPool();
    if(mode==='own'){
      root.querySelector('#hk-results').innerHTML=comparePanel()+manual(pool)+`<div class="hk-grid">${savedCards(pool).join('')}</div>`;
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
      recipes.push(...recommendedCards(pool,posts));
      recipes.push(...recommendedCards(pool,shelfBlends(pool)));
      const community=recommendedCards(pool,musthaveMixes);
      const generated=recipeFilter?[]:mixes(pool);
      const pairs=alternate([generated.filter(x=>x.preset),generated.filter(x=>!x.preset)]);
      recipes.push(...alternate([community,pairs]));
      // Keep availability first, then alternate sizes within each group.
      const sizes=wanted.length===2?[2,3,4]:[3,4,2];
      const ranked=[2,1,0].flatMap(count=>alternate(
        sizes.map(size=>recipes.filter(x=>x.count===count&&x.size===size))
      ));
      const personal=recipeFilter?[]:savedCards(pool);
      const seen=new Set(visibleCards.keys());
      const unique=ranked.filter(({meta})=>{
        if(!inScope(meta)||(seen.has(meta.signature)&&recipeFilter!=='public'))return false;
        seen.add(meta.signature);return true;
      });
      if(scope==='history')unique.sort((a,b)=>historyIndex(a.meta)-historyIndex(b.meta));
      else if(sortMix==='popular')unique.sort((a,b)=>(b.post?.score||0)-(a.post?.score||0)||(b.post?.votes||0)-(a.post?.votes||0));
      else if(sortMix==='random')shuffleCards(unique);
      else if(sortMix==='stars')unique.sort((a,b)=>(b.meta.user.stars||0)-(a.meta.user.stars||0));
      else if(sortMix==='personal'||Object.keys(target).length)unique.sort((a,b)=>b.meta.points-a.meta.points);
      matchesToShow=[...personal.map(html=>()=>html),...unique.map(card=>card.render)];
    }
    const cards=matchesToShow.slice(0,limit).map(x=>mixView?x():card(x));
    const total=matchesToShow.length;
    const empty=recipeFilter==='public'&&!posts.length?t('Здесь появятся опубликованные миксы.','Published blends will appear here.'):onlyShelf?t('Нет подходящих миксов с полки. Измени фильтры или добавь табак.','No matching blends on your shelf. Change filters or add tobacco.'):t('Пока пусто. Измени фильтры или добавь табак.','Nothing here yet. Change filters or add tobacco.');
    const hint=mode==='mix'&&!visibleCount(stock)&&!useFriends&&recipeFilter!=='public'?t('Добавь табаки на полку, чтобы увидеть доступные сочетания.','Add tobaccos to your shelf to find available combinations.'):'';
    const authorPosts=author?posts.filter(p=>p.post.author===author):[];
    const bio=authorPosts.length?`<fieldset><legend>${esc(authorPosts[0].credit)} · #${esc(author.slice(0,8))}</legend>
      ${t('Миксов в ленте','Blends in feed')} · ${authorPosts.length} · ${t('Голосов','Votes')} · ${authorPosts.reduce((n,r)=>n+Number(r.post.votes),0)}
      ${button('backFeed',t('Все авторы','All authors'))}</fieldset>`:'';
    root.querySelector('#hk-results').innerHTML=`${bio}${mixView?comparePanel():''}${mode==='mix'?manual(pool):''}<p role="status">${hint} ${cards.length?t('Найдено','Results')+' · '+total:empty}</p><div class="hk-grid">${cards.join('')}</div>${total>cards.length?button('more',t('Показать ещё','Show more')):''}`;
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
    if(extraChange(el))return;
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
    else if(el.id==='hk-recipe'){
      author='';recipeFilter=el.value;
      if(recipeFilter==='public'&&cloud.available){cloud.posts('feed',null,refreshPosts);return}
    }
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
    if(handleAction(action,id))return;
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
    if(action==='closeFilters'){
      const filters=root.querySelector('#hk-filters');
      filters.open=false;
      filters.querySelector('summary').focus();
      filters.scrollIntoView({block:'nearest'});
      return;
    }
    if(action==='more'){results(limit+48);return}
    if(action==='onlyShelf'){
      onlyShelf=!onlyShelf;
      if(onlyShelf&&['one','replace'].includes(scope)){scope='';root.querySelector('#hk-scope').value=''}
      btn.setAttribute('aria-pressed',String(onlyShelf));
      results();
      return;
    }
    if(action==='accept'){
      accepted=true;
      if(pendingLink){const link=pendingLink;pendingLink='';importLink(link);return}
    }
    if(action==='findShelf'){reset();mode='mix';onlyShelf=true}
    if(action==='mode'){
      mode=id;reset();
      if(mode==='likedMix'&&cloud.available&&[...liked].some(x=>typeof x==='string'&&x.startsWith('recipe:post-'))){
        cloud.posts('feed',null,rows=>{if(mode==='likedMix'){setPosts(rows);renderHookah()}});
      }
    }
    if(action==='reset')reset();
    if(action==='taste'){
      wanted=wanted.includes(id)?wanted.filter(k=>k!==id):wanted.concat(id);
      if(mode==='mix'||mode==='likedMix')wanted=wanted.slice(-4);
    }
    if(action==='stock'||action==='fav'){
      const set=action==='stock'?stock:favorites;
      if(action==='stock')grams.delete(id);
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
    (action==='reset'?root.querySelector('#hk-query'):next)?.focus({preventScroll:true});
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
  let pendingLink=location.hash.startsWith('#hookah!')?location.hash:'';
  if(pendingLink)history.replaceState(null,'','#hookah');
  window.hookahSession();
})();
