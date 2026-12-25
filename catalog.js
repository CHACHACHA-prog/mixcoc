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
 el.textContent=catalogOnline&&!loading&&!loadFailed?(ru?'Каталог из базы · ':'Database · ')+baseCatalog.length+(communityCatalog.length?' + '+communityCatalog.length+(ru?' авторских':' community'):''):
  loadFailed?(baseCatalog.length&&!catalogComplete
   ?(ru?'Каталог загружен частично. Поиск и фильтры видят только доступные рецепты. ':'Catalog partially loaded. Search and filters only cover available recipes. ')
   :catalogComplete
    ?(ru?'Не удалось обновить каталог. Показана предыдущая загрузка. ':'Could not refresh the catalog. Showing the previous load. ')
    :(ru?'Не удалось загрузить каталог из базы. ':'Database unavailable. ')):
  (ru?'Загружаем из базы… ':'Loading… ')+(progress||'');
 if(loadFailed)el.innerHTML+='<button type="button" class="chip" onclick="loadCatalogFromDatabase()">'+(ru?'Повторить':'Retry')+'</button>';
}
function hydrate(rows){
 return rows.map(r=>{
  if(!r.parts?.length)throw Error('Missing recipe parts');
  for(const [en,ru] of r.parts)ruNames[canonical(en)]=ru||en;
  const {parts,...d}=r;
  return {...d,ru:r.ru||r.name,style:r.style||'Cocktail',ingredients:parts.map(x=>canonical(x[0])),ruIng:parts.map(x=>x[1]),amounts:parts.map(x=>x[2]),optional:parts.map(x=>!!x[3]),measures:parts.map(x=>({name:canonical(x[0]),is_optional:!!x[3],amount:x[4],unit:x[5],taste:x[6]}))};
 });
}
let baseCatalog=[],communityCatalog=[],catalogComplete=false;
function combineCatalog(){
 if(!baseCatalog.length)return;
 data=[...baseCatalog,...communityCatalog];catalogOnline=true;allIng=[...new Set(data.flatMap(d=>d.ingredients))];
 renderDrinks();renderBar();renderBuilder();renderRecommendations();updateStatus();if(activeScreen==='admin')window.renderAdmin?.()
}
function showRows(rows){baseCatalog=rows;combineCatalog()}
async function loadCatalogFromDatabase(){
 if(loading)return;
 loading=true;loadFailed=false;progress='';updateStatus();
 async function page(n){
  try{return await rpc('mixlab_catalog_v4',{p_offset:n})}
  catch{await new Promise(r=>setTimeout(r,400));return rpc('mixlab_catalog_v4',{p_offset:n})}
 }
 try{
  const {rows,total}=await page(0);
  if(!Number.isInteger(total)||total<1||!Array.isArray(rows)||!rows.length)throw Error('Invalid first page');
  const first=hydrate(rows);progress=first.length+' / '+total;
  if(!data.length)showRows(first);

  let result=first;
  for(let offset=first.length;offset<total;offset+=1950){
   const pages=await Promise.all([offset,offset+650,offset+1300].filter(n=>n<total).map(page));
   for(const p of pages){if(p.total!==total)throw Error('Changed catalog');result=result.concat(hydrate(p.rows))}
   progress=result.length+' / '+total;updateStatus()
  }
  if(result.length!==total||new Set(result.map(d=>d.id)).size!==total)throw Error('Incomplete catalog');
  catalogComplete=true;
  showRows(result);
  window.loadCommunityCatalog?.();
  openFromLink()
 }catch(e){loadFailed=true;console.warn('Catalog',e)}
 finally{loading=false;updateStatus();renderStockPanel()}
}
let activeRecipe=null;
async function openRecipe(id){
 const d=data.find(x=>x.id===id);if(!d)return;
 if(activeRecipe!==id){const modalBox=document.querySelector('#modal .modalbox');if(modalBox)modalBox.scrollTop=0}
 activeRecipe=id;
 if(location.hash!=='#recipe/'+encodeURIComponent(id))history.pushState(null,'','#recipe/'+encodeURIComponent(id));
 const panel=document.getElementById('modalContent');
 document.getElementById('modal').classList.add('open');
 if(!detailCache.has(id))panel.textContent=lang==='ru'?'Загружаем рецепт…':'Loading recipe…';
 try{
  const r=await recipeDetails(id);
  d.method=r.instructions_ru;d.enMethod=r.instructions_en;d.source=r.source_name;d.sourceUrl=/^https?:\/\//.test(r.source_url)?r.source_url:null;
  partyErrors.delete(id);renderParty();
 }catch{if(id===activeRecipe)panel.innerHTML='<button class="secondary" onclick="openRecipe(activeRecipe)">'+(lang==='ru'?'Повторить загрузку':'Retry')+'</button>';return}
 if(activeRecipe===id&&data.some(x=>x.id===id))displayRecipe(id);
}
function openFromLink(){
 if(location.hash.startsWith('#recipe/')){try{openRecipe(decodeURIComponent(location.hash.slice(8)))}catch{}}
 else{activeRecipe=null;document.getElementById('modal').classList.remove('open');switchView(location.hash.slice(1)||'catalog',false)}
}
window.addEventListener('hashchange',openFromLink);
window.addEventListener('online',()=>{if(loadFailed)loadCatalogFromDatabase()});
renderText();renderFlavors();if(!location.hash.startsWith('#recipe/'))openFromLink();
loadCatalogFromDatabase();
fetchAliases();
