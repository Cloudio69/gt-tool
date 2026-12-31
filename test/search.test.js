const test = require('node:test'), assert = require('node:assert/strict');
const { haversine } = require('../js/parser.js')(), { area, daysAt } = require('../js/search.js')(haversine, () => require('../js/times.js')());
const at = (d, h) => new Date(2024, 4, d, h).getTime();
const L = { type: 'Polygon', coordinates: [[[14, 41], [15, 41], [15, 41.2], [14.2, 41.2], [14.2, 42], [14, 42], [14, 41]]] };
test('conta il confine vero, non il riquadro', () => {
  const inside = area({ lng: 14.1, lat: 41.5, box: [14, 41, 15, 42], shape: L });
  assert.equal(inside(14.1, 41.8), true); assert.equal(inside(14.8, 41.8), false);
});
test('posto piccolo: tollera l\'errore del GPS, non il quartiere', () => {
  const inside = area({ lng: 12.4922, lat: 41.8902, box: [12.4912, 41.8894, 12.4932, 41.891], shape: null });
  assert.equal(inside(12.4940, 41.8902), true); assert.equal(inside(12.5, 41.8902), false);
});
test('sosta a cavallo della mezzanotte e giorno di solo passaggio', () => {
  const data = { t: [at(3, 10), at(9, 15)], lng: [0, 14.1], lat: [0, 41.5], segs: [{ type: 'visit', start: at(5, 22), end: at(6, 8), lng: 14.1, lat: 41.5 }, { type: 'visit', start: at(7, 1), end: at(7, 2), lng: 9, lat: 45 }] };
  const d = daysAt(data, area({ lng: 14.1, lat: 41.5, box: [14, 41, 15, 42], shape: L }));
  assert.deepEqual(d.map((x) => [new Date(x.day).getDate(), x.stay / 36e5]), [[9, 0], [6, 8], [5, 2]]);
});
