import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext, runInContext} from 'node:vm';
import {test} from 'node:test';

const source = readFileSync(new URL('../party.js', import.meta.url), 'utf8');

function launch(storage = new Map(), extra = {}) {
  const ctx = createContext({
    localStorage: {
      getItem: key => storage.get(key),
      setItem: (key, value) => storage.set(key, value),
    },
    window: {}, setInterval: () => 1, clearInterval() {}, document: {getElementById: () => null}, confirm: () => true,
    ...extra, lang: 'en', activeRecipe: 'test', closeModal() {}, switchView() {},
  });
  const run = code => runInContext(code, ctx);
  run(source);
  run("detailCache.set('test', {parts: []})");
  return {run, storage};
}

test('S01 reports ordinary additions, partial additions and both limits', () => {
  const {run, storage} = launch();
  run("recipePortions.set('test', 99); addRecipeToParty()");
  assert.match(run('partyNotice'), /99 of 99/);
  run("lang = 'ru'; recipePortions.set('test', 2); addRecipeToParty()");
  assert.match(run('partyNotice'), /1 из 2/);
  run("lang = 'en'; recipePortions.set('test', 1); addRecipeToParty()");
  assert.match(run('partyNotice'), /0 of 1/);
  assert.equal(launch(storage).run('partyPlan[0].n'), 100);
  run("partyPlan.push(...Array.from({length: 99}, (_, i) => ({id:'r'+i,n:1}))); activeRecipe = 'extra'; detailCache.set('extra', {}); addRecipeToParty()");
  assert.match(run('partyNotice'), /already contains 100/);
  assert.equal(run('partyPlan.some(x => x.id === "extra")'), false);
});

test('S02 isolates guest, A and B and imports legacy entries explicitly without duplicates', () => {
  const storage = new Map([['mixlab_party_v1', JSON.stringify([
    {id: 'old', n: 4}, {id: 'custom:private', n: 1},
  ])]]);
  const {run} = launch(storage);
  const ids = () => run('partyPlan.map(x => x.id).join(",")');
  assert.equal(ids(), '');
  run('addRecipeToParty(); window.mixlabPartySession({id:"A"})');
  assert.equal(ids(), '');
  assert.equal(run('partyNotice'), '');
  run('importLegacyParty(); importLegacyParty()');
  assert.equal(ids(), 'old');
  assert.equal(run('partyPlan[0].n'), 4);
  run('window.mixlabPartySession(null)');
  assert.equal(ids(), 'test');
  run('window.mixlabPartySession({id:"B"})');
  assert.equal(ids(), '');
  run('window.mixlabPartySession({id:"A"})');
  assert.equal(ids(), 'old');
  assert.ok(storage.has('mixlab_party_v1'));
});

test('P01 synchronizes a shared plan, handles conflicts and restores the personal plan', async () => {
  const id = '00000000-0000-4000-8000-000000000001';
  const code = '00000000-0000-4000-8000-000000000002';
  let validCode = code;
  let revision = 0;
  let recipes = [];
  const client = owner => ({
    async rpc(name, args) {
      assert.equal(name, 'mixlab_shared_party_v1');
      if (!owner && args.p_code !== validCode) return {data: null};
      const conflict = args.p_action === 'write' && args.p_revision !== revision;
      if (args.p_action === 'write' && !conflict) {
        recipes = args.p_recipes;
        revision++;
      }
      if (args.p_action === 'rotate') validCode = '00000000-0000-4000-8000-000000000003';
      return {data: {id, owner, code: owner ? validCode : null, recipes, revision, conflict}};
    },
  });
  const a = launch(new Map(), {client: client(true)});
  const b = launch(new Map(), {client: client(false)});
  a.run('window.mixlabPartySession({id:"A"},client); addRecipeToParty()');
  b.run('window.mixlabPartySession({id:"B"},client)');
  b.run('document.getElementById = id => id === "partyInvite" ? {value:"'+code+'"} : null');
  await a.run('openSharedParty()');
  await b.run('openSharedParty(true)');
  assert.equal(a.run('partyPlan.length'), 0);
  await a.run('updateSharedParty([{id:"test",n:2}],"Saved")');
  await b.run('updateSharedParty([{id:"test",n:3}],"Saved")');
  assert.equal(b.run('partyPlan[0].n'), 2);
  assert.match(b.run('partyNotice'), /Someone changed the plan/);
  await b.run('updateSharedParty([{id:"test",n:3}],"Saved")');
  await a.run('refreshSharedParty()');
  assert.equal(a.run('partyPlan[0].n'), 3);
  await a.run('rotateSharedParty()');
  await b.run('refreshSharedParty()');
  assert.equal(b.run('partyRoom'), null);
  assert.match(b.run('partyShareNotice'), /revoked/);
  a.run('leaveSharedParty()');
  assert.equal(a.run('partyPlan[0].n'), 1);
});
