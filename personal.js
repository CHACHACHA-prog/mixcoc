// Personal inventory and taste model. Signed-in data is authoritative in Supabase; guests use device storage.
const p24=(ru,en)=>lang==='ru'?ru:en;
function guestRead(key,fallback){try{const x=JSON.parse(localStorage.getItem('mixlab_guest24_'+key)||'null');return x??fallback}catch{return fallback}}
function guestWrite(key,value){try{localStorage.setItem('mixlab_guest24_'+key,JSON.stringify(value))}catch{}}
let stock=Object.assign(Object.create(null),guestRead('stock',{})),ratings=Object.assign(Object.create(null),guestRead('ratings',{})),prepared=guestRead('history',[]);
let personalClient=null,personalUser=null,personalEpoch=0,personalReady=true,personalNotice='',personalBusy=false;
const prepPending=new Map();
const tracked=i=>Object.hasOwn(stock,i)&&Number.isFinite(Number(stock[i]));
const ml=(n)=>new Intl.NumberFormat(lang==='ru'?'ru-RU':'en-US',{maximumFractionDigits:2}).format(n)+' '+p24('мл','ml');
function measuredParts(d){return d?.measures||[]}
function mlNeeds(parts,n=1){const m=new Map();for(const x of parts||[]){if(x.is_optional)continue;const q=quantity(x);if(q?.k==='ml')m.set(x.name,(m.get(x.name)||0)+q.a*n)}return m}
const measuredCache=new WeakMap();
function cachedNeeds(d){if(!measuredCache.has(d))measuredCache.set(d,mlNeeds(measuredParts(d)));return measuredCache.get(d)}
function ingredientAvailable(d,i){if(!selected.has(i))return false;const n=cachedNeeds(d).get(i);return !(tracked(i)&&(Number(stock[i])===0||(n!=null&&Number(stock[i])+1e-6<n)))}
function stockCapacity(d){const parts=measuredParts(d),needs=cachedNeeds(d);if(!needs.size||!parts.length||recipeNeeds(d).some(i=>!selected.has(i)))return null;let n=Infinity;for(const [i,v] of needs){if(!tracked(i))return null;n=Math.min(n,Math.floor((Number(stock[i])+1e-6)/v))}return Number.isFinite(n)?n:null}
function capacityText(d){const n=stockCapacity(d);return n===null?'':'<div class="muted">'+p24('По учтённым объёмам: ','By tracked volumes: ')+n+' '+p24('порц.','servings')+'</div>'}
function refreshPersonalUi(){renderStockPanel();renderRecommendations();renderHistory();if(catalogOnline){renderBar();renderBuilder()}else renderParty()}
async function personalPages(table,fields,key){
 const client=personalClient,token=personalEpoch,data=[];
 for(let offset=0;token===personalEpoch;offset+=500){
  const page=await client.from(table).select(fields).order(key).range(offset,offset+499);
  if(page.error)return page;
  data.push(...page.data);
  if(page.data.length<500)break;
 }
 return {data};
}
async function loadPersonal(){
 if(!personalUser||!personalClient)return;const token=personalEpoch;personalReady=false;renderStockPanel();
 try{
  const [c,s,r,h]=await Promise.all([personalPages('mixlab_creation_feedback','creation_id,rating','creation_id'),personalPages('mixlab_stock','ingredient_name,amount_ml','ingredient_name'),personalPages('mixlab_ratings','recipe_slug,rating','recipe_slug'),personalClient.from('mixlab_prepared').select('operation_id,recipe_slug,recipe_name,servings,deducted,created_at').order('created_at',{ascending:false}).limit(100)]);
  if(token!==personalEpoch)return;
  for(const result of [s,r,h])if(result.error)throw result.error;
  stock=Object.assign(Object.create(null),Object.fromEntries(s.data.map(x=>[x.ingredient_name,Number(x.amount_ml)])));ratings=Object.assign(Object.create(null),Object.fromEntries(r.data.map(x=>[x.recipe_slug,x.rating])));for(const x of c.data||[])if(x.rating)ratings['custom:'+x.creation_id]=x.rating;prepared=h.data;personalReady=true;personalNotice=c.error?p24('Оценки авторских рецептов не загрузились.','Community ratings unavailable.'):'';
 }catch(e){if(token===personalEpoch){personalNotice=p24('Не удалось загрузить облачные данные. Повтори попытку.','Unable to load cloud data. Retry.');personalReady=false}}
 finally{if(token===personalEpoch)refreshPersonalUi()}
}
window.mixlabPersonalSession=function(client,user){
 const next=user?.id||null;
 if(next===personalUser&&personalClient)return;
 const changed=next!==personalUser;personalEpoch++;personalClient=client;personalUser=next;personalBusy=false;personalNotice='';prepPending.clear();
 if(next){stock=Object.create(null);ratings=Object.create(null);prepared=[];personalReady=false;setTimeout(loadPersonal,0)}
 else{stock=Object.assign(Object.create(null),guestRead('stock',{}));ratings=Object.assign(Object.create(null),guestRead('ratings',{}));prepared=guestRead('history',[]);personalReady=true}
 refreshPersonalUi();window.creationSession?.(client,next);if(changed&&activeRecipe)closeModal();
};
function guestTransferRows(){
 const names=new Set(allIng), ids=new Set(data.filter(d=>!d.custom).map(d=>d.id));
 const s=Object.entries(guestRead('stock',{})||{}).filter(([i,v])=>names.has(i)&&Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=1000000).map(([ingredient_name,amount_ml])=>({ingredient_name,amount_ml:Number(amount_ml)}));
 const r=Object.entries(guestRead('ratings',{})||{}).filter(([i,v])=>ids.has(i)&&Number.isInteger(v)&&v>=1&&v<=5).map(([recipe_slug,rating])=>({recipe_slug,rating}));
 const c=data.filter(x=>x.custom&&!ratings[x.id]).map(x=>({creation_id:x.id.slice(7),rating:guestRead('ratings',{})?.[x.id]})).filter(x=>Number.isInteger(x.rating)&&x.rating>=1&&x.rating<=5);
 const raw=guestRead('history',[]);const h=(Array.isArray(raw)?raw:[]).filter(x=>x&&ids.has(x.recipe_slug)&&/^[0-9a-f-]{36}$/i.test(x.operation_id)&&Number.isInteger(x.servings)&&x.servings>=1&&x.servings<=100&&Number.isFinite(Date.parse(x.created_at))).slice(0,100).map(x=>({operation_id:x.operation_id,recipe_slug:x.recipe_slug,recipe_name:String(x.recipe_name||x.recipe_slug).slice(0,200),servings:x.servings,deducted:!!x.deducted,created_at:x.created_at}));
 return {s,r,h,c};
}
async function importGuestPersonal(){
 if(!personalUser||!personalClient||!personalReady||personalBusy||loading||loadFailed)return;
 const rows=guestTransferRows(),total=rows.c.length+rows.s.length+rows.r.length+rows.h.length;
 if(!total||!confirm(p24('Перенести гостевые остатки, оценки и историю с этого устройства в текущий аккаунт? Существующие данные не заменяются, история не списывает ингредиенты повторно.','Import guest stock, ratings and history from this device into this account? Existing records are not overwritten; history does not deduct again.')))return;
 const token=personalEpoch,uid=personalUser,client=personalClient;personalBusy=true;renderStockPanel();
 try{
  for(const [table,data,conflict] of [['mixlab_stock',rows.s,'user_id,ingredient_name'],['mixlab_ratings',rows.r,'user_id,recipe_slug'],['mixlab_creation_feedback',rows.c,'user_id,creation_id'],['mixlab_prepared',rows.h,'user_id,operation_id']]){
   if(token!==personalEpoch)return;if(!data.length)continue;
   const r=await client.from(table).upsert(data.map(x=>({...x,user_id:uid})),{onConflict:conflict,ignoreDuplicates:true});
   if(r.error)throw r.error;
  }
  if(token!==personalEpoch)return;
  await loadPersonal();
  if(token!==personalEpoch)return;
  for(const x of rows.s)if(Number(stock[x.ingredient_name])>0)selected.add(x.ingredient_name);
  persistState();personalNotice=p24('Гостевые данные перенесены. Существующие записи сохранены.','Guest data imported. Existing records preserved.');
 }catch(e){if(token===personalEpoch)personalNotice=p24('Импорт завершён не полностью. Повтори: существующие записи не заменятся.','Import incomplete. Retry; existing records will not be overwritten.')}
 finally{if(token===personalEpoch){personalBusy=false;refreshPersonalUi()}}
}
function guestImportMarkup(){
 if(!personalUser||!catalogOnline||loading||loadFailed)return '';
 const {s,r,h,c}=guestTransferRows();if(!c.length&&!s.length&&!r.length&&!h.length)return '';
 return '<div class="abv-box"><strong>'+p24('Данные гостя на этом устройстве','Guest data on this device')+'</strong><p class="muted">'+p24('Перенести только отсутствующие остатки, оценки и записи истории в текущий аккаунт.','Import only missing stock, ratings and history into the current account.')+'</p><button class="chip" onclick="importGuestPersonal()" '+(personalBusy?'disabled':'')+'>'+p24('Перенести гостевые данные','Import guest data')+'</button></div>';
}
function renderStockPanel(){
 const box=document.getElementById('stockPanel');if(!box)return;
 const title=document.getElementById('stockTitle');title.textContent=p24('Остатки в баре','Stock in your bar');
 if(!personalReady){box.innerHTML='<p class="muted">'+esc(personalNotice||p24('Загружаем остатки…','Loading stock…'))+'</p><button class="chip" onclick="loadPersonal()">'+p24('Повторить','Retry')+'</button>';return}
 const list=[...new Set([...selected,...Object.keys(stock)])].sort((a,b)=>ingName(a).localeCompare(ingName(b),lang));
 box.innerHTML='<p class="muted">'+p24('Укажи объём жидких ингредиентов в мл. Пустое поле означает «остаток неизвестен». Сухие продукты и дэши проверяются вручную. ','Enter liquid ingredient stock in ml. An empty field means unknown stock. Dry goods and dashes are checked manually. ')+(personalUser?p24('Синхронизируется с аккаунтом.','Synced with your account.'):p24('Гостевые данные хранятся на устройстве.','Guest data is stored on this device.'))+'</p>'+
 '<p id="stockNotice" role="status" class="muted">'+esc(personalNotice)+'</p>'+guestImportMarkup()+
 (list.length?'<div class="stock-list">'+list.map(i=>'<form class="stock-row" onsubmit="event.preventDefault();saveStock(decodeURIComponent(\''+partyArg(i)+'\'),this.elements.amount.value)"><label>'+esc(ingName(i))+'<span class="muted">'+(selected.has(i)?p24('В баре','In bar'):p24('Не отмечен в баре','Not selected'))+'</span></label><input name="amount" type="number" min="0" max="1000000" step="0.001" inputmode="decimal" aria-label="'+esc(ingName(i))+' · ml" placeholder="ml" value="'+(tracked(i)?stock[i]:'')+'"><button type="submit" class="chip" '+(personalBusy?'disabled':'')+'>'+p24('Сохранить','Save')+'</button></form>').join('')+'</div>':'<p class="muted">'+p24('Сначала отметь ингредиенты выше.','Select ingredients above first.')+'</p>');
}
async function saveStock(i,v){
 if(!personalReady||personalBusy)return;
 const n=v===''?null:Number(v);if(n!==null&&(!Number.isFinite(n)||n<0||n>1000000)){personalNotice=p24('Некорректный объём.','Invalid amount.');renderStockPanel();return}
 const token=personalEpoch;personalBusy=true;
 try{
  if(personalUser){const r=await personalClient.rpc('mixlab_stock_set_v1',{p_name:i,p_ml:n});if(r.error)throw r.error;if(token!==personalEpoch)return;stock=Object.assign(Object.create(null),r.data)}
  else{if(n===null)delete stock[i];else stock[i]=n;guestWrite('stock',stock)}
  if(n>0){selected.add(i);persistState()}personalNotice=p24('Остаток сохранён.','Stock saved.');
 }catch(e){if(token===personalEpoch)personalNotice=p24('Ошибка сохранения. Повтори.','Save failed. Retry.')}
 finally{if(token===personalEpoch){personalBusy=false;refreshPersonalUi()}}
}
function partyShort(x){if(!selected.has(x.name))return x.k==='ml'?x.a||true:true;if(x.k==='ml'&&tracked(x.name))return Math.max(0,x.a-Number(stock[x.name]));return false}
function stockPartyLabel(x){
 if(!selected.has(x.name))return p24('нет в баре','not in bar');
 if(x.k==='ml'&&tracked(x.name)){const n=Math.max(0,x.a-Number(stock[x.name]));return n>0?p24('докупить ','need ')+ml(n):p24('остатка достаточно','enough stock')}
 return p24('в баре · объём проверь','in bar · check stock');
}
const profileKeys=['sour','sweet','bitter','fresh','fruity'];
const profileNames=[['Кислотность','Sour'],['Сладость','Sweet'],['Горечь','Bitter'],['Свежесть','Fresh'],['Фруктовость','Fruity']];
const profileCache=new WeakMap();
function tasteProfile(d){
 if(profileCache.has(d))return profileCache.get(d);
 const scores=[0,0,0,0,0];let total=0,coverage=0;
 for(const x of measuredParts(d)){if(x.is_optional)continue;const q=quantity(x);if(!q)continue;const factors={ml:1,dash:.8,drop:.05,barspoon:5,tsp:5,pcs:2,leaf:.4,sprig:1,slice:3,piece:2,pinch:.3};const v=q.a*(factors[q.k]||1);total+=v;if(!Array.isArray(x.taste)||x.taste.length!==5)continue;coverage+=v;for(let i=0;i<5;i++)scores[i]+=v*Number(x.taste[i]||0)}
 const result=total>0&&coverage/total>=.6?scores.map(v=>Math.min(10,Math.round(10* (1-Math.exp(-2.5*v/(10*total)))))):null;profileCache.set(d,result);return result;
}
function profileMarkup(d){const v=tasteProfile(d);return '<div class="abv-box"><strong>'+p24('Расчётный вкусовой профиль','Estimated taste profile')+'</strong>'+(v?'<div class="taste-profile">'+v.map((x,i)=>'<div class="profile-row"><span>'+profileNames[i][lang==='ru'?0:1]+'</span><b>'+x+'/10</b><div class="profile-track"><div style="width:'+x*10+'%;background:'+['#a8c65e','#dba660','#a77751','#55b5ae','#ca737c'][i]+'"></div></div></div>').join('')+'</div><p class="muted">'+p24('Модель по составу и пропорциям. Это ориентир, а не результат дегустации.','Heuristic from ingredients and proportions, not a tasting measurement.')+'</p>':'<p class="muted">'+p24('Недостаточно количественных данных.','Insufficient quantity data.')+'</p>')+'</div>'}
function tastePriority(d,tag){const i=profileKeys.indexOf(tag),v=tasteProfile(d);return i>=0&&v?v[i]:tastes(d).has(tag)?1:0}
function similarity(a,b){const x=tasteProfile(a),y=tasteProfile(b);if(x&&y)return 1-x.reduce((s,v,i)=>s+Math.abs(v-y[i]),0)/50;const xs=tastes(a),ys=tastes(b);return [...xs].filter(x=>ys.has(x)).length/Math.max(1,new Set([...xs,...ys]).size)}
let recMode='forYou';
function changeRecMode(m){recMode=m;renderRecommendations()}
function renderRecommendations(){
 const box=document.getElementById('recommendations');if(!box)return;
 const liked=data.filter(d=>favorites.has(d.id)||Number(ratings[d.id])>=4).slice(0,25),made=new Set(prepared.map(x=>x.recipe_slug));
 const items=data.filter(d=>recMode!=='new'||(!made.has(d.id)&&!favorites.has(d.id))).filter(d=>recMode!=='similar'||!liked.some(x=>x.id===d.id)).map(d=>{const missing=missingFor(d).length,match=liked.length?Math.max(...liked.map(x=>similarity(d,x))):0;return {d,missing,match,score:recMode==='similar'?match*20-missing:recMode==='new'?match*8-missing*3+(d.verified==='verified'?2:0):match*10-missing*4+(favorites.has(d.id)?1:0)+(ratings[d.id]>=4?2:0)}}).sort((a,b)=>b.score-a.score||a.d.id.localeCompare(b.d.id)).slice(0,6);
 box.innerHTML='<div class="chips">'+[['forYou','Для тебя','For you'],['similar','Похожие на любимые','Similar favorites'],['new','Новое для тебя','New for you']].map(([m,a,b])=>'<button class="chip '+(m===recMode?'active':'')+'" aria-pressed="'+(m===recMode)+'" onclick="changeRecMode(\''+m+'\')">'+p24(a,b)+'</button>').join('')+'</div>'+
 (recMode==='similar'&&!liked.length?'<p class="muted">'+p24('Добавь любимые коктейли или поставь оценки 4–5.','Add favorites or rate cocktails 4–5.')+'</p>':items.length?'<div class="rec-grid">'+items.map(({d,missing,match})=>'<article class="mix-card"><div class="mix-card-head">'+picture(d)+'<div><h4>'+esc(lang==='ru'?d.ru:d.name)+'</h4>'+tasteBadges(d)+'<div class="muted">'+(missing?p24('Докупить: ','Missing: ')+missing:p24('Есть в баре','In bar'))+(liked.length?' · '+p24('похожий профиль','similar profile')+' '+Math.round(match*100)+'%':'')+'</div></div></div><button class="chip" onclick="openRecipe(decodeURIComponent(\''+partyArg(d.id)+'\'))">'+p24('Рецепт','Recipe')+'</button></article>').join('')+'</div>':'<p class="muted">'+p24('Загружаем каталог…','Loading catalog…')+'</p>');
 queueMicrotask(watchPhotos);
}
function prepUuid(){if(crypto.randomUUID)return crypto.randomUUID();const b=crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;const h=Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');return [h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join('-')}
function prepMarkup(d,details){
 const n=recipePortions.get(d.id)||1,needs=mlNeeds(details?.parts,n),short=[...needs].filter(([i,v])=>!tracked(i)||Number(stock[i])+1e-6<v),can=personalReady&&needs.size>0&&!short.length&&!personalBusy;
 return '<div class="abv-box"><strong>'+p24('Приготовление и оценка','Preparation & rating')+'</strong><p class="muted">'+(short.length?p24('Для списания введи достаточные остатки: ','Track enough stock for: ')+short.map(([i,v])=>esc(ingName(i))+' ('+ml(v)+')').join(', '):needs.size?p24('Списываются только точные объёмы в мл. Диапазоны и остальные меры проверь вручную.','Only exact ml values are deducted. Check ranges and other units manually.'):p24('Нет точных объёмов для списания.','No precise volumes to deduct.'))+'</p><div class="actions"><button class="primary" '+(can?'':'disabled')+' onclick="recordPreparation(true)">'+p24('Приготовил · списать','Made · deduct')+'</button><button class="secondary" '+(personalReady&&!personalBusy?'':'disabled')+' onclick="recordPreparation(false)">'+p24('Приготовил без списания','Made · no deduction')+'</button></div><p id="prepNotice" role="status" class="muted"></p><div class="rating-pills" aria-label="'+p24('Моя оценка','My rating')+'">'+([1,2,3,4,5].map(i=>'<button class="chip '+(ratings[d.id]===i?'active':'')+'" aria-pressed="'+(ratings[d.id]===i)+'" onclick="rateRecipe('+i+')" '+(!personalReady?'disabled':'')+'>'+i+' ★</button>').join(''))+'</div></div>'
}
async function recordPreparation(deduct){
 const id=activeRecipe,d=data.find(x=>x.id===id),parts=detailCache.get(id)?.parts,n=recipePortions.get(id)||1;if(!d||!parts||personalBusy||!personalReady)return;
 const needs=mlNeeds(parts,n);if(deduct&&(!needs.size||[...needs].some(([i,v])=>!tracked(i)||stock[i]+1e-6<v)))return;
 if(!confirm(p24('Записать приготовление '+n+' порц. '+(deduct?'и списать измеренные жидкости?':'без списания?'),'Record '+n+' serving(s) '+(deduct?'and deduct measured liquids?':'without deduction?'))))return;
 const token=personalEpoch,key=JSON.stringify([personalUser,id,n,deduct]);let op=prepPending.get(key);try{op=op||localStorage.getItem('mixlab_prepare_pending_'+key)}catch{}op=op||prepUuid();prepPending.set(key,op);try{localStorage.setItem('mixlab_prepare_pending_'+key,op)}catch{}personalBusy=true;
 const msg=()=>document.getElementById('prepNotice');if(msg())msg().textContent=p24('Сохраняем…','Saving…');
 try{
  if(personalUser){const r=await personalClient.rpc('mixlab_prepare_v1',{p_slug:id,p_servings:n,p_deduct:deduct,p_operation:op});if(r.error)throw r.error;if(token!==personalEpoch)return;stock=Object.assign(Object.create(null),r.data);const h=await personalClient.from('mixlab_prepared').select('operation_id,recipe_slug,recipe_name,servings,deducted,created_at').order('created_at',{ascending:false}).limit(100);if(token!==personalEpoch)return;if(!h.error)prepared=h.data}
  else if(!prepared.some(x=>x.operation_id===op)){if(deduct)for(const [i,v] of needs)stock[i]=Math.max(0,Math.round((stock[i]-v)*1000)/1000);prepared.unshift({operation_id:op,recipe_slug:id,recipe_name:d.ru,servings:n,deducted:deduct,created_at:new Date().toISOString()});prepared=prepared.slice(0,100);guestWrite('stock',stock);guestWrite('history',prepared)}
  prepPending.delete(key);try{localStorage.removeItem('mixlab_prepare_pending_'+key)}catch{}personalNotice=p24('Приготовление записано.','Preparation saved.');personalBusy=false;refreshPersonalUi();if(activeRecipe===id){displayRecipe(id);if(msg())msg().textContent=personalNotice}
 }catch(e){if(token===personalEpoch&&msg())msg().textContent=p24('Не удалось подтвердить запись. Повтори ту же операцию — повторного списания не будет при уже сохранённой записи.','Could not confirm operation. Retry the same action; a saved operation will not deduct twice.')}
 finally{if(token===personalEpoch)personalBusy=false}
}
async function rateRecipe(v){const id=activeRecipe;if(!id||!personalReady||personalBusy||!Number.isInteger(v)||v<1||v>5)return;const token=personalEpoch;personalBusy=true;try{if(personalUser){const r=id.startsWith('custom:')?await personalClient.from('mixlab_creation_feedback').upsert({user_id:personalUser,creation_id:id.slice(7),rating:v},{onConflict:'user_id,creation_id'}):await personalClient.from('mixlab_ratings').upsert({user_id:personalUser,recipe_slug:id,rating:v},{onConflict:'user_id,recipe_slug'});if(r.error)throw r.error;if(token!==personalEpoch)return}ratings[id]=v;if(!personalUser)guestWrite('ratings',ratings);personalBusy=false;renderRecommendations();if(activeRecipe===id)displayRecipe(id)}catch(e){const msg=document.getElementById('prepNotice');if(token===personalEpoch&&msg)msg.textContent=p24('Ошибка сохранения оценки.','Rating save failed.')}finally{if(token===personalEpoch)personalBusy=false}}
function renderHistory(){const box=document.getElementById('historyBody');if(!box)return;box.innerHTML=prepared.length?prepared.map(x=>'<div class="party-row"><div><strong>'+esc(x.recipe_name)+'</strong><div class="muted">'+new Date(x.created_at).toLocaleDateString(lang==='ru'?'ru-RU':'en-US')+' · '+x.servings+' '+p24('порц.','servings')+' · '+(x.deducted?p24('Со списанием','Deducted'):p24('Без списания','Not deducted'))+'</div></div></div>').join(''):'<p class="muted">'+p24('История пока пуста. Отметь приготовление в карточке рецепта.','No history yet. Record preparation in a recipe card.')+'</p>'}
