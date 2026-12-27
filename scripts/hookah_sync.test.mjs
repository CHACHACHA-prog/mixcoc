import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const script=readFileSync(new URL('../hookah-cloud.js',import.meta.url),'utf8');
const remote=new Map();
let revisions=0;
let conflict, failed=false, pause;
const rpc=async (name,{account,expected,snapshot})=>{
  assert.equal(name,'mixlab_hookah_snapshot');
  if(failed)throw Error('Offline');
  if(!snapshot){
    const prior=remote.get(account);
    if(pause)await pause;
    return {data:prior};
  }
  if(conflict){conflict();conflict=null}
  const current=remote.get(account);
  if((current?.revision??null)!==expected)return {data:null};
  const data={revision:String(++revisions),payload:structuredClone(snapshot)};
  remote.set(account,data);
  return {data};
};
function device(stock){
  const window={addEventListener(){}}, storage=new Map();
  let timer;
  vm.runInNewContext(script,{window,document:{addEventListener(){}},
    setTimeout:fn=>{timer=fn;return 1},clearTimeout:()=>{timer=null},
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}});
  const cloud=window.hookahCloud;
  const state={stock,grams:[],custom:[],saved:['local recipe']};
  const connect=uid=>{
    cloud.session({rpc},uid);
    cloud.connectShelf(uid,uid,()=>state,data=>Object.assign(state,structuredClone(data)),()=>{});
  };
  connect('A');
  return {state,cloud,connect,push:async()=>{cloud.queueShelf();await timer()}};
}
remote.set('A',{revision:'legacy',payload:{stock:['legacy'],saved:['cloud recipe']}});
const phone=device(['phone']), computer=device(['computer']);
await phone.push();
await computer.push();
await phone.push();
assert.deepEqual(phone.state.stock,['computer','legacy','phone']);
assert.deepEqual(computer.state.stock,phone.state.stock);
assert.deepEqual(remote.get('A').payload.saved,['cloud recipe']);
assert.deepEqual(phone.state.saved,['local recipe']);

// A revision race must preserve an independent addition and a deletion.
phone.state.stock=['computer','phone'];
conflict=()=>{
  const current=remote.get('A');
  remote.set('A',{revision:'other',payload:{...current.payload,stock:[...current.payload.stock,'tablet']}});
};
await phone.push();
await phone.push();
await computer.push();
assert.deepEqual(computer.state.stock,['computer','phone','tablet']);
assert(!remote.get('A').payload.stock.includes('legacy'));

failed=true;
phone.state.grams=[['phone',12.5]];
await phone.push();
assert.equal(phone.cloud.shelfStatus,'offline');
failed=false;
await phone.push();
await computer.push();
assert.deepEqual(computer.state.grams,[['phone',12.5]]);
assert.equal(phone.cloud.shelfStatus,'ready');

// Responses arriving after a change of account cannot update the new shelf.
let release;
pause=new Promise(resolve=>{release=resolve});
const incoming=phone.push();
phone.state.stock=['other account'];
phone.connect('B');
pause=null;
release();
await incoming;
assert.deepEqual(phone.state.stock,['other account']);
await phone.push();
assert.deepEqual(remote.get('B').payload.stock,['other account']);
console.log('H03b: two devices, stale revision, offline retry and account switch OK');
