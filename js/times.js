// Orari del posto in cui eri. zones: [istante, minuti da UTC], in ordine
function createTimes(zones = []) {
  const HOUR = 36e5, DAY = 864e5, FAR = 3 * DAY;
  function offset(t) {
    let lo = 0, hi = zones.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (zones[m][0] <= t) lo = m + 1; else hi = m; }
    const a = zones[lo - 1], b = zones[lo];
    if (a && t - a[0] < FAR) return a[1] * 6e4;
    if (b && b[0] - t < FAR) return b[1] * 6e4;
    return -new Date(t).getTimezoneOffset() * 6e4; // fuso ignoto: quello del computer
  }
  // Data da leggere con i metodi UTC
  const local = (t) => new Date(+t + offset(+t));
  // Tornando indietro di fuso un orario capita due volte: vale l'ultima
  function at(...parts) {
    const wall = Date.UTC(...parts), exact = [], after = [];
    for (let h = -14; h <= 14; h++) {
      const t = wall - offset(wall - h * HOUR), back = t + offset(t);
      if (back === wall) exact.push(t); else if (back > wall) after.push(t);
    }
    return exact.length ? Math.max(...exact) : after.length ? Math.min(...after) : wall - offset(wall);
  }
  function near(t, k) { const d = local(t); return at(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + k); }
  function day(t) {
    const start = near(t, 0);
    return t < start ? near(t, -1) : t >= near(t, 1) ? near(t, 1) : start;
  }
  const next = (start, days = 1) => { const d = local(start); return at(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + days); };
  return { local, at, day, next };
}
if (typeof module !== 'undefined') module.exports = createTimes;
