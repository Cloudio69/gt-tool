const test = require('node:test'), assert = require('node:assert/strict');
const createTimes = require('../js/times.js'), { haversine, parse } = require('../js/parser.js')(), createRecap = require('../js/recap.js');
const H = 36e5, T = Date.UTC(2024, 5, 1), times = createTimes(Array.from({ length: 9 }, (_, i) => [T + (i - 1) * 24 * H, 0]));
const recap = createRecap(haversine, () => times);
const visit = (a, b, lng, more) => ({ type: 'visit', start: T + a * H, end: T + b * H, lng, lat: 45, name: '', placeId: '', ...more });
const move = (a, b, km, more) => ({ type: 'move', start: T + a * H, end: T + b * H, mode: 3, km, ...more });

test('conta i giorni diversi, non le soste', () => {
  const r = recap({ segs: [visit(8, 9, 7, { placeId: 'bar' }), visit(10, 11, 7, { placeId: 'bar' }), visit(20, 32, 8, { placeId: 'x', name: 'Hotel' }), visit(33, 34, 9)] }, T, T + 72 * H);
  assert.deepEqual(r.places.map((p) => [p.name, p.days, p.stay / H]), [['Hotel', 2, 12], ['', 1, 2], ['', 1, 1]]);
});
test('una sosta senza id va col posto vicino', () => {
  const r = recap({ segs: [visit(1, 2, 7.0005), visit(30, 31, 7, { placeId: 'bar', name: 'Bar' }), visit(40, 41, 7.01)] }, T, T + 72 * H);
  assert.deepEqual(r.places.map((p) => [p.name, p.days]), [['Bar', 2], ['', 1]]);
});
test('fuori dal periodo non conta, e a mezzanotte i km si dividono', () => {
  const segs = [move(-5, -4, 900), move(23, 25, 100), move(30, 31, 60), move(40, 60, 500, { gap: true })];
  const one = recap({ segs }, T, T + 24 * H), two = recap({ segs }, T, T + 48 * H);
  assert.equal(one.km, 50); assert.equal(one.days, 1);
  assert.equal(two.day.day, T + 24 * H); assert.equal(two.trip.km, 100); assert.equal(two.moving, 3 * H);
});
test('il più lontano da casa vale anche con la casa rinominata', () => {
  const r = recap({ segs: [visit(1, 2, 7, { name: 'Tana', googleName: 'Casa' }), visit(3, 4, 7.5), visit(5, 6, 9)] }, T, T + 24 * H);
  assert.equal(r.far.place.seg.lng, 9); assert.ok(Math.abs(r.far.km - 157) < 2);
  assert.equal(recap({ segs: [visit(3, 4, 7.5)] }, T, T + 24 * H).far, null);
});
test('periodo vuoto e viaggio di esempio', () => {
  assert.deepEqual(recap({ segs: [] }, T, T + H).places, []);
  const d = parse([require('../js/demo.js')()]), r = recap(d, d.t[0], d.t[d.t.length - 1]);
  assert.equal(r.trip.mode, 6); assert.ok(r.places.length > 8);
});
