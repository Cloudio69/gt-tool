// Viaggio inventato, nello stesso formato di Google
function createDemoTimeline() {
  const P = {
    casa: [41.8890, 12.4695], termini: [41.9010, 12.5018], colosseo: [41.8902, 12.4922], pantheon: [41.8986, 12.4769],
    smn: [43.7764, 11.2480], uffizi: [43.7678, 11.2553], hotelFi: [43.7731, 11.2560], piazzale: [43.7629, 11.2650],
    pisa: [43.6955, 10.3990], catania: [37.4668, 15.0664], hotelCt: [37.5027, 15.0873],
    etna: [37.6995, 14.9990], taormina: [37.8526, 15.2920], isola: [37.8508, 15.3010],
  };
  const out = [];
  const iso = (ms) => new Date(ms).toISOString();
  const ll = (p) => `${p[0].toFixed(6)}°, ${p[1].toFixed(6)}°`;
  const day = (d, h) => new Date(2026, 4, 11 + d, Math.floor(h), Math.round((h % 1) * 60)).getTime();
  const spline = (a, b, c, d, u) => 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3);

  const visit = (d0, h0, d1, h1, p, type) => out.push({
    startTime: iso(day(d0, h0)), endTime: iso(day(d1, h1)),
    visit: { hierarchyLevel: 0, topCandidate: { semanticType: type || 'UNKNOWN', placeLocation: { latLng: ll(p) } } },
  });
  const move = (d, h0, h1, type, via) => {
    const t0 = day(d, h0), t1 = day(d, h1), path = [], n = via.length - 1, steps = Math.max(60, n * 16);
    for (let i = 1; i < steps; i++) {
      const u = i / steps * n, k = Math.min(Math.floor(u), n - 1), g = (j) => via[Math.max(0, Math.min(n, j))];
      const c = [0, 1].map((x) => spline(g(k - 1)[x], g(k)[x], g(k + 1)[x], g(k + 2)[x], u - k));
      path.push({ point: ll(c), time: iso(t0 + (t1 - t0) * i / steps) });
    }
    out.push({ startTime: iso(t0), endTime: iso(t1), timelinePath: path });
    out.push({ startTime: iso(t0), endTime: iso(t1), activity: { start: { latLng: ll(via[0]) }, end: { latLng: ll(via[n]) }, topCandidate: { type } } });
  };

  visit(0, 0, 0, 9, P.casa, 'HOME');
  move(0, 9, 9.7, 'WALKING', [P.casa, [41.8895, 12.4745], [41.8880, 12.4805], [41.8893, 12.4870], P.colosseo]);
  visit(0, 9.7, 0, 12, P.colosseo);
  move(0, 12, 12.6, 'WALKING', [P.colosseo, [41.8930, 12.4850], [41.8957, 12.4824], P.pantheon]);
  visit(0, 12.6, 0, 15, P.pantheon);
  move(0, 15, 16.2, 'CYCLING', [P.pantheon, [41.9022, 12.4660], [41.9110, 12.4640], [41.9205, 12.4600], [41.9110, 12.4720], [41.9107, 12.4763], [41.9000, 12.4700], P.casa]);
  visit(0, 16.2, 1, 8, P.casa, 'HOME');
  move(1, 8, 8.5, 'IN_SUBWAY', [P.casa, [41.8790, 12.4800], [41.8900, 12.4940], P.termini]);
  visit(1, 8.5, 1, 9, P.termini);
  move(1, 9, 10.6, 'IN_TRAIN', [P.termini, [41.9500, 12.5200], [42.2200, 12.5600], [42.4500, 12.3900], [42.7200, 12.1300], [43.0050, 11.9550], [43.2500, 11.8000], [43.4600, 11.8000], [43.6200, 11.4700], [43.7650, 11.3600], P.smn]);
  move(1, 10.6, 10.9, 'WALKING', [P.smn, [43.7740, 11.2520], P.hotelFi]);
  visit(1, 10.9, 1, 13, P.hotelFi);
  move(1, 13, 13.3, 'WALKING', [P.hotelFi, [43.7700, 11.2550], P.uffizi]);
  visit(1, 13.3, 1, 17, P.uffizi);
  move(1, 17, 17.7, 'WALKING', [P.uffizi, [43.7680, 11.2531], [43.7645, 11.2570], P.piazzale]);
  visit(1, 17.7, 1, 20.2, P.piazzale);
  move(1, 20.2, 20.6, 'IN_BUS', [P.piazzale, [43.7640, 11.2760], [43.7720, 11.2700], P.hotelFi]);
  visit(1, 20.6, 2, 9, P.hotelFi);
  move(2, 9, 10.4, 'IN_PASSENGER_VEHICLE', [P.hotelFi, [43.7740, 11.2000], [43.7520, 11.1000], [43.7250, 10.9500], [43.6900, 10.8200], [43.6700, 10.6500], [43.6750, 10.4800], P.pisa]);
  visit(2, 10.4, 2, 12.5, P.pisa);
  move(2, 12.5, 14, 'FLYING', [P.pisa, [43.3000, 10.2500], [41.5000, 11.8000], [39.5000, 13.6000], [38.2000, 14.9000], P.catania]);
  visit(2, 14, 2, 14.7, P.catania);
  move(2, 14.7, 15.2, 'IN_PASSENGER_VEHICLE', [P.catania, [37.4780, 15.0720], [37.4930, 15.0850], P.hotelCt]);
  visit(2, 15.2, 3, 8.5, P.hotelCt);
  move(3, 8.5, 10, 'IN_PASSENGER_VEHICLE', [P.hotelCt, [37.5350, 15.0800], [37.5700, 15.0750], [37.6120, 15.0600], [37.6450, 15.0400], [37.6750, 15.0300], [37.6900, 15.0150], P.etna]);
  visit(3, 10, 3, 10.5, P.etna);
  move(3, 10.5, 13.5, 'HIKING', [P.etna, [37.7060, 15.0010], [37.7150, 14.9990], [37.7250, 15.0020], [37.7340, 15.0010], [37.7250, 14.9970], [37.7120, 14.9960], P.etna]);
  visit(3, 13.5, 3, 15, P.etna);
  move(3, 15, 16.5, 'IN_PASSENGER_VEHICLE', [P.etna, [37.6900, 15.0150], [37.6750, 15.0300], [37.6450, 15.0400], [37.6120, 15.0600], [37.5700, 15.0750], [37.5350, 15.0800], P.hotelCt]);
  visit(3, 16.5, 4, 9, P.hotelCt);
  move(4, 9, 10.1, 'IN_PASSENGER_VEHICLE', [P.hotelCt, [37.5500, 15.1100], [37.6200, 15.1450], [37.7300, 15.1700], [37.8000, 15.2200], [37.8350, 15.2700], P.taormina]);
  visit(4, 10.1, 4, 13, P.taormina);
  move(4, 13, 13.6, 'WALKING', [P.taormina, [37.8540, 15.2960], [37.8525, 15.3000], P.isola]);
  visit(4, 13.6, 4, 23.9, P.isola);
  const NAMES = {
    colosseo: 'Colosseo', pantheon: 'Pantheon', termini: 'Roma Termini', hotelFi: 'Hotel Firenze', uffizi: 'Uffizi', piazzale: 'Piazzale Michelangelo',
    pisa: 'Pisa Galilei', catania: 'Catania Fontanarossa', hotelCt: 'Hotel Catania', etna: 'Etna', taormina: 'Taormina', isola: 'Isola Bella',
  };
  return { semanticSegments: out, names: Object.entries(NAMES).map(([k, name]) => ({ placeId: '', lat: P[k][0], lng: P[k][1], name })) };
}
if (typeof module !== 'undefined') module.exports = createDemoTimeline;
