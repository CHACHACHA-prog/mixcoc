const canonical=i=>({'Triple Sec':'Triple sec','Mint':'Mint leaves'})[i]||i;
const recipeNeeds=d=>d.ingredients.filter((i,n)=>!d.optional[n]);
function missingFor(d){return recipeNeeds(d).filter(i=>!ingredientAvailable(d,i))}
function toggleSavedOnly(){savedOnly=!savedOnly;renderDrinks()}
function removeBuy(i){shoppingSelected.delete(i);shoppingChecked.delete(i);persistState();renderShoppingList()}
function transferBought(){for(const i of shoppingChecked){selected.add(i);shoppingSelected.delete(i)}shoppingChecked.clear();persistState();renderBar();renderBuilder()}
function emptyList(){if(confirm(lang==='ru'?'Очистить покупки?':'Clear list?')){shoppingChecked.clear();shoppingSelected.clear();persistState();renderShoppingList()}}
let buyCount=1,deals=[];
function addDeal(n){for(const i of deals[n].items)shoppingSelected.add(i);persistState();renderShoppingList()}
function renderShoppingRecommendations(){
 const box=document.getElementById('buySuggestions'),ru=lang==='ru';
 const eligible=data.filter(builderTasteMatches).map(d=>({d,items:missingFor(d).sort()})).filter(x=>x.items.length&&x.items.length<=buyCount);
 const candidates=new Map();
 for(const {items} of eligible)if(items.length===buyCount)candidates.set(JSON.stringify(items),items);
 // Include bundles of separate purchases as well as complete recipes.
 const singles=[...new Set(eligible.filter(x=>x.items.length===1).map(x=>x.items[0]))];
 function combine(a,k){
  if(a.length===buyCount){const v=[...a].sort();candidates.set(JSON.stringify(v),v);return}
  for(let i=k;i<singles.length;i++)combine([...a,singles[i]],i+1)
 }
 const bySet=new Map();
 for(const {d,items} of eligible){const key=JSON.stringify(items);if(!bySet.has(key))bySet.set(key,[]);bySet.get(key).push(d)}
 singles.sort((a,b)=>bySet.get(JSON.stringify([b])).length-bySet.get(JSON.stringify([a])).length);
 singles.splice(18);combine([],0);
 if(buyCount===3)for(const {items} of eligible)if(items.length===2)for(const i of singles)if(!items.includes(i)){const v=[...items,i].sort();candidates.set(JSON.stringify(v),v)}
 deals=[...candidates.values()].map(items=>{
  let drinks=[];
  for(let mask=1;mask<1<<items.length;mask++)drinks.push(...(bySet.get(JSON.stringify(items.filter((_,i)=>mask&(1<<i))))||[]));
  return {items,drinks:drinks.sort(builderOrder)}
 }).sort((a,b)=>b.drinks.length-a.drinks.length).slice(0,30);
 box.innerHTML='<div class="chips">'+[1,2,3].map(n=>`<button class="chip ${buyCount===n?'active':''}" onclick="buyCount=${n};renderShoppingRecommendations()">+ ${n}</button>`).join('')+'</div>'+(
 deals.map(({items,drinks},n)=>`<div class="deal"><div><strong>${items.map(i=>esc(ingName(i))).join(' + ')}</strong><details><summary>${ru?'Откроется рецептов':'Recipes unlocked'} · ${drinks.length}</summary>${drinks.map(d=>`<button class="chip" onclick="openRecipe(decodeURIComponent('${encodeURIComponent(d.id).replaceAll("'","%27")}'))">${esc(ru?d.ru:d.name)}</button>`).join('')}</details></div><button class="secondary" onclick="addDeal(${n})" ${items.every(i=>shoppingSelected.has(i))?'disabled':''}>${items.every(i=>shoppingSelected.has(i))?t('alreadyInList'):t('addToList')}</button></div>`).join('')|| (ru?'Попробуй выбрать другой размер покупки.':'Try a different number of items.'));
}
function renderShoppingList(){
 renderShoppingRecommendations();renderFoldControls();
 const ru=lang==='ru';
 document.getElementById('shoppingList').innerHTML=shoppingSelected.size?
 `<div class="actions"><button class="primary" onclick="transferBought()" ${shoppingChecked.size?'':'disabled'}>${ru?'Купленное в бар':'Move bought to bar'}</button><button class="secondary" onclick="emptyList()">${ru?'Очистить':'Clear'}</button></div>`+
 [...shoppingSelected].sort().map(i=>{
 const arg=encodeURIComponent(i).replaceAll("'","%27");
 return `<div class="shoppingRow"><label><input type="checkbox" ${shoppingChecked.has(i)?'checked':''} onchange="toggleShopping(decodeURIComponent('${arg}'))"> ${esc(ingName(i))}</label><button class="chip" onclick="removeBuy(decodeURIComponent('${arg}'))">${ru?'Удалить':'Remove'}</button></div>`}).join(''):(ru?'Список покупок пуст':'No items');
}
