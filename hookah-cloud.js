// H03. A snapshot is transferred only on an explicit click. Never overwrite
// an unknown remote revision, or load data into a different active account.
window.hookahCloud=(()=>{
  let client,user,epoch=0,busy=false;
  const t=(ru,en)=>lang==='ru'?ru:en;
  function session(sb,uid){
    if(user!==uid){epoch++;busy=false}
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
  function transfer(upload,key,snapshot,restore){
    if(!user)return;
    const version=key+'_revision';
    if(!confirm(upload?t('Сохранить снимок полки, личных миксов и заметок в своём аккаунте?','Save your shelf, personal blends and notes to your account?'):
      t('Заменить локальные данные облачными? Предыдущая версия останется в резервной копии на устройстве.','Replace local data with the cloud copy? The previous version will be backed up locally.')))return;
    return run(async sb=>{
      const table=sb.from('mixlab_hookah_private');
      if(!upload)return (await table.select('payload,revision').maybeSingle().throwOnError()).data;
      const revision=localStorage.getItem(version);
      const payload=JSON.parse(snapshot);
      const op=revision?table.update({payload,revision:crypto.randomUUID()}).eq('revision',revision):table.insert({payload});
      const {error,data}=await op.select('revision').maybeSingle();
      if(error&&error.code!=='23505')throw error;
      return data;
    },data=>{
      if(!data)return alert(upload?t('В облаке есть другая версия. Сначала загрузи её.','Another cloud version exists. Load it first.'):t('Облако пока пусто.','No cloud snapshot yet.'));
      if(!upload){
        if((localStorage.getItem(key)||'{}')!==snapshot)return alert(t('Полка изменилась. Повтори загрузку.','Shelf changed. Retry.'));
        localStorage.setItem(key+'_backup',snapshot);
        restore(data.payload);
      }
      localStorage.setItem(version,data.revision);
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
  return {session,transfer,posts,get signedIn(){return !!user},get available(){return !!client}};
})();
