import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext, runInContext} from 'node:vm';
import {test} from 'node:test';

const source = readFileSync(new URL('../party.js', import.meta.url), 'utf8');

function launch(storage = new Map()) {
  const ctx = createContext({
    localStorage: {
      getItem: key => storage.get(key),
      setItem: (key, value) => storage.set(key, value),
    },
    window: {}, document: {getElementById: () => null}, confirm: () => true,
    lang: 'en', activeRecipe: 'test', closeModal() {}, switchView() {},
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
