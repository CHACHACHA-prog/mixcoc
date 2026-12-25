// The initial dictionary works even if the optional aliases endpoint is slow.
let aliasData=
{
 "Irish cream":["бейлис","бэйлис","бейлиз","бэйлиз","бейлз","бейлиc","бейлисом","бейлизом","сливочный ликер","айриш крим","baileys","bailey's","bailys","baileys original","carolans","кароланс"],
 "Gin":["барристер","баристер","барристером","барристер драй","барристер джин","джин барристер","barrister","barrister gin","barrister dry gin","gordon's","гордонс","beefeater","бифитер","bombay sapphire","бомбей сапфир","tanqueray","танкерей","hendrick's","хендрикс","london dry gin","лондон драй"],
 "Coffee liqueur":["калуа","кахлуа","калуа ликер","kahlúa","tia maria","тиа мария","кофейный ликер"],
 "Bourbon":["jim beam","jimbeam","джим бим","джимбим","джим бим уайт","maker's mark","мейкерс марк","wild turkey","вайлд терки"],
 "Tennessee whiskey":["джек дэниэлс","джек дениелс","джек дениэлс","jack daniel's","jack daniels"],
 "Jagermeister":["ягермайстер","егермайстер","егермейстер","ягермейстер","егерь","ягер","jägermeister","jager"],
 "Cointreau":["куантро","куантро ликер","куантро л'уник","контро"],
 "Coconut liqueur":["malibu","малибу","кокосовый ликер"],
 "Melon liqueur":["мидори","midori"],
 "Hazelnut liqueur":["франжелико","frangelico"],
 "Amaretto":["дисаронно","disaronno","амаретто"],
 "Elderflower liqueur":["сен жермен","сен-жермен","st germain","st-germain"],
 "Black raspberry liqueur":["chambord","шамбор"],
 "Limoncello":["боттега лимончелло","limoncello bottega","bottega limoncello","лимончелло боттега","лимончело"],
 "White rum":["бакарди карта бланка","bacardi carta blanca","bacardi superior","бакарди супериор"],
 "Spiced rum":["captain morgan spiced gold","капитан морган пряный"],
 "Irish whiskey":["jameson","джемесон","джеймсон","джемисон"],
 "Vodka":["абсолют","absolut","finlandia","финляндия","белуга","beluga","grey goose","грей гус"],
 "Campari":["кампари","кампари биттер","campari bitter"],
 "Aperol":["апероль","аперол"],
 "Blue Curacao":["блю кюрасао","блю курасао","blue curaçao"],
 "Triple sec":["трипл сек","трипл-сек","триплсек","triple sec"],
 "Sweet vermouth":["martini rosso","мартини россо","чинзано россо","cinzano rosso"],
 "Bianco vermouth":["martini bianco","мартини бьянко","мартини бианко"],
 "Dry vermouth":["мартини экстра драй","martini extra dry"],
 "Angostura bitters":["ангостура","ангостура биттер","angostura aromatic bitters"],
 "Cola":["кока кола","coca cola","coca-cola","пепси","pepsi"],
 "Lemon-lime soda":["спрайт","sprite","7up","севен ап"],
 "Tequila blanco":["ольмека бланко","olmeca blanco","патрон сильвер","patron silver"]
}
;
let aliasIndex=[], ingredientKeys=new Map(),shotMode=false,builderShots=false;
const isShot=d=>d.glass==='Shot'||d.style==='Shot';
const wordKey=x=>clean(x).replace(/[^a-zа-я0-9]+/g,' ').trim();
function indexAliases(){
 const m=new Map(); ingredientKeys.clear();
 for(const [ingredient,labels] of Object.entries(aliasData)){
  if(!Array.isArray(labels))continue;
  const name=canonical(ingredient);
  for(const label of labels){
   const key=wordKey(label);if(!key)continue;
   m.set(key,name);
   if(!ingredientKeys.has(name))ingredientKeys.set(name,[]);
   ingredientKeys.get(name).push(key);
  }
 }
 aliasIndex=[...m].sort((a,b)=>b[0].length-a[0].length);
}
indexAliases();
async function fetchAliases(){
 try{
  const remote=await rpc('mixlab_ingredient_aliases_v1',{},8000);
  if(!remote||typeof remote!=='object'||Array.isArray(remote))return;
  aliasData={...aliasData,...remote};indexAliases();
  if(catalogOnline){renderDrinks();renderIngredients()}
 }catch{}
}
function brandSearch(query){
 let text=' '+wordKey(query).replace(/(^| )([бb])\s*(5[234])(?= |$)/g,'$1$2 $3')+' ',shots=false;
 const names=new Set(),matches=[];
 text=text.replace(/ (?:шот|шоты|шотов|шотик|шотики|шутер|шутеры|shots?|shooters?)(?= )/g,()=>{shots=true;return ' '});
 for(const [label,name] of aliasIndex){
  const phrase=' '+label+' ';
  if(text.includes(phrase)){
   names.add(name);matches.push([label,name]);
   while(text.includes(phrase))text=text.replace(phrase,' ');
  }
 }
 if(['gin','джин','джином','джина'].includes(text.trim())){names.add('Gin');text=''}
 return {names,shots,matches,rest:text.trim()};
}
function ingredientMatch(i,input){
 const q=wordKey(input);if(!q)return true;
 const list=[wordKey(i),wordKey(ruNames[i]||''),...(ingredientKeys.get(i)||[])];
 return list.some(k=>k.includes(q)||k.replaceAll(' ','').includes(q.replaceAll(' ','')));
}
function toggleShots(inBuilder=false){
 if(inBuilder){builderShots=!builderShots;limits.matches=12;limits.shopping=24;renderBuilderFilters();renderBuilder()}
 else{shotMode=!shotMode;if(shotMode){communityOnly=false;verifiedOnly=false}renderBuilderFilters();renderDrinks()}
}
function discoveryText(){
 const ru=lang==='ru',get=id=>document.getElementById(id);
 for(const [id,value] of [['shotFilter',shotMode],['builderShotFilter',builderShots]]){
  const el=get(id);el.textContent=ru?'Только шоты':'Shots only';el.classList.toggle('active',value);el.setAttribute('aria-pressed',String(value));
 }
 get('moreFilterTitle').textContent=ru?'Все фильтры':'All filters';
 get('clearFilters').textContent=ru?'Сбросить':'Reset';
 get('search').placeholder=ru?'Коктейль, вкус или бренд':'Name, flavor or brand — try Baileys';
 get('ingredientSearch').placeholder=ru?'Ингредиент или бренд':'Ingredient or brand — try Barrister';
}
function discoveryHints(parsed){
 discoveryText();
 const el=document.getElementById('brandHint');
 el.textContent=parsed.matches.map(([q,i])=>q+' → '+ingName(i)).join('   ·   ');
 el.hidden=!el.textContent;
 const filters=['baseSpirit','complexity','maxItems'].filter(id=>document.getElementById(id).value).length+Number(verifiedOnly)+wantedFlavors.size+Number(document.getElementById('strength').value!=='all');
 document.getElementById('clearFilters').hidden=!(filters||shotMode||savedOnly||communityOnly||document.getElementById('search').value);
 if(filters)document.getElementById('moreFilterTitle').textContent+=' · '+filters;
}
function clearFilters(){
 for(const id of ['search','baseSpirit','complexity','maxItems'])document.getElementById(id).value='';
 document.getElementById('strength').value='all';
 wantedFlavors.clear();verifiedOnly=communityOnly=savedOnly=shotMode=false;
 renderBuilderFilters();renderFlavors();renderDrinks();
}
function searchPart(input){
 const select=input.closest('.creation-part').querySelector('select[name=ingredient]');
 const current=select.value;
 const found=allIng.filter(i=>ingredientMatch(i,input.value)).sort((a,b)=>ingName(a).localeCompare(ingName(b),lang));
 select.innerHTML=found.length?found.map(i=>'<option value="'+esc(i)+'">'+esc(ingName(i))+'</option>').join(''):'<option value="">'+p24('Не найдено','No match')+'</option>';
 if(found.includes(current))select.value=current;
}
