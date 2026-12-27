/** Run from any directory: node scripts/smoke.mjs [--live]. No writes to database. */
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(resolve(root, path), 'utf8');
const html = read('index.html');
const references = [...html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)=["']([^"']+)["']/gi)]
  .map(match => match[1]).filter(x => !/^(?:https?:|data:|#|\/\/)/i.test(x))
  .map(x => x.split(/[?#]/)[0]);
const modules = new Set(references.filter(x => x.endsWith('.js')));
for (const file of references) assert(existsSync(resolve(root, file)), 'Missing local asset: ' + file);
for (const file of ['supabase-client.js','discovery.js','catalog.js','account.js','personal.js','photos.js']) {
  assert(existsSync(resolve(root, file)), 'Missing module: ' + file);
  modules.add(file);
}
for (const file of modules) {
  const syntax = spawnSync(process.execPath, ['--input-type=module','--check'], {input:read(file), encoding:'utf8'});
  assert.equal(syntax.status,0,`Syntax error in ${file}: ${syntax.stderr}`);
}
for (const id of ['search','ingredientSearch','shotFilter','builderShotFilter','savedOnly','catalogSort','combinedNav','partyNav','accountModal','authForm','backToTop']) {
  assert(html.includes(`id="${id}"`), 'Missing UI element: ' + id);
}
assert(/value="high">[^<]*30%/.test(html), 'Strength filter threshold should be 30%');
assert(read('navigation.js').includes('от 30%'), 'Strength explanation should agree with filter');
assert(read('account.js').includes('./supabase-client.js'), 'Auth client must be available locally');
console.log('Static assets, JS syntax, navigation and strength threshold: OK');

if (!process.argv.includes('--live')) process.exit(0);

const app = read('app.js');
const url = app.match(/const SUPABASE_URL\s*=\s*'([^']+)'/)?.[1];
const key = app.match(/const SUPABASE_KEY\s*=\s*'([^']+)'/)?.[1];
assert(url && key, 'Public client configuration missing');
async function rpc(name, args) {
  // Public REST API calls are read-only here. Never print the key.
  const res = await fetch(url + '/rest/v1/rpc/' + name, {
    method:'POST', headers:{apikey:key, 'Content-Type':'application/json'},
    body:JSON.stringify(args), signal:AbortSignal.timeout(30000),
  });
  assert(res.ok, name + ' HTTP ' + res.status);
  return res.json();
}
const feed = await rpc('mixlab_hookah_feed_v2', {});
assert(Array.isArray(feed) && feed.every(post => !('owner' in post) && !('payload' in post)), 'Invalid hookah feed');
const first = await rpc('mixlab_catalog_v4', {p_offset:0});
assert(Number.isInteger(first.total) && first.total > 0, 'Invalid catalog total');
assert(first.rows.length > 0 && first.rows.length <= first.total, 'Invalid first page');
let rows = first.rows.slice();
for(let offset = rows.length; offset < first.total;) {
  const page = await rpc('mixlab_catalog_v4', {p_offset:offset});
  assert.equal(page.total, first.total, 'Catalog changed during read; retry');
  assert(page.rows.length, 'Empty page at ' + offset);
  rows.push(...page.rows);
  offset += page.rows.length;
}
assert.equal(rows.length, first.total, 'Incomplete catalog');
assert.equal(new Set(rows.map(x => x.id)).size, rows.length, 'Duplicate recipe IDs');
for (const item of rows) {
  assert(item.id && item.name && item.ru && item.parts?.length, 'Invalid recipe: ' + item.id);
  assert([null,'low','medium','high'].includes(item.strength), 'Unknown ABV class: ' + item.id);
}
assert(rows.some(x => x.glass==='Shot'||x.style==='Shot'), 'No shots');
const aliases = await rpc('mixlab_ingredient_aliases_v1', {});
assert(aliases['Irish cream']?.includes('бейлис'), 'Baileys alias missing');
assert(aliases.Gin?.includes('барристер'), 'Barrister alias missing');
console.log('Read-only catalog: ' + rows.length + ' unique recipes, shots and brand aliases OK');
