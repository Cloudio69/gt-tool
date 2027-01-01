(() => {
  'use strict';
  const lang = createLang(), tr = lang.tr;
  if (!window.maplibregl) {
    document.getElementById('message').textContent = tr('La mappa non si è caricata. Controlla la connessione e ricarica la pagina.');
    return;
  }
  const { haversine, BREAK, parse } = createTimelineParser();
  const $ = (id) => document.getElementById(id);
  const DAY = 864e5;
  const MODE = [
    ['Spostamento', '#e4eaf7'], ['A piedi', '#ffd166'], ['In bici', '#86e5a4'], ['In auto', '#ff8266'],
    ['In autobus', '#ff9fd0'], ['In treno o metro', '#bda2ff'], ['In aereo', '#73d7ff'], ['In barca', '#4fe0cf'],
  ];
  const ICON = [
    'M5 12h14M13 6l6 6-6 6', 'M13 4.5v.01M9 21l3-6-2-3 1-4 3 2 3 1M12 15l3 6M10 9l-3 3',
    'M6 13a4 4 0 100 8 4 4 0 000-8M18 13a4 4 0 100 8 4 4 0 000-8M6 17l4-8h6l2 8M10 9l4 8M8 6h3', 'M4 17v-4l2-6h12l2 6v4zM4 13h16M7 17v2M17 17v2',
    'M5 4h14v13H5zM5 11h14M8 17v3M16 17v3', 'M6 3h12v13H6zM6 10h12M8 16l-3 5M16 16l3 5M9 13h.01M15 13h.01',
    'M12 3v18M12 9l9 5M12 9l-9 5M12 18l3 2.5M12 18l-3 2.5', 'M3 14h18l-3 6H6zM12 14V3l6 8h-6',
    'M4 20l1-5L16 4l4 4L9 19zM13 7l4 4', // matita
  ];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = () => innerWidth <= 760, low = () => innerWidth > 760 && innerHeight <= 500; // low: telefono girato
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  let times = createTimes();
  const fmt = (o) => {
    const make = (locale) => new Intl.DateTimeFormat(locale, { ...o, timeZone: 'UTC' }), by = { 'it-IT': make('it-IT'), 'en-GB': make('en-GB') };
    return { format: (t) => by[lang.locale].format(times.local(t)) };
  };
  const modeName = (m) => tr(MODE[m][0]);
  const F = {
    time: fmt({ hour: '2-digit', minute: '2-digit' }), day: fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    short: fmt({ day: 'numeric', month: 'short' }), shortY: fmt({ day: 'numeric', month: 'short', year: 'numeric' }),
    month: fmt({ month: 'long', year: 'numeric' }), weekday: fmt({ weekday: 'short', day: 'numeric' }), mon: fmt({ month: 'short' }),
  };
  const kmText = (k) => (k < 1 ? `${Math.round(k * 1000)} m` : `${k.toLocaleString(lang.locale, { maximumFractionDigits: k < 100 ? 1 : 0 })} km`);
  const durText = (ms) => {
    const m = Math.round(ms / 6e4);
    if (m < 60) return `${m} min`;
    if (m < 2880) return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`;
    return tr('{n} giorni', { n: Math.round(m / 1440) });
  };

  // Mappa
  const raster = (tiles, attribution, maxzoom) => ({ type: 'raster', tiles, tileSize: 256, attribution, maxzoom });
  const esri = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
  const esriTiles = (name) => [`${esri}${name}/MapServer/tile/{z}/{y}/{x}`];
  const EMPTY = { type: 'FeatureCollection', features: [] };
  const LAYERS = { hybrid: ['satellite', 'labels'], satellite: ['satellite'], streets: ['streets'], topo: ['topo'], dark: ['dark', 'darkLabels'] };
  const color = ['match', ['get', 'mode'], ...MODE.flatMap((m, i) => [i, m[1]]).slice(2), MODE[0][1]];
  const round = { 'line-cap': 'round', 'line-join': 'round' };
  const lineLayers = (src) => [
    { id: src + '-case', type: 'line', source: src, filter: ['==', '$type', 'LineString'], layout: round, paint: { 'line-color': '#14203d', 'line-width': ['case', ['get', 'now'], 12, 6], 'line-opacity': ['case', ['get', 'now'], .75, .15] } },
    { id: src + '-line', type: 'line', source: src, filter: ['==', '$type', 'LineString'], layout: round, paint: { 'line-color': color, 'line-width': ['case', ['get', 'now'], 7, 4], 'line-opacity': ['case', ['get', 'now'], 1, .35] } },
  ];
  const [doneCase, doneLine] = lineLayers('done'), [liveCase, liveLine] = lineLayers('live'), [oldCase, oldLine] = lineLayers('old');

  const map = new maplibregl.Map({
    container: 'map', center: [12, 28], zoom: 2.3, maxPitch: 75, attributionControl: { compact: true },
    style: {
      version: 8,
      projection: { type: 'globe' },
      glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
      sources: {
        satellite: raster([esri + 'World_Imagery/MapServer/tile/{z}/{y}/{x}'], '© Esri, Maxar, Earthstar Geographics', 18),
        labels: raster([esri + 'Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'], '', 18),
        streets: raster(esriTiles('World_Street_Map'), '© Esri, HERE, Garmin, © OpenStreetMap', 18),
        dark: raster(esriTiles('Canvas/World_Dark_Gray_Base'), '© Esri, HERE, Garmin, © OpenStreetMap', 16),
        darkLabels: raster(esriTiles('Canvas/World_Dark_Gray_Reference'), '', 16),
        topo: raster(['a', 'b', 'c'].map((h) => `https://${h}.tile.opentopomap.org/{z}/{x}/{y}.png`), '© OpenStreetMap, SRTM, © OpenTopoMap (CC-BY-SA)', 17),
        dem: { type: 'raster-dem', tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], encoding: 'terrarium', tileSize: 256, maxzoom: 14, attribution: 'Terrain Tiles (AWS)' },
        area: { type: 'geojson', data: EMPTY }, ghost: { type: 'geojson', data: EMPTY }, done: { type: 'geojson', data: EMPTY }, old: { type: 'geojson', data: EMPTY },
        leg: { type: 'geojson', data: EMPTY }, live: { type: 'geojson', data: EMPTY }, places: { type: 'geojson', data: EMPTY },
      },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': '#0f1830' } },
        ...['satellite', 'labels', 'streets', 'topo', 'dark', 'darkLabels'].map((id) => ({
          id, type: 'raster', source: id, layout: { visibility: LAYERS.hybrid.includes(id) ? 'visible' : 'none' },
          paint: { 'raster-brightness-max-transition': { duration: 0 }, 'raster-saturation-transition': { duration: 0 } },
        })),
        { id: 'ghost', type: 'line', source: 'ghost', layout: round, paint: { 'line-color': '#fff', 'line-width': 2, 'line-opacity': .25 } },
        { id: 'leg', type: 'line', source: 'leg', layout: round, paint: { 'line-color': color, 'line-width': 5, 'line-opacity': .55 } },
        oldCase, doneCase, liveCase, oldLine, doneLine, liveLine,
        { id: 'area', type: 'line', source: 'area', paint: { 'line-color': '#ffd166', 'line-width': 2.5, 'line-dasharray': [2, 1.5] } },
        { id: 'places', type: 'circle', source: 'places', paint: { 'circle-radius': ['interpolate', ['linear'], ['get', 'hours'], 0, 5, 12, 9, 200, 15], 'circle-color': '#eef3ff', 'circle-stroke-color': '#1b2745', 'circle-stroke-width': 3 } },
        { id: 'halo', type: 'circle', source: 'live', filter: ['==', '$type', 'Point'], paint: { 'circle-radius': 20, 'circle-color': color, 'circle-opacity': .35 } },
        { id: 'dot', type: 'circle', source: 'live', filter: ['==', '$type', 'Point'], paint: { 'circle-radius': 9, 'circle-color': color, 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 } },
        { id: 'names', type: 'symbol', source: 'places', layout: { 'text-field': ['get', 'label'], 'text-font': ['Noto Sans Regular'], 'text-size': 14, 'text-anchor': 'top', 'text-offset': [0, 1], 'text-max-width': 12, 'symbol-sort-key': ['-', 0, ['get', 'hours']] }, paint: { 'text-color': '#fff', 'text-halo-color': '#14203d', 'text-halo-width': 1.8 } },
      ],
    },
  });
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
  const mapReady = new Promise((ok) => map.once('style.load', ok));
  mapReady.then(() => { map.setTerrain({ source: 'dem', exaggeration: 1.25 }); setSky(1); spin(); });

  function spin() {
    map.setPadding(small() ? { left: 0, top: 0, right: 0, bottom: 0 } : { left: innerWidth * .42, top: 0, right: 0, bottom: 0 });
    if (calm) return;
    let prev = performance.now();
    requestAnimationFrame(function turn(now) {
      if (data) return;
      const c = map.getCenter(), dt = Math.min(.1, (now - prev) / 1000); prev = now;
      map.jumpTo({ center: [c.lng + dt * 2.5, c.lat] });
      requestAnimationFrame(turn);
    });
  }

  // Altezza del sole in gradi
  function sunAltitude(ms, lat, lng) {
    const r = Math.PI / 180, d = ms / DAY + 2440587.5 - 2451545;
    const M = r * (357.5291 + 0.98560028 * d);
    const L = M + r * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 102.9372) + Math.PI;
    const e = r * 23.4397, dec = Math.asin(Math.sin(e) * Math.sin(L)), ra = Math.atan2(Math.sin(L) * Math.cos(e), Math.cos(L));
    const H = r * (280.16 + 360.9856235 * d + lng) - ra;
    return Math.asin(Math.sin(lat * r) * Math.sin(dec) + Math.cos(lat * r) * Math.cos(dec) * Math.cos(H)) / r;
  }
  const daylight = (alt) => { const x = clamp((alt + 8) / 18, 0, 1); return x * x * (3 - 2 * x); };
  const mix = (a, b, f) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * f)).join(',')})`;
  function setSky(f) {
    map.setSky({ 'sky-color': mix([13, 21, 48], [95, 160, 225], f), 'horizon-color': mix([48, 58, 100], [222, 233, 245], f), 'fog-color': mix([30, 40, 72], [205, 220, 236], f), 'sky-horizon-blend': .6, 'horizon-fog-blend': .6, 'fog-ground-blend': .85, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 7, 0] });
  }
  let lit = 1;
  function setLight(f) {
    if (Math.abs(f - lit) < .015 && !(f === 1 && lit !== 1)) return;
    lit = f;
    map.setPaintProperty('satellite', 'raster-brightness-max', .55 + .45 * f);
    map.setPaintProperty('satellite', 'raster-saturation', -.35 * (1 - f));
    setSky(f);
  }

  // Stato
  let data = null, first = 0, last = 0, isDemo = false;
  let period = 'day', anchor = 0, w0 = 0, w1 = 0;
  let win = null;
  let pos = 0;
  let playing = false, follow = true, speed = 1, useLight = true, base = 'hybrid';
  let doneKey = '', oldTo = -1, rows = [], legs = [], currentRow = null;
  let places = new Map();
  let names = [];

  const lower = (arr, x) => { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] < x) lo = m + 1; else hi = m; } return lo; };

  function bounds(p, ms) {
    const start = times.day(ms), d = times.local(start), y = d.getUTCFullYear(), m = d.getUTCMonth(), g = d.getUTCDate(), at = times.at;
    if (p === 'day') return [start, times.next(start)];
    if (p === 'week') { const k = (d.getUTCDay() + 6) % 7; return [at(y, m, g - k), at(y, m, g - k + 7)]; }
    if (p === 'month') return [at(y, m, 1), at(y, m + 1, 1)];
    if (p === 'year') return [at(y, 0, 1), at(y + 1, 0, 1)];
    return [bounds('day', first)[0], bounds('day', last)[1]];
  }

  // M[i] è il mezzo usato dal punto i al successivo
  function buildWindow() {
    const { t, lng, lat, mode } = data, n = t.length;
    const T = [], X = [], Y = [], M = [];
    const push = (a, x, y, m) => {
      const k = X.length;
      if (k) while (x - X[k - 1] > 180) x -= 360;
      if (k) while (x - X[k - 1] < -180) x += 360;
      T.push(a); X.push(x); Y.push(y); M.push(m);
    };
    const edge = (x) => {
      const i = lower(t, x);
      if (i <= 0 || i >= n || mode[i - 1] === BREAK) return;
      const f = (x - t[i - 1]) / (t[i] - t[i - 1]);
      let dx = lng[i] - lng[i - 1]; if (dx > 180) dx -= 360; if (dx < -180) dx += 360;
      push(x, lng[i - 1] + dx * f, lat[i - 1] + (lat[i] - lat[i - 1]) * f, mode[i - 1]);
    };
    const a = lower(t, w0), b = lower(t, w1), step = Math.max(1, Math.ceil((b - a) / 20000));
    if (t[a] !== w0) edge(w0);
    for (let i = a; i < b; i++) {
      const keep = (i - a) % step === 0 || i === b - 1 || mode[i] !== mode[i - 1] || mode[i] === BREAK;
      if (!keep) continue;
      const k = X.length;
      if (k && M[k - 1] !== BREAK) {
        const km = haversine(X[k - 1], Y[k - 1], lng[i], lat[i]);
        if (km > 300) arc(X[k - 1], Y[k - 1], lng[i], lat[i], T[k - 1], t[i], M[k - 1], push);
      }
      push(t[i], lng[i], lat[i], mode[i]);
    }
    if (b < n) edge(w1);
    const len = T.length;
    if (!len) return null;
    const W = new Float64Array(len);
    for (let i = 1; i < len; i++) {
      const s = (T[i] - T[i - 1]) / 1000, km = haversine(X[i - 1], Y[i - 1], X[i], Y[i]);
      // Le soste scorrono in fretta, i tragitti no
      const w = M[i - 1] === BREAK ? 300 : km / Math.max(s / 3600, 1e-6) > 1 ? Math.min(s, 7200) : Math.min(s * .04, 1200);
      W[i] = W[i - 1] + Math.max(w, .001);
    }
    const days = (w1 - w0) / DAY;
    return { T, X, Y, M, W, total: W[len - 1] || 1, secs: days < 2 ? 32 : days < 8 ? 60 : days < 32 ? 100 : 160 };
  }
  function arc(x1, y1, x2, y2, t1, t2, m, push) {
    const r = Math.PI / 180, v = (x, y) => [Math.cos(y * r) * Math.cos(x * r), Math.cos(y * r) * Math.sin(x * r), Math.sin(y * r)];
    const A = v(x1, y1), B = v(x2, y2), w = Math.acos(clamp(A[0] * B[0] + A[1] * B[1] + A[2] * B[2], -1, 1));
    if (w < 1e-6 || w > 3.1) return;
    for (let i = 1; i < 40; i++) {
      const f = i / 40, a = Math.sin((1 - f) * w) / Math.sin(w), b = Math.sin(f * w) / Math.sin(w);
      const p = A.map((q, j) => a * q + b * B[j]);
      push(t1 + (t2 - t1) * f, Math.atan2(p[1], p[0]) / r, Math.atan2(p[2], Math.hypot(p[0], p[1])) / r, m);
    }
  }

  function sample(p) {
    const { T, X, Y, M, W, total } = win, x = clamp(p, 0, 1) * total;
    const k = clamp(lower(W, x) - 1, 0, Math.max(0, T.length - 2));
    if (T.length < 2) return { k: 0, t: T[0], x: X[0], y: Y[0], m: 0 };
    let f = clamp((x - W[k]) / (W[k + 1] - W[k]), 0, 1);
    const t = T[k] + (T[k + 1] - T[k]) * f;
    if (M[k] === BREAK) f = f < .5 ? 0 : 1;
    return { k, t, x: X[k] + (X[k + 1] - X[k]) * f, y: Y[k] + (Y[k + 1] - Y[k]) * f, m: M[k] === BREAK ? 0 : M[k] };
  }
  function posOfTime(t) {
    const { T, W, total } = win;
    if (T.length < 2) return 0;
    const k = clamp(lower(T, t) - 1, 0, T.length - 2), f = clamp((t - T[k]) / (T[k + 1] - T[k]), 0, 1);
    return (W[k] + (W[k + 1] - W[k]) * f) / total;
  }

  function lines(a, b, head, legFrom = Infinity) {
    const { X, Y, M } = win, out = [];
    let cur = null, mode = -1, now = false;
    const flush = () => { if (cur && cur.length > 1) out.push({ type: 'Feature', properties: { mode, now }, geometry: { type: 'LineString', coordinates: cur } }); cur = null; };
    for (let i = a; i < b; i++) {
      if (M[i] === BREAK) { flush(); mode = -1; continue; }
      if (!cur || M[i] !== mode || (i >= legFrom) !== now) { flush(); mode = M[i]; now = i >= legFrom; cur = [[X[i], Y[i]]]; }
      cur.push([X[i + 1], Y[i + 1]]);
    }
    if (head && M[b] !== BREAK) {
      if (!cur || M[b] !== mode || (b >= legFrom) !== now) { flush(); mode = M[b]; now = b >= legFrom; cur = [[X[b], Y[b]]]; }
      cur.push([head.x, head.y]);
    }
    flush();
    return out;
  }

  const CHUNK = 200, BLOCK = 1000;
  // Il percorso vecchio cresce a pezzi: rimandarlo tutto farebbe scattare la mappa
  function drawOld(cut) {
    const grow = cut === oldTo + BLOCK, add = lines(grow ? oldTo : 0, cut).map((f, i) => ({ ...f, id: cut * 1000 + i }));
    if (grow) map.getSource('old').updateData({ add }); else map.getSource('old').setData({ type: 'FeatureCollection', features: add });
    oldTo = cut;
  }
  function draw() {
    if (!win) return;
    const s = sample(pos), to = Math.max(0, Math.floor(s.k / CHUNK) - 1) * CHUNK;
    const leg = legAt(s.t), key = `${to}/${leg.from}`, cut = Math.floor(Math.min(to, leg.from) / BLOCK) * BLOCK;
    if (cut !== oldTo) drawOld(cut);
    if (key !== doneKey) {
      if (doneKey.split('/')[1] !== String(leg.from)) map.getSource('leg').setData({ type: 'FeatureCollection', features: lines(leg.from, leg.to) });
      doneKey = key;
      map.getSource('done').setData({ type: 'FeatureCollection', features: lines(cut, to, null, leg.from) });
    }
    map.getSource('live').setData({ type: 'FeatureCollection', features: [...lines(to, s.k, s, leg.from), { type: 'Feature', properties: { mode: s.m }, geometry: { type: 'Point', coordinates: [s.x, s.y] } }] });
    const f = clamp((s.t - w0) / (w1 - w0), 0, 1);
    $('head').style.left = $('todo').style.left = f * 100 + '%';
    $('head').style.setProperty('--c', s.m ? MODE[s.m][1] : '#fff');
    const long = period !== 'day';
    $('clock').className = long ? 'long' : '';
    $('clock-time').textContent = long ? F.short.format(s.t) + ', ' + F.time.format(s.t) : s.t >= w1 ? '24:00' : F.time.format(s.t);
    const row = findRow(s.t);
    $('clock-km').textContent = tr('{n} fatti', { n: kmText(kmAt(s.t)) });
    $('clock-what').textContent = row ? (row.seg.type === 'visit' ? row.seg.name || tr('Sosta') : modeName(row.seg.mode)) : tr('Nessun dato');
    $('ribbon').setAttribute('aria-valuenow', Math.round(f * 1000));
    $('ribbon').setAttribute('aria-valuetext', $('clock-time').textContent + ', ' + $('clock-what').textContent);
    if (row !== currentRow) {
      currentRow = row;
      list.current(row);
    }
    setLight(useLight && period === 'day' && LAYERS[base].includes('satellite') ? daylight(sunAltitude(s.t, s.y, s.x)) : 1);
    return s;
  }
  function legAt(t) {
    let lo = 0, hi = legs.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (legs[m].start <= t) lo = m + 1; else hi = m; }
    return legs[Math.max(0, lo - 1)] || { from: 0, to: 0 };
  }
  function kmAt(t) {
    let lo = 0, hi = rows.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (rows[m].from <= t) lo = m + 1; else hi = m; }
    const r = rows[lo - 1];
    return r ? r.before + r.km * clamp((t - r.from) / Math.max(1, r.to - r.from), 0, 1) : 0;
  }
  function findRow(t) {
    let lo = 0, hi = rows.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (rows[m].seg.start <= t) lo = m + 1; else hi = m; }
    const r = rows[lo - 1];
    return r && r.seg.end >= t ? r : null;
  }

  // Riproduzione
  let before = 0;
  function targetZoom() {
    const reach = 3 * speed / win.secs, s = sample(pos), box = [s.x, s.y, s.x, s.y];
    for (let i = -4; i <= 4; i++) {
      const q = sample(pos + reach * i / 4);
      box[0] = Math.min(box[0], q.x); box[1] = Math.min(box[1], q.y); box[2] = Math.max(box[2], q.x); box[3] = Math.max(box[3], q.y);
    }
    return clamp(15.4 - Math.log2(Math.max(haversine(...box), .5)), 2.5, 15.4);
  }
  function tick(now) {
    if (!playing) return;
    const dt = Math.min(.1, (now - before) / 1000); before = now;
    pos = Math.min(1, pos + dt * speed / win.secs);
    const s = draw();
    if (follow) camera(s, dt);
    if (pos >= 1) setPlaying(false); else requestAnimationFrame(tick);
  }
  // Senza la quota, col rilievo il punto finisce fuori centro
  const ground = (x, y) => map.queryTerrainElevation([x, y]) || 0;
  function camera(s, dt) {
    const c = map.getCenter(), a = calm ? 1 : 1 - Math.exp(-dt * 4), z = 1 - Math.exp(-dt * 1.4);
    let dx = s.x - c.lng; dx -= Math.round(dx / 360) * 360;
    const x = c.lng + dx * a, y = clamp(c.lat + (s.y - c.lat) * a, -85, 85);
    map.jumpTo({ center: [x, y], elevation: ground(x, y), zoom: map.getZoom() + (targetZoom() - map.getZoom()) * z });
  }
  function setPlaying(v) {
    if (v && !win) return;
    if (v && pos >= 1) pos = 0;
    const was = playing; playing = v;
    $('play').setAttribute('aria-label', tr(v ? 'Pausa' : 'Riproduci'));
    $('play-icon').setAttribute('d', v ? 'M7 5h4v14H7zM13 5h4v14h-4z' : 'M8 5v14l11-7z');
    if (v && !was) { map.stop(); before = performance.now(); requestAnimationFrame(tick); }
  }
  function setFollow(v) { follow = v; $('follow').setAttribute('aria-pressed', v); }
  function seek(p, minZoom = 0) {
    if (!win) return;
    pos = clamp(p, 0, 1);
    const s = draw();
    if (follow && !playing) map.jumpTo({ center: [s.x, s.y], elevation: ground(s.x, s.y), zoom: Math.max(map.getZoom(), targetZoom(), minZoom) });
  }
  const padding = () => (small() ? { left: 0, top: 110, right: 0, bottom: 224 } : { left: low() || $('ui').classList.contains('wide') ? 0 : 334, top: 50, right: 0, bottom: 166 });
  function extent() {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (let i = 0; i < win.X.length; i++) { a = Math.min(a, win.X[i]); c = Math.max(c, win.X[i]); b = Math.min(b, win.Y[i]); d = Math.max(d, win.Y[i]); }
    // Il globo non sa inquadrare un punto solo
    const x = (a + c) / 2, y = (b + d) / 2, m = .004;
    return [[Math.min(a, x - m), Math.min(b, y - m)], [Math.max(c, x + m), Math.max(d, y + m)]];
  }
  // Viaggi lontanissimi: meglio la Terra intera
  function farView(narrow = small()) {
    const [[a, b], [c, d]] = extent();
    return c - a > 90 || d - b > 60 ? { center: [(a + c) / 2, clamp((b + d) / 2, -50, 50)], zoom: narrow ? .7 : 1.5, pitch: 0, bearing: 0 } : null;
  }
  function fit(ms) {
    if (!win) return;
    map.setPadding(padding());
    const far = farView();
    if (far) return void map.easeTo({ ...far, freezeElevation: true, duration: calm ? 0 : ms });
    const box = extent(), look = { pitch: 45, bearing: -12 };
    let cam = map.cameraForBounds(box, { padding: small() || low() ? 30 : 70, maxZoom: 15, ...look });
    if (!cam) {
      const [[a, b], [c, d]] = box, span = Math.max(c - a, (d - b) * 1.6);
      cam = { center: [(a + c) / 2, (b + d) / 2], zoom: clamp(Math.log2(360 / span * (small() ? .5 : 1)), 1, 15) };
    }
    map.flyTo({ ...cam, ...look, zoom: Math.min(15, cam.zoom), freezeElevation: true, duration: calm ? 0 : ms });
  }

  // Sui telefoni il pannello copre la mappa
  function hidePanel() { if (small() || low()) openLegend(false); $('panel').classList.remove('open'); $('toggle-panel').setAttribute('aria-expanded', false); }
  function openDay(ms) { period = 'day'; show(ms); }
  function buildRows() {
    buildList();
    legs = win ? rows.filter((r) => r.seg.type === 'move').map((r) => ({ start: r.from, from: lower(win.T, r.from), to: Math.min(lower(win.T, r.to), win.T.length - 1) })) : [];
  }

  function showPeriod() {
    const end = w1 - 1;
    $('date-text').textContent = period === 'day' ? F.day.format(w0) : period === 'month' ? F.month.format(w0)
      : period === 'year' ? times.local(w0).getUTCFullYear() : `${F.shortY.format(w0)} – ${F.shortY.format(end)}`;
    fitDate();
  }
  // La data resta su una riga: se è lunga si rimpicciolisce
  function fitDate() {
    const box = $('date-label'), text = $('date-text');
    text.style.fontSize = '';
    const wide = text.offsetWidth, room = box.clientWidth;
    if (room && wide > room) text.style.fontSize = Math.floor(180 * room / wide) / 10 + 'px';
  }
  new ResizeObserver(fitDate).observe($('date-label'));
  // Cambio di periodo
  function show(ms, travel = 1600) {
    setPlaying(false); closeNamer();
    anchor = clamp(ms, first, last);
    [w0, w1] = bounds(period, anchor);
    win = buildWindow();
    pos = 0; doneKey = ''; oldTo = -1; currentRow = null;
    for (const b of document.querySelectorAll('[data-period]')) b.setAttribute('aria-pressed', b.dataset.period === period);
    showPeriod();
    const iso = (t) => times.local(times.day(t)).toISOString().slice(0, 10);
    $('date').value = iso(anchor); $('date').min = iso(first); $('date').max = iso(last);
    $('prev').disabled = w0 <= first; $('next').disabled = w1 >= last;
    $('play').disabled = !win;
    buildRows();
    map.getSource('ghost').setData({ type: 'FeatureCollection', features: win ? lines(0, win.T.length - 1) : [] });
    if (win) { draw(); fit(travel); } else {
      map.getSource('old').setData(EMPTY); map.getSource('done').setData(EMPTY); map.getSource('live').setData(EMPTY); map.getSource('leg').setData(EMPTY);
      $('clock-time').textContent = '–'; $('clock-what').textContent = tr('Nessun dato'); $('clock-km').textContent = ''; setLight(1);
    }
    drawTracks();
  }

  function icon(mode) {
    const ns = 'http://www.w3.org/2000/svg', g = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
    g.setAttribute('viewBox', '0 0 24 24'); g.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICON[mode]); g.append(p);
    return g;
  }
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  function stopItem({ day, row }) {
    if (!row) {
      const li = el('li', 'day'), b = el('button', '', F.day.format(day));
      b.title = tr('Apri questo giorno'); b.onclick = () => openDay(day);
      li.append(b); return li;
    }
    const s = row.seg, name = s.type === 'visit' ? s.name || tr('Sosta') : modeName(s.mode);
    const li = el('li', s.type), b = el('button'), what = el('span', 'what'), title = el('span', 'name');
    b.style.setProperty('--c', s.type === 'move' ? MODE[s.mode][1] : '#fff');
    if (s.type === 'move') title.append(icon(s.mode));
    title.append(name); title.title = name;
    what.append(title, el('small', '', (s.type === 'move' ? kmText(row.km) + ', ' : '') + (s.gap ? tr('ore senza dati') : durText(row.to - row.from) + (s.inferred && s.type === 'move' ? ` (${tr('mezzo stimato')})` : ''))));
    b.append(el('time', '', F.time.format(row.from)), el('span', 'rail'), what);
    b.onclick = () => {
      setPlaying(false); setFollow(true); seek(posOfTime(row.from + 1), s.type === 'visit' ? 14 : 0);
      hidePanel();
    };
    li.append(b);
    if (s.type === 'visit') {
      const edit = el('button', 'edit'); edit.append(icon(8));
      edit.setAttribute('aria-label', `${s.name ? tr('Cambia nome a {nome}', { nome: s.name }) : tr('Dai un nome a questa sosta')}, ${F.time.format(row.from)}`);
      edit.title = tr(s.name ? 'Cambia nome' : 'Dai un nome');
      edit.onclick = () => { const q = edit.getBoundingClientRect(); openNamer(s, q.right, q.top); };
      li.append(edit);
    }
    return li;
  }
  // Solo le voci visibili stanno nella pagina. Altezze uguali a style.css
  const list = (() => {
    const ol = $('stops'), STOP = 54, DAY_H = 40, EXTRA = 8, spacer = el('li', 'spacer');
    spacer.setAttribute('role', 'presentation');
    let items = [], top = new Float64Array(1), nodes = new Map(), active = -1, touched = -Infinity;
    const at = (y) => clamp(lower(top, y + 1) - 1, 0, Math.max(0, items.length - 1));
    function render() {
      if (!items.length) return;
      const from = Math.max(0, at(ol.scrollTop) - EXTRA), to = Math.min(items.length - 1, at(ol.scrollTop + ol.clientHeight) + EXTRA);
      for (const [i, n] of nodes) if (i < from || i > to) { n.remove(); nodes.delete(i); }
      let next = spacer.nextSibling;
      for (let i = from; i <= to; i++) {
        let n = nodes.get(i);
        if (!n) {
          n = stopItem(items[i]); n.style.top = top[i] + 'px';
          n.setAttribute('aria-setsize', items.length); n.setAttribute('aria-posinset', i + 1);
          if (i === active) mark(n, true);
          nodes.set(i, n); ol.insertBefore(n, next);
        } else next = n.nextSibling;
      }
    }
    const mark = (n, on) => { const b = n && n.querySelector('button'); if (b) on ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'); };
    ol.addEventListener('scroll', render, { passive: true });
    for (const e of ['wheel', 'pointerdown', 'touchmove', 'keydown']) ol.addEventListener(e, () => { touched = performance.now(); }, { passive: true });
    new ResizeObserver(render).observe(ol);
    return {
      fill(next) {
        items = next; nodes = new Map(); active = -1; touched = -Infinity;
        top = new Float64Array(items.length + 1);
        items.forEach((x, i) => { top[i + 1] = top[i] + (x.row ? STOP : DAY_H); });
        spacer.style.height = top[items.length] + 'px';
        ol.replaceChildren(...(items.length ? [spacer] : [el('li', 'note', tr('Nessuno spostamento registrato. Scegli un altro periodo dal grafico in basso.'))]));
        ol.scrollTop = 0; render();
      },
      current(row) {
        mark(nodes.get(active), false);
        active = row ? row.item : -1;
        if (!row) return;
        const y = top[active];
        if ((!playing || performance.now() - touched > 4000) && (y < ol.scrollTop || y + STOP > ol.scrollTop + ol.clientHeight)) { ol.scrollTop = y - ol.clientHeight / 3; render(); }
        mark(nodes.get(active), true);
      },
    };
  })();
  function dotLegend(cls, text) { const x = el('li'); x.append(el('i', 'dot ' + cls), el('span', '', text)); return x; }
  // Di fianco al pannello, o sotto il tasto se non c'è posto
  function placeLegend() {
    const box = $('legend');
    if (box.hidden) return;
    const W = $('map').clientWidth, H = $('map').clientHeight, p = $('panel').getBoundingClientRect(), b = $('legend-open').getBoundingClientRect(), beside = p.right + 10 + box.offsetWidth <= W;
    box.style.left = (beside ? p.right + 10 : Math.max(10, (W - box.offsetWidth) / 2)) + 'px';
    box.style.top = clamp(beside ? b.top : b.bottom + 8, 10, Math.max(10, H - box.offsetHeight - 10)) + 'px';
  }
  function openLegend(v) { $('legend').hidden = !v; $('legend-open').setAttribute('aria-expanded', v); placeLegend(); }
  function buildList() {
    const segs = data.segs;
    let lo = 0, hi = segs.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (segs[m].end <= w0) lo = m + 1; else hi = m; }
    rows = [];
    for (let i = lo; i < segs.length && segs[i].start < w1; i++) rows.push({ seg: segs[i], item: 0 });
    let km = 0, moving = 0, day = '';
    const used = new Map(), items = [];
    places = new Map();
    rows.forEach((r) => {
      const s = r.seg, start = Math.max(s.start, w0), end = Math.min(s.end, w1);
      Object.assign(r, { from: start, to: end, before: km, km: s.type === 'move' ? s.km * (end - start) / (s.end - s.start) : 0 });
      if (s.type === 'move') {
        km += r.km; moving += s.gap ? 0 : end - start; used.set(s.mode, (used.get(s.mode) || 0) + r.km);
      } else {
        const key = placeKey(s);
        const p = places.get(key) || { seg: s, lng: s.lng, lat: s.lat, name: s.name, ms: 0, times: 0, start, end };
        p.ms += end - start; p.times++; p.name = p.name || s.name; places.set(key, p);
      }
      if (period !== 'day') { const x = Math.floor(times.local(start) / DAY); if (x !== day) { day = x; items.push({ day: start }); } }
      r.item = items.push({ row: r }) - 1;
    });
    list.fill(items);
    const stat = (label, value) => { const d = el('div'); d.append(el('dt', '', label), el('dd', '', value)); return d; };
    $('summary').replaceChildren(...(rows.length ? [stat(tr('Distanza'), kmText(km)), stat(tr('In movimento'), durText(moving)), stat(tr('Luoghi'), String(places.size))] : []));
    const lines = el('ul'), dots = el('ul');
    for (const [m, k] of [...used].sort((x, y) => y[1] - x[1])) { const li = el('li'); li.style.setProperty('--c', MODE[m][1]); li.append(el('i', 'stroke'), icon(m), el('span', '', modeName(m)), el('b', '', kmText(k))); lines.append(li); }
    dots.append(dotLegend('here', tr('Dove sei in quel momento')), dotLegend('stay', tr('Sosta: più grande, più lunga')));
    $('legend-body').replaceChildren(...(used.size ? [el('h3', '', tr('Come ti sei spostato')), lines] : []), el('h3', '', tr('Pallini sulla mappa')), dots);
    placeLegend();
    map.getSource('places').setData({ type: 'FeatureCollection', features: [...places].map(([key, p]) => ({
      type: 'Feature', geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
      properties: { key, hours: p.ms / 36e5, title: p.name || tr('Sosta senza nome'),
        detail: p.times === 1 ? `${period === 'day' ? '' : F.short.format(p.start) + ', '}${F.time.format(p.start)}–${F.time.format(p.end)}, ${durText(p.ms)}` : tr('{n} soste, {t} in tutto', { n: p.times, t: durText(p.ms) }), label: [p.name, period === 'day' && p.times === 1 ? `${F.time.format(p.start)}–${F.time.format(p.end)}` : durText(p.ms)].filter(Boolean).join('\n') },
    })) });
  }

  // Nastro e grafico
  function canvas(box) {
    const c = box.querySelector('canvas'), r = box.getBoundingClientRect(), d = devicePixelRatio || 1;
    c.width = Math.max(1, r.width * d); c.height = Math.max(1, r.height * d);
    const g = c.getContext('2d'); g.scale(d, d);
    return [g, r.width, r.height];
  }
  const SKY = [[-16, [17, 25, 56]], [-7, [56, 58, 118]], [-1, [190, 104, 104]], [5, [205, 143, 104]], [14, [84, 130, 186]], [35, [62, 114, 180]]];
  function skyColor(alt) {
    const i = SKY.findIndex(([a]) => alt < a);
    if (i === 0) return mix(SKY[0][1], SKY[0][1], 0);
    if (i < 0) return mix(SKY[5][1], SKY[5][1], 0);
    return mix(SKY[i - 1][1], SKY[i][1], (alt - SKY[i - 1][0]) / (SKY[i][0] - SKY[i - 1][0]));
  }
  const FONT = "12px 'Schibsted Grotesk', system-ui, sans-serif";
  function labeler(g, width, y) {
    let free = 0;
    g.font = FONT; g.fillStyle = '#b4c1e0'; g.textBaseline = 'bottom'; g.textAlign = 'left';
    return (x, text) => {
      const w = g.measureText(text).width, at = clamp(x - w / 2, 0, width - w);
      if (at >= free) { g.fillText(text, at, y); free = at + w + 12; }
    };
  }
  function drawRibbon() {
    const [g, width] = canvas($('ribbon')), H = 52, mid = H / 2, x = (t) => (t - w0) / (w1 - w0) * width;
    const days = (w1 - w0) / DAY, q = times.local(w0);
    g.save(); g.beginPath(); g.roundRect(0, 0, width, H, 10); g.clip();
    g.fillStyle = '#2b3a61'; g.fillRect(0, 0, width, H);
    if (period === 'day' && win) {
      for (let i = 0; i < width; i += 2) {
        const t = w0 + (w1 - w0) * i / width, s = sample(posOfTime(t)), alt = sunAltitude(t, s.y, s.x);
        g.fillStyle = skyColor(alt); g.fillRect(i, 0, 2.5, H);
        if (alt < -9 && i % 14 === 0) { g.fillStyle = `rgba(255,255,255,${.25 + (i * 7 % 5) / 10})`; g.fillRect(i, 4 + i * 37 % (H - 8), 1.5, 1.5); }
      }
    } else if (days < 60) {
      g.fillStyle = '#41527f';
      for (let t = w0; t < w1; t = times.next(t)) if (t > w0) g.fillRect(Math.round(x(t)), 0, 1, H);
    }
    if (days >= 60) {
      const n = Math.max(1, Math.floor(width / 4)), cols = Array.from({ length: n }, () => new Float64Array(MODE.length));
      for (const r of rows) if (r.item && r.seg.type === 'move') cols[clamp(Math.floor((r.from - w0) / (w1 - w0) * n), 0, n - 1)][r.seg.mode] += r.km;
      const sums = cols.map((c) => c.reduce((p, v) => p + v, 0)), top = Math.max(1, ...sums);
      cols.forEach((c, i) => {
        if (!sums[i]) return;
        const h = 6 + 34 * Math.sqrt(sums[i] / top);
        g.fillStyle = MODE[c.indexOf(Math.max(...c))][1]; g.fillRect(i * width / n, mid - h / 2, width / n - 1, h);
      });
    }
    const each = days < 60 ? rows : [];
    for (const { seg: s } of each) if (s.type === 'visit') {
      const a = x(Math.max(s.start, w0)), w = Math.max(x(Math.min(s.end, w1)) - a, 1);
      g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.roundRect(a, mid - 1.5, w, 3, 1.5); g.fill();
      g.font = '500 ' + FONT;
      if (s.name && g.measureText(s.name).width + 24 < w) {
        g.textBaseline = 'alphabetic'; g.textAlign = 'center'; g.lineWidth = 3; g.lineJoin = 'round'; g.strokeStyle = 'rgba(17,25,56,.55)';
        g.strokeText(s.name, a + w / 2, mid - 8); g.fillStyle = '#fff'; g.fillText(s.name, a + w / 2, mid - 8);
      }
    }
    for (const { seg: s } of each) if (s.type === 'move') {
      const a = x(Math.max(s.start, w0)), w = Math.max(x(Math.min(s.end, w1)) - a, 2), h = 32;
      g.beginPath(); g.roundRect(a, mid - h / 2, w, h, Math.min(w / 2, 9));
      if (w > 8) { g.strokeStyle = 'rgba(17,25,56,.7)'; g.lineWidth = 4; g.stroke(); }
      g.fillStyle = MODE[s.mode][1]; g.fill();
      if (w >= 24) {
        g.save(); g.translate(a + w / 2 - 9, mid - 9); g.scale(.75, .75);
        g.strokeStyle = '#1b2745'; g.lineWidth = 2.4; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(ICON[s.mode])); g.restore();
      }
    }
    g.restore();
    const label = labeler(g, width, 72);
    if (period === 'day') for (let h = 0; h <= 24; h += 3) label(h === 24 ? width : x(times.at(q.getUTCFullYear(), q.getUTCMonth(), q.getUTCDate(), h)), `${h}:00`);
    else if (days < 60) for (let t = w0; t < w1; t = times.next(t)) label(x(t) + width / days / 2, days < 9 ? F.weekday.format(t) : String(times.local(t).getUTCDate()));
    else monthLabels(label, x, w0, w1);
  }
  function monthLabels(label, x, from, to) {
    const q = times.local(from), y = q.getUTCFullYear(), years = to - from > 800 * DAY, first = years ? 0 : q.getUTCMonth();
    for (let k = 0; ; k++) {
      const month = first + (years ? 12 * k : k), t = times.at(y, month, 1);
      if (t >= to) break;
      if (t >= from) label(x(t), month % 12 ? F.mon.format(t) : String(y + month / 12));
    }
  }
  let overviewAt = () => null;
  function drawOverview() {
    const [g, width] = canvas($('overview')), H = 26, [from, to] = bounds('all'), days = Math.round((to - from) / DAY);
    const n = Math.max(1, Math.min(days, Math.floor(width / 5))), slot = width / n, bar = clamp(slot - 2, 1, 30);
    const x = (t) => (t - from) / (to - from) * width, bins = new Float64Array(n);
    for (const s of data.segs) if (s.type === 'move') bins[clamp(Math.floor((s.start - from) / (to - from) * n), 0, n - 1)] += s.km;
    overviewAt = (px) => { const i = clamp(Math.floor(px / slot), 0, n - 1), a = from + (to - from) * i / n, b = from + (to - from) * (i + 1) / n - 1; const noon = a + DAY / 2; return n === days ? { a: noon, b: noon, km: bins[i] } : { a, b, km: bins[i] }; };
    let max = 1; for (const v of bins) max = Math.max(max, v);
    bins.forEach((v, i) => {
      const h = v ? Math.max(4, Math.sqrt(v / max) * H) : 2, left = i * slot, on = left + slot > x(w0) + slot / 10 && left < x(w1) - slot / 10;
      g.fillStyle = on ? '#ffd166' : v ? '#8ea3d6' : '#41527f';
      g.beginPath(); g.roundRect(left + (slot - bar) / 2, H - h, bar, h, Math.min(bar / 2, 4, h / 2)); g.fill();
    });
    const label = labeler(g, width, 44);
    if (slot >= 44) for (let i = 0, t = from; i < n; i++, t = times.next(t)) label((i + .5) * slot, F.weekday.format(t));
    else { if (to - from < 366 * DAY) label(0, F.shortY.format(from)); monthLabels(label, x, from, to); }
    const l = clamp(x(w0), 0, width), r = clamp(x(w1), 0, width);
    $('window').style.cssText = `left:${Math.min(l, width - 6)}px;width:${Math.max(r - l, 6)}px`;
  }
  function drawTracks() { if (data) { drawRibbon(); drawOverview(); } }

  // Apertura dei file
  function parseInWorker(files, old) {
    const code = `const P=(${createTimelineParser})();onmessage=async(e)=>{const js=[],bad=[];for(const f of e.data.files){try{js.push(JSON.parse(await f.text()))}catch(x){bad.push(f.name)}}
      try{const d=P.parse(js,js.length?e.data.old:null);d.bad=bad;postMessage({d})}catch(x){postMessage({err:String(x)})}}`;
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
    return new Promise((ok, no) => {
      const w = new Worker(url), end = () => { w.terminate(); URL.revokeObjectURL(url); };
      w.onmessage = (e) => { end(); e.data.err ? no(new Error(e.data.err)) : ok(e.data.d); };
      w.onerror = (e) => { end(); no(new Error(e.message)); };
      w.postMessage({ files, old });
    });
  }
  // Copia nel browser, solo se richiesta
  const DB = 'mappa-spostamenti', DB_FORMAT = 5; // da aumentare se cambia il parser
  function withStore(mode, use) {
    return new Promise((ok, no) => {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('copia');
      req.onerror = () => no(req.error);
      req.onsuccess = () => {
        const db = req.result, tx = db.transaction('copia', mode), q = use(tx.objectStore('copia'));
        tx.oncomplete = () => { db.close(); ok(q.result); };
        tx.onabort = () => { db.close(); no(tx.error); };
      };
    });
  }
  const saveCopy = ({ t, lng, lat, mode, segs, zones }) => withStore('readwrite', (s) => s.put({ format: DB_FORMAT, data: { t, lng, lat, mode, segs, zones } }, 'dati'));
  const saveNames = () => withStore('readwrite', (s) => s.put(names, 'nomi'));
  const readCopy = () => withStore('readonly', (s) => s.get('dati'));
  const readNames = () => withStore('readonly', (s) => s.get('nomi'));
  const deleteCopy = () => withStore('readwrite', (s) => s.clear());

  let noticeTimer;
  function notice(text) {
    $('notice').textContent = text; $('notice').hidden = false;
    clearTimeout(noticeTimer); noticeTimer = setTimeout(() => { $('notice').hidden = true; }, 7000);
  }
  async function syncCopy(d) {
    const keep = $('remember').checked;
    try {
      if (keep) { await saveCopy(d); await saveNames(); } else await deleteCopy();
      $('forget').hidden = !keep;
      if (keep) notice(tr('Spostamenti salvati in questo browser.'));
    } catch (e) {
      console.error(e);
      if (keep) notice(tr('Non riesco a salvare in questo browser: alla prossima apertura dovrai scegliere di nuovo il file.'));
    }
  }
  async function restoreCopy() {
    try {
      const copy = await readCopy(), saved = await readNames();
      if (!copy && saved) await deleteCopy();
      if (!copy || data) return;
      names = saved || [];
      $('forget').hidden = false; $('remember').checked = true;
      if (copy.format !== DB_FORMAT) { $('message').textContent = tr('La copia salvata è di una versione precedente: apri di nuovo il file per aggiornarla.'); return; }
      await start(copy.data, false);
    } catch (e) { console.error(e); }
  }

  const say = (text) => { if (data) notice(text); else $('message').textContent = text; };
  function fail(text) { if (data) return say(text); $('ui').hidden = true; $('start').hidden = false; $('message').textContent = text; }
  function askAdd() {
    const box = $('add');
    return new Promise((ok) => {
      box.returnValue = '';
      box.onclose = () => ok(box.returnValue ? box.returnValue === 'add' : null);
      box.showModal();
    });
  }
  async function open(files) {
    files = [...files].filter((f) => /\.json$/i.test(f.name));
    if (!files.length) return fail(tr('Serve un file .json. Se hai uno zip di Takeout, estrailo prima.'));
    const add = data && !isDemo ? await askAdd() : false;
    if (add === null) return;
    say(tr('Lettura in corso…'));
    try {
      const old = add ? { t: data.t, lng: data.lng, lat: data.lat, segs: data.segs, zones: data.zones } : null;
      const d = await parseInWorker(files, old);
      if (!d.t.length) return fail(d.bad.length ? tr('Non riesco a leggere {file}: il file non è un JSON valido oppure supera i 500 MB. Se è troppo grande, esporta gli spostamenti dal telefono: quel file è molto più piccolo.', { file: d.bad.join(', ') }) : tr('In questi file non ci sono spostamenti. Cerca Timeline.json, location-history.json o Records.json.'));
      await start(d, false);
      await syncCopy(d);
      const news = add ? [tr('Ora hai dati dal {a} al {b}.', { a: F.shortY.format(first), b: F.shortY.format(last) })] : [];
      if (d.bad.length) news.push(tr('Non riesco a leggere {file}: ho aperto gli altri file.', { file: d.bad.join(', ') }));
      if (d.discarded) news.push(d.discarded === 1 ? tr('Scartato 1 spostamento impossibile, oltre 1100 km/h: errori di posizione del telefono.') : tr('Scartati {n} spostamenti impossibili, oltre 1100 km/h: errori di posizione del telefono.', { n: d.discarded }));
      if (news.length) notice(news.join(' ') + ($('forget').hidden ? '' : ' ' + tr('Dati salvati in questo browser.')));
    } catch (e) { console.error(e); fail(tr('La lettura non è riuscita. Prova con un file alla volta.')); }
  }
  const setTitle = () => { document.title = tr(isDemo ? 'Viaggio di esempio' : 'I miei spostamenti'); };
  async function start(d, demo) {
    await mapReady;
    $('notice').hidden = true;
    document.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
    const dive = data ? 1600 : 4500;
    if (isDemo && !demo) names = [];
    closeSearch(); $('search-text').value = '';
    data = d; times = createTimes(d.zones); isDemo = demo; applyNames(); first = d.t[0]; last = d.t[d.t.length - 1];
    $('message').textContent = ''; $('start').hidden = true; $('ui').hidden = false;
    setTitle();
    period = 'day';
    show(demo ? first : last - 1, dive);
  }

  // Comandi
  $('forget').onclick = async () => {
    try { await deleteCopy(); location.reload(); }
    catch (e) { console.error(e); notice(tr('Cancellazione non riuscita. Puoi eliminarli dalle impostazioni del browser, tra i dati dei siti.')); }
  };
  const pick = () => { $('file').value = ''; $('file').click(); };
  document.querySelectorAll('[data-open]').forEach((b) => { b.onclick = pick; });
  document.querySelector('[data-demo]').onclick = () => { const trip = createDemoTimeline(); names = trip.names; start(parse([trip]), true); };
  $('file').onchange = (e) => { if (e.target.files.length) open(e.target.files); };
  addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('dragging'); });
  addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('dragging'); });
  addEventListener('drop', (e) => { e.preventDefault(); document.body.classList.remove('dragging'); if (e.dataTransfer.files.length && !document.querySelector('dialog[open]')) open(e.dataTransfer.files); });

  document.querySelectorAll('[data-period]').forEach((b) => { b.onclick = () => { const at = win && pos > 0 ? sample(pos).t : anchor; period = b.dataset.period; show(at); }; });
  $('prev').onclick = () => { let i = data.segs.length; while (i-- > 0) if (data.segs[i].start < w0) return show(Math.min(w0, data.segs[i].end) - 1); show(w0 - 1); };
  $('next').onclick = () => { const s = data.segs.find((x) => x.end > w1); show(s ? Math.max(w1, s.start) : w1); };
  // Scrivendo a mano la data cambia a ogni cifra: aspetta Invio
  let typing = false;
  const goToDate = () => { typing = false; const v = $('date').value; if (v && data) { const [y, m, d] = v.split('-').map(Number); show(times.at(y, m - 1, d, 12)); } };
  $('date').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); goToDate(); } else if (e.key !== 'Tab') typing = true; };
  $('date').onpointerdown = () => { typing = false; };
  $('date').onchange = () => { if (!typing) goToDate(); };
  $('date').onblur = () => { if (typing) goToDate(); };
  $('date').onclick = (e) => { try { e.target.showPicker(); } catch { } };
  $('play').onclick = () => setPlaying(!playing);
  const setSpeed = (v) => { speed = 2 ** v; $('speed').value = v; const x = `${speed.toLocaleString(lang.locale, { maximumFractionDigits: 2 })}×`; $('speed-text').textContent = x; $('speed').setAttribute('aria-valuetext', x); };
  $('speed').oninput = (e) => setSpeed(+e.target.value);
  $('speed').ondblclick = () => setSpeed(0);
  $('follow').onclick = () => { setFollow(!follow); if (!playing) follow ? seek(pos) : fit(1600); };
  $('legend-open').onclick = () => openLegend($('legend').hidden);
  $('legend-close').onclick = () => { openLegend(false); $('legend-open').focus(); };
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('legend').hidden && $('namer').hidden && !document.querySelector('dialog[open]')) openLegend(false); });
  addEventListener('pointerdown', (e) => { if ((small() || low()) && !$('legend').contains(e.target) && !$('legend-open').contains(e.target)) openLegend(false); }, true);
  $('toggle-panel').onclick = () => $('toggle-panel').setAttribute('aria-expanded', $('panel').classList.toggle('open'));
  $('collapse').onclick = () => {
    const wide = $('ui').classList.toggle('wide');
    openLegend(false);
    $('collapse').setAttribute('aria-expanded', !wide);
    $('collapse').setAttribute('aria-label', tr(wide ? 'Mostra le tappe' : 'Nascondi le tappe'));
    map.easeTo({ padding: padding(), freezeElevation: true, duration: calm || playing ? 0 : 300 });
  };

  // Tipo di mappa
  const thumb = { hybrid: 'satellite', satellite: 'satellite', streets: 'streets', topo: 'topo', dark: 'dark' };
  const setThumb = (e, id) => { e.style.backgroundImage = `url("${map.getStyle().sources[thumb[id]].tiles[0].replace('{z}', 12).replace('{x}', 2190).replace('{y}', 1522)}")`; };
  mapReady.then(() => setThumb($('layers-open').querySelector('i'), base));
  function openLayers(v) {
    $('layers-menu').hidden = !v; $('layers-open').setAttribute('aria-expanded', v);
    if (v) document.querySelectorAll('#layers-menu [data-thumb]').forEach((e) => setThumb(e, e.dataset.thumb));
  }
  $('layers-open').onclick = () => openLayers($('layers-menu').hidden);
  addEventListener('pointerdown', (e) => { if (!$('layers').contains(e.target)) openLayers(false); }, true);
  $('layers').onkeydown = (e) => { if (e.key === 'Escape') { openLayers(false); $('layers-open').focus(); } };
  document.querySelectorAll('[name=basemap]').forEach((b) => { b.onchange = () => {
    base = b.value;
    for (const id of ['satellite', 'labels', 'streets', 'topo', 'dark', 'darkLabels']) map.setLayoutProperty(id, 'visibility', LAYERS[base].includes(id) ? 'visible' : 'none');
    const pale = base === 'streets' || base === 'topo';
    map.setPaintProperty('ghost', 'line-color', pale ? '#1b2745' : '#fff');
    map.setPaintProperty('ghost', 'line-opacity', pale ? .65 : .25);
    map.setPaintProperty('dot', 'circle-stroke-color', pale ? '#1b2745' : '#fff');
    setThumb($('layers-open').querySelector('i'), base);
    draw();
  }; });
  $('relief').onchange = (e) => map.setTerrain(e.target.checked ? { source: 'dem', exaggeration: 1.25 } : null);
  $('light').onchange = (e) => { useLight = e.target.checked; draw(); };
  // jumpTo annulla il dragstart di MapLibre, quindi eventi nativi
  const free = () => { if (playing && follow) setFollow(false); };
  map.getCanvasContainer().addEventListener('pointermove', (e) => { if (e.buttons) free(); }, true);
  map.getCanvasContainer().addEventListener('wheel', free, { capture: true, passive: true });

  const ribbon = $('ribbon');
  const scrub = (e) => { const r = ribbon.getBoundingClientRect(); seek(win ? posOfTime(w0 + (w1 - w0) * clamp((e.clientX - r.left) / r.width, 0, 1)) : 0); };
  ribbon.onpointerdown = (e) => { setPlaying(false); ribbon.setPointerCapture(e.pointerId); scrub(e); };
  ribbon.onpointermove = (e) => { if (ribbon.hasPointerCapture(e.pointerId)) scrub(e); };
  ribbon.onkeydown = (e) => {
    const d = { ArrowRight: .01, ArrowUp: .01, ArrowLeft: -.01, ArrowDown: -.01 }[e.key];
    if (d) { e.preventDefault(); seek(pos + d); } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); seek(e.key === 'Home' ? 0 : 1); }
  };
  $('overview').onclick = (e) => { const r = $('overview').getBoundingClientRect(), [a, b] = bounds('all'), t = a + (b - a) * clamp((e.clientX - r.left) / r.width, 0, .9999); period === 'all' ? openDay(t) : show(t); };
  addEventListener('keydown', (e) => { if (e.code === 'Space' && data && !$('ui').hidden && !document.querySelector('dialog[open]') && !/^(BUTTON|INPUT|SUMMARY)$/.test(e.target.tagName)) { e.preventDefault(); setPlaying(!playing); } });
  // Spiegazioni
  const tip = $('tip');
  const hideTip = () => { tip.hidden = true; };
  function showTip(x, y, title, detail) {
    tip.children[0].textContent = title; tip.children[1].textContent = detail; tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = clamp(x - w / 2, 8, innerWidth - w - 8) + 'px';
    tip.style.top = (y - h - 18 < 8 ? y + 22 : y - h - 18) + 'px';
  }
  // Nomi dei luoghi
  const placeKey = (s) => s.placeId || s.lng.toFixed(3) + ',' + s.lat.toFixed(3);
  // Senza id di Google vale la distanza, ma solo tra soste senza id
  const samePlace = (a, b) => (a.placeId || b.placeId ? a.placeId === b.placeId : haversine(a.lng, a.lat, b.lng, b.lat) < .1);
  function applyNames(only) {
    for (const s of data.segs) {
      if (s.type !== 'visit' || (only && !samePlace(s, only))) continue;
      if (s.googleName === undefined) s.googleName = s.name;
      const mine = names.find((n) => samePlace(n, s));
      s.name = mine ? mine.name : /^(Casa|Lavoro)$/.test(s.googleName) ? tr(s.googleName) : s.googleName;
    }
  }
  let naming = null, namerBack = null;
  function openNamer(seg, x, y) {
    hideTip(); setPlaying(false);
    naming = seg; namerBack = document.activeElement;
    const count = data.segs.filter((s) => s.type === 'visit' && samePlace(s, seg)).length, box = $('namer');
    $('namer-input').value = seg.name;
    $('namer-reset').hidden = !names.some((n) => samePlace(n, seg));
    $('namer-note').textContent = (count > 1 ? tr('Vale per tutte le {n} soste in questo posto.', { n: count.toLocaleString(lang.locale) }) + ' ' : '') +
      ($('forget').hidden ? tr('Il nome resta finché non ricarichi la pagina: per conservarlo, apri il file con "Ricorda su questo computer".') : tr('Il nome viene salvato in questo browser.'));
    box.hidden = false;
    box.style.left = clamp(x + 10, 10, innerWidth - box.offsetWidth - 10) + 'px';
    box.style.top = clamp(y - 20, 10, innerHeight - box.offsetHeight - 10) + 'px';
    $('namer-input').focus(); $('namer-input').select();
  }
  function closeNamer() {
    if ($('namer').hidden) return;
    $('namer').hidden = true; naming = null;
    if (namerBack && namerBack.isConnected) namerBack.focus();
  }
  async function rename(name) {
    const seg = naming; closeNamer();
    names = names.filter((n) => !samePlace(n, seg));
    if (name) names.push({ placeId: seg.placeId, lng: seg.lng, lat: seg.lat, name });
    applyNames(seg);
    const ol = $('stops'), y = ol.scrollTop;
    buildRows(); currentRow = null; draw(); drawTracks(); ol.scrollTop = y;
    if ($('recap').open) drawRecap();
    if ($('forget').hidden || isDemo) return;
    try { await saveNames(); } catch (e) { console.error(e); notice(tr('Nome cambiato, ma non riesco a salvarlo in questo browser.')); }
  }
  $('namer').onsubmit = (e) => { e.preventDefault(); rename($('namer-input').value.trim()); };
  $('namer-reset').onclick = () => rename('');
  $('namer-close').onclick = closeNamer;
  $('namer').onkeydown = (e) => { if (e.key === 'Escape') { e.preventDefault(); closeNamer(); } };
  addEventListener('pointerdown', (e) => { if (!$('namer').contains(e.target)) closeNamer(); }, true);

  const rowText = (row) => (row.seg.type === 'visit' ? [row.seg.name || tr('Sosta senza nome'), `${F.time.format(row.from)}–${F.time.format(row.to)}, ${durText(row.to - row.from)}`]
    : [modeName(row.seg.mode), `${F.time.format(row.from)}–${F.time.format(row.to)}, ${kmText(row.km)}`]);
  function mapTip(e) {
    if (!data || !win || !$('namer').hidden) return hideTip();
    const { x, y } = e.point, hit = map.queryRenderedFeatures([[x - 6, y - 6], [x + 6, y + 6]], { layers: ['places', 'dot'] });
    const f = hit.find((q) => q.layer.id === 'places') || hit[0];
    map.getCanvas().style.cursor = f && f.layer.id === 'places' ? 'pointer' : '';
    if (!f) return hideTip();
    if (f.layer.id === 'places') showTip(e.originalEvent.clientX, e.originalEvent.clientY, f.properties.title, `${f.properties.detail}. ${tr(places.get(f.properties.key)?.name ? 'Fai clic per cambiare nome' : 'Fai clic per dargli un nome')}`);
    else showTip(e.originalEvent.clientX, e.originalEvent.clientY, tr('Dove sei in quel momento'), `${$('clock-time').textContent}, ${$('clock-what').textContent.toLowerCase()}`);
  }
  mapReady.then(() => { map.on('mousemove', mapTip); map.on('click', (e) => {
      if (!data || !win) return;
      const { x, y } = e.point, hit = map.queryRenderedFeatures([[x - 8, y - 8], [x + 8, y + 8]], { layers: ['places'] })[0];
      const place = hit && places.get(hit.properties.key);
      if (place) openNamer(place.seg, e.originalEvent.clientX, e.originalEvent.clientY); else mapTip(e);
    }); map.on('mouseout', hideTip); map.on('dragstart', hideTip); });
  $('ribbon').addEventListener('pointermove', (e) => {
    if (!win) return;
    const box = $('ribbon').getBoundingClientRect(), t = w0 + (w1 - w0) * clamp((e.clientX - box.left) / box.width, 0, 1), row = findRow(t);
    const [title, detail] = row ? rowText(row) : [tr('Nessun dato'), F.time.format(t)];
    showTip(e.clientX, box.top, title, period === 'day' ? detail : `${F.short.format(t)}, ${detail}`);
  });
  $('overview').addEventListener('pointermove', (e) => {
    const box = $('overview').getBoundingClientRect(), o = overviewAt(e.clientX - box.left);
    if (o) showTip(e.clientX, box.top, F.shortY.format(o.a) + (o.b > o.a ? ` – ${F.shortY.format(o.b)}` : ''), o.km ? kmText(o.km) : tr('Nessuno spostamento'));
  });
  for (const id of ['ribbon', 'overview']) $(id).addEventListener('pointerleave', hideTip);

  // Video
  const RASTERS = ['satellite', 'labels', 'streets', 'topo', 'dark', 'darkLabels'];
  let before4video = null;
  // Ricerca: a OpenStreetMap va solo il testo
  const finder = createSearch(haversine, () => times), found = $('found');
  let searchJob = null;
  function closeSearch() {
    if (searchJob) searchJob.abort();
    found.hidden = true; map.getSource('area').setData(EMPTY);
  }
  function goThere(at) {
    if (small() || low()) closeSearch();
    hidePanel();
    openDay(at); setFollow(true); seek(posOfTime(at + 1), 13);
  }
  function showFound(title, days, others = []) {
    const stays = days.filter((d) => d.stay).length, passes = days.length - stays, count = (n, one, many) => (n === 1 ? tr(one) : tr(many, { n: n.toLocaleString(lang.locale) }));
    const summary = !days.length ? tr('Nei tuoi dati non risulta. Se ci sei passato senza fermarti, Google potrebbe non averlo registrato.')
      : [stays && count(stays, 'Ci sei stato un giorno', 'Ci sei stato {n} giorni'),
        passes && (stays ? count(passes, 'di passaggio una volta', 'di passaggio {n} giorni') : count(passes, 'Ci sei passato una volta', 'Ci sei passato {n} giorni'))].filter(Boolean).join(', ') + '.';
    const list = el('ol');
    for (const d of days.slice(0, 200)) {
      const li = el('li'), b = el('button', '', F.day.format(d.day));
      b.append(el('small', '', d.stay ? tr('Sosta, {t}', { t: durText(d.stay) }) : tr('Di passaggio, alle {t}', { t: F.time.format(d.at) })));
      b.type = 'button'; b.onclick = () => goThere(d.at); li.append(b); list.append(li);
    }
    found.replaceChildren(el('strong', '', title), el('p', '', summary), list);
    if (days.length > 200) found.append(el('p', '', tr('Sono mostrati i 200 giorni più recenti.')));
    if (others.length) {
      found.append(el('p', 'others', tr('Intendevi un altro posto?')));
      for (const o of others) { const b = el('button', 'other', o.label); b.type = 'button'; b.onclick = o.pick; found.append(b); }
    }
    found.hidden = false; found.scrollTop = 0;
  }
  function pickPlace(places, k) {
    const p = places[k], big = p.shape && /Polygon$/.test(p.shape.type);
    setPlaying(false); setFollow(false);
    map.getSource('area').setData(big ? { type: 'Feature', properties: {}, geometry: p.shape } : EMPTY);
    map.setPadding(padding());
    map.flyTo({ center: [p.lng, p.lat], zoom: clamp(Math.log2(360 / Math.max(p.box[2] - p.box[0], (p.box[3] - p.box[1]) * 1.6, 1e-4)) - (small() ? .6 : 0), 1.5, 15), pitch: 30, bearing: 0, freezeElevation: true, duration: calm ? 0 : 1600 });
    showFound(p.label, finder.daysAt(data, finder.area(p)), places.map((o, i) => ({ label: o.label, pick: () => pickPlace(places, i) })).filter((_, i) => i !== k));
  }
  $('search-text').oninput = () => {
    const q = $('search-text').value.trim().toLowerCase();
    if (searchJob) searchJob.abort();
    if (!q) return closeSearch();
    const mine = [...new Set(data.segs.filter((s) => s.name && s.name.toLowerCase().includes(q)).map((s) => s.name))].slice(0, 5);
    found.replaceChildren(...mine.map((name) => {
      const b = el('button', 'other', name); b.type = 'button';
      b.onclick = () => { map.getSource('area').setData(EMPTY); showFound(name, finder.daysAt(data, null, (s) => s.name === name)); };
      return b;
    }), el('p', '', tr('Premi Invio per cercare nel mondo. OpenStreetMap riceve solo il testo che scrivi, non i tuoi spostamenti.')));
    found.hidden = false;
  };
  $('search').onsubmit = async (e) => {
    e.preventDefault();
    const q = $('search-text').value.trim();
    if (!q || !data) return;
    if (searchJob) searchJob.abort();
    const job = searchJob = new AbortController(), late = setTimeout(() => job.abort('tempo'), 12000);
    found.replaceChildren(el('p', '', tr('Cerco…'))); found.hidden = false;
    try {
      const url = 'https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ q, format: 'jsonv2', limit: 5, 'accept-language': lang.code, polygon_geojson: 1, polygon_threshold: .001 });
      const answer = await fetch(url, { signal: job.signal, credentials: 'omit' });
      if (!answer.ok) throw new Error('Risposta ' + answer.status);
      const places = (await answer.json()).map((p) => {
        const [s, n, w, e2] = p.boundingbox.map(Number);
        return { label: String(p.display_name), lng: +p.lon, lat: +p.lat, box: [w, s, e2, n], shape: p.geojson || null };
      }).filter((p) => [p.lng, p.lat, ...p.box].every(Number.isFinite));
      if (job.signal.aborted) return;
      if (places.length) pickPlace(places, 0); else found.replaceChildren(el('p', '', tr('Non trovo «{q}». Prova ad aggiungere la città.', { q })));
      found.append(el('p', 'credit', tr('Ricerca: © OpenStreetMap contributors')));
    } catch (err) {
      if (job.signal.aborted && job.signal.reason !== 'tempo') return;
      console.warn(err);
      found.replaceChildren(el('p', '', tr('La ricerca non risponde. Controlla la connessione e riprova tra poco.')));
    } finally { clearTimeout(late); }
  };
  $('map').addEventListener('pointerdown', () => { found.hidden = true; });
  $('search-text').onfocus = () => { if ($('search-text').value.trim() && found.childNodes.length) found.hidden = false; };
  $('search').onkeydown = (e) => { if (e.key === 'Escape') { closeSearch(); $('search-text').value = ''; } };

  // Riassunto
  const recapOf = createRecap(haversine, () => times);
  let recapSpans = [];
  function ring(s) {
    const r = .1 / 111.2, k = Math.max(.05, Math.cos(s.lat * Math.PI / 180));
    return { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: Array.from({ length: 49 }, (_, i) => [s.lng + r / k * Math.cos(i * Math.PI / 24), s.lat + r * Math.sin(i * Math.PI / 24)]) } };
  }
  function showPlace(p, [from, to]) {
    $('recap').close(); setFollow(false); hidePanel();
    const mine = new Set(p.segs);
    map.getSource('area').setData(ring(p.seg));
    map.setPadding(padding());
    map.flyTo({ center: [p.seg.lng, p.seg.lat], zoom: 15, pitch: 30, bearing: 0, freezeElevation: true, duration: calm ? 0 : 1600 });
    showFound(p.name || tr('Sosta senza nome'), finder.daysAt(data, null, (s) => mine.has(s)).filter((d) => d.day >= from && d.day < to));
  }
  function recapPlace(p, span) {
    const li = el('li'), b = el('button', 'go'), what = el('span', 'what'), edit = el('button', 'edit');
    what.append(el('span', 'name', p.name || tr('Sosta senza nome')), el('small', '', tr('{t} in tutto, ultima volta {d}', { t: durText(p.stay), d: F.shortY.format(p.last) })));
    b.append(what, el('b', '', p.days === 1 ? tr('1 giorno') : tr('{n} giorni', { n: p.days.toLocaleString(lang.locale) })));
    b.onclick = () => showPlace(p, span);
    edit.append(icon(8)); edit.title = tr(p.name ? 'Cambia nome' : 'Dai un nome');
    edit.setAttribute('aria-label', p.name ? tr('Cambia nome a {nome}', { nome: p.name }) : tr('Dai un nome a questa sosta'));
    edit.onclick = () => { const q = edit.getBoundingClientRect(); openNamer(p.seg, q.right, q.top); };
    li.append(b, edit); return li;
  }
  function drawRecap() {
    const span = recapSpans[$('recap-when').value], r = recapOf(data, ...span), body = $('recap-body'), out = [];
    const stat = (label, value) => { const d = el('div'); d.append(el('dt', '', label), el('dd', '', value)); return d; };
    const record = (label, value, detail, go) => {
      const li = el('li'), b = el('button', 'go'), what = el('span', 'what');
      what.append(el('span', 'name', label), el('small', '', detail)); b.append(what, el('b', '', value)); b.onclick = go; li.append(b); return li;
    };
    if (!r.places.length && !r.modes.length) return void body.replaceChildren(el('p', 'quiet', tr('In questo periodo non ci sono spostamenti.')));
    const stats = el('dl');
    stats.append(stat(tr('Distanza'), kmText(r.km)), stat(tr('In movimento'), durText(r.moving)), stat(tr('Giorni in giro'), r.days.toLocaleString(lang.locale)), stat(tr('Luoghi'), r.places.length.toLocaleString(lang.locale)));
    out.push(stats);
    if (r.km >= 40075) out.push(el('p', 'quiet', tr('Come fare {n} volte il giro della Terra.', { n: (r.km / 40075).toLocaleString(lang.locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) })));
    if (r.places.length) { const ol = el('ol', 'top'); ol.append(...r.places.slice(0, 10).map((p) => recapPlace(p, span))); out.push(el('h3', '', tr('Tappe più visitate')), ol); }
    if (r.modes.length) {
      const ul = el('ul', 'modes');
      for (const [m, k] of r.modes) {
        const li = el('li'), bar = el('i'); li.style.setProperty('--c', MODE[m][1]); bar.style.width = Math.max(1, k / r.modes[0][1] * 100) + '%';
        const box = el('span', 'bar'); box.append(bar); li.append(icon(m), el('span', '', modeName(m)), box, el('b', '', kmText(k))); ul.append(li);
      }
      out.push(el('h3', '', tr('Come ti sei spostato')), ul);
    }
    const records = el('ul');
    if (r.day) records.append(record(tr('Giorno con più strada'), kmText(r.day.km), F.day.format(r.day.day), () => { $('recap').close(); hidePanel(); openDay(r.day.day); }));
    if (r.trip) records.append(record(tr('Spostamento più lungo'), kmText(r.trip.km), `${modeName(r.trip.mode)}, ${F.shortY.format(r.trip.start)}`, () => { $('recap').close(); goThere(r.trip.start); }));
    if (r.far) records.append(record(tr('Più lontano da casa'), kmText(r.far.km), `${r.far.place.name || tr('Sosta senza nome')}, ${F.shortY.format(r.far.place.last)}`, () => showPlace(r.far.place, span)));
    if (records.children.length) out.push(el('h3', '', tr('Record')), records);
    body.replaceChildren(...out);
  }
  $('recap-open').onclick = () => {
    closeSearch(); setPlaying(false); openLegend(false);
    const when = $('recap-when'), a = times.local(first).getUTCFullYear(), b = times.local(last - 1).getUTCFullYear();
    recapSpans = []; when.replaceChildren();
    const add = (text, span) => { const o = el('option', '', text); o.value = recapSpans.push(span) - 1; when.append(o); return o; };
    add(tr('Tutto'), bounds('all'));
    if (period !== 'all' && period !== 'year') add($('date-text').textContent, [w0, w1]);
    if (b > a) for (let y = b; y >= a; y--) { const o = add(String(y), [times.at(y, 0, 1), times.at(y + 1, 0, 1)]); if (period === 'year' && y === times.local(w0).getUTCFullYear()) o.selected = true; }
    // Il riquadro dei nomi deve stare sopra la finestra
    $('recap').append($('namer')); drawRecap(); $('recap').showModal(); $('recap').scrollTop = 0;
  };
  $('recap-when').onchange = drawRecap;
  $('recap-close').onclick = () => $('recap').close();
  $('recap').onclose = () => { closeNamer(); document.body.append($('namer')); };

  const maker = createVideoMaker(map, {
    begin({ seconds, names }) {
      setPlaying(false);
      before4video = { pos, speed, secs: win.secs, center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() };
      win.secs = seconds; speed = 1;
      for (const id of RASTERS) map.setPaintProperty(id, 'raster-fade-duration', 0);
      map.setLayoutProperty('names', 'visibility', names ? 'visible' : 'none');
    },
    frame(p) {
      pos = p;
      const s = draw(), day = period === 'day';
      return { x: s.x, y: s.y, zoom: targetZoom(), progress: clamp((s.t - w0) / (w1 - w0), 0, 1), color: s.m ? MODE[s.m][1] : '#e4eaf7', km: kmText(kmAt(s.t)),
        big: day ? $('clock-time').textContent : F.shortY.format(s.t), small: day ? F.day.format(w0) : $('date-text').textContent };
    },
    bounds: extent, farView: () => farView(false),
    credits: () => [...new Set(LAYERS[base].map((id) => map.getStyle().sources[id].attribution).filter(Boolean))].join(', '),
    segments: () => rows.filter((r) => r.seg.type === 'move').map((r) => ({ from: (r.from - w0) / (w1 - w0), to: (r.to - w0) / (w1 - w0), color: MODE[r.seg.mode][1] })),
    end() {
      const b = before4video;
      win.secs = b.secs; speed = b.speed; pos = b.pos;
      for (const id of RASTERS) map.setPaintProperty(id, 'raster-fade-duration', 300);
      map.setLayoutProperty('names', 'visibility', 'visible');
      map.setPadding(padding());
      map.jumpTo({ center: b.center, zoom: b.zoom, pitch: b.pitch, bearing: b.bearing });
      draw();
    },
  });
  const LENGTHS = [15, 30, 45, 60, 90, 120, 180, 240, 300, 420, 600];
  let videoDays = 1;
  $('video-seconds').max = LENGTHS.length - 1;
  function videoLength() {
    const input = $('video-seconds'), n = LENGTHS[input.value], pace = n / videoDays;
    const text = n < 60 ? tr('{n} secondi', { n }) : n === 60 ? tr('1 minuto') : n === 90 ? tr('1 minuto e mezzo') : tr('{n} minuti', { n: n / 60 });
    input.dataset.seconds = n;
    input.setAttribute('aria-valuetext', text);
    $('video-length').querySelector('output').textContent = text;
    $('video-length').querySelector('p').textContent = (videoDays < 2 ? '' :
      pace >= 1 ? tr('Circa {n} secondi per ogni giorno con spostamenti.', { n: pace.toLocaleString(lang.locale, { maximumFractionDigits: 1 }) }) + ' ' : tr('Circa {n} giorni con spostamenti al secondo.', { n: Math.round(1 / pace) }) + ' ') +
      (n >= 180 ? tr('Un video lungo richiede parecchi minuti per essere creato.') : '');
  }
  $('video-seconds').oninput = videoLength;
  let videoJob = null, videoUrl = '';
  const videoStep = (id) => { for (const x of ['video-form', 'video-work', 'video-done']) $(x).hidden = x !== id; };
  function closeVideo() {
    if (videoJob) videoJob.abort();
    const player = $('video-done').querySelector('video');
    player.removeAttribute('src'); player.load();
    if (videoUrl) { URL.revokeObjectURL(videoUrl); videoUrl = ''; }
    $('video').close();
  }
  let formatChosen = false;
  for (const r of document.getElementsByName('format')) r.onchange = () => { formatChosen = true; };
  $('video-open').onclick = () => {
    if (!win) return notice(tr('In questo periodo non ci sono spostamenti da mettere in un video.'));
    if (!maker.supported) return notice(tr('Questo browser non sa creare video. Prova con Chrome o Edge aggiornati.'));
    closeSearch(); setPlaying(false); videoStep('video-form');
    if (!formatChosen && (small() || low())) document.querySelector('[name=format][value=tall]').checked = true;
    $('video-what').textContent = tr('Periodo scelto: {p}', { p: $('date-text').textContent });
    videoDays = new Set(rows.filter((r) => r.seg.type === 'move').map((r) => Math.floor(times.local(r.from) / DAY))).size || 1;
    const wanted = videoDays < 2 ? 30 : videoDays * 1.5, k = LENGTHS.findIndex((n) => n >= Math.max(30, wanted));
    $('video-seconds').value = k < 0 ? LENGTHS.length - 1 : k;
    videoLength();
    $('video').showModal();
  };
  $('video').querySelectorAll('[data-close]').forEach((b) => { b.onclick = closeVideo; });
  $('video').oncancel = (e) => { e.preventDefault(); closeVideo(); };
  $('video-form').onsubmit = async (e) => {
    e.preventDefault();
    if (videoJob) return;
    const f = new FormData(e.target), job = videoJob = new AbortController(), bar = $('video-work').querySelector('progress'), began = performance.now();
    const title = document.title;
    videoStep('video-work'); bar.value = 0; $('video-status').textContent = tr('Preparo le immagini…');
    try {
      const blob = await maker.make({ format: f.get('format'), seconds: +$('video-seconds').dataset.seconds, names: f.has('names') }, $('video-work').querySelector('canvas'), (x) => {
        bar.value = x;
        const left = (performance.now() - began) / x * (1 - x) / 6e4;
        $('video-status').textContent = `${Math.round(x * 100)}%${x > .05 ? ', ' + (left < 1 ? tr('meno di un minuto alla fine') : tr('circa {n} min alla fine', { n: Math.ceil(left) })) : ''}. ${tr('Puoi guardare altre schede, basta non chiudere questa.')}`;
        document.title = `${Math.round(x * 100)}% video`;
      }, job.signal);
      if (!blob) return;
      videoUrl = URL.createObjectURL(blob);
      $('video-done').querySelector('video').src = videoUrl;
      Object.assign($('video-save'), { href: videoUrl, download: `${tr('spostamenti')}-${times.local(w0).toISOString().slice(0, 10)}.mp4` });
      videoStep('video-done');
    } catch (err) {
      console.error(err);
      if (!job.signal.aborted) { closeVideo(); notice(tr('Il video non è riuscito. Prova con una durata più breve, o con Chrome o Edge aggiornati.')); }
    } finally { videoJob = null; document.title = title; }
  };
  // Cambio di lingua: si riscrive tutto senza spostare la mappa
  function nameMapButtons() {
    for (const [cls, text] of [['zoom-in', 'Ingrandisci'], ['zoom-out', 'Rimpicciolisci'], ['compass', 'Trascina per ruotare, clic per tornare a nord'], ['attrib-button', 'Fonti delle mappe']]) {
      const b = document.querySelector('.maplibregl-ctrl-' + cls);
      if (b) { b.title = tr(text); b.setAttribute('aria-label', tr(text)); }
    }
  }
  nameMapButtons();
  lang.changed = () => {
    nameMapButtons(); setSpeed(+$('speed').value); $('message').textContent = ''; $('notice').hidden = true;
    $('play').setAttribute('aria-label', tr(playing ? 'Pausa' : 'Riproduci'));
    $('collapse').setAttribute('aria-label', tr($('ui').classList.contains('wide') ? 'Mostra le tappe' : 'Nascondi le tappe'));
    if (!data) return;
    closeNamer(); closeSearch(); $('search-text').value = '';
    setTitle(); applyNames(); showPeriod();
    const ol = $('stops'), y = ol.scrollTop;
    buildRows(); currentRow = null;
    if (win) draw(); else $('clock-what').textContent = tr('Nessun dato');
    drawTracks(); ol.scrollTop = y;
  };
  let rt; addEventListener('resize', () => { placeLegend(); clearTimeout(rt); rt = setTimeout(() => { if (data && !videoJob) { map.setPadding(padding()); drawTracks(); placeLegend(); } }, 120); });
  document.fonts.ready.then(() => { fitDate(); drawTracks(); });
  restoreCopy();
})();
