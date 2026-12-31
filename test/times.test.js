const test = require('node:test'), assert = require('node:assert/strict');
const createTimes = require('../js/times.js'), parser = require('../js/parser.js')();
const Z = (s) => Date.parse(s), text = (T, t) => T.local(t).toISOString().slice(0, 16);
const visit = (a, b, p, id, za, zb = za) => ({ startTime: a, endTime: b, startTimeTimezoneUtcOffsetMinutes: za, endTimeTimezoneUtcOffsetMinutes: zb, visit: { topCandidate: { placeId: id, placeLocation: { latLng: p } } } });
const ROMA = '41.9°, 12.5°', NY = '40.7°, -74.0°', TOKYO = '35.68°, 139.7°', km = (d) => d.segs.reduce((n, s) => n + (s.type === 'move' ? s.km : 0), 0);

test('orario e giorno del posto, anche se il file scrive tutto con il fuso di casa', () => {
  const d = parser.parse([{ semanticSegments: [visit('2024-05-01T10:00:00+02:00', '2024-05-01T12:00:00+02:00', ROMA, 'r', 120), visit('2024-05-01T21:00:00+02:00', '2024-05-02T03:00:00+02:00', NY, 'n', -240)] }]);
  const T = createTimes(d.zones), t = Z('2024-05-01T21:00:00+02:00');
  assert.equal(text(T, t), '2024-05-01T15:00'); assert.equal(text(T, Z('2024-05-01T10:00:00+02:00')), '2024-05-01T10:00');
  const start = T.day(t), end = T.next(start);
  assert.equal(start, Z('2024-05-01T00:00:00+02:00')); assert.equal(end, Z('2024-05-02T00:00:00-04:00')); assert.equal((end - start) / 36e5, 30);
});
test('ogni istante sta nel suo giorno e i giorni sono in fila', () => {
  const T = createTimes([[Z('2024-05-01T00:00:00Z'), 540], [Z('2024-05-03T13:00:00Z'), 540], [Z('2024-05-03T20:00:00Z'), -600], [Z('2024-05-06T20:00:00Z'), -600], [Z('2024-05-07T06:00:00Z'), 720], [Z('2024-05-09T06:00:00Z'), 720]]);
  for (let t = Z('2024-05-01T00:00:00Z'); t < Z('2024-05-10T00:00:00Z'); t += 6e5) {
    const a = T.day(t), b = T.next(a);
    assert.ok(a <= t && t < b, new Date(t).toISOString()); assert.ok(b > a);
  }
});
test('fuso solo nel testo, come su iPhone; senza fuso vale il computer', () => {
  const v = visit('2024-05-01T10:00:00+09:00', '2024-05-01T12:00:00+09:00', TOKYO, 't'); delete v.startTimeTimezoneUtcOffsetMinutes; delete v.endTimeTimezoneUtcOffsetMinutes;
  assert.equal(text(createTimes(parser.parse([[v]]).zones), Z(v.startTime)), '2024-05-01T10:00');
  const t = new Date(2024, 6, 1, 9, 30).getTime(); assert.equal(text(createTimes([]), t), '2024-07-01T09:30');
});
test('aggiungere un file dà lo stesso risultato che aprirli insieme', () => {
  const seg = (d, h, p, q) => [visit(`2024-05-0${d}T0${h}:00:00+02:00`, `2024-05-0${d}T0${h + 1}:00:00+02:00`, p, p, 120), { startTime: `2024-05-0${d}T0${h + 1}:00:00+02:00`, endTime: `2024-05-0${d}T0${h + 2}:00:00+02:00`, activity: { start: { latLng: p }, end: { latLng: q }, distanceMeters: 9000, topCandidate: { type: 'IN_BUS' } } }];
  const A = { semanticSegments: [...seg(1, 2, ROMA, '41.95°, 12.55°'), ...seg(2, 2, ROMA, '41.95°, 12.55°')] }, B = { semanticSegments: [...seg(2, 2, ROMA, '41.95°, 12.55°'), ...seg(3, 2, ROMA, '41.95°, 12.55°')] };
  const one = parser.parse([A]), both = parser.parse([A, B]), added = parser.parse([B], one), again = parser.parse([A], one);
  assert.ok(Math.abs(km(added) - km(both)) < .01); assert.equal(added.segs.length, both.segs.length); assert.deepEqual([...added.t], [...both.t]);
  assert.ok(Math.abs(km(again) - km(one)) < .01); assert.equal(again.segs.length, one.segs.length);
});
