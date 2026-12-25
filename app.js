
let data=[],allIng=[],ruNames=Object.create(null),loading=false,loadFailed=false,progress='';
let lang=(()=>{try{return localStorage.getItem('mixlab_lang')==='en'?'en':'ru'}catch(_){return 'ru'}})();
let selected=(()=>{try{return new Set(JSON.parse(localStorage.getItem('mixlab_bar')||'[]'))}catch(_){return new Set()}})();
let shoppingSelected=(()=>{try{return new Set(JSON.parse(localStorage.getItem('mixlab_shopping')||'[]'))}catch(_){return new Set()}})();
let shoppingChecked=(()=>{try{return new Set(JSON.parse(localStorage.getItem('mixlab_shopping_checked')||'[]'))}catch(_){return new Set()}})();
let flavor='all',savedOnly=false;
let favorites=(()=>{try{return new Set(JSON.parse(localStorage.getItem('mixlab_favorites')||'[]'))}catch(_){return new Set()}})();
let shoppingListCollapsed=(()=>{try{return localStorage.getItem('mixlab_shopping_collapsed')==='1'}catch(_){return false}})();
let suggestionsCollapsed=(()=>{try{return localStorage.getItem('mixlab_suggestions_collapsed')==='1'}catch(_){return false}})();
const tr={ru:{catalog:'Каталог',mybar:'Мой бар',builder:'Конструктор',login:'Войти',eyebrow:'ТВОЯ ЛИЧНАЯ МИКСОЛОГИЯ',heroTitle:'Найди свой<br>идеальный микс.',heroText:'Исследуй коктейли по вкусу, собирай напитки из того, что уже есть дома, и узнавай, что стоит докупить.',heroTag:'МИКСОЛОГИЯ · ОТКРЫТИЯ · ТВОЙ БАР',start:'Собрать коктейль',discover:'ОТКРЫВАЙ НОВОЕ',catalogTitle:'Каталог коктейлей',catalogSub:'Поиск по названию, вкусу и ингредиентам',anyStrength:'Любая крепость',yourInventory:'ТВОЙ ИНВЕНТАРЬ',barTitle:'Мой домашний бар',barSub:'Выбери ингредиенты, которые есть у тебя',smartMix:'УМНЫЙ ПОДБОР',builderTitle:'Что можно смешать?',builderSub:'Рецепты ранжируются по совпадению с твоим баром',availableNow:'Можно приготовить сейчас',buyToUnlock:'Что докупить',buyDesc:'Выбери коктейль — увидишь точный список недостающих ингредиентов и рецепт.',shoppingListTitle:'Мой список покупок',buySuggestionsTitle:'Что ещё можно докупить',buySuggestionsDesc:'Все ингредиенты из каталога, отсортированные по числу коктейлей, в которых они используются.',addToList:'В список',alreadyInList:'Уже в списке',usedIn:'коктейлях',clearBar:'Очистить выбор',ingredientSearch:'Найти ингредиент…',readyCount:'Можно приготовить',needMore:'Не хватает ингредиентов',noSelected:'Сначала отметь ингредиенты, которые есть у тебя в баре.',noReady:'Пока нет коктейлей, которые можно приготовить полностью.',disclaimer:'Рецепты — справочная информация. Употребляйте ответственно.',accountNote:'Войди, чтобы синхронизировать свой бар.'},en:{catalog:'Recipes',mybar:'My Bar',builder:'Mixer',login:'Sign in',eyebrow:'YOUR PERSONAL MIXOLOGY',heroTitle:'Find your<br>perfect mix.',heroText:'Explore cocktails by flavor, mix with what you have, and discover what to add to your home bar.',heroTag:'MIXOLOGY · DISCOVERY · YOUR BAR',start:'Build a cocktail',discover:'DISCOVER SOMETHING NEW',catalogTitle:'Cocktail library',catalogSub:'Search by name, flavor and ingredients',anyStrength:'Any strength',yourInventory:'YOUR INVENTORY',barTitle:'My home bar',barSub:'Select the ingredients you have',smartMix:'SMART MIXER',builderTitle:'What can you mix?',builderSub:'Recipes ranked by how well they match your bar',availableNow:'You can make now',buyToUnlock:'Worth adding',buyDesc:'Choose a cocktail to see exactly what is missing and open its recipe.',shoppingListTitle:'My shopping list',buySuggestionsTitle:'What else can you buy?',buySuggestionsDesc:'All ingredients in the library, sorted by how many cocktails use them.',addToList:'Add to list',alreadyInList:'Added',usedIn:'cocktails',clearBar:'Clear selection',ingredientSearch:'Find an ingredient…',readyCount:'Ready to make',needMore:'Missing ingredients',noSelected:'First select the ingredients you already have.',noReady:'No complete matches yet.',disclaimer:'Recipes are informational. Please drink responsibly.',accountNote:'Sign in to sync your home bar.'}};
function esc(v){return String(v??'').replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[c]))}
function persistState(sync=true){try{localStorage.setItem('mixlab_favorites',JSON.stringify([...favorites]));localStorage.setItem('mixlab_bar',JSON.stringify([...selected]));localStorage.setItem('mixlab_shopping',JSON.stringify([...shoppingSelected]));localStorage.setItem('mixlab_shopping_checked',JSON.stringify([...shoppingChecked]));localStorage.setItem('mixlab_lang',lang);localStorage.setItem('mixlab_shopping_collapsed',shoppingListCollapsed?'1':'0');localStorage.setItem('mixlab_suggestions_collapsed',suggestionsCollapsed?'1':'0')}catch(_){};if(sync&&window.mixlabSync)window.mixlabSync()}
function renderFoldControls(){const a=document.getElementById('shoppingListBody'),ab=document.getElementById('toggleShoppingList'),b=document.getElementById('suggestionsBody'),bb=document.getElementById('toggleSuggestions');if(a&&ab){a.hidden=shoppingListCollapsed;ab.textContent=shoppingListCollapsed?(lang==='ru'?'Показать ▼':'Show ▼'):(lang==='ru'?'Скрыть ▲':'Hide ▲');ab.setAttribute('aria-expanded',String(!shoppingListCollapsed));ab.setAttribute('aria-controls','shoppingListBody')}if(b&&bb){b.hidden=suggestionsCollapsed;bb.textContent=suggestionsCollapsed?(lang==='ru'?'Показать ▼':'Show ▼'):(lang==='ru'?'Скрыть ▲':'Hide ▲');bb.setAttribute('aria-expanded',String(!suggestionsCollapsed));bb.setAttribute('aria-controls','suggestionsBody')}}
function toggleFold(which){if(which==='list')shoppingListCollapsed=!shoppingListCollapsed;else suggestionsCollapsed=!suggestionsCollapsed;persistState();renderFoldControls()}
function toggleIngredient(i){selected.has(i)?selected.delete(i):selected.add(i);persistState();renderBar();renderBuilder()}
function toggleShopping(i){shoppingChecked.has(i)?shoppingChecked.delete(i):shoppingChecked.add(i);persistState();renderShoppingList()}
function t(k){return tr[lang][k]||k}function ingName(i){return lang==='ru'?(ruNames[i]||i):i}




























