// H03. Background shelf merge and explicit full backups share the private snapshot.
window.hookahCloud=(()=>{
  let client,user,epoch=0,busy=false;
  const t=(ru,en)=>lang==='ru'?ru:en;
  function session(sb,uid){
    if(user!==uid){epoch++;busy=false;shelf=null;clearTimeout(syncTimer)}
    client=sb;user=uid;
  }
  async function run(task,done){
    if(busy||!client)return;
    const current=epoch;
    busy=true;
    try{
      const value=await task(client);
      if(current===epoch)done(value);
    }catch{
      if(current===epoch)alert(t('Не удалось выполнить запрос. Проверь вход и подключение.','Request failed. Check your connection and account.'));
    }finally{if(current===epoch)busy=false}
  }
  let shelf, syncTimer, shelfBusy=false, shelfStatus='pending';
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  function shelfEntries(data){
    const entries=new Map();
    for(const item of data?.custom||[]){
      if(typeof item?.id!=='string')continue;
      const {id,brand,series,name,tags,strength}=item;
      entries.set(id,{item:{id,brand,series,name,tags,strength}});
    }
    const quantities=new Map(data?.grams||[]);
    for(const id of data?.stock||[]){
      if(typeof id!=='string')continue;
      const grams=quantities.get(id);
      entries.set(id,{...entries.get(id),onShelf:true,...(Number.isFinite(grams)?{grams}:{})});
    }
    return entries;
  }
  function shelfPayload(entries){
    const data={stock:[],grams:[],custom:[]};
    for(const [id,value] of [...entries].sort(([a],[b])=>a.localeCompare(b))){
      if(value.item)data.custom.push(value.item);
      if(value.onShelf)data.stock.push(id);
      if(value.grams!==undefined)data.grams.push([id,value.grams]);
    }
    return data;
  }
  function mergeShelf(base,local,remote){
    const merged=new Map();
    for(const id of new Set([...local.keys(),...remote.keys()])){
      const mine=local.get(id), theirs=remote.get(id);
      // Without a baseline, retain additions from both devices and prefer the existing cloud entry.
      const value=base?(equal(mine,base.get(id))?theirs:mine):theirs??mine;
      if(value)merged.set(id,value);
    }
    return merged;
  }
  async function snapshotRpc(sb,account,revision=null,payload=null){
    const {data,error}=await sb.rpc('mixlab_hookah_snapshot',{account,expected:revision,snapshot:payload});
    if(error)throw error;
    return data;
  }
  function queueShelf(delay=600){
    clearTimeout(syncTimer);
    if(!shelf)return;
    syncTimer=setTimeout(syncShelf,delay);
  }
  function connectShelf(uid,key,read,apply,status){
    clearTimeout(syncTimer);
    shelf=uid&&uid===user?{uid,key,read,apply,status}:null;
    shelfStatus='pending';
    if(shelf)queueShelf(0);
  }
  async function syncShelf(){
    const active=shelf,sb=client;
    if(!active)return;
    if(shelfBusy||busy){queueShelf();return}
    const {uid,key,read,apply,status}=active;
    const baselineKey=key+'_shelf_base';
    const valid=()=>shelf===active&&user===uid&&client===sb;
    let delay=15000;
    shelfBusy=true;
    try{
      const localData=read();
      if(!localData)throw Error('Local shelf unavailable');
      const initial=shelfEntries(localData);
      if(active.base===undefined){
        const stored=localStorage.getItem(baselineKey);
        active.base=stored?shelfEntries(JSON.parse(stored)):null;
      }
      let remote=await snapshotRpc(sb,uid);
      if(!valid())return;
      const readRevision=remote?.revision??null;
      const shelfOnly=!remote||Object.keys(remote.payload).every(k=>['stock','grams','custom'].includes(k));
      const theirs=shelfEntries(remote?.payload);
      const merged=mergeShelf(active.base,initial,theirs);
      const payload=shelfPayload(merged);
      if(!equal(payload,shelfPayload(theirs))){
        remote=await snapshotRpc(sb,uid,remote?.revision,{...remote?.payload,...payload});
        if(!valid())return;
        if(!remote){delay=600;return} // Other device wrote first. Read and merge again.
      }
      const current=read();
      if(!current)throw Error('Local shelf unavailable');
      const latest=shelfEntries(current);
      const next=shelfPayload(mergeShelf(initial,latest,merged));
      if(!equal(next,shelfPayload(latest)))apply(next);
      localStorage.setItem(baselineKey,JSON.stringify(payload));
      active.base=merged;
      // Advancing an automatic shelf revision must not authorize an unseen full backup overwrite.
      const manualVersion=localStorage.getItem(key+'_revision');
      if(remote&&(manualVersion===readRevision||(!manualVersion&&shelfOnly))){
        localStorage.setItem(key+'_revision',remote.revision);
      }
      if(!equal(payload,next))delay=600;
      shelfStatus='ready';
    }catch{
      if(valid())shelfStatus='offline';
    }finally{
      shelfBusy=false;
      if(valid()){status(shelfStatus);queueShelf(delay)}
      else if(shelf)queueShelf(0);
    }
  }
  window.addEventListener('online',()=>queueShelf(0));
  window.addEventListener('focus',()=>queueShelf(0));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)queueShelf(0)});
  function transfer(upload,key,snapshot,restore){
    if(!user)return;
    if(shelfBusy){alert(t('Полка синхронизируется. Повтори через несколько секунд.','Shelf sync is in progress. Try again in a few seconds.'));return}
    const account=user;
    const version=key+'_revision';
    if(!confirm(upload?t('Сохранить снимок полки, личных миксов и заметок в своём аккаунте?','Save your shelf, personal blends and notes to your account?'):
      t('Заменить локальные данные облачными? Предыдущая версия останется в резервной копии на устройстве.','Replace local data with the cloud copy? The previous version will be backed up locally.')))return;
    return run(async sb=>{
      if(!upload)return snapshotRpc(sb,account);
      return snapshotRpc(sb,account,localStorage.getItem(version),JSON.parse(snapshot));
    },data=>{
      if(!data)return alert(upload?t('В облаке есть другая версия. Сначала загрузи её.','Another cloud version exists. Load it first.'):t('Облако пока пусто.','No cloud snapshot yet.'));
      if(!upload){
        if((localStorage.getItem(key)||'{}')!==snapshot)return alert(t('Полка изменилась. Повтори загрузку.','Shelf changed. Retry.'));
        localStorage.setItem(key+'_backup',snapshot);
        restore({...JSON.parse(snapshot),...data.payload});
      }
      localStorage.setItem(version,data.revision);
      const base=shelfEntries(data.payload);
      localStorage.setItem(key+'_shelf_base',JSON.stringify(shelfPayload(base)));
      if(shelf?.key===key)shelf.base=base;
      queueShelf(0);
      alert(t('Готово','Done'));
    });
  }
  async function feed(sb){return (await sb.rpc('mixlab_hookah_feed_v2').throwOnError()).data}
  function posts(action,body,done){
    return run(async sb=>{
      if(action==='publish')await sb.from('mixlab_hookah_posts').insert(body).throwOnError();
      if(action==='withdraw')await sb.from('mixlab_hookah_posts').delete().eq('id',body).throwOnError();
      if(action==='vote')await sb.from('mixlab_hookah_votes').upsert(body,{onConflict:'owner,post'}).throwOnError();
      return feed(sb);
    },done);
  }
  return {session,transfer,posts,connectShelf,queueShelf,get shelfStatus(){return shelfStatus},get signedIn(){return !!user},get available(){return !!client}};
})();
