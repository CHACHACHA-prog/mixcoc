// Party planner. Recipe data and amounts always come from Supabase.
const partyText=(ru,en)=>lang==='ru'?ru:en;
const partyArg=s=>encodeURIComponent(String(s)).replaceAll("'",'%27');
const partyLimit=100;
function partyCount(v){const n=Number(v);return Number.isFinite(n)?Math.max(1,Math.min(partyLimit,Math.floor(n))):1}
const partyLegacyKey='mixlab_party_v1';
let partyOwner=null;
let partyGeneration=0;
function partyStorageKey(){return partyOwner?'mixlab_party_v2:user:'+partyOwner:'mixlab_party_v2:guest'}
function readParty(key){
 try{
  const rows=JSON.parse(localStorage.getItem(key)||'[]');
  if(!Array.isArray(rows))return [];
  const valid=rows.filter(x=>x&&typeof x.id==='string'&&x.id);
  return [...new Map(valid.map(x=>[x.id,{id:x.id,n:partyCount(x.n)}])).values()].slice(0,partyLimit)
 }catch{return []}
}
let partyPlan=readParty(partyStorageKey());
const recipePortions=new Map(),detailCache=new Map(),detailPending=new Map(),partyErrors=new Set();
let partyNotice='';
const unitAliases={
 'ml':['ml','мл'],dash:['dash','дэш','дэша','дэш (опционально)'],drop:['drop','кап.'],pcs:['fresh','pcs','шт.','лайм'],
 barspoon:['barspoon','барная ложка','бар. л.'],slice:['slice','ломт.'],pinch:['pinch'],tsp:['ч. л.'],
 leaf:['листьев'],sprig:['веточки'],piece:['кусочек']
};
const units={ml:['мл','ml'],dash:['дэш','dash'],drop:['кап.','drop(s)'],pcs:['шт.','pcs'],barspoon:['бар. л.','barspoon(s)'],slice:['ломт.','slice(s)'],pinch:['щеп.','pinch(es)'],tsp:['ч. л.','tsp'],leaf:['лист.','leaves'],sprig:['вет.','sprig(s)'],piece:['кус.','piece(s)']};
function unitKey(u){return Object.keys(unitAliases).find(k=>unitAliases[k].includes(String(u||'').trim().toLowerCase()))||null}
function quantity(x){const k=unitKey(x.unit),a=Number(x.amount);return x.amount!=null&&Number.isFinite(a)&&a>0&&k?{a,k}:null}
function fmtQty(a,k){return new Intl.NumberFormat(lang==='ru'?'ru-RU':'en-US',{maximumFractionDigits:3}).format(a)+' '+units[k][lang==='ru'?0:1]}
function rangeMeasure(x,n){
 const m=String(x.raw_measure||'').match(/^(\d+)\s*[–-]\s*(\d+)\s+(листьев|мл|дэша|тонких ломтика)$/);
 if(!m)return '';
 const label={'листьев':['лист.','leaves'],'мл':['мл','ml'],'дэша':['дэш','dashes'],'тонких ломтика':['тонк. ломт.','thin slices']}[m[3]];
 return Number(m[1])*n+'–'+Number(m[2])*n+' '+partyText(...label);
}
function counted(n,forms,en){
 const k=n%10,j=n%100;
 return n+' '+(lang!=='ru'?en+(n===1?'':'s'):forms[j>=11&&j<=14?2:k===1?0:k>=2&&k<=4?1:2]);
}
function amountText(x,n){const range=rangeMeasure(x,n);if(range)return range;const q=quantity(x);return q?fmtQty(q.a*n,q.k):String(x.raw_measure||partyText('по вкусу','to taste'))+(n>1?partyText(' · на 1 порцию, уточнить',' · per serving; adjust manually'):'')}
const swapRules=[
 ['Cointreau','Triple sec','Другой баланс сладости и крепости.','Sweetness and strength may differ.'],
 ['Orange curaçao','Triple sec','Похожая цитрусовая нота; профиль изменится.','Similar citrus note; profile changes.'],
 ['Dry Curacao','Triple sec','Может стать слаще.','May become sweeter.'],
 ['Lemon juice','Lime juice','Другая кислотность и аромат; это вариация.','Different acidity and aroma; a variation.'],
 ['Bourbon','Rye whiskey','Более пряный профиль с ржаным виски.','Rye has a spicier profile.'],
 ['Fresh cream','Cream','Сверь жирность и отсутствие сахара.','Check fat content and added sugar.']
];
function swapsFor(i){return swapRules.flatMap(([a,b,ru,en])=>{const other=i===a?b:i===b?a:null;return other&&selected.has(other)&&!selected.has(i)&&allIng.includes(other)?[{name:other,note:partyText(ru,en)}]:[]})}
async function recipeDetails(id){
 if(detailCache.has(id))return detailCache.get(id);
 if(detailPending.has(id))return detailPending.get(id);
 if(id.startsWith('custom:')){const task=window.customRecipeDetails(id);detailPending.set(id,task);try{return await task}finally{if(detailPending.get(id)===task)detailPending.delete(id)}}
 const task=(async()=>{
  const params=new URLSearchParams({slug:'eq.'+id,is_published:'eq.true',select:'instructions_ru,instructions_en,source_name,source_url,review_note,review_url,recipe_ingredients(id,amount,unit,raw_measure,sort_order,is_optional,ingredients(name_en,name_ru,abv_low,abv_high))'});
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{
   const res=await fetch(SUPABASE_URL+'/rest/v1/recipes?'+params,{headers:{apikey:SUPABASE_KEY},signal:controller.signal});
   if(!res.ok)throw Error('HTTP '+res.status);
   const [r]=await res.json();
   if(!r?.recipe_ingredients?.length)throw Error('Missing recipe');
   const parts=r.recipe_ingredients.sort((a,b)=>a.sort_order-b.sort_order||String(a.id).localeCompare(String(b.id))).map(x=>{
    const ing=x.ingredients;if(!ing?.name_en)throw Error('Missing ingredient');
    const name=canonical(ing.name_en);ruNames[name]=ing.name_ru||name;return {...x,name};
   });
   const result={...r,parts};detailCache.set(id,result);return result;
  }finally{clearTimeout(timer)}
 })();
 detailPending.set(id,task);
 try{return await task}finally{detailPending.delete(id)}
}
function recipeControls(d){
 const n=recipePortions.get(d.id)||1,details=detailCache.get(d.id),parts=details?.parts;
 return '<div class="party-tools"><div class="party-controls"><label for="recipePortions">'+partyText('Порций','Servings')+'</label><button class="chip" onclick="stepRecipe(-1)" aria-label="−">−</button><input id="recipePortions" type="number" inputmode="numeric" min="1" max="100" value="'+n+'" onchange="setRecipePortions(this.value)"><button class="chip" onclick="stepRecipe(1)" aria-label="+">+</button></div><button class="primary" onclick="addRecipeToParty()">'+partyText('В план вечеринки','Add to party plan')+'</button></div>'+
 (parts?'<ul class="recipe party-ingredients">'+parts.map(x=>{const options=swapsFor(x.name);return '<li><span>'+esc(ingName(x.name))+' — <strong>'+esc(amountText(x,n))+'</strong>'+(x.is_optional?' <small class="muted">('+partyText('необязательно','optional')+')</small>':'')+'</span>'+options.map(o=>'<small class="party-swap">'+partyText('Вариант из твоего бара: ','Alternative in your bar: ')+esc(ingName(o.name))+' · '+esc(o.note)+' '+partyText('Не точный эквивалент.','Not an exact match.')+'</small>').join('')+'</li>'}).join('')+'</ul>':'<p class="muted">'+partyText('Нет данных для пересчёта.','No measurements available.')+'</p>')+
 '<p class="muted">'+partyText('Расчёт по исходной рецептуре. Замены — подсказки, они не меняют оригинальный рецепт.','Scaled from the original recipe. Alternatives are suggestions, not changes to the recipe.')+'</p>';
}
function setRecipePortions(v){if(!activeRecipe)return;recipePortions.set(activeRecipe,partyCount(v));displayRecipe(activeRecipe)}
function stepRecipe(v){setRecipePortions((recipePortions.get(activeRecipe)||1)+v)}
function saveParty(){
 try{localStorage.setItem(partyStorageKey(),JSON.stringify(partyPlan));return true}
 catch{return false}
}
let partyClient=null,partyRoom=null,partyCode=null,partySyncTimer=null,partyBusy=false;
let partyShareNotice='';
function resetSharedParty(){
 clearInterval(partySyncTimer);
 partySyncTimer=null;partyRoom=null;partyCode=null;partyBusy=false;
 partyGeneration++;partyErrors.clear();
 partyPlan=readParty(partyStorageKey())
}
window.mixlabPartySession=function(user,client){
 if(client)partyClient=client;
 const next=user?.id||null;
 if(next===partyOwner)return;
 partyOwner=next;resetSharedParty();
 partyNotice='';partyShareNotice='';recipePortions.clear();
 renderParty()
};
function leaveSharedParty(){
 resetSharedParty();partyNotice='';partyShareNotice='';
 renderParty()
}
async function sharedPartyRequest(action,extra={}){
 const generation=partyGeneration;
 const {data,error}=await partyClient.rpc('mixlab_shared_party_v1',{
  p_action:action,...(partyRoom?{p_id:partyRoom.id,p_code:partyCode}:{}),...extra
 });
 if(generation!==partyGeneration)return undefined;
 if(error)throw error;
 return data
}
function applySharedParty(room){
 partyRoom=room;
 partyPlan=room.recipes;
}
async function openSharedParty(join=false){
 if(!partyOwner||!partyClient||partyBusy||partyRoom)return;
 const code=join?document.getElementById('partyInvite').value.trim().toLowerCase():null;
 if(join&&!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(code)){
  partyShareNotice=partyText('Введите код приглашения.','Enter an invitation code.');
  renderPartySharing();return
 }
 const generation=partyGeneration;
 partyBusy=true;partyShareNotice='';renderPartySharing();
 try{
  const room=await sharedPartyRequest(join?'join':'own',join?{p_code:code}:{});
  if(generation!==partyGeneration)return;
  if(!room){
   partyShareNotice=partyText('Приглашение недействительно.','The invitation is invalid.');
   return
  }
  partyErrors.clear();partyNotice='';
  partyCode=code;applySharedParty(room);
  partySyncTimer=setInterval(refreshSharedParty,5000)
 }catch{
  if(generation===partyGeneration)partyShareNotice=partyText('Не удалось открыть общий план. Повторите попытку.','Could not open the shared plan. Try again.')
 }finally{
  if(generation===partyGeneration){
   partyBusy=false;renderParty()
  }
 }
}
async function refreshSharedParty(){
 if(!partyRoom||partyBusy||document.hidden||document.getElementById('party')?.hidden)return;
 const generation=partyGeneration;
 partyBusy=true;
 let redraw=false;
 try{
  const room=await sharedPartyRequest('read');
  if(generation!==partyGeneration)return;
  if(!room){
   leaveSharedParty();
   partyShareNotice=partyText('Доступ к общему плану отозван.','Access to the shared plan was revoked.');
   renderPartySharing();return
  }
  if(partyShareNotice){partyShareNotice='';renderPartySharing()}
  if(room.revision!==partyRoom.revision||room.code!==partyRoom.code){
   applySharedParty(room);redraw=true
  }
 }catch{
  if(generation===partyGeneration){
   partyShareNotice=partyText('Синхронизация недоступна. Повторим автоматически.','Sync unavailable. MixLab will retry.');
   renderPartySharing()
  }
 }finally{
  if(generation===partyGeneration){
   partyBusy=false;
   if(redraw)renderParty()
  }
 }
}
async function rotateSharedParty(){
 if(!partyRoom?.owner||partyBusy||!confirm(partyText('Заменить код и отключить прежних участников?','Replace the code and disconnect previous collaborators?')))return;
 const generation=partyGeneration;
 partyBusy=true;
 try{
  const room=await sharedPartyRequest('rotate');
  if(generation===partyGeneration&&room){applySharedParty(room);partyShareNotice=''}
 }catch{
  if(generation===partyGeneration)partyShareNotice=partyText('Не удалось заменить код.','Could not replace the code.')
 }finally{
  if(generation===partyGeneration){partyBusy=false;renderParty()}
 }
}
async function updateSharedParty(recipes,success){
 const generation=partyGeneration;
 partyBusy=true;
 try{
  const room=await sharedPartyRequest('write',{p_revision:partyRoom.revision,p_recipes:recipes});
  if(generation!==partyGeneration)return;
  if(!room){
   leaveSharedParty();
   partyShareNotice=partyText('Доступ к общему плану отозван.','Access to the shared plan was revoked.');
   renderPartySharing();return
  }
  applySharedParty(room);partyShareNotice='';
  partyNotice=room.conflict
   ?partyText('Другой участник изменил план. План обновлён. Повторите действие.','Someone changed the plan. The latest version is shown. Try your change again.')
   :success
 }catch{
  if(generation===partyGeneration)partyNotice=partyText('Изменение не подтверждено. Проверьте план перед повтором.','The change could not be confirmed. Check the plan before retrying.')
 }finally{
  if(generation===partyGeneration){partyBusy=false;renderParty()}
 }
}
function renderPartySharing(){
 const box=document.getElementById('partySharing');if(!box)return;
 const invite=document.getElementById('partyInvite')?.value||'';
 const notice=partyShareNotice?'<p role="status">'+esc(partyShareNotice)+'</p>':'';
 if(!partyOwner){
  box.innerHTML='<p class="muted">'+partyText('Войдите, чтобы заполнить план вместе с другими.','Sign in to plan with others.')+'</p>';return
 }
 if(!partyRoom){
  box.innerHTML=notice+'<div class="actions"><button class="secondary" onclick="openSharedParty()" '+(partyBusy?'disabled':'')+'>'+partyText('Мой общий план','My shared plan')+'</button>'+
   '<form onsubmit="event.preventDefault();openSharedParty(true)"><label for="partyInvite">'+partyText('Код приглашения','Invitation code')+'</label> '+
   '<input id="partyInvite" maxlength="36" spellcheck="false" autocomplete="off" value="'+esc(invite)+'"> <button class="chip" '+(partyBusy?'disabled':'')+'>'+partyText('Присоединиться','Join')+'</button></form></div>';
  return
 }
 box.innerHTML=notice+'<p><strong>'+partyText('Общий план','Shared plan')+'</strong> · '+partyText('Можно добавлять рецепты из основного каталога.','You can add recipes from the main catalog.')+'</p>'+
  (partyRoom.owner?'<p>'+partyText('Передайте код участникам, которым разрешаете редактирование: ','Share this code with people you want to allow to edit: ')+'<code>'+esc(partyRoom.code)+'</code></p>':'')+
  '<div class="actions"><button class="chip" onclick="leaveSharedParty()">'+partyText('Вернуться к личному плану','Return to personal plan')+'</button>'+
  (partyRoom.owner?'<button class="chip" onclick="rotateSharedParty()">'+partyText('Заменить код и отозвать доступ','Replace code and revoke access')+'</button>':'')+'</div>'
}
function commitParty(recipes,notice=''){
 if(partyRoom){
  if(!partyBusy)void updateSharedParty(recipes,notice);
  else{
   partyNotice=partyText('Идёт синхронизация. Повторите действие.','Sync in progress. Try your change again.');
   renderParty()
  }
  return
 }
 partyPlan=recipes;partyNotice=notice;saveParty();renderParty()
}
function legacyPartyRows(){
 // The old shared key has no owner. Never offer private recipe references for transfer.
 return readParty(partyLegacyKey).filter(x=>!x.id.startsWith('custom:'))
}
function importLegacyParty(){
 if(partyRoom)return;
 if(!confirm(partyText('Добавить рецепты из старого общего плана в текущий план?','Add recipes from the old shared plan to the current plan?')))return;
 const additions=legacyPartyRows().filter(x=>!partyPlan.some(y=>y.id===x.id));
 const previous=partyPlan;
 const accepted=additions.slice(0,partyLimit-partyPlan.length);
 partyPlan=[...partyPlan,...accepted];
 if(!saveParty()){
  partyPlan=previous;
  partyNotice=partyText('Импорт не сохранён на устройстве.','The import could not be saved on this device.')
 }else{
  partyNotice=partyText('Импортировано рецептов: '+accepted.length+' из '+additions.length+'.','Imported recipes: '+accepted.length+' of '+additions.length+'.')
 }
 renderParty()
}
function addRecipeToParty(){
 if(!activeRecipe||!detailCache.has(activeRecipe))return;
 const id=activeRecipe,n=recipePortions.get(id)||1,existing=partyPlan.find(x=>x.id===id);
 const total=existing?.n||0;
 if(partyRoom&&id.startsWith('custom:')){
  partyNotice=partyText('В общий план можно добавлять рецепты из основного каталога.','Only recipes from the main catalog can be added to a shared plan.');
 }else if(!existing&&partyPlan.length>=partyLimit){
  partyNotice=partyText('Рецепт не добавлен. В плане уже 100 рецептов.','Recipe not added. The plan already contains 100 recipes.')
 }else{
  const added=Math.min(n,partyLimit-total);
  const notice=partyText(
   'Добавлено порций: '+added+' из '+n+'. Всего для рецепта: '+(total+added)+'.',
   'Servings added: '+added+' of '+n+'. Total for this recipe: '+(total+added)+'.'
  );
  if(added)commitParty(existing?partyPlan.map(row=>row.id===id?{id,n:total+added}:row):[...partyPlan,{id,n:added}],notice);
  else partyNotice=notice
 }
 closeModal();switchView('party')
}
function changeParty(id,v){
 if(partyPlan.some(row=>row.id===id))commitParty(partyPlan.map(row=>row.id===id?{id,n:partyCount(v)}:row))
}
function removeParty(id){
 partyErrors.delete(id);
 commitParty(partyPlan.filter(row=>row.id!==id))
}
function clearParty(){
 if(confirm(partyText('Очистить план вечеринки?','Clear party plan?'))){
  partyErrors.clear();commitParty([])
 }
}
function partyTotals(plan=partyPlan){
 const sums=new Map(),manual=new Map();let pending=0;
 for(const {id,n} of plan){
  const detail=detailCache.get(id);if(!detail){pending++;continue}
  for(const x of detail.parts){
   const range=rangeMeasure(x,n),q=range?null:quantity(x),optional=!!x.is_optional;
   if(q){const key=JSON.stringify([x.name,q.k,optional]),old=sums.get(key)||{name:x.name,k:q.k,optional,a:0};old.a+=q.a*n;sums.set(key,old)}
   else{const key=JSON.stringify([x.name,x.raw_measure,optional,id]);manual.set(key,{name:x.name,optional,range,raw:x.raw_measure||partyText('по вкусу','to taste'),n,id})}
  }
 }
 return {sums:[...sums.values()].sort((a,b)=>ingName(a.name).localeCompare(ingName(b.name))),manual:[...manual.values()],pending};
}
function partyLine(x){const short=partyShort(x);return esc(ingName(x.name))+' — '+esc(fmtQty(x.a,x.k))+(x.optional?' <small class="muted">('+partyText('необязательно','optional')+')</small>':'')+' <small class="'+(short?'party-missing':'party-have')+'">'+esc(stockPartyLabel(x))+'</small>'}
function renderParty(){
 const box=document.getElementById('partyBody');if(!box)return;
 document.getElementById('partyNav').textContent=partyText('Вечеринка','Party');document.getElementById('partyTitle').textContent=partyText('План вечеринки','Party plan');
 document.getElementById('partySub').textContent=partyRoom?partyText('Изменения синхронизируются с участниками.','Changes sync with collaborators.'):partyText('Добавляй рецепты из каталога. Количество порций и суммарные ингредиенты рассчитываются автоматически. План хранится на этом устройстве.','Add recipes from the catalog. Servings and total ingredients are calculated automatically. The plan is stored on this device.');
 renderPartySharing();
 const t=partyTotals();
 const notice=partyNotice?'<p role="status" class="party-have">'+esc(partyNotice)+'</p>':'';
 const canImport=!partyRoom&&legacyPartyRows().some(x=>!partyPlan.some(y=>y.id===x.id));
 const legacy=canImport?'<button class="secondary" onclick="importLegacyParty()">'+partyText('Импорт из старого общего плана','Import from old shared plan')+'</button>':'';
 if(!partyPlan.length){box.innerHTML=notice+legacy+'<p class="muted">'+partyText('План пуст. Открой рецепт и нажми «В план вечеринки».','Your plan is empty. Open a recipe and choose Add to party plan.')+'</p>';return}
 box.innerHTML=notice+legacy+
 '<div class="party-summary"><strong>'+counted(partyPlan.length,['рецепт','рецепта','рецептов'],'recipe')+' · '+counted(partyPlan.reduce((s,x)=>s+x.n,0),['порция','порции','порций'],'serving')+'</strong><button class="chip" onclick="clearParty()">'+partyText('Очистить','Clear')+'</button></div>'+
 partyPlan.map(x=>{const d=data.find(d=>d.id===x.id),arg=partyArg(x.id);return '<div class="party-row"><button class="party-name" '+(d?'onclick="openRecipe(decodeURIComponent(\''+arg+'\'))"':'disabled')+'>'+esc(d?(lang==='ru'?d.ru:d.name):(x.id.startsWith('custom:')?partyText('Авторский рецепт недоступен','Community recipe unavailable'):x.id))+'</button><div class="party-controls"><label class="party-sr" for="party-'+arg+'">'+partyText('Порций','Servings')+'</label><input type="number" id="party-'+arg+'" min="1" max="100" inputmode="numeric" value="'+x.n+'" onchange="changeParty(decodeURIComponent(\''+arg+'\'),this.value)"><button class="chip" onclick="removeParty(decodeURIComponent(\''+arg+'\'))" aria-label="'+partyText('Удалить','Remove')+'">✕</button></div></div>'}).join('')+
 '<h3>'+partyText('Общий список ингредиентов','Total ingredients')+'</h3>'+
 (t.pending?'<p role="status" class="muted">'+partyText('Список неполный: не загружено рецептов — ','Incomplete list: recipes not loaded — ')+t.pending+'</p>':'')+
 (partyErrors.size?'<button class="secondary" onclick="partyErrors.clear();renderParty()">'+partyText('Повторить загрузку','Retry loading')+'</button>':'')+
 '<ul class="party-totals">'+t.sums.map(x=>'<li>'+partyLine(x)+'</li>').join('')+'</ul>'+
 (t.manual.length?'<h4>'+partyText('Уточнить вручную','Adjust manually')+'</h4><ul class="party-totals">'+t.manual.map(x=>'<li>'+esc(ingName(x.name))+' — '+(x.range?esc(x.range):esc(x.raw)+' · '+counted(x.n,['порция','порции','порций'],'serving')+partyText(' (мера на одну)',' (original single-serving measure)'))+(x.optional?' · '+partyText('необязательно','optional'):'')+'</li>').join('')+'</ul>':'')+
 '<p class="muted">'+partyText('Суммируются только одинаковые единицы. Заменители не учитываются автоматически. Известные остатки в мл учитываются.','Only matching units are combined. Alternatives are not applied automatically. Known stock in ml is taken into account.')+'</p><div class="actions"><button class="primary" '+(t.pending?'disabled':'')+' onclick="partyShop()">'+partyText('Недостающее в покупки','Add missing to shopping')+'</button><button class="secondary" '+(t.pending?'disabled':'')+' onclick="copyParty()">'+partyText('Копировать всё','Copy all')+'</button><button class="secondary" '+(t.pending?'disabled':'')+' onclick="copyParty(true)">'+partyText('Копировать недостающее','Copy missing')+'</button></div>';
 for(const {id} of partyPlan){if(!detailCache.has(id)&&!detailPending.has(id)&&!partyErrors.has(id)){const generation=partyGeneration;recipeDetails(id).then(()=>{if(generation===partyGeneration||!id.startsWith('custom:'))renderParty()},()=>{if(generation!==partyGeneration)return;if(partyPlan.some(x=>x.id===id))partyErrors.add(id);renderParty()})}}
}
function partyShop(){const t=partyTotals();if(t.pending)return;for(const x of [...t.sums,...t.manual])if(!x.optional&&partyShort(x))shoppingSelected.add(x.name);persistState();renderShoppingList();partyNotice=partyText('Недостающие обязательные ингредиенты добавлены. Количества остаются в плане.','Missing required ingredients added. Quantities remain in the plan.');renderParty()}
async function copyParty(missingOnly=false){const t=partyTotals();if(t.pending)return;const lines=[partyText('MixLab — список ингредиентов','MixLab — ingredient list'),...t.sums.filter(x=>!missingOnly||(!x.optional&&partyShort(x))).map(x=>ingName(x.name)+' — '+fmtQty(missingOnly&&x.k==='ml'?Number(partyShort(x)):x.a,x.k)+(x.optional?' ('+partyText('необязательно','optional')+')':'')),...t.manual.filter(x=>!missingOnly||(!x.optional&&partyShort(x))).map(x=>ingName(x.name)+' — '+(x.range||x.raw+' / '+counted(x.n,['порция','порции','порций'],'serving')+partyText(', уточнить',', adjust manually')))];if(lines.length===1){partyNotice=partyText('По данным бара все обязательные ингредиенты есть. Проверь неучтённые объёмы.','All required ingredients are listed. Check untracked quantities.');renderParty();return}try{await navigator.clipboard.writeText(lines.join('\n'));partyNotice=partyText('Список скопирован.','List copied.');renderParty()}catch{window.prompt(partyText('Список ингредиентов','Ingredient list'),lines.join('\n'))}}
function renderSwapMatches(){
 const el=document.getElementById('swapMatches');if(!el)return;
 const matches=data.filter(builderTasteMatches).flatMap(d=>{
  const miss=[...new Set(missingFor(d))];if(!miss.length)return [];
  const options=miss.map(i=>[i,swapsFor(i)]);return options.every(([,opts])=>opts.length)?[{d,options}]:[];
 }).sort((a,b)=>builderOrder(a.d,b.d));
 el.innerHTML='<summary>'+partyText('Можно попробовать с заменой','Possible with substitutions')+' · '+matches.length+'</summary><p class="muted">'+partyText('Это вариации, а не точные совпадения. Пропорции и вкус могут отличаться.','These are variations, not exact matches. Proportions and flavor can differ.')+'</p>'+
 (matches.length?matches.slice(0,24).map(({d,options})=>'<div class="party-row"><div><strong>'+esc(lang==='ru'?d.ru:d.name)+'</strong>'+tasteBadges(d)+'<div class="muted">'+options.map(([i,opts])=>esc(ingName(i))+' → '+opts.map(o=>esc(ingName(o.name))).join(' / ')).join(' · ')+'</div></div><button class="chip" onclick="openRecipe(decodeURIComponent(\''+partyArg(d.id)+'\'))">'+partyText('Рецепт','Recipe')+'</button></div>').join('')+(matches.length>24?'<p class="muted">'+partyText('Первые 24 варианта.','First 24 variations.')+'</p>':''):'<p class="muted">'+partyText('Пока нет подходящих вариаций.','No matching variations yet.')+'</p>');
}
