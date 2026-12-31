// Gira in un Web Worker: tutto ciò che usa deve stare qui dentro
function createTimelineParser() {
  // Mezzi: 0 ignoto, 1 piedi, 2 bici, 3 auto, 4 bus, 5 treno, 6 aereo, 7 barca
  const BREAK = 255; // nessun dato
  const DAY = 864e5;
  const MAX_KMH = 1100; // aereo di linea, circa 900, più 200 di margine

  function modeOf(type) {
    const s = String(type || '').toUpperCase();
    if (/FLY|FLIGHT|PLANE/.test(s)) return 6;
    if (/TRAIN|SUBWAY|TRAM|RAIL|METRO/.test(s)) return 5;
    if (/BUS/.test(s)) return 4;
    if (/CYCL|BIK/.test(s) && !/MOTOR/.test(s)) return 2;
    if (/VEHICLE|DRIV|MOTOR|TAXI|CAR/.test(s) && !/CABLE/.test(s)) return 3;
    if (/WALK|FOOT|RUN|HIK/.test(s)) return 1;
    if (/BOAT|FERRY|SAIL|KAYAK|ROW/.test(s)) return 7;
    return 0;
  }

  function haversine(lng1, lat1, lng2, lat2) {
    const r = Math.PI / 180;
    const a = Math.sin((lat2 - lat1) * r / 2) ** 2 +
      Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin((lng2 - lng1) * r / 2) ** 2;
    return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
  }

  function valid(lat, lng) {
    return Number.isFinite(lat) && Number.isFinite(lng) &&
      Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
  }

  function coord(v) {
    if (!v) return null;
    let lat, lng;
    if (typeof v === 'string') {
      const m = v.match(/-?\d+(?:\.\d+)?/g);
      if (!m || m.length < 2) return null;
      lat = +m[0]; lng = +m[1];
    } else if (v.latLng || v.LatLng) {
      return coord(v.latLng || v.LatLng);
    } else {
      const a = v.latitudeE7 ?? v.latE7, b = v.longitudeE7 ?? v.lngE7;
      if (a == null || b == null) return null;
      lat = a / 1e7; lng = b / 1e7;
      if (lat > 180) lat -= 429.4967296; // errore noto dei vecchi export
      if (lng > 180) lng -= 429.4967296;
    }
    return valid(lat, lng) ? { lat, lng } : null;
  }

  const time = (iso, ms) => (ms != null ? +ms : Date.parse(iso));

  function placeName(loc, type) {
    if (loc && loc.name) return loc.name;
    const s = String(type || '').toUpperCase();
    if (/HOME/.test(s)) return 'Casa';
    if (/WORK/.test(s)) return 'Lavoro';
    return loc && loc.address ? String(loc.address).split('\n')[0] : '';
  }

  const goodTime = (t) => t > 9e11 && t < 4.1e12; // dal 1998 al 2099
  function each(items, use) { for (const x of items) { try { use(x); } catch { } } }

  function collect(json, out) {
    const addPoint = (t, c) => { if (c && goodTime(t)) out.points.push([t, c.lng, c.lat]); };
    const addVisit = (start, end, c, name, placeId) => {
      if (c && end > start && goodTime(start) && goodTime(end)) out.visits.push({ type: 'visit', start, end, lng: c.lng, lat: c.lat, name, placeId: placeId || '' });
    };
    const addMove = (start, end, a, b, mode, km) => {
      if (end > start && goodTime(start) && goodTime(end)) out.moves.push({ type: 'move', start, end, a, b, mode, km: Number.isFinite(km) ? km : null });
    };

    const segments = Array.isArray(json) ? json : json && json.semanticSegments;
    const FIELD = 'TimezoneUtcOffsetMinutes', exact = Array.isArray(segments) && segments.some((s) => s && s['startTime' + FIELD] != null);
    const addZone = (s, key, t) => {
      const m = /([+-])(\d\d):?(\d\d)$/.exec(s[key]), text = m ? (m[1] + 1) * (+m[2] * 60 + +m[3]) : NaN;
      const min = exact ? (s[key + FIELD] == null ? NaN : +s[key + FIELD]) : text;
      if (goodTime(t) && Math.abs(min) <= 840) out.zones.push([t, min]);
    };

    if (Array.isArray(segments)) {
      each(segments, (s) => {
        const t0 = Date.parse(s.startTime), t1 = Date.parse(s.endTime);
        addZone(s, 'startTime', t0); addZone(s, 'endTime', t1);
        if (s.visit) {
          if (+(s.visit.hierarchyLevel || 0) > 0) return; // luogo dentro un altro luogo
          const c = s.visit.topCandidate || {};
          addVisit(t0, t1, coord(c.placeLocation), placeName(null, c.semanticType), c.placeId || c.placeID);
        } else if (s.activity) {
          const a = s.activity;
          const m = a.distanceMeters != null ? +a.distanceMeters / 1000 : NaN;
          addMove(t0, t1, coord(a.start), coord(a.end), modeOf(a.topCandidate && a.topCandidate.type), m);
        } else if (Array.isArray(s.timelinePath)) {
          each(s.timelinePath, (p) => {
            const t = p.time ? Date.parse(p.time) : t0 + (+p.durationMinutesOffsetFromStartTime || 0) * 6e4;
            addPoint(t, coord(p.point));
          });
        }
      });
    }
    if (json && Array.isArray(json.rawSignals)) {
      each(json.rawSignals, (r) => {
        const p = r.position;
        if (p && !(p.accuracyMeters > 200)) addPoint(Date.parse(p.timestamp), coord(p));
      });
    }
    if (json && Array.isArray(json.locations)) {
      each(json.locations, (l) => {
        if (!(l.accuracy > 200)) addPoint(time(l.timestamp, l.timestampMs), coord(l));
      });
    }
    if (json && Array.isArray(json.timelineObjects)) {
      each(json.timelineObjects, (o) => {
        const v = o.placeVisit, a = o.activitySegment, d = (v || a || {}).duration || {};
        const t0 = time(d.startTimestamp, d.startTimestampMs), t1 = time(d.endTimestamp, d.endTimestampMs);
        if (v) {
          addVisit(t0, t1, coord(v.location) || coord({ latE7: v.centerLatE7, lngE7: v.centerLngE7 }) || coord((v.otherCandidateLocations || [])[0]), placeName(v.location, v.location && v.location.semanticType), v.location && v.location.placeId);
        } else if (a) {
          const A = coord(a.startLocation), B = coord(a.endLocation);
          addMove(t0, t1, A, B, modeOf(a.activityType), a.distance != null ? a.distance / 1000 : NaN);
          const raw = a.simplifiedRawPath && a.simplifiedRawPath.points;
          const way = a.waypointPath && a.waypointPath.waypoints;
          if (raw && raw.length) {
            for (const p of raw) addPoint(time(p.timestamp, p.timestampMs), coord(p));
          } else if (way && way.length && t1 > t0) {
            // Questi punti non hanno orario: si va a distanza
            const path = [A, ...way.map(coord), B].filter(Boolean);
            const cum = [0];
            for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + haversine(path[i - 1].lng, path[i - 1].lat, path[i].lng, path[i].lat));
            const total = cum[cum.length - 1];
            if (total > 0) for (let i = 1; i < path.length - 1; i++) addPoint(t0 + (t1 - t0) * cum[i] / total, path[i]);
          }
        }
      });
    }
  }

  function build(raw) {
    let segs = [];
    let last = -Infinity;
    for (const s of raw.visits.concat(raw.moves).sort((a, b) => a.start - b.start || b.end - a.end)) {
      if (s.start < last) {
        // Due file possono avere lo stesso tragitto con orari diversi
        if (s.type === 'move' && segs[segs.length - 1].type === 'move' && s.km != null) { s.km *= Math.max(0, s.end - last) / (s.end - s.start); s.a = null; }
        s.start = last;
      }
      if (s.end - s.start < 1000) continue;
      segs.push(s); last = s.end;
    }

    // Durante una sosta il GPS trema: vale la posizione del luogo
    let pts = [];
    for (const s of segs) {
      if (s.type === 'visit') pts.push([s.start, s.lng, s.lat, s], [s.end, s.lng, s.lat, s]);
    }
    for (const s of segs) {
      if (s.type !== 'move') continue;
      if (s.a) pts.push([s.start, s.a.lng, s.a.lat, 0]);
      if (s.b) pts.push([s.end, s.b.lng, s.b.lat, 0]);
    }
    raw.points.sort((a, b) => a[0] - b[0]);
    let si = 0;
    for (const p of raw.points) {
      while (si < segs.length && segs[si].end < p[0]) si++;
      const s = segs[si];
      if (s && s.type === 'visit' && p[0] >= s.start) continue;
      pts.push([p[0], p[1], p[2], 0]);
    }
    pts.sort((a, b) => a[0] - b[0] || !!b[3] - !!a[3]);

    // Via i doppioni e i salti impossibili
    pts = pts.filter((p, i) => !i || p[0] !== pts[i - 1][0]);
    const km = (a, b) => haversine(a[1], a[2], b[1], b[2]);
    const kmh = (a, b) => km(a, b) / Math.max((b[0] - a[0]) / 36e5, 1e-6);
    // Se il salto torna subito indietro è un errore, altrimenti è un volo
    function comeback(prev, i) {
      const far = km(prev, pts[i]);
      for (let j = i + 1; j < pts.length && j < i + 5000 && pts[j][0] - prev[0] < DAY / 2; j++) {
        if (j > i + 1 && far < 5) return 0;
        if (kmh(pts[j - 1], pts[j]) > MAX_KMH && kmh(prev, pts[j]) <= MAX_KMH && km(prev, pts[j]) < far / 2) return j;
      }
      return 0;
    }
    const clean = [], jumps = [], ghosts = new Set();
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], prev = clean[clean.length - 1];
      let back = prev && kmh(prev, p) > MAX_KMH ? comeback(prev, i) : 0;
      if (back && !prev[3] && !pts[back][3] && pts.slice(i, back).some((q) => q[3])) { clean.pop(); jumps.push([prev[0], p[0]]); back = 0; }
      if (!back) { clean.push(p); continue; }
      if (km(prev, p) >= 5) jumps.push([prev[0], pts[back][0]]);
      for (; i < back; i++) if (pts[i][3]) ghosts.add(pts[i][3]);
      i = back - 1;
    }
    pts = clean;
    segs = segs.filter((s) => !ghosts.has(s));
    const n = pts.length;
    const t = new Float64Array(n), lng = new Float64Array(n), lat = new Float64Array(n), mode = new Uint8Array(n);
    for (let i = 0; i < n; i++) { t[i] = pts[i][0]; lng[i] = pts[i][1]; lat[i] = pts[i][2]; }
    pts = null;

    const at = (x) => { let lo = 0, hi = n; while (lo < hi) { const m = (lo + hi) >> 1; if (t[m] < x) lo = m + 1; else hi = m; } return lo; };
    const d = (i, j) => haversine(lng[i], lat[i], lng[j], lat[j]);
    const pathKm = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += d(i, i + 1); return s; };

    let discarded = jumps.length;
    const holes = []; // tratti scartati: niente km e niente linea
    const discard = (start, end) => {
      if (!jumps.concat(holes).some(([x, y]) => start < y && end > x)) discarded++;
      holes.push([start, end]);
    };
    segs = segs.filter((s) => {
      const h = (s.end - s.start) / 36e5;
      if (s.type !== 'move' || !n) return true;
      const a = Math.min(at(s.start), n - 1), b = Math.min(at(s.end), n - 1), real = pathKm(a, b);
      if ((s.km == null ? real : s.km) / h <= MAX_KMH && real / h <= MAX_KMH) return true;
      if (real / h > MAX_KMH) { discard(s.start, s.end); return false; }
      if (!jumps.some(([x, y]) => s.start < y && s.end > x)) discarded++;
      s.km = real;
      if (s.mode === 6) s.mode = 0;
      return real > 0.2;
    });

    // Dove Google non dice nulla si ricava dai punti
    const found = [];
    function inferMoves(a, b) {
      let from = a;
      for (let i = a; i <= b; i++) {
        const wait = i < b ? t[i + 1] - t[i] : 0;
        // Ore senza dati, non tempo in movimento
        const hole = wait > 36e5 && wait <= DAY && d(i, i + 1) / (wait / 36e5) < 1;
        if (i < b && wait <= DAY && !hole) continue;
        const km = pathKm(from, i), h = (t[i] - t[from]) / 36e5;
        if (i > from && km > 0.2) {
          const v = km / Math.max(h, 1e-3);
          if (v > MAX_KMH) discard(t[from], t[i]);
          else found.push({ type: 'move', start: t[from], end: t[i], mode: v < 8 ? 1 : v < 150 ? 3 : v < 300 ? 5 : 6, km, inferred: true });
        }
        if (hole && d(i, i + 1) > 0.2) found.push({ type: 'move', start: t[i], end: t[i + 1], mode: 0, km: d(i, i + 1), inferred: true, gap: true });
        from = i + 1;
      }
    }
    function inferGap(a, b) {
      let i = a, moveFrom = a;
      while (i < b) {
        let j = i + 1;
        while (j <= b && t[j] - t[j - 1] <= DAY && d(i, j) < 0.15) j++;
        const e = j - 1;
        if (e > i && t[e] - t[i] >= 6e5) {
          if (i > moveFrom) inferMoves(moveFrom, i);
          let x = 0, y = 0;
          for (let k = i; k <= e; k++) { x += lng[k] - Math.round((lng[k] - lng[i]) / 360) * 360; y += lat[k]; }
          found.push({ type: 'visit', start: t[i], end: t[e], lng: (x / (e - i + 1) + 540) % 360 - 180, lat: y / (e - i + 1), name: '', placeId: '', inferred: true });
          moveFrom = e; i = e + 1;
        } else i++;
      }
      if (moveFrom < b) inferMoves(moveFrom, b);
    }
    if (n > 1) {
      let from = 0;
      for (const s of segs) {
        let b = Math.min(at(s.start), n - 1);
        if (t[b] > s.start) b--;
        if (b > from) inferGap(from, b);
        from = Math.max(from, Math.min(at(s.end), n - 1));
      }
      if (from < n - 1) inferGap(from, n - 1);
    }

    const all = segs.concat(found).sort((a, b) => a.start - b.start);
    const merged = [];
    for (const s of all) {
      const p = merged[merged.length - 1];
      if (p && p.type === 'visit' && s.type === 'visit' && s.start - p.end < 6 * 36e5 &&
          haversine(p.lng, p.lat, s.lng, s.lat) < 0.15 && (!p.name || !s.name || p.name === s.name) && (!p.placeId || !s.placeId || p.placeId === s.placeId)) {
        p.end = Math.max(p.end, s.end); p.name = p.name || s.name; p.placeId = p.placeId || s.placeId;
        if (!s.inferred) delete p.inferred;
        continue;
      }
      if (s.type === 'move') {
        if (s.km == null) s.km = pathKm(Math.min(at(s.start), n - 1), Math.min(at(s.end), n - 1));
        delete s.a; delete s.b;
      }
      merged.push(s);
    }

    holes.sort((a, b) => a[0] - b[0]);
    let k = 0, q = 0;
    for (let i = 0; i < n - 1; i++) {
      const mid = (t[i] + t[i + 1]) / 2;
      while (k < merged.length && merged[k].end < mid) k++;
      while (q < holes.length && holes[q][1] < mid) q++;
      const s = merged[k], hole = q < holes.length && holes[q][0] <= mid;
      const inside = s && s.start <= mid;
      if (inside) mode[i] = s.type === 'move' ? s.mode : 0;
      else mode[i] = hole || t[i + 1] - t[i] > DAY ? BREAK : 0;
    }
    const zones = [];
    for (const z of raw.zones.sort((a, b) => a[0] - b[0])) {
      const last = zones[zones.length - 1];
      if (!last || last[1] !== z[1] || z[0] - last[0] > DAY) zones.push(z);
    }
    return { t, lng, lat, mode, segs: merged, zones, discarded };
  }

  // Riporta i dati già aperti alla forma grezza, per unirli ai nuovi
  function reopen(old, raw) {
    for (let i = 0; i < old.t.length; i++) raw.points.push([old.t[i], old.lng[i], old.lat[i]]);
    for (const s of old.segs) {
      if (s.inferred) continue;
      if (s.type === 'visit') raw.visits.push({ ...s, name: s.googleName ?? s.name, googleName: undefined });
      else raw.moves.push({ ...s, a: null, b: null });
    }
    for (const z of old.zones || []) raw.zones.push(z);
  }

  function parse(jsons, old) {
    const raw = { points: [], visits: [], moves: [], zones: [] };
    if (old) reopen(old, raw);
    for (const j of jsons) collect(j, raw);
    return build(raw);
  }

  return { BREAK, haversine, parse };
}
if (typeof module !== 'undefined') module.exports = createTimelineParser;
