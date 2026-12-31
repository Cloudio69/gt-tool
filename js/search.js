function createSearch(haversine, getTimes) {
  function inRing(ring, x, y) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, ay] = ring[i], [bx, by] = ring[j];
      if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
    }
    return inside;
  }
  const inPolygon = (rings, x, y) => inRing(rings[0], x, y) && !rings.slice(1).some((hole) => inRing(hole, x, y));

  // Zone grandi: confine vero. Posti piccoli: un cerchio, il GPS sbaglia
  function area({ lng, lat, box: [w, s, e, n], shape }) {
    const half = haversine(w, s, e, n) / 2;
    if (half < .5) return (x, y) => Math.abs(y - lat) < .02 && haversine(lng, lat, x, y) <= half + .15;
    const polygons = !shape ? [] : shape.type === 'Polygon' ? [shape.coordinates] : shape.type === 'MultiPolygon' ? shape.coordinates : [];
    return (x, y) => x >= w && x <= e && y >= s && y <= n && (!polygons.length || polygons.some((p) => inPolygon(p, x, y)));
  }

  function daysAt(data, inside, matches = (s) => inside(s.lng, s.lat)) {
    const days = new Map(), times = getTimes();
    for (const s of data.segs) {
      if (s.type !== 'visit' || !matches(s)) continue;
      for (let from = s.start; from < s.end;) {
        const day = times.day(from), to = Math.min(s.end, times.next(day));
        const d = days.get(day) || { day, at: from, stay: 0 };
        d.stay += to - from; days.set(day, d); from = to;
      }
    }
    if (inside) for (let i = 0; i < data.t.length; i++) {
      if (!inside(data.lng[i], data.lat[i])) continue;
      const day = times.day(data.t[i]);
      if (!days.has(day)) days.set(day, { day, at: data.t[i], stay: 0 });
    }
    return [...days.values()].sort((a, b) => b.day - a.day);
  }
  return { area, daysAt };
}
if (typeof module !== 'undefined') module.exports = createSearch;
