const {createClient}=await import('./supabase-client.js?v=2.6');
const sb=createClient(SUPABASE_URL,SUPABASE_KEY);
window.hookahCloud?.session(sb,null);
let currentUser=null,authMode='signin',syncTimer=null,syncBusy=false;
const $=id=>document.getElementById(id);
window.openAccount=(mode='signin')=>{authMode=mode; $('accountModal').classList.add('open'); updateAuthUi(); };
window.closeAccount=()=>{ $('authPassword').value='';$('newPass').value='';$('accountModal').classList.remove('open') };
function updateAuthUi(){
 const logged=!!currentUser;if(logged)$('authPassword').value='';
 $('registerTop').style.display=logged?'none':'inline-block';
 $('authPassword').autocomplete=authMode==='signup'?'new-password':'current-password';
 $('authPassword').placeholder='Не менее 8 символов';
 $('accountTitle').textContent=logged?(currentUser.is_anonymous?'Гостевой профиль':(currentUser.email||'MixLab')):(authMode==='signup'?'Создать аккаунт':'Войти в MixLab');
 $('accountMessage').textContent=logged?(currentUser.is_anonymous?'Ты используешь гостевой профиль. Данные синхронизируются в этом браузере. Если очистить данные браузера, восстановить гостевой профиль может быть невозможно.':'Аккаунт подключён. Твои данные синхронизируются между устройствами.'):'Войди, создай аккаунт или продолжи без регистрации.';
 $('authForm').style.display=logged?'none':'block';$('guestSignIn').style.display=logged?'none':'block';$('authMode').style.display=logged?'none':'inline-block';$('authReset').style.display=logged?'none':'inline-block';$('authLogout').style.display=logged?'inline-block':'none';
 $('authMode').textContent=authMode==='signup'?'Уже есть аккаунт? Войти':'Создать аккаунт';$('authSubmit').textContent=authMode==='signup'?'Зарегистрироваться':'Войти';
 $('accountButton').textContent=logged?(currentUser.is_anonymous?'Гость':'Мой аккаунт'):'Войти';
}
function authNotice(message){$('accountMessage').textContent=message;}
$('guestSignIn').addEventListener('click',()=>{persistState();closeAccount()});
function authError(e){
 const code=e?.code||'';
 if(e?.status===429||/rate.limit/i.test(e?.message))return 'Слишком много попыток или исчерпан лимит писем. Попробуй позже. Без регистрации данные останутся в этом браузере.';
 return ({invalid_credentials:'Неверная почта или пароль. Если аккаунта ещё нет, нажми «Регистрация».',email_not_confirmed:'Подтверди почту по ссылке в письме.',signup_disabled:'Регистрация отключена в настройках проекта.',weak_password:'Выбери более сложный пароль.',user_already_exists:'Этот адрес зарегистрирован. Попробуй войти.',email_address_invalid:'Проверь адрес электронной почты.',email_address_not_authorized:'Сервис пока не отправляет письма на этот адрес. Администратору нужно настроить SMTP.'})[code]||e?.message||'Не удалось связаться с сервером.';
}
$('authMode').addEventListener('click',()=>{authMode=authMode==='signup'?'signin':'signup';updateAuthUi()});
$('authForm').addEventListener('submit',async e=>{
 e.preventDefault();const email=$('authEmail').value.trim(),password=$('authPassword').value;const btn=$('authSubmit');btn.disabled=true;
 try{
  if(authMode==='signup'){
   const {data,error}=await sb.auth.signUp({email,password,options:{emailRedirectTo:location.origin}});if(error)throw error;
   if(!data.session){authMode='signin';updateAuthUi();$('authPassword').value=''}
   authNotice(data.session?'Аккаунт создан.':'Проверь почту и папку «Спам». Если письмо пришло, подтверди адрес и войди. Если аккаунт уже есть, используй вход.');
  }else{const {error}=await sb.auth.signInWithPassword({email,password});if(error)throw error;authNotice('Вход выполнен. Загружаю твои данные…')}
 }catch(err){authNotice(authError(err))}finally{btn.disabled=false}
});
$('authReset').addEventListener('click',async()=>{const email=$('authEmail').value.trim();if(!email){authNotice('Сначала введи email.');return}const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin});authNotice(error?error.message:'Если аккаунт с таким email существует, письмо для сброса пароля отправлено.');});
$('authLogout').addEventListener('click',async()=>{const {error}=await sb.auth.signOut();if(error)authNotice(error.message);else{$('accountMessage').textContent='Ты вышел из аккаунта.';}});
function snapshot(){
 return {bar:Object.fromEntries([...selected].map(i=>[i,true])),fav:Object.fromEntries([...favorites].map(i=>[i,true])),shop:Object.fromEntries([...shoppingSelected].map(i=>[i,shoppingChecked.has(i)?'bought':'buy']))}
}
function diff(base,next){
 const delta={};
 for(const k of ['bar','fav','shop']){
  const changes=Object.create(null);
  for(const name of new Set([...Object.keys(base[k]),...Object.keys(next[k])])){
   if(base[k][name]!==next[k][name])changes[name]=next[k][name]??(k==='shop'?'remove':false)
  }
  if(Object.keys(changes).length)delta[k]=changes
 }
 return delta;
}
function restoreProfile(p){
 selected=new Set(Object.keys(p.bar).map(canonical));favorites=new Set(Object.keys(p.fav));
 shoppingSelected=new Set(Object.keys(p.shop).map(canonical));shoppingChecked=new Set(Object.keys(p.shop).filter(i=>p.shop[i]==='bought').map(canonical));
}
let base={bar:{},shop:{},fav:{}},epoch=0,job=0,again=false;
function read(key){try{return localStorage.getItem(key)}catch{return null}}
function write(key,value){try{localStorage.setItem(key,value)}catch{}}
function note(msg){$('syncNote').textContent=msg}
async function syncCloud(){
 if(!currentUser)return;
 if(job){again=true;return}
 const uid=currentUser.id,token=epoch,local=snapshot(),patch=diff(base,local);
 job=token;
 try{
  const {data:p,error}=await sb.rpc('mixlab_profile_v3',{p_changes:patch});
  if(error)throw error;
  if(epoch!==token)return;
  base=p;write('mixlab_base_'+uid,JSON.stringify(base));
  if(!again&&JSON.stringify(snapshot())===JSON.stringify(local)){
   restoreProfile(p);persistState(false);renderDrinks();renderBar();renderBuilder()
  }else{
   const edits=diff(local,snapshot()),merged=JSON.parse(JSON.stringify(p));
   for(const [kind,changes] of Object.entries(edits))for(const [key,value] of Object.entries(changes)){
    if(value===false||value==='remove')delete merged[kind][key];else merged[kind][key]=value;
   }
   restoreProfile(merged);persistState(false);again=true;
  }
  note('')
 }catch(e){if(epoch===token)note('Синхронизация приостановлена. Изменения сохранены на устройстве.')}
 finally{
  if(job===token){job=0;if(again){again=false;window.mixlabSync()}}
 }
}
window.mixlabSync=()=>{
 if(!currentUser)return;
 if(job)again=true;
 clearTimeout(syncTimer);syncTimer=setTimeout(syncCloud,350)
};
function sessionChanged(event,session){
 const next=session?.user||null;
 if(event==='SIGNED_OUT')$('recover').hidden=true;
 if(event==='PASSWORD_RECOVERY'){
  $('recover').hidden=false;$('accountModal').classList.add('open');
 }
 if(event!=='SIGNED_OUT'&&next?.id===currentUser?.id&&(next||!read('mixlab_owner'))){updateAuthUi();return}
 const owner=read('mixlab_owner');
 epoch++;job=0;again=false;clearTimeout(syncTimer);
 if(currentUser?.id!==next?.id){
  $('creationBody').textContent='';$('moderationBody').textContent='';$('adminBody').textContent='';$('modalContent').textContent='';
 }
 currentUser=next;window.hookahCloud?.session(sb,next?.id);window.hookahSession?.(next?.id);window.mixlabPersonalSession?.(sb,next);window.mixlabPartySession?.(next,sb);setTimeout(()=>window.mixlabAdminSession?.(sb,next),0);base={bar:{},shop:{},fav:{}};
 if((!next&&owner)||owner&&owner!==next.id){
  restoreProfile(base);persistState(false);renderBar();renderBuilder();renderDrinks()
 }
 write('mixlab_owner',next?.id||'');
 if(next){
  if(owner===next.id)try{base=JSON.parse(read('mixlab_base_'+next.id))||base}catch{}
  setTimeout(syncCloud,0);
 }else note('');
 updateAuthUi()
}
$('recover').onsubmit=async e=>{
 e.preventDefault();
 const {error}=await sb.auth.updateUser({password:$('newPass').value});
 if(!error){$('newPass').value='';$('recover').hidden=true}
 authNotice(error?authError(error):'Пароль изменён.')
};
sb.auth.onAuthStateChange(sessionChanged);
const {data:{session}}=await sb.auth.getSession();
sessionChanged('INITIAL_SESSION',session);if(!session)window.mixlabPersonalSession?.(sb,null);
window.addEventListener('online',syncCloud);
window.addEventListener('focus',()=>{if(!job)syncCloud()});
