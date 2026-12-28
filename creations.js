(function(){
 let client=null,owner=null,epoch=0,mode='public',list=[],editing=null,busy=false,photo=null;
 const $=id=>document.getElementById(id), tr=(ru,en)=>p24(ru,en), statusLabel=s=>({private:tr('Приватный','Private'),pending:tr('На модерации','Pending review'),approved:tr('Опубликован','Published'),rejected:tr('Отклонён','Rejected')})[s]||s;
 const err=e=>e?.message||String(e);
 function notice(s){const x=$('creationNotice');if(x)x.textContent=s}
 let catalogEpoch=0, abvLookup=null;
 const recipeStyle=r=>r.style==='Shot'?'Shot':'Cocktail';
 const styleLabel=style=>style==='Shot'?tr('Шот','Shot'):tr('Коктейль','Cocktail');
 function resetCustom(){
  catalogEpoch++;
  for(const id of [...detailCache.keys()])if(id.startsWith('custom:'))detailCache.delete(id);
  for(const id of [...detailPending.keys()])if(id.startsWith('custom:'))detailPending.delete(id);
  for(const id of [...partyErrors])if(id.startsWith('custom:'))partyErrors.delete(id);
  communityCatalog=[];
  if(typeof combineCatalog==='function')combineCatalog();
 }
 window.creationSession=(sb,uid)=>{
  client=sb;owner=uid;epoch++;editing=null;photo=null;list=[];busy=false;mode=owner?'mine':'public';
  abvLookup=null;resetCustom();setTimeout(()=>{window.loadCommunityCatalog();if(activeScreen==='creations')window.loadCreations()},0)
 };
 async function fetchPages(q,stale,byDate=true){
  const data=[],seen=new Set();
  if(byDate)q=q.order('created_at',{ascending:false});
  q=q.order('id');
  for(let offset=0;!stale();offset+=200){
   const page=await q.range(offset,offset+199);
   if(page.error)throw page.error;
   for(const row of page.data)if(!seen.has(row.id)){seen.add(row.id);data.push(row)}
   if(page.data.length<200)break;
  }
  return {data};
 }
 function allowed(r){return r.status==='approved'||(owner&&r.owner_id===owner)}
 function ingredientMeta(){
  const m=new Map();for(const d of baseCatalog)for(const x of d.measures||[])if(!m.has(x.name)||x.taste)m.set(x.name,x);return m
 }
 function ingredientAbv(){
  if(abvLookup)return abvLookup;
  const request=fetchPages(client.from('ingredients').select('id,name_en,abv_low,abv_high'),()=>false,false)
    .then(({data})=>{
      const lookup=new Map(data.map(row=>[row.name_en,row]));
      for(const row of data){
       const name=canonical(row.name_en);
       if(!lookup.has(name))lookup.set(name,row);
      }
      return lookup;
    })
    .catch(error=>{
      if(abvLookup===request)abvLookup=null;
      console.warn('Ingredient ABV',error);
      return new Map();
    });
  abvLookup=request;
  return request;
 }
 function creationParts(rows,meta,abv){
  return rows.map((row,sort_order)=>{
   const name=canonical(row.name);
   return {name,amount:row.amount==null?null:Number(row.amount),unit:row.unit,is_optional:false,sort_order,
    taste:meta.get(name)?.taste||null,ingredients:abv.get(name)||abv.get(row.name)};
  });
 }
 function creationMeasure({amount,unit}){
  if(amount==null||!Number.isFinite(amount)||amount<=0)return '—';
  return units[unit]?fmtQty(amount,unit):[amount,unit].filter(Boolean).join(' ');
 }
 function creationStrength(parts){
  const range=abvRange(parts);
  if(!range)return null;
  const midpoint=(range.lo+range.hi)/2;
  if(midpoint<12)return 'low';
  return midpoint<30?'medium':'high';
 }
 window.loadCommunityCatalog=async()=>{
  if(!client)return;const ticket=++catalogEpoch;
  try{
   let q=client.from('mixlab_creations').select('id,name,parts,status,style,owner_id,created_at');
   q=owner?q.or('status.eq.approved,owner_id.eq.'+owner):q.eq('status','approved');
   const r=await fetchPages(q,()=>ticket!==catalogEpoch);
   if(ticket!==catalogEpoch)return;
   const abv=r.data.length?await ingredientAbv():new Map();
   if(ticket!==catalogEpoch||r.error)return;
   const meta=ingredientMeta();
   for(const id of [...detailCache.keys()])if(id.startsWith('custom:'))detailCache.delete(id);
  for(const id of [...detailPending.keys()])if(id.startsWith('custom:'))detailPending.delete(id);
   for(const id of [...partyErrors])if(id.startsWith('custom:'))partyErrors.delete(id);
   communityCatalog=(r.data||[]).filter(allowed).map(r=>{
    const parts=creationParts(r.parts,meta,abv);
    const name=String(r.name);
    return {id:'custom:'+r.id,name,ru:name,style:recipeStyle(r),flavor:'',level:parts.length<=3?'Легко':'Средне',strength:creationStrength(parts),desc:tr('Рецепт сообщества','Community recipe'),enDesc:'Community recipe',ingredients:parts.map(x=>x.name),ruIng:parts.map(x=>ingName(x.name)),amounts:parts.map(creationMeasure),optional:parts.map(()=>false),measures:parts,custom:true,customStatus:r.status};
   });
   if(activeRecipe?.startsWith('custom:')&&!communityCatalog.some(x=>x.id===activeRecipe))closeModal();
   combineCatalog();
   if(location.hash.startsWith('#recipe/custom%3A')||location.hash.startsWith('#recipe/custom:')){try{const id=decodeURIComponent(location.hash.slice(8));if(data.some(x=>x.id===id)&&activeRecipe!==id)openRecipe(id)}catch{}}
  }catch(e){console.warn('Community catalog',e)}
 };
 window.customRecipeDetails=async id=>{
  const ticket=catalogEpoch;
  if(!client||!/^custom:[0-9a-f-]{36}$/i.test(id))throw Error('Recipe unavailable');
  const r=await fetchOne(id.slice(7));
  if(ticket!==catalogEpoch||!allowed(r))throw Error('Recipe unavailable');
  const abv=await ingredientAbv();
  if(ticket!==catalogEpoch)throw Error('Recipe unavailable');
  const parts=creationParts(r.parts,ingredientMeta(),abv).map(part=>({...part,raw_measure:creationMeasure(part)}));
  const detail={parts,instructions_ru:r.instructions,instructions_en:r.instructions,source_name:tr('Авторский рецепт','Community recipe'),source_url:'',photo_data:r.photo_data};
  detailCache.set(id,detail);return detail
 };
 function access(){return !!client}
 window.loadCreations=async ()=>{
  const ticket=++epoch;const box=$('creationBody');if(!box)return;box.innerHTML='<p class="muted">'+tr('Загружаем рецепты…','Loading recipes…')+'</p>';
  if(!access()){box.innerHTML='<p class="muted">'+tr('Сервис недоступен.','Service unavailable.')+'</p><button class="chip" onclick="loadCreations()">'+tr('Повторить','Retry')+'</button>';return}
  try{
   let q=client.from('mixlab_creations').select('id,name,status,style,parts,created_at');
   q=mode==='mine'&&owner?q.eq('owner_id',owner):q.eq('status','approved');
   const r=await fetchPages(q,()=>ticket!==epoch);
   if(ticket!==epoch)return;if(r.error)throw r.error;list=r.data||[];render();
  }catch(e){if(ticket===epoch)box.innerHTML='<p class="muted">'+esc(err(e))+'</p><button class="chip" onclick="loadCreations()">'+tr('Повторить','Retry')+'</button>'}
 };
 window.creationMode=m=>{mode=m==='mine'&&owner?'mine':'public';editing=null;loadCreations()};
 window.refreshCreationLanguage=()=>{if(!$('creationForm'))render()};
 function render(){
  $('creationsTitle').textContent=tr('Мои рецепты и сообщество','My recipes & community');
  $('creationBody').innerHTML='<div class="chips"><button class="chip '+(mode==='public'?'active':'')+'" onclick="creationMode(\'public\')">'+tr('Сообщество','Community')+'</button><button class="chip '+(mode==='mine'?'active':'')+'" onclick="creationMode(\'mine\')" '+(!owner?'disabled':'')+'>'+tr('Мои рецепты','My recipes')+'</button>'+(owner?'<button class="primary" onclick="createRecipe()">'+tr('Новый рецепт','New recipe')+'</button>':'<button class="secondary" onclick="openAccount()">'+tr('Войти для создания','Sign in to create')+'</button>')+'</div><p class="muted">'+tr('Публичные рецепты появляются только после одобрения администратором. Приватные видны только автору.','Public recipes require administrator approval. Private recipes are visible only to their author.')+'</p><p id="creationNotice" role="status"></p><div id="creationEditor"></div><div id="creationReader"></div>'+
  (list.length?list.map(r=>'<article class="party-row"><div><strong>'+esc(r.name)+'</strong><div class="muted">'+styleLabel(recipeStyle(r))+' · '+r.parts.length+' '+tr('ингр.','ingredients')+' · '+esc(statusLabel(r.status))+'</div></div><div class="actions"><button class="chip" onclick="viewCreation(\''+r.id+'\')">'+tr('Открыть','Open')+'</button>'+(mode==='mine'?'<button class="chip" onclick="editCreation(\''+r.id+'\')">'+tr('Редактировать','Edit')+'</button><button class="chip" onclick="deleteCreation(\''+r.id+'\')">'+tr('Удалить','Delete')+'</button>':'')+'</div></article>').join(''):'<p class="muted">'+tr('Рецептов пока нет.','No recipes yet.')+'</p>');
 }
 async function fetchOne(id){const r=await client.from('mixlab_creations').select('id,name,instructions,parts,status,style,photo_data,owner_id').eq('id',id).single();if(r.error)throw r.error;return r.data}
 function imageMarkup(r){return typeof r.photo_data==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(r.photo_data)?'<img class="creation-image" src="'+esc(r.photo_data)+'" alt="'+esc(r.name)+'" loading="lazy">':''}
 function contentMarkup(r){return imageMarkup(r)+'<h3>'+esc(r.name)+'</h3><div class="muted">'+esc(statusLabel(r.status))+' · '+styleLabel(recipeStyle(r))+'</div><ul class="recipe">'+r.parts.map(x=>'<li>'+esc(ingName(canonical(x.name)))+' — '+esc(x.amount)+' '+esc(units[x.unit]?.[lang==='ru'?0:1]||x.unit)+'</li>').join('')+'</ul><p class="creation-instructions">'+esc(r.instructions)+'</p>'}
 window.viewCreation=async id=>{const t=epoch;try{const r=await fetchOne(id);if(t!==epoch)return;$('creationReader').innerHTML='<div class="admin-editor">'+contentMarkup(r)+'<button class="primary" onclick="openRecipe(\'custom:'+r.id+'\')">'+tr('Открыть в конструкторе / план','Open full recipe / plan')+'</button> <button class="chip" onclick="document.getElementById(\'creationReader\').innerHTML=\'\'">'+tr('Закрыть','Close')+'</button></div>';$('creationReader').scrollIntoView({block:'start',behavior:scrollBehavior()})}catch(e){if(t===epoch)notice(err(e))}};
 window.createRecipe=()=>{if(!owner)return;editing=null;photo=null;editor({name:'',instructions:'',parts:[],status:'private'})};
 window.editCreation=async id=>{const t=epoch;try{const r=await fetchOne(id);if(t!==epoch||r.owner_id!==owner)return;editing=r.id;photo=r.photo_data||null;editor(r)}catch(e){if(t===epoch)notice(err(e))}};
 function options(name){return [...new Set([...allIng,name].filter(Boolean))].sort((a,b)=>ingName(a).localeCompare(ingName(b),lang)).map(x=>'<option value="'+esc(x)+'" '+(x===name?'selected':'')+'>'+esc(ingName(x))+'</option>').join('')}
 function partRow(x={name:'',amount:30,unit:'ml'}){return '<div class="creation-part"><input type="search" class="part-search" oninput="searchPart(this)" placeholder="'+tr('Бренд или ингредиент','Brand or ingredient')+'"><select name="ingredient" required>'+options(x.name)+'</select><input aria-label="'+tr('Количество','Amount')+'" name="amount" type="number" min=".001" max="10000" step=".001" value="'+esc(x.amount)+'" required><select aria-label="'+tr('Единица','Unit')+'" name="unit">'+['ml','pcs','dash','drop','barspoon','slice','pinch'].map(k=>'<option value="'+k+'" '+(x.unit===k?'selected':'')+'>'+units[k][lang==='ru'?0:1]+'</option>').join('')+'</select><button class="chip" type="button" aria-label="'+tr('Удалить ингредиент','Remove ingredient')+'" onclick="this.closest(\'.creation-part\').remove()">✕</button></div>'}
 function editor(r){
  $('creationReader').innerHTML='';$('creationEditor').innerHTML='<form id="creationForm" class="admin-editor"><h3>'+tr('Редактор рецепта','Recipe editor')+'</h3><div class="admin-fields"><label>'+tr('Название','Name')+'<input name="name" required maxlength="120" value="'+esc(r.name)+'"></label><label>'+tr('Тип напитка','Drink type')+'<select name="style">'+['Cocktail','Shot'].map(style=>'<option value="'+style+'" '+(recipeStyle(r)===style?'selected':'')+'>'+styleLabel(style)+'</option>').join('')+'</select></label><label>'+tr('Доступ','Visibility')+'<select name="status"><option value="private">'+tr('Только мне','Private')+'</option><option value="pending" '+(['approved','pending'].includes(r.status)?'selected':'')+'>'+tr('На публикацию (модерация)','Submit for publication')+'</option></select></label><label>'+tr('Приготовление','Instructions')+'<textarea name="instructions" required maxlength="4000" rows="5">'+esc(r.instructions)+'</textarea></label><label>'+tr('Своя фотография (необязательно)','Your photo (optional)')+'<input id="creationPhoto" type="file" accept="image/jpeg,image/png,image/webp"></label></div><div id="creationPhotoPreview">'+imageMarkup({photo_data:photo,name:r.name})+'</div><button type="button" class="chip" onclick="clearCreationPhoto()">'+tr('Убрать фото','Remove photo')+'</button><h4>'+tr('Ингредиенты на 1 порцию','Ingredients per serving')+'</h4><div id="creationParts">'+(r.parts.length?r.parts.map(partRow).join(''):partRow())+'</div><button type="button" class="chip" onclick="appendCreationPart()">'+tr('+ Ингредиент','+ Ingredient')+'</button><p class="muted">'+tr('При публикации подтвердите, что имеете право разместить фотографию. После редактирования опубликованный рецепт снова отправляется на модерацию.','Publish only images you have permission to share. Editing a published recipe requires review again.')+'</p><div class="actions"><button class="primary" type="submit">'+tr('Сохранить','Save')+'</button><button class="secondary" type="button" onclick="document.getElementById(\'creationEditor\').innerHTML=\'\'">'+tr('Отмена','Cancel')+'</button></div></form>';
  $('creationForm').onsubmit=save;$('creationEditor').scrollIntoView({block:'start',behavior:scrollBehavior()});
 }
 window.appendCreationPart=()=>{if($('creationParts').children.length<30)$('creationParts').insertAdjacentHTML('beforeend',partRow())};
 window.clearCreationPhoto=()=>{photo=null;$('creationPhoto').value='';$('creationPhotoPreview').innerHTML=''};
 async function imageData(file){if(!file)return photo;if(file.size>4000000||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error(tr('Выбери JPG, PNG или WebP до 4 МБ.','Choose JPG, PNG or WebP up to 4 MB.'));const img=await createImageBitmap(file);try{if(img.width*img.height>16000000||img.width<50||img.height<50)throw Error(tr('Недопустимые размеры изображения.','Invalid image dimensions.'));const ratio=Math.min(1,800/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*ratio);c.height=Math.round(img.height*ratio);c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/webp',.8)}finally{img.close()}}
 async function save(e){e.preventDefault();if(!owner||busy)return;const t=epoch,form=e.currentTarget,btn=form.querySelector('[type="submit"]'),v=new FormData(form);busy=true;btn.disabled=true;notice(tr('Сохраняем…','Saving…'));
  try{
   const parts=[...$('creationParts').querySelectorAll('.creation-part')].map(x=>({name:x.querySelector('[name=ingredient]').value,amount:Number(x.querySelector('[name=amount]').value),unit:x.querySelector('[name=unit]').value}));
   if(!parts.length||parts.some(x=>!x.name||!Number.isFinite(x.amount)||x.amount<=0))throw Error(tr('Заполни ингредиенты.','Complete ingredients.'));
   const payload={name:v.get('name').trim(),instructions:v.get('instructions').trim(),parts,style:recipeStyle({style:v.get('style')}),status:v.get('status'),photo_data:await imageData($('creationPhoto').files[0])};
   if(t!==epoch)return;
   const q=editing?client.from('mixlab_creations').update(payload).eq('id',editing).eq('owner_id',owner):client.from('mixlab_creations').insert(payload);
   const r=await q.select('id');if(t!==epoch)return;if(r.error)throw r.error;if(!r.data?.length)throw Error(tr('Запись не изменена.','Record not changed.'));
   editing=null;mode='mine';await window.loadCommunityCatalog();await loadCreations();notice(tr('Рецепт сохранён.','Recipe saved.'));
  }catch(e){if(t===epoch)notice(err(e))}finally{if(t===epoch)busy=false;else busy=false;btn.disabled=false}
 }
 window.deleteCreation=async id=>{if(!owner||!confirm(tr('Удалить рецепт?','Delete recipe?')))return;const t=epoch;try{const r=await client.from('mixlab_creations').delete().eq('id',id).eq('owner_id',owner).select('id');if(t!==epoch)return;if(r.error||!r.data?.length)throw r.error||Error('No record changed');await window.loadCommunityCatalog();await loadCreations()}catch(e){if(t===epoch)notice(err(e))}};
 let modEpoch=0;
 window.renderModeration=async(page=0)=>{const box=$('moderationBody');if(!box||!window.mixlabAdminAllowed||!client)return;const t=++modEpoch;box.innerHTML='<h3>'+tr('Модерация сообщества','Community moderation')+'</h3><p class="muted">'+tr('Загружаем…','Loading…')+'</p>';try{
  const r=await client.from('mixlab_creations').select('id,name,instructions,parts,status,style,photo_data').in('status',['pending','approved']).order('created_at',{ascending:false}).order('id').range(page*12,page*12+12);
  if(t!==modEpoch||!window.mixlabAdminAllowed)return;if(r.error)throw r.error;
  box.innerHTML='<h3>'+tr('Модерация сообщества','Community moderation')+'</h3>'+(r.data.length?r.data.slice(0,12).map(x=>'<details class="admin-editor"><summary>'+esc(x.name)+' · '+esc(statusLabel(x.status))+'</summary>'+contentMarkup(x)+'<div class="actions">'+(x.status==='pending'?'<button class="primary" onclick="moderateCreation(\''+x.id+'\',\'approved\')">'+tr('Одобрить','Approve')+'</button>':'')+'<button class="secondary" onclick="moderateCreation(\''+x.id+'\',\'rejected\')">'+tr('Отклонить / снять с публикации','Reject / unpublish')+'</button></div></details>').join(''):'<p class="muted">'+tr('Нет заявок.','No submissions.')+'</p>')+
   '<div class="actions">'+(page?'<button class="chip" onclick="renderModeration('+(page-1)+')">'+tr('Назад','Previous')+'</button>':'')+
   (r.data.length>12?'<button class="chip" onclick="renderModeration('+(page+1)+')">'+tr('Далее','Next')+'</button>':'')+'</div>';
 }catch(e){if(t===modEpoch)box.innerHTML='<p class="muted">'+esc(err(e))+'</p>'}};
 window.moderateCreation=async(id,status)=>{if(!window.mixlabAdminAllowed||!['approved','rejected'].includes(status))return;try{const r=await client.from('mixlab_creations').update({status}).eq('id',id).in('status',['pending','approved']).select('id');if(r.error||!r.data?.length)throw r.error||Error('No record changed');await window.loadCommunityCatalog();renderModeration()}catch(e){alert(err(e))}};
})();