const limits={drinks:24,matches:12,shopping:24};
let previousQuery='', previousBar='',catalogOnline=false;
function moreCards(key,count){
 if(count<=limits[key])return '';
 return `<button type="button" class="secondary" style="grid-column:1/-1" onclick="limits['${key}']+=24;${key==='drinks'?'renderDrinks':'renderBuilder'}()">${lang==='ru'?'Показать ещё':'Show more'} · ${limits[key]} / ${count}</button>`;
}
function summary(d){return lang==='en'?d.enDesc||d.ingredients.slice(0,3).join(' · '):d.desc}
function preparation(d){return lang==='en'?d.enMethod||d.method:d.method}
function clean(s){return String(s).toLowerCase().replaceAll('ё','е').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’']/g,'')}

function renderText(){
 tr.ru.buySuggestionsDesc='Сколько рецептов откроется, если купить один, два или три ингредиента. Показано до 30 вариантов.';
 tr.en.buySuggestionsDesc='New recipes unlocked by one, two or three purchases. Up to 30 suggestions.';
 document.querySelectorAll('[data-i]').forEach(e=>e.innerHTML=t(e.dataset.i));
 document.getElementById('lang').textContent=lang==='ru'?'EN':'RU';
 document.getElementById('search').placeholder=lang==='ru'?'Например: кислый, ром, Daiquiri…':'Try: sour, rum, Daiquiri…';
 const isRu=lang==='ru';
 const strength=document.getElementById('strength');
 [...strength.options].forEach((o,i)=>{o.textContent=isRu?['Любая крепость','Лёгкий','Средний','Крепкий'][i]:['Any strength','Light','Medium','Strong'][i]});
 document.getElementById('ingredientSearch').placeholder=t('ingredientSearch');
 document.getElementById('clearBar').textContent=t('clearBar');
 document.documentElement.lang=lang;updateStatus();
}
function renderFlavors(){const fs=[['all','Все'],['sour','Кислые'],['sweet','Сладкие'],['bitter','Горькие'],['fresh','Освежающие'],['Tropical','Тропические'],['Sparkling','Игристые']];const labels={all:'All',saved:'♥ Saved',sour:'Sour',sweet:'Sweet',bitter:'Bitter',fresh:'Fresh',Tropical:'Tropical',Sparkling:'Sparkling'};document.getElementById('flavors').innerHTML=fs.map(([v,n])=>{const label=lang==='en'?(labels[v]||n):n;return `<button class="chip ${flavor===v?'active':''}" onclick="setFlavor('${v}')">${label}</button>`}).join('')}
function setFlavor(v){flavor=v;renderFlavors();renderDrinks()}
function displayStyle(v){if(lang==='en')return v;return ({'Sweet':'Сладкий','Cocktail':'Коктейль','Sour':'Кислый','Bitter':'Горький','Tropical':'Тропический','Sparkling':'Игристый','Dessert':'Десертный','Spirit-forward':'Крепкий','Highball':'Хайбол','Spritz':'Шприц','Tiki':'Тики'})[v]||v}
function displayStrength(v){if(lang==='en')return ({low:'Light',medium:'Medium',high:'Strong'})[v]||v;return ({low:'Лёгкий',medium:'Средний',high:'Крепкий'})[v]||v}
function displayLevel(v){if(lang==='en')return ({'Легко':'Easy','Средне':'Medium','Сложно':'Advanced'})[v]||v;return v}
const sortControl=document.getElementById('catalogSort');
try{sortControl.value=localStorage.getItem('mixlab_sort')||'default'}catch{}
function saveSort(){try{localStorage.setItem('mixlab_sort',sortControl.value)}catch{} renderDrinks()}
function renderDrinks(){
 if(!catalogOnline){document.getElementById('drinks').innerHTML='';return}
 queueMicrotask(watchPhotos);
 const base=document.getElementById('baseSpirit'),level=document.getElementById('complexity').value,max=document.getElementById('maxItems').value;
 const old=base.value;
 const bases=['Gin','White rum','Dark rum','Aged rum','Bourbon','Vodka','Cognac','Tequila blanco','Mezcal','Campari','Limoncello','Pisco','Scotch whisky','Irish whiskey','Prosecco','Aperol','Rye whiskey'];
 base.innerHTML='<option value="">'+(lang==='ru'?'Любая основа':'Any spirit')+'</option>'+bases.map(i=>'<option value="'+esc(i)+'">'+esc(ingName(i))+'</option>').join('');
 base.value=old;
 const names=lang==='ru'?['Любая сложность','Легко','Средне','Сложно']:['Any difficulty','Easy','Medium','Advanced'];
 [...document.getElementById('complexity').options].forEach((o,i)=>{o.value=['','Легко','Средне','Сложно'][i];o.textContent=names[i]});
 [...document.getElementById('maxItems').options].forEach((o,i)=>o.textContent=(lang==='ru'?['Любой состав','До 3 ингредиентов','До 5 ингредиентов']:['Any size','Up to 3 ingredients','Up to 5 ingredients'])[i]);
 let q=document.getElementById('search').value.toLowerCase(),s=document.getElementById('strength').value;const key=JSON.stringify([q,s,base.value,level,max,savedOnly,flavor,sortControl.value]);if(key!==previousQuery)limits.drinks=24;previousQuery=key;
const terms=clean(q).replace(/джим бим|jim beam/g,'bourbon').replace(/егермеистер|ягермеистер|jägermeister/g,'jagermeister').replace(/калуа|kahlua/g,'coffee liqueur').replace(/куантро/g,'cointreau').trim().split(/\s+/);
let items=data.filter(d=>(!base.value||d.ingredients.includes(base.value))&&(!level||d.level===level)&&(!max||recipeNeeds(d).length<=Number(max))&&(flavor==='all'||d.flavor===flavor||d.style===flavor)&&(!savedOnly||favorites.has(d.id))&&(s==='all'||d.strength===s)&&terms.every(term=>(d["searchText"+lang]??=clean([d.name,d.ru,d.style,d.desc,d.flavor,displayStyle(d.style),...d.ingredients,...d.ruIng].join(' '))).includes(term)));const favBtn=document.getElementById('savedOnly');
favBtn.textContent='♥ '+(lang==='ru'?'Только избранные':'Favorites only')+' · '+favorites.size;
favBtn.className='chip'+(savedOnly?' active':'');favBtn.setAttribute('aria-pressed',String(savedOnly));
[...sortControl.options].forEach((o,i)=>o.textContent=(lang==='ru'?['По умолчанию','♥ Сначала избранные','По названию']:['Default order','♥ Favorites first','By name'])[i]);
if(sortControl.value==='first')items.sort((a,b)=>Number(favorites.has(b.id))-Number(favorites.has(a.id)));
if(sortControl.value==='az')items.sort((a,b)=>(lang==='ru'?a.ru:a.name).localeCompare(lang==='ru'?b.ru:b.name,lang));
document.getElementById('found').textContent=(lang==='ru'?'Найдено ':'Matches ')+items.length+' / '+data.length;
document.getElementById('drinks').innerHTML=items.slice(0,limits.drinks).map(d=>`<article class="drink">${picture(d)}<div class="drinkbody"><div class="drinktop"><h3>${esc(lang==='ru'?d.ru:d.name)}</h3><span class="tag">${esc(displayStyle(d.style))}</span></div><p>${esc(summary(d))}</p><div class="meta"><span>● ${esc(displayStrength(d.strength))}</span><span>◷ ${esc(displayLevel(d.level))}</span><span>${d.ingredients.length} ${lang==='ru'?'ингр.':'items'}</span></div><div class="actions"><button class="primary" onclick="openRecipe(decodeURIComponent('${encodeURIComponent(d.id).replaceAll("'","%27")}'))">${lang==='ru'?'Рецепт':'View recipe'}</button><button class="secondary" onclick="toggleSave(decodeURIComponent('${encodeURIComponent(d.id).replaceAll("'","%27")}'))">${favorites.has(d.id)?'♥':'♡'}</button></div></div></article>`).join('')+moreCards('drinks',items.length)||(lang==='ru'?'<div class="empty">Ничего не найдено. Попробуй изменить фильтры.</div>':'<div class="empty">No results. Try changing the filters.</div>')}
function renderBar(){
 const q=(document.getElementById('ingredientSearch')?.value||'').trim().toLowerCase();
 const items=allIng.filter(i=>!q||[i,ingName(i)].join(' ').toLowerCase().includes(q));
 document.getElementById('barIngredients').innerHTML=items.map(i=>`<button type="button" class="ingredient ${selected.has(i)?'on':''}" onclick="toggleIngredient(decodeURIComponent('${encodeURIComponent(i).replaceAll("'","%27")}'))">${selected.has(i)?'✓ ':'＋ '}${esc(ingName(i))}</button>`).join('');
 document.getElementById('barCount').textContent=(lang==='ru'?'Выбрано ингредиентов: ':'Selected ingredients: ')+selected.size;
}
function score(d){return recipeNeeds(d).filter(i=>selected.has(i)).length}
function renderBuilder(){if(!catalogOnline)return;queueMicrotask(watchPhotos);const key=JSON.stringify([...selected]);if(key!==previousBar){limits.matches=12;limits.shopping=24;previousBar=key}
 const ranked=data.map(d=>({d,miss:missingFor(d).length,n:recipeNeeds(d).length}));const ready=ranked.filter(x=>!x.miss).map(x=>x.d).sort((a,b)=>a.name.localeCompare(b.name));
 const partial=ranked.filter(x=>x.miss>0&&x.miss<x.n).sort((a,b)=>a.miss-b.miss||b.n-a.n).map(x=>x.d);
 document.getElementById('mixSummary').textContent=selected.size?`${t('readyCount')}: ${ready.length} · ${t('needMore')}: ${partial.length}`:t('noSelected');
 document.getElementById('matches').innerHTML=ready.length?ready.slice(0,limits.matches).map(d=>`<article class="mix-card"><div class="mix-card-head">${picture(d)}<div><h4>${esc(lang==='ru'?d.ru:d.name)}</h4><div class="muted">${recipeNeeds(d).length}/${recipeNeeds(d).length} ${lang==='ru'?'ингредиентов':'ingredients'} · 100%</div></div></div><div class="mix-actions"><button class="primary" onclick="openRecipe(decodeURIComponent('${encodeURIComponent(d.id).replaceAll("'","%27")}'))">${lang==='ru'?'Открыть рецепт':'Open recipe'}</button></div></article>`).join('')+moreCards('matches',ready.length):`<div class="empty">${t('noReady')}</div>`;
 document.getElementById('shopping').innerHTML=partial.length?partial.slice(0,limits.shopping).map(d=>{const missing=missingFor(d);return `<article class="mix-card"><div class="mix-card-head">${picture(d)}<div><h4>${esc(lang==='ru'?d.ru:d.name)}</h4><div class="muted">${score(d)}/${recipeNeeds(d).length} ${lang==='ru'?'ингредиентов уже есть':'ingredients available'} · ${lang==='ru'?'не хватает':'missing'} ${missing.length}</div></div></div><div class="missing-list">${missing.map(i=>`<span class="missing-pill">＋ ${esc(ingName(i))}</span>`).join('')}</div><div class="mix-actions"><button class="primary" onclick="openRecipe(decodeURIComponent('${encodeURIComponent(d.id).replaceAll("'","%27")}'))">${lang==='ru'?'Посмотреть рецепт':'View recipe'}</button><button class="secondary" onclick="addMissingToShopping(decodeURIComponent('${encodeURIComponent(d.id).replaceAll("'","%27")}'))">${lang==='ru'?'Добавить недостающее в покупки':'Add missing to shopping'}</button></div></article>`}).join('')+moreCards('shopping',partial.length):(selected.size?`<div class="empty">${lang==='ru'?'Нет частичных совпадений — попробуй снять несколько отметок или выбери больше коктейлей.':'No partial matches. Try adjusting your selection.'}</div>`:'');
 renderShoppingList();
}
function addMissingToShopping(id){const d=data.find(x=>x.id===id);if(!d)return;missingFor(d).forEach(i=>shoppingSelected.add(i));persistState();renderShoppingList()}
function addIngredientToShopping(i){shoppingSelected.add(i);persistState();renderShoppingList()}
function displayRecipe(id){queueMicrotask(watchPhotos);let d=data.find(x=>x.id===id);if(!d)return;document.getElementById('modalContent').innerHTML=`${picture(d)}<div class=\"eyebrow\" style=\"margin-top:16px\">${esc(displayStyle(d.style))}</div><h2>${esc(lang==='ru'?d.ru:d.name)}</h2><button class="chip" onclick="toggleSave(activeRecipe);displayRecipe(activeRecipe)">${favorites.has(id)?'♥':'♡'} ${lang==='ru'?'Избранное':'Favorites'}</button> <button class="chip" onclick="copyRecipe(this)">${lang==='ru'?'Скопировать ссылку':'Copy link'}</button><p class=\"muted\">${esc(summary(d))}</p><h3>${lang==='ru'?'Ингредиенты':'Ingredients'}</h3><ul class=\"recipe\">${d.ingredients.map((i,n)=>`<li>${esc(ingName(i))} — ${esc((lang==='en'?d.enAmounts?.[n]:null)||d.amounts[n])}</li>`).join('')}</ul><h3>${lang==='ru'?'Приготовление':'Method'}</h3><p class=\"recipe\">${esc(preparation(d))}</p>${d.image?.startsWith('https://raw.githubusercontent.com/luishenriquemtm/')?'<p class="muted"><a style="color:var(--gold)" href="https://github.com/luishenriquemtm/global-drinks-database" target="_blank" rel="noopener">Global Drinks Database · '+(lang==='ru'?'Источник фото':'Photo source')+'</a></p>':''}<p class=\"muted\">${lang==='ru'?'Уровень':'Difficulty'}: ${esc(displayLevel(d.level))} · ${esc(displayStrength(d.strength))}</p><p class=\"muted\">${lang==='ru'?'Источник рецептуры':'Recipe source'}: ${d.id.startsWith('gdd-')?(lang==='ru'?'Адаптация · пропорции и крепость требуют проверки · ':'Adaptation · measurements and strength unverified · '):''}${esc(d.source||'Источник не указан')} ${d.sourceUrl?`· <a href=\"${esc(d.sourceUrl)}\" target=\"_blank\" rel=\"noopener\" style=\"color:var(--gold)\">${lang==='ru'?'Первоисточник':'Source'}</a>`:''}</p>`;document.getElementById('modal').classList.add('open')}

function closeModal(){activeRecipe=null;if(location.hash.startsWith('#recipe/'))history.replaceState(null,'','#catalog');document.getElementById('modal').classList.remove('open')}function toggleSave(id){if(favorites.has(id))favorites.delete(id);else favorites.add(id);persistState();renderDrinks()}
document.getElementById('toggleShoppingList').addEventListener('click',()=>toggleFold('list'));document.getElementById('toggleSuggestions').addEventListener('click',()=>toggleFold('suggestions'));document.getElementById('search').addEventListener('input',renderDrinks);document.getElementById('strength').addEventListener('change',renderDrinks);document.getElementById('ingredientSearch').addEventListener('input',renderBar);document.getElementById('clearBar').addEventListener('click',()=>{selected.clear();persistState();renderBar();renderBuilder()});document.getElementById('lang').onclick=()=>{lang=lang==='ru'?'en':'ru';persistState();renderText();renderFlavors();renderDrinks();renderBar();renderBuilder()};document.getElementById('modal').onclick=e=>{if(e.target.id==='modal')closeModal()};
selected=new Set([...selected].map(canonical));shoppingSelected=new Set([...shoppingSelected].map(canonical));shoppingChecked=new Set([...shoppingChecked].map(canonical));
window.openAccount=()=>alert(lang==='ru'?'Сервис входа пока недоступен. Бар и избранное сохраняются на этом устройстве.':'Account service unavailable. Your bar and favorites are stored on this device.');
const SUPABASE_URL='https://bsnbsbriplgriwzdnrgb.supabase.co';
const SUPABASE_KEY='sb_publishable_lZm6T1gitaPZdGmZ6xuMaA__kb365CP';

async function copyRecipe(button){
 try{await navigator.clipboard.writeText(location.href);button.textContent=lang==='ru'?'Скопировано':'Copied'}
 catch{window.prompt(lang==='ru'?'Ссылка на рецепт':'Recipe link',location.href)}
}
