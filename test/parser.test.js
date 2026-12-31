const test = require('node:test'), assert = require('node:assert/strict');
const parser = require('../js/parser.js')(), demo = require('../js/demo.js')();
const T = Date.parse('2024-05-01T08:00:00Z'), MIN = 6e4;
const ROMA = [41.9, 12.4], ROMA2 = [41.93, 12.45], NY = [40.7, -74.0];
const iso = (m) => new Date(T + m * MIN).toISOString(), ll = (p) => `${p[0]}°, ${p[1]}°`;
const visit = (a, b, p, id) => ({ startTime: iso(a), endTime: iso(b), visit: { topCandidate: { placeId: id, placeLocation: { latLng: ll(p) } } } });
const move = (a, b, p, q, type, m) => ({ startTime: iso(a), endTime: iso(b), activity: { start: { latLng: ll(p) }, end: { latLng: ll(q) }, distanceMeters: m, topCandidate: { type } } });
const read = (...s) => parser.parse([{ semanticSegments: s }]);
const total = (d) => d.segs.reduce((n, s) => n + (s.type === 'move' ? s.km : 0), 0);
const gps = (m, p) => ({ latitudeE7: p[0] * 1e7, longitudeE7: p[1] * 1e7, timestampMs: String(T + m * MIN) });

test('viaggio impossibile che non torna indietro: scartato, le soste restano', () => {
  const d = read(visit(0, 60, ROMA, 'a'), move(60, 79, ROMA, NY, 'IN_PASSENGER_VEHICLE', 6900000), visit(79, 600, NY, 'b'), visit(600, 3000, NY, 'b'));
  assert.equal(total(d), 0); assert.equal(d.discarded, 1); assert.deepEqual(d.segs.map((s) => s.placeId), ['a', 'b']);
  assert.ok(d.mode.includes(parser.BREAK));
});
test('il limite è 1100 km/h: a 1050 resta, a 1150 no', () => {
  const fly = (kmh) => { const m = 6890 / kmh * 60; return read(visit(0, 60, ROMA, 'a'), move(60, 60 + m, ROMA, NY, 'FLYING', 6890000), visit(60 + m, 3000, NY, 'b')); };
  assert.ok(total(fly(1050)) > 6800); assert.equal(fly(1050).discarded, 0);
  assert.equal(total(fly(1150)), 0); assert.equal(fly(1150).discarded, 1);
});
test('punti senza viaggio di Google, a velocità impossibile: scartati', () => {
  const d = parser.parse([{ locations: [gps(0, ROMA), gps(20, ROMA), gps(39, NY), gps(60, NY)] }]);
  assert.equal(total(d), 0); assert.equal(d.discarded, 1);
});
test('riaprendo e unendo i dati, lo scartato non torna', () => {
  const one = read(visit(0, 60, ROMA, 'a'), move(60, 79, ROMA, NY, 'FLYING', 6900000), visit(79, 600, NY, 'b'));
  assert.equal(total(parser.parse([{ semanticSegments: [visit(700, 800, NY, 'c')] }], one)), 0);
});
test('km dichiarati assurdi restando in zona: scartati', () => {
  const d = read(visit(0, 60, ROMA, 'a'), move(60, 79, ROMA, ROMA, 'FLYING', 5000000), visit(79, 600, ROMA, 'a'));
  assert.equal(total(d), 0); assert.equal(d.discarded, 1);
});
test('km dichiarati assurdi ma spostamento breve vero: km ricalcolati', () => {
  const d = read(visit(0, 60, ROMA, 'a'), move(60, 79, ROMA, ROMA2, 'IN_PASSENGER_VEHICLE', 5000000), visit(79, 600, ROMA2, 'b'));
  assert.ok(total(d) > 4 && total(d) < 7); assert.equal(d.discarded, 1);
});
test('sosta fantasma dall\'altra parte del mondo: tolta con andata e ritorno', () => {
  const d = read(visit(0, 60, ROMA, 'a'), move(60, 79, ROMA, NY, 'FLYING', 6900000), visit(79, 100, NY, 'x'), move(100, 110, NY, ROMA, 'FLYING', 6900000), visit(110, 600, ROMA, 'a'));
  assert.equal(total(d), 0); assert.equal(d.discarded, 1); assert.ok(d.lng.every((x) => x > 0));
});
test('errore GPS di più punti, anche con lo stesso file aperto due volte', () => {
  const locations = []; for (let i = 0; i < 60; i++) locations.push(gps(i, i > 29 && i < 34 ? NY : [41.9 + i * 0.002, 12.4]));
  for (const files of [[{ locations }], [{ locations }, { locations }]]) {
    const d = parser.parse(files);
    assert.ok(total(d) < 14, `km ${total(d)}`); assert.equal(d.discarded, 1);
  }
});
test('andata e ritorno veri in giorni diversi, con orari impossibili: scartati, le soste restano', () => {
  const d = read(visit(0, 60, ROMA, 'a'), move(60, 79, ROMA, NY, 'FLYING', 6900000), visit(79, 5000, NY, 'b'), move(5000, 5019, NY, ROMA, 'FLYING', 6900000), visit(5019, 6000, ROMA, 'a'));
  assert.equal(total(d), 0); assert.equal(d.discarded, 2); assert.deepEqual(d.segs.map((s) => s.placeId), ['a', 'b', 'a']);
});
test('viaggio di esempio: nessuno scarto, volo normale tenuto', () => {
  const d = parser.parse([demo]);
  assert.equal(d.discarded, 0); assert.equal(d.segs.length, 34); assert.ok(Math.abs(total(d) - 1277) < 1);
});
test('file vuoti o estranei: nessun errore', () => assert.equal(parser.parse([{}, null, []]).t.length, 0));

