async function rpc(name,args,timeout=18000){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
 try{
  const res=await fetch(SUPABASE_URL+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:SUPABASE_KEY,'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(args),signal:controller.signal,cache:'no-store'});
  if(!res.ok)throw Error('HTTP '+res.status);
  return await res.json();
 }finally{clearTimeout(timer)}
}
function updateStatus(){
 const el=document.getElementById('catalogStatus'),ru=lang==='ru';
 el.textContent=catalogOnline&&!loading&&!loadFailed?(ru?'Каталог из базы · ':'Database · ')+data.length:
  loadFailed?(ru?'Не удалось загрузить каталог из базы. ':'Database unavailable. '):
  (ru?'Загружаем из базы… ':'Loading… ')+(progress||'');
 if(loadFailed)el.innerHTML+='<button type="button" class="chip" onclick="loadCatalogFromDatabase()">'+(ru?'Повторить':'Retry')+'</button>';
}
function hydrate(rows){
 return rows.map(r=>{
  if(!r.parts?.length)throw Error('Missing recipe parts');
  for(const [en,ru] of r.parts)ruNames[canonical(en)]=ru||en;
  const {parts,...d}=r;
  return {...d,ru:r.ru||r.name,style:r.style||'Cocktail',ingredients:parts.map(x=>canonical(x[0])),ruIng:parts.map(x=>x[1]),amounts:parts.map(x=>x[2]),optional:parts.map(x=>!!x[3])};
 });
}
function showRows(rows){
 data=rows;catalogOnline=true;allIng=[...new Set(data.flatMap(d=>d.ingredients))];
 renderDrinks();renderBar();renderBuilder();updateStatus()
}
async function loadCatalogFromDatabase(){
 if(loading)return;
 loading=true;loadFailed=false;progress='';updateStatus();
 async function page(n){
  try{return await rpc('mixlab_catalog_v2',{p_offset:n})}
  catch{await new Promise(r=>setTimeout(r,400));return rpc('mixlab_catalog_v2',{p_offset:n})}
 }
 try{
  const {rows,total}=await page(0);
  const first=hydrate(rows);progress=first.length+' / '+total;
  if(!data.length)showRows(first);
  const hero=first.find(d=>d.media)||first[0];
  if(hero)document.getElementById('cover').innerHTML=picture(hero);
  let result=first;
  for(let offset=first.length;offset<total;offset+=900){
   const pages=await Promise.all([offset,offset+300,offset+600].filter(n=>n<total).map(page));
   for(const p of pages){if(p.total!==total)throw Error('Changed catalog');result=result.concat(hydrate(p.rows))}
   progress=result.length+' / '+total;updateStatus()
  }
  if(result.length!==total||new Set(result.map(d=>d.id)).size!==total)throw Error('Incomplete catalog');
  showRows(result);
  openFromLink()
 }catch(e){loadFailed=true;console.warn('Catalog',e)}
 finally{loading=false;updateStatus()}
}
let activeRecipe=null;
async function openRecipe(id){
 const d=data.find(x=>x.id===id);if(!d)return;
 activeRecipe=id;
 if(location.hash!=='#recipe/'+encodeURIComponent(id))history.pushState(null,'','#recipe/'+encodeURIComponent(id));
 const panel=document.getElementById('modalContent');
 document.getElementById('modal').classList.add('open');
 if(!d.method){
  panel.textContent=lang==='ru'?'Загружаем рецепт…':'Loading recipe…';
  try{
   const params=new URLSearchParams({slug:'eq.'+id,is_published:'eq.true',select:'instructions_ru,instructions_en,source_name,source_url,recipe_ingredients(amount,unit,raw_measure,sort_order)'});
   const res=await fetch(SUPABASE_URL+'/rest/v1/recipes?'+params,{headers:{apikey:SUPABASE_KEY},signal:globalThis.AbortSignal?.timeout?.(15000)});
   if(!res.ok)throw Error();
   const [r]=await res.json();
   d.method=r.instructions_ru;d.enMethod=r.instructions_en;d.source=r.source_name;d.sourceUrl=/^https?:\/\//.test(r.source_url)?r.source_url:null;
   d.enAmounts=r.recipe_ingredients.sort((a,b)=>a.sort_order-b.sort_order).map((x,n)=>x.amount!=null&&x.unit?x.amount+' '+(x.unit==='fresh'?'pcs':x.unit):d.amounts[n]);
  }catch{if(id===activeRecipe)panel.innerHTML='<button class="secondary" onclick="openRecipe(activeRecipe)">'+(lang==='ru'?'Повторить загрузку':'Retry')+'</button>';return}
 }
 if(activeRecipe===id)displayRecipe(id);
}
function openFromLink(){
 if(location.hash.startsWith('#recipe/')){try{openRecipe(decodeURIComponent(location.hash.slice(8)))}catch{}}
 else{activeRecipe=null;document.getElementById('modal').classList.remove('open')}
}
window.addEventListener('hashchange',openFromLink);
window.addEventListener('online',()=>{if(loadFailed)loadCatalogFromDatabase()});
renderText();renderFlavors();
loadCatalogFromDatabase();
