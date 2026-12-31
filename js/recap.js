// Riassunto di un periodo: totali, tappe più visitate, record
function createRecap(haversine, getTimes) {
  const NEAR = .1; // km

  function group(visits) {
    const byId = new Map(), places = [];
    const add = (s) => { const p = { seg: s, segs: [s] }; places.push(p); return p; };
    for (const s of visits) if (s.placeId) {
      const p = byId.get(s.placeId);
      if (p) p.segs.push(s); else byId.set(s.placeId, add(s));
    }
    // Le soste senza id vanno col posto più vicino
    for (const s of visits) if (!s.placeId) {
      let best = null, min = NEAR;
      for (const p of places) {
        if (Math.abs(p.seg.lat - s.lat) > .001) continue;
        const km = haversine(p.seg.lng, p.seg.lat, s.lng, s.lat);
        if (km < min) { min = km; best = p; }
      }
      if (best) best.segs.push(s); else add(s);
    }
    return places;
  }

  function recap(data, from, to) {
    const times = getTimes(), segs = data.segs.filter((s) => s.end > from && s.start < to);
    const eachDay = (s, use) => {
      const end = Math.min(s.end, to);
      for (let a = Math.max(s.start, from); a < end;) { const day = times.day(a), b = Math.min(end, times.next(day)); use(day, b - a); a = b; }
    };
    const kmOfDay = new Map(), modes = new Map();
    let km = 0, moving = 0, trip = null;
    for (const s of segs) if (s.type === 'move') {
      let mine = 0;
      eachDay(s, (day, ms) => { const k = s.km * ms / (s.end - s.start); mine += k; kmOfDay.set(day, (kmOfDay.get(day) || 0) + k); if (!s.gap) moving += ms; });
      km += mine; modes.set(s.mode, (modes.get(s.mode) || 0) + mine);
      if (!s.gap && (!trip || s.km > trip.km)) trip = s;
    }
    const places = group(segs.filter((s) => s.type === 'visit')).map((p) => {
      const days = new Set(); let stay = 0, last = 0;
      for (const s of p.segs) { eachDay(s, (day, ms) => { days.add(day); stay += ms; }); last = Math.max(last, Math.max(s.start, from)); }
      return { ...p, name: (p.segs.find((s) => s.name) || p.seg).name, days: days.size, stay, last };
    }).sort((a, b) => b.days - a.days || b.stay - a.stay);

    let day = null, far = null;
    for (const [d, k] of kmOfDay) if (!day || k > day.km) day = { day: d, km: k };
    const homes = places.filter((p) => p.segs.some((s) => (s.googleName ?? s.name) === 'Casa'));
    if (homes.length) for (const p of places) {
      const k = Math.min(...homes.map((h) => haversine(h.seg.lng, h.seg.lat, p.seg.lng, p.seg.lat)));
      if (k > 1 && (!far || k > far.km)) far = { place: p, km: k };
    }
    return { km, moving, days: kmOfDay.size, places, modes: [...modes].sort((a, b) => b[1] - a[1]), day, trip, far };
  }
  return recap;
}
if (typeof module !== 'undefined') module.exports = createRecap;
