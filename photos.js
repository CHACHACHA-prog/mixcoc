// Only remove near-white pixels connected to the frame. Leave highlights inside the drink intact.
function cutout(img){
 const w=img.naturalWidth,h=img.naturalHeight;
 if(!w||!h||w*h>4000000)return img;
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);
 const frame=ctx.getImageData(0,0,w,h),p=frame.data;
 const light=i=>Math.min(p[4*i],p[4*i+1],p[4*i+2]);
 if([0,w-1,w*(h-1),w*h-1].filter(i=>light(i)>243).length<3)return img;
 const stack=new Int32Array(w*h),visited=new Uint8Array(w*h);
 let end=0;
 function push(i){
  if(visited[i])return;
  visited[i]=1;
  const l=light(i);
  if(l>=246){p[4*i+3]=0;stack[end++]=i}
  else if(l>218)p[4*i+3]=Math.round(p[4*i+3]*(246-l)/28)
 }
 for(let i=0;i<w;i++){push(i);push(w*(h-1)+i)}
 for(let i=0;i<h;i++){push(i*w);push(i*w+w-1)}
 while(end){
  const i=stack[--end];
  if(i%w)push(i-1);if(i%w!==w-1)push(i+1);
  if(i>=w)push(i-w);if(i<w*(h-1))push(i+w);
 }
 ctx.putImageData(frame,0,0);
 let left=w,right=0,top=h,bottom=0;
 for(let i=0;i<w*h;i++)if(p[4*i+3]>160){
  const x=i%w,y=Math.floor(i/w);
  left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
 }
 if(bottom-top<h*.18||right-left<w*.08)return img;
 const out=document.createElement('canvas');out.width=right-left+1;out.height=bottom-top+1;
 out.getContext('2d').drawImage(c,-left,-top);out.className='glass';return out
}
const photoCache=new Map(),knownRoutes=new Map();
function dbImage(key){
 if(!photoCache.has(key))photoCache.set(key,rpc('mixlab_image_v1',{p_key:key},30000).then(src=>{
  if(!/^data:image\/(png|jpeg|webp);base64,/.test(src))throw Error('Unusable image');
  const encoded=src.split(',')[1],raw=atob(encoded),buf=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)buf[i]=raw.charCodeAt(i);
  return URL.createObjectURL(new Blob([buf],{type:src.slice(5,src.indexOf(';'))}));
 }).catch(e=>{photoCache.delete(key);throw e}));
 return photoCache.get(key);
}
function illustration(d){
 const s=d.ingredients.join(' ').toLowerCase(),g=d.glass||d.style||'';
 const red=/cranberry|grenadine|raspberry|campari|cherry|red wine/.test(s);
 if(/hurricane|tiki/i.test(g))return 15;
 if(/flute|wine|spritz/i.test(g))return 14;
 if(/highball|collins|fizz/i.test(g))return red?10:/orange|pineapple|passion/.test(s)?9:/ginger|whisk|cola/.test(s)?11:8;
 if(/rocks|fashioned|julep/i.test(g))return red?5:/mint|basil/.test(s)?7:d.flavor==='sour'?6:4;
 if(/espresso|coffee/.test(s))return 3;
 if(/violette|cassis|blackberry/.test(s))return 13;
 if(red)return 1;
 if(/martini/i.test(g))return 12;
 return /bourbon|whisk|cognac|dark rum/.test(s)?2:0;
}
const shotArt={"shot-b52": 0, "shot-baby-guinness": 1, "shot-kamikaze-mini": 2, "shot-blue-kamikaze": 3, "shot-lemon-drop-shot": 4, "shot-tricolor": 5, "shot-after-eight": 6, "shot-red-headed": 7, "shot-peach-blush": 8, "shot-nutty-irishman": 9, "shot-melon-ball": 10, "shot-golden-honey": 11, "shot-mini-sunrise": 12, "shot-violet-hour": 13, "shot-espresso-mini": 14, "shot-coconut-silk": 15, "shot-b53": 16, "shot-b54": 17, "shot-black-velvet-mini": 18, "shot-mini-grasshopper": 19, "shot-woo-woo-shot": 20, "shot-purple-haze-mini": 21, "shot-mexican-flag-mini": 22, "shot-mini-jungle": 23, "shot-lemon-pie-shot": 24, "shot-sour-apple-shot": 25, "shot-cherry-brick": 26, "shot-mini-choco": 27, "shot-mini-tiramisu": 28, "shot-ginger-flash": 29, "shot-mini-sunset": 30, "shot-black-forest-shot": 31};
function picture(d){
 const index=shotArt[d.id],k=index==null?illustration(d):index%16,asset=index==null?'glass-guide.webp':index<16?'shots.webp':'shots2.webp',label=lang==='ru'?'Иллюстрация':'Illustration';
 return `<div class="shot illustrated${index==null?'':' shot-glass'}" data-label="${label}" data-recipe="${esc(d.id)}" role="img" aria-label="${esc(label+' · '+(lang==='ru'?d.ru:d.name))}"><span style="background-image:url(${asset});background-position:${(k%4)*100/3}% ${Math.floor(k/4)*100/3}%"></span></div>`;
}
const observed=new WeakSet(),pendingShots=new Set();
const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
 for(const e of entries)if(e.isIntersecting){pendingShots.delete(e.target);observer.unobserve(e.target);loadPhoto(e.target)}
},{rootMargin:'250px'}):null;
function watchPhotos(){
 for(const el of pendingShots)if(!el.isConnected){observer.unobserve(el);pendingShots.delete(el)}
 for(const el of document.querySelectorAll('.shot[data-recipe]')){
  if(observed.has(el))continue;
  observed.add(el);if(observer){pendingShots.add(el);observer.observe(el)}else loadPhoto(el);
 }
}
function attemptPhoto(el,url){
 return new Promise(resolve=>{
  const img=new Image();if(url.startsWith('https://raw.githubusercontent.com/')||url.startsWith('https://cdn.jsdelivr.net/'))img.crossOrigin='anonymous';img.referrerPolicy='no-referrer';img.decoding='async';img.alt=el.getAttribute('aria-label');
  const end=ok=>{clearTimeout(timer);img.onerror=img.onload=null;if(ok&&el.isConnected){el.classList.remove('illustrated');delete el.dataset.label;const d=data.find(r=>r.id===el.dataset.recipe);if(d?.mediaKind==='illustration'&&img.src.startsWith('blob:')){el.classList.add('generated-photo');el.dataset.label=lang==='ru'?'Иллюстрация':'Illustration';}el.setAttribute('aria-label',d?(lang==='ru'?d.ru:d.name):'Cocktail');try{el.replaceChildren(d?.custom||d?.mediaKind==='illustration'?img:cutout(img))}catch{el.replaceChildren(img)}}resolve(ok)};
  const timer=setTimeout(()=>end(false),5200);
  img.onerror=()=>end(false);img.onload=()=>end(img.naturalWidth>1);img.src=url;
 });
}
async function loadPhoto(el){
 const d=data.find(r=>r.id===el.dataset.recipe);
 if(!d||!el.isConnected)return;
 if(d.custom){
  try{const r=await recipeDetails(d.id);if(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(r.photo_data||'')&&el.isConnected)await attemptPhoto(el,r.photo_data)}catch{}
  return
 }
 if(d.media){
  try{if(await attemptPhoto(el,await dbImage(d.media)))return}catch{}
 }
 const url=d.image||'';
 const urls=/^https:\/\//i.test(url)?[url]:[];
 const m=url.match(/^https:\/\/raw\.githubusercontent\.com\/luishenriquemtm\/global-drinks-database\/main\/pictures\/([a-z0-9-]+\.webp)$/);
 if(m)urls.push('https://cdn.jsdelivr.net/gh/luishenriquemtm/global-drinks-database@main/pictures/'+m[1]);
 if(knownRoutes.has(url))urls.reverse();
 for(const src of urls){
  if(!el.isConnected)return;
  if(await attemptPhoto(el,src)){if(src!==url)knownRoutes.set(url,src);return}
 }
 // Keep the immediately displayed local illustration if all image sources fail.
}