test('stesso tragitto in due esportazioni con orari diversi: km contati una volta', () => {
  const file = (o) => ({ semanticSegments: [visit(0, 60 + o, ROMA, 'a'), move(60 + o, 100 + o, ROMA, ROMA2, 'IN_BUS', 6000), visit(100 + o, 200, ROMA2, 'b')] });
  assert.ok(total(parser.parse([file(0), file(3)])) < 7);
});
test('novanta giorni senza dati non diventano una sosta', () => {
  const d = parser.parse([{ locations: [gps(0, ROMA), gps(30, ROMA), gps(90 * 1440, ROMA), gps(90 * 1440 + 30, ROMA)] }]);
  assert.ok(d.segs.every((s) => s.end - s.start < 864e5)); assert.equal(d.segs.length, 2);
});
test('ore senza dati e pochi metri: buco, non tempo in movimento', () => {
  const d = parser.parse([{ locations: [gps(0, ROMA), gps(780, [41.904, 12.4])] }]);
  assert.equal(d.segs.length, 1); assert.equal(d.segs[0].gap, true);
});
test('luoghi vicini ma diversi per Google restano separati', () => {
  const d = read(visit(0, 60, ROMA, 'casa'), visit(61, 120, [41.9008, 12.4], 'bar'));
  assert.deepEqual(d.segs.map((s) => s.placeId), ['casa', 'bar']);
});
test('un elemento rovinato o con data assurda non fa perdere gli altri', () => {
  const d = parser.parse([{ semanticSegments: [null, { startTime: 5, visit: { topCandidate: null } }, { ...visit(0, 60, ROMA, 'z'), endTime: '+200000-01-01T00:00:00Z' }, visit(0, 60, ROMA, 'a')] },
    { timelineObjects: [null, { placeVisit: { location: { latitudeE7: 1e7, longitudeE7: 1e7, address: 3 }, duration: null } }] }, { locations: [null, 4] }]);
  assert.deepEqual(d.segs.map((s) => s.placeId), ['a']);
});
test('tragitto senza coordinate: km non raddoppiati', () => {
  const m = move(60, 100, ROMA, ROMA2, 'IN_BUS', 6000); delete m.activity.start; delete m.activity.end;
  assert.ok(Math.abs(total(read(visit(0, 60, ROMA, 'a'), m, visit(100, 200, ROMA2, 'b'))) - 6) < 0.1);
});
test('la funzione regge la copia come testo usata dal Web Worker', () => {
  const copy = new Function(`return (${require('../js/parser.js')})()`)();
  assert.equal(copy.parse([demo]).segs.length, 34);
});

test('due punti falsi nello stesso posto non cancellano una sosta vera', () => {
  const PARIGI = [48.85, 2.35], sig = (m, p) => ({ position: { LatLng: ll(p), timestamp: iso(m) } });
  const d = parser.parse([{ semanticSegments: [visit(0, 60, ROMA, 'casa'), visit(71, 420, ROMA2, 'ufficio')], rawSignals: [sig(65, PARIGI), sig(425, PARIGI)] }]);
  assert.ok(d.segs.some((s) => s.placeId === 'ufficio' && s.end - s.start > 300 * MIN));
});
