(function(){
 let client=null,uid=null,seq=0,editSeq=0,editing=null,search='',quality='all',limit=50;
 window.mixlabAdminAllowed=false;
 const el=id=>document.getElementById(id);
 const msg=s=>{if(el('adminMessage'))el('adminMessage').textContent=s};
 window.mixlabAdminSession=async function(sb,user){
  const token=++seq;client=sb;uid=user?.id||null;window.mixlabAdminAllowed=false;el('adminNav').hidden=true;
  editing=null;editSeq++;
  if(!uid){if(activeScreen==='admin')switchView('catalog');return}
  try{
   const r=await client.from('mixlab_admins').select('user_id').eq('user_id',uid).maybeSingle();
   if(seq!==token)return;
   window.mixlabAdminAllowed=!!r.data&&!r.error;
   el('adminNav').hidden=!window.mixlabAdminAllowed;
   if(window.mixlabAdminAllowed&&location.hash==='#admin')switchView('admin',false);
   else if(!window.mixlabAdminAllowed&&activeScreen==='admin')switchView('catalog');
  }catch{if(seq===token&&activeScreen==='admin')switchView('catalog')}
 };
 const access=()=>window.mixlabAdminAllowed&&!!client&&!!uid;
 window.renderAdmin=function(){
  if(!access())return;
  const box=el('adminBody');
  const result=data.filter(d=>!d.custom&&(quality==='all'||d.verified===quality)&&clean(d.name+' '+d.ru+' '+d.id).includes(clean(search))).sort((a,b)=>a.name.localeCompare(b.name));
  const count=v=>data.filter(d=>d.verified===v).length;
  box.innerHTML='<div class="admin-stats"><span>Всего: '+data.filter(d=>!d.custom).length+'</span><span>Сверены: '+count('verified')+'</span><span>Редакционно проверены: '+count('reviewed')+'</span><span>Не сверены: '+count('unverified')+'</span></div>'+
  '<div class="admin-search"><input type="search" id="adminSearch" placeholder="Название коктейля" value="'+esc(search)+'"><select id="adminQuality" class="filter"><option value="all">Все статусы</option><option value="verified">Сверен с источником</option><option value="reviewed">Редакционно проверен</option><option value="unverified">Требует сверки</option></select><button class="secondary" id="adminFind">Найти</button></div><p id="adminMessage" role="status"></p><div id="adminEditor"></div>'+
  '<p class="muted">Найдено: '+result.length+'</p><div class="admin-results">'+result.slice(0,limit).map(d=>'<div class="party-row"><div><strong>'+esc(d.ru)+'</strong> '+qualityBadge(d)+'<div class="muted">'+esc(d.name)+' · '+(d.media?'Своё фото':'Внешнее фото / иллюстрация')+'</div></div><button class="chip" onclick="adminEdit(decodeURIComponent(\''+partyArg(d.id)+'\'))">Редактировать</button></div>').join('')+'</div>'+
  (result.length>limit?'<button id="adminMore" class="secondary">Показать ещё</button>':'');
  el('adminQuality').value=quality;const find=()=>{search=el('adminSearch').value;quality=el('adminQuality').value;limit=50;editing=null;editSeq++;renderAdmin()};
  el('adminFind').onclick=find;el('adminQuality').onchange=find;el('adminSearch').onkeydown=e=>{if(e.key==='Enter')find()};
  if(el('adminMore'))el('adminMore').onclick=()=>{limit+=50;renderAdmin()};
  if(editing)showEditor(editing);
 };
 window.adminEdit=async function(id){
  if(!access())return;const ticket=++editSeq,session=seq;msg('Загружаем рецепт…');
  try{
   const {data:r,error}=await client.from('recipes').select('id,slug,name_en,name_ru,description_en,description_ru,instructions_en,instructions_ru,source_name,source_url,verification_status,review_note,review_url,recipe_ingredients(id,amount,unit,raw_measure,is_optional,sort_order,ingredients(id,name_en,name_ru,abv_low,abv_high))').eq('slug',id).single();
   if(ticket!==editSeq||session!==seq||!access())return;
   if(error)throw error;
   editing=r;showEditor(r);msg('');el('adminEditor').scrollIntoView({block:'start',behavior:'smooth'});
  }catch(e){if(ticket===editSeq)msg('Не удалось открыть рецепт: '+(e.message||e))}
 };
 const fields=[['name_ru','Название RU'],['name_en','Название EN'],['description_ru','Описание RU',true],['description_en','Описание EN',true],['instructions_ru','Приготовление RU',true],['instructions_en','Приготовление EN',true],['source_name','Название источника'],['source_url','URL первоисточника'],['review_url','URL сверки'],['review_note','Примечание о сверке',true]];
 function showEditor(r){
  el('adminEditor').innerHTML='<div class="admin-editor"><h3>'+esc(r.name_ru)+'</h3><form id="adminRecipeForm" class="admin-fields">'+fields.map(([k,label,multi])=>'<label>'+label+(multi?'<textarea name="'+k+'" rows="3">'+esc(r[k]||'')+'</textarea>':'<input name="'+k+'" '+(k.endsWith('_url')?'type="url"':'')+' value="'+esc(r[k]||'')+'">')+'</label>').join('')+
  '<label>Статус<select name="verification_status"><option value="unverified">Требует сверки</option><option value="reviewed">Редакционно проверен</option><option value="verified">Сверен с источником</option></select></label><button class="primary" type="submit">Сохранить рецепт</button></form><h3>Ингредиенты и количества</h3>'+
  r.recipe_ingredients.sort((a,b)=>a.sort_order-b.sort_order).map((x,i)=>'<form class="admin-ingredient" id="adminPart'+i+'"><strong>'+esc(x.ingredients.name_ru)+'</strong><label>Количество<input name="amount" type="number" min="0" step="any" value="'+esc(x.amount??'')+'"></label><label>Единица<input name="unit" value="'+esc(x.unit||'')+'"></label><label>Исходная мера<input name="raw_measure" value="'+esc(x.raw_measure||'')+'"></label><label><input name="is_optional" type="checkbox" '+(x.is_optional?'checked':'')+'> Необязательный</label><button type="submit" class="chip">Сохранить меру</button></form>').join('')+
  '<h3>Фото в собственном хранилище</h3><p class="muted">Загружай свои фотографии или изображения с разрешением на публикацию. JPG, PNG, WebP до 3 МБ. Файл заменит текущее фото.</p><form id="adminPhotoForm" class="admin-fields"><input id="adminPhoto" type="file" accept="image/jpeg,image/png,image/webp" required><button type="submit" class="primary">Загрузить фото</button></form><button class="secondary" id="adminClose">Закрыть редактор</button></div>';
  const form=el('adminRecipeForm');form.elements.verification_status.value=r.verification_status;
  const save=async (form,job,success)=>{if(!access())return;const token=seq;const btn=form.querySelector('button[type="submit"]');btn.disabled=true;msg('Сохраняем…');try{await job();if(token===seq)msg(success)}catch(e){if(token===seq)msg('Ошибка: '+(e.message||e))}finally{btn.disabled=false}};
  const applyResult=(res)=>{if(res.error)throw res.error;if(!res.data?.length)throw Error('Изменение не разрешено или запись не найдена')};
  const refresh=()=>{detailCache.delete(r.slug);loadCatalogFromDatabase()};
  form.onsubmit=e=>{e.preventDefault();save(form,async()=>{
   const patch=Object.fromEntries(new FormData(form));if(patch.verification_status==='verified'&&(!/^https:\/\//.test(patch.review_url)||!patch.review_note.trim()))throw Error('Для статуса «сверен» укажи ссылку на источник и результат сверки.');
   for(const k of ['source_url','review_url'])if(patch[k]&&!/^https?:\/\//.test(patch[k]))throw Error('Ссылка должна начинаться с http:// или https://');
   if(!patch.name_en.trim()||!patch.name_ru.trim())throw Error('Название не может быть пустым.');
   applyResult(await client.from('recipes').update(patch).eq('id',r.id).select('id'));Object.assign(r,patch);refresh();
  },'Рецепт сохранён.')};
  r.recipe_ingredients.forEach((x,i)=>{const f=el('adminPart'+i);f.onsubmit=e=>{e.preventDefault();save(f,async()=>{const v=new FormData(f);const amount=v.get('amount')===''?null:Number(v.get('amount'));if(amount!==null&&(!Number.isFinite(amount)||amount<=0))throw Error('Количество должно быть положительным.');const patch={amount,unit:v.get('unit').trim()||null,raw_measure:v.get('raw_measure').trim()||null,is_optional:v.has('is_optional')};applyResult(await client.from('recipe_ingredients').update(patch).eq('id',x.id).select('id'));Object.assign(x,patch);refresh()},'Количество сохранено.')}});
  el('adminPhotoForm').onsubmit=e=>{e.preventDefault();const f=e.currentTarget;save(f,async()=>{
   const file=el('adminPhoto').files[0];if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>3000000)throw Error('Нужен JPG, PNG или WebP до 3 МБ.');
   const img=await createImageBitmap(file);if(img.width<50||img.height<50||img.width*img.height>16000000){img.close();throw Error('Недопустимый размер изображения.')}img.close();
   const bytes=new Uint8Array(await file.arrayBuffer()),chunks=[];for(let i=0;i<bytes.length;i+=8192)chunks.push(Array.from(bytes.subarray(i,i+8192),b=>b.toString(16).padStart(2,'0')).join(''));
   applyResult(await client.from('mixlab_media').upsert({media_key:r.slug,recipe_id:r.id,mime:file.type,image_kind:'image',content:'\\x'+chunks.join('')},{onConflict:'media_key'}).select('media_key'));
   photoCache.delete(r.slug);refresh();
  },'Фото загружено в Supabase.')};
  el('adminClose').onclick=()=>{editing=null;editSeq++;el('adminEditor').innerHTML=''};
 }
})();
