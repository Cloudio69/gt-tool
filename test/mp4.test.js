const test = require('node:test'), assert = require('node:assert/strict');
const createMp4 = require('../js/mp4.js');
test('un video di 10 minuti ha indice e dimensioni corretti', async () => {
  const count = 18180, samples = Array.from({ length: count }, (_, i) => ({ data: new Uint8Array(10 + i % 5), key: i % 60 === 0 }));
  const b = Buffer.from(await createMp4({ width: 1920, height: 1080, fps: 30, description: new Uint8Array(20), samples }).arrayBuffer());
  const at = (name) => b.indexOf(name) - 4;
  assert.equal(b.readUInt32BE(at('stsz') + 16), count);
  assert.equal(b.readUInt32BE(at('stco') + 16), at('mdat') + 8);
  assert.equal(at('mdat') + b.readUInt32BE(at('mdat')), b.length);
});
