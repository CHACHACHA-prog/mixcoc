// Independent screen navigation; recipe modal preserves the underlying screen.
let activeScreen='catalog';
const screenIds=['catalog','bar','builder','party','creations','hookah','admin'];
// Old #bar bookmarks still open the combined screen.
let builderFlavors=new Set();
let builderSort='match';
let verifiedOnly=false;
function switchView(name,updateHash=true){
 if(name==='bar')name='builder';
 if(!screenIds.includes(name)||(name==='admin'&&!window.mixlabAdminAllowed))name='catalog';
 const changed=activeScreen!==name;
 activeScreen=name;
 document.querySelector('.hero').hidden=name!=='catalog';
 for(const id of screenIds){const el=document.getElementById(id);if(el)el.hidden=id!==name&&!(name==='builder'&&id==='bar')}
 for(const link of document.querySelectorAll('nav a[href^="#"]')){const on=link.getAttribute('href')==='#'+name;link.classList.toggle('nav-active',on);if(on)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current')}
 if(updateHash&&location.hash!=='#'+name)history.pushState(null,'','#'+name);
 if(name==='hookah')renderHookah();
 if(name==='party')renderParty();
 if(name==='builder'&&catalogOnline)renderBuilder();
 if(name==='admin'){window.renderAdmin?.();window.renderModeration?.()}
 if(name==='creations'){window.loadCreations?.();renderHistory();}
 queueMicrotask(watchPhotos);
 if(changed||updateHash)window.scrollTo({top:0,behavior:'instant'});
}
function scrollBehavior(){return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}
function goToTop(){window.scrollTo({top:0,behavior:scrollBehavior()})}
function jumpToSection(id){if(activeScreen!=='builder')switchView('builder');document.getElementById(id)?.scrollIntoView({block:'start',behavior:scrollBehavior()})}
function builderTasteMatches(d){if(builderShots&&!isShot(d))return false;const tags=tastes(d);return [...builderFlavors].every(x=>tags.has(x))}
function builderFilter(v){if(v==='all')builderFlavors.clear();else if(builderFlavors.has(v))builderFlavors.delete(v);else builderFlavors.add(v);limits.matches=12;limits.shopping=24;renderBuilderFilters();renderBuilder()}
function builderPair(a,b){const remove=builderFlavors.has(a)&&builderFlavors.has(b);for(const v of [a,b])remove?builderFlavors.delete(v):builderFlavors.add(v);limits.matches=12;limits.shopping=24;renderBuilderFilters();renderBuilder()}
function sortBuilder(v){builderSort=v;limits.matches=12;limits.shopping=24;renderBuilder()}
function builderOrder(a,b){const name=(lang==='ru'?a.ru:a.name).localeCompare(lang==='ru'?b.ru:b.name,lang);if(builderSort==='az')return name;if(builderSort.startsWith('taste:')){const tag=builderSort.slice(6);return tastePriority(b,tag)-tastePriority(a,tag)||missingFor(a).length-missingFor(b).length||name}return missingFor(a).length-missingFor(b).length||recipeNeeds(b).length-recipeNeeds(a).length||name}
function renderBuilderFilters(){
 discoveryText();
 document.getElementById('creationsNav').textContent=partyText('Мои рецепты','My recipes');document.getElementById('recTitle').textContent=partyText('Рекомендации для тебя','Recommendations for you');document.getElementById('historyTitle').textContent=partyText('История приготовления','Preparation history');
 const ix=lang==='ru'?0:1,el=document.getElementById('builderFilters'),select=document.getElementById('builderSort');
 document.getElementById('combinedNav').textContent=window.matchMedia?.('(max-width: 740px)').matches?partyText('Мой бар','My bar'):partyText('Мой бар и конструктор','My bar & mixer');
 document.getElementById('toResults').textContent=partyText('К результатам ↓','See results ↓');
 document.getElementById('toIngredients').textContent=partyText('К ингредиентам ↑','Edit ingredients ↑');
 const top=document.getElementById('backToTop');top.setAttribute('aria-label',partyText('Вернуться наверх','Back to top'));top.title=partyText('Наверх','Top');
 document.getElementById('backToTopText').textContent=partyText('Наверх','Top');
 document.getElementById('builderTasteTitle').textContent=partyText('Какие вкусы ищем?','Choose flavors');
 el.innerHTML='<button class="chip '+(!builderFlavors.size?'active':'')+'" onclick="builderFilter(\'all\')" aria-pressed="'+!builderFlavors.size+'">'+partyText('Все вкусы','All tastes')+'</button>'+
 [['sour','sweet','Кисло-сладкий','Sweet & sour'],['bitter','sweet','Горько-сладкий','Bittersweet']].map(([a,b,ru,en])=>{const on=builderFlavors.has(a)&&builderFlavors.has(b);return '<button class="chip '+(on?'active':'')+'" aria-pressed="'+on+'" onclick="builderPair(\''+a+'\',\''+b+'\')">'+partyText(ru,en)+'</button>'}).join('')+
 Object.entries(flavorLabels).map(([k,label])=>'<button class="chip '+(builderFlavors.has(k)?'active':'')+'" aria-pressed="'+builderFlavors.has(k)+'" onclick="builderFilter(\''+k+'\')">'+esc(label[ix])+'</button>').join('');
 select.innerHTML='<option value="match">'+partyText('По наличию ингредиентов','By ingredient availability')+'</option><option value="az">'+partyText('По названию','By name')+'</option>'+Object.entries(flavorLabels).map(([k,label])=>'<option value="taste:'+k+'">'+partyText('Сначала: ','First: ')+esc(label[ix])+'</option>').join('');
 select.value=builderSort;document.getElementById('builderSortLabel').textContent=partyText('Сортировка','Sort');
 document.getElementById('verifiedOnly').textContent=partyText('Только сверенные с источником','Source-verified only');document.getElementById('verifiedOnly').setAttribute('aria-pressed',String(verifiedOnly));document.getElementById('verifiedOnly').classList.toggle('active',verifiedOnly);
}
function toggleVerified(){verifiedOnly=!verifiedOnly;if(verifiedOnly){communityOnly=shotMode=false}renderBuilderFilters();renderDrinks()}
function qualityLabel(d){if(d.custom)return d.customStatus==='approved'?partyText('Рецепт сообщества','Community recipe'):partyText('Мой рецепт','My recipe');return d.verified==='verified'?partyText('Сверен с источником','Source verified'):d.verified==='reviewed'?partyText('Редакционно проверен','Editorially reviewed'):partyText('Требует сверки','Needs source check')}
function qualityBadge(d){return '<span class="quality '+(d.verified==='verified'?'quality-good':'')+'">'+esc(qualityLabel(d))+'</span>'}
function abvRange(parts,water=0){
 let minVolume=0,maxVolume=0,lo=0,hi=0,ignored=false,approxMeasure=false;
 for(const x of parts||[]){
  if(x.is_optional){ignored=true;continue}
  const a=x.ingredients?.abv_low,b=x.ingredients?.abv_high;
  if(a==null||b==null||!Number.isFinite(Number(a))||!Number.isFinite(Number(b)))return null;
  const q=quantity(x),factors={ml:[1,1],dash:[.5,1.2],drop:[.03,.07],barspoon:[4,6],tsp:[4,6]};
  if(!q||!factors[q.k]){if(Number(a)===0&&Number(b)===0&&q&&['pcs','leaf','slice','sprig','piece','pinch'].includes(q.k)){ignored=true;continue}return null}
  const [l,h]=factors[q.k];if(l!==h)approxMeasure=true;
  minVolume+=q.a*l;maxVolume+=q.a*h;lo+=q.a*l*Number(a)/100;hi+=q.a*h*Number(b)/100;
 }
 if(minVolume<=0)return null;
 return {lo:100*lo/(maxVolume+water),hi:Math.min(100,100*hi/(minVolume+water)),ignored,approxMeasure};
}
function abvMarkup(details){
 const base=abvRange(details?.parts);
 if(!base)return '<div class="abv-box"><strong>'+partyText('Расчёт крепости','ABV estimate')+'</strong><p class="muted">'+partyText('Недостаточно точных объёмов или данных о крепости ингредиентов.','Insufficient precise volumes or ingredient ABV data.')+'</p></div>';
 return '<div class="abv-box"><strong>'+partyText('Оценочная крепость, % об.','Estimated ABV, % vol.')+'</strong><div id="abvValue" class="abv-value">'+formatAbv(base)+'</div><label>'+partyText('Добавленная вода на порцию (мл)','Added water per serving (ml)')+' <input type="number" min="0" max="500" value="0" inputmode="decimal" oninput="updateAbv(this.value)"></label><p class="muted">'+partyText('По типичному диапазону крепости напитков, до таяния льда. Категории каталога по середине диапазона: лёгкий до 12%, средний от 12% до 30% (не включая 30%), крепкий от 30%. Не лабораторное измерение. Дэш, капли и ложки — приблизительный объём; необязательные ингредиенты и твёрдый декор не учтены.','Based on typical ingredient ABV before ice melt. Catalog groups use the midpoint: light below 12%, medium 12% to below 30%, strong ≥30%. Not a measured value; dashes, drops and spoons approximated; optional ingredients and solid garnish excluded.')+'</p></div>';
}
function formatAbv(x){return new Intl.NumberFormat(lang==='ru'?'ru-RU':'en-US',{maximumFractionDigits:1}).format(x.lo)+'–'+new Intl.NumberFormat(lang==='ru'?'ru-RU':'en-US',{maximumFractionDigits:1}).format(x.hi)+'%'}
function updateAbv(v){const water=Math.max(0,Math.min(500,Number(v)||0)),x=abvRange(detailCache.get(activeRecipe)?.parts,water);if(x)document.getElementById('abvValue').textContent=formatAbv(x)}
function localizedReviewNote(note){
  if(lang!=='en'||!note)return note;
  if(note==='2026-12-26 · GDD · Автоматическая сверка мер, техники и посуды. Состав требует ручной проверки.')
    return '2026-12-26 · GDD · Measures, method and glassware checked automatically. Ingredients still need manual review.';
  const matched='Автоматическая сверка с выгрузкой Global Drinks Database. Название, обязательные компоненты после сопоставления с категориями, количества и единицы совпали. Техника приготовления адаптирована.';
  const summary='Automated comparison with Global Drinks Database matched the name, required ingredient categories, amounts and units. The method was adapted.';
  if(note===matched)return summary;
  if(note===matched+' Необязательные добавки из источника опущены.')return summary+' Optional extras were omitted.';
  return note;
}
function reviewMarkup(d,details){const u=details?.review_url;return '<div class="quality-info">'+qualityBadge(d)+(details?.review_note?'<p class="muted">'+esc(localizedReviewNote(details.review_note))+'</p>':'')+(typeof u==='string'&&/^https:\/\//.test(u)?'<a href="'+esc(u)+'" target="_blank" rel="noopener">'+partyText('Ссылка для сверки','Comparison source')+'</a>':'')+'</div>'}

window.addEventListener('keydown',event=>{
 if(event.key!=='Escape')return;
 if(document.getElementById('accountModal').classList.contains('open'))window.closeAccount?.();
 else if(activeRecipe)closeModal();
});
window.matchMedia?.('(max-width: 740px)').addEventListener?.('change',renderBuilderFilters);

function updateTopButton(){
 document.getElementById('backToTop').hidden=(window.scrollY||0)<130;
}
window.addEventListener('scroll',updateTopButton,{passive:true});
updateTopButton();
