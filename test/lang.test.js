const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const EN = require('../js/lang.js'), read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const holes = (s) => (s.match(/\{\w+\}/g) || []).sort().join();

test('ogni testo della pagina ha la traduzione', () => {
  const body = read('index.html').split('<body')[1].replace(/<script[\s\S]*?<\/script>/g, ''), same = ['Android:', 'iPhone:', '1×', 'Italiano', 'English'];
  const found = [...body.matchAll(/>([^<>]+)</g), ...body.matchAll(/(?:aria-label|placeholder|title|data-drop)="([^"]+)"/g)].map((m) => m[1].trim()).filter((t) => t && !same.includes(t));
  assert.ok(found.length > 60);
  assert.deepEqual(found.filter((t) => !EN[t]), []);
});
test('ogni testo usato da app.js ha la traduzione', () => {
  const code = read('js/app.js'), texts = [...code.matchAll(/\b(?:tr|count)\(([^;\n]*)/g)].flatMap((m) => [...m[1].matchAll(/'((?:[^'\\]|\\.)*)'/g)].map((q) => q[1]));
  const used = texts.filter((t) => /[a-zà-ù]{3}/i.test(t) && /^[A-ZÀ-Ù{]|\s/.test(t) && !/^\s|^[A-Z]\w+$/.test(t));
  assert.ok(used.length > 50);
  assert.deepEqual([...new Set(used)].filter((t) => !EN[t]), []);
  for (const m of code.match(/const MODE = \[([\s\S]*?)\];/)[1].matchAll(/\['([^']+)'/g)) assert.ok(EN[m[1]], m[1]);
});
test('i segnaposto sono gli stessi nelle due lingue', () => {
  for (const [it, en] of Object.entries(EN)) assert.equal(holes(en), holes(it), it);
});
