// Crea il video un fotogramma alla volta
function createVideoMaker(map, view) {
  const FPS = 30;
  const SIZES = { wide: { w: 1280, h: 720, ratio: 1.5 }, tall: { w: 540, h: 960, ratio: 2 } };
  const mix = (a, b, f) => a + (b - a) * f;
  const ease = (x) => (x < .5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2);
  const supported = typeof VideoEncoder !== 'undefined';

  async function pickCodec(width, height, seconds) {
    const bitrate = seconds > 120 ? 8e6 : 12e6;
    for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.420028']) {
      const config = { codec, width, height, framerate: FPS, bitrate, avc: { format: 'avc' } };
      try { if ((await VideoEncoder.isConfigSupported(config)).supported) return config; } catch { }
    }
    throw new Error('H.264 non disponibile');
  }

  // I timer di un Worker non rallentano con la scheda nascosta
  function createClock() {
    const url = URL.createObjectURL(new Blob(['onmessage = (e) => setTimeout(postMessage, e.data, 0)'], { type: 'text/javascript' }));
    const worker = new Worker(url); URL.revokeObjectURL(url);
    return { wait: (ms) => new Promise((ok) => { worker.onmessage = ok; worker.postMessage(ms); }), stop: () => worker.terminate() };
  }

  async function capture(paint, signal, clock) {
    const from = performance.now();
    await clock.wait(0);
    while (!signal.aborted) {
      map.redraw();
      const ready = map.areTilesLoaded() && ['live', 'done', 'old', 'leg'].every((id) => map.isSourceLoaded(id));
      if (ready || performance.now() - from > 5000) return paint(map.getCanvas());
      await clock.wait(8);
    }
  }

  // Il segno di css/icona.svg
  const SIGN = new Path2D('M50 60L50 20L30 20L30 80L70 80L70 60z');
  const TURNS = [[-.5941, .4229, -.4229, -.5941, 216.9414, 407.9704], [.5955, -.4239, .4239, .5955, 93.6575, 392.0314]];
  function brand(g, right, top, size, font) {
    g.save();
    g.globalAlpha = .6; g.fillStyle = '#fff'; g.shadowColor = 'rgba(6,11,26,.7)'; g.shadowBlur = size * .3;
    g.font = font; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText('GT Tool', right, top + size / 2);
    g.translate(right - g.measureText('GT Tool').width - size * 1.3, top); g.scale(size / 73.8, size / 73.8); g.translate(-118.5, -363.1);
    for (const t of TURNS) { g.save(); g.transform(...t); g.fill(SIGN); g.restore(); }
    g.restore();
  }

  function painter(canvas, credits, segments) {
    const g = canvas.getContext('2d', { alpha: false }), W = canvas.width, H = canvas.height, k = Math.min(W, H) / 720, m = 40 * k;
    // In verticale Instagram copre il fondo e il lato destro
    const tall = H > W, B = tall ? H * .82 : H, right = tall ? W * .86 : W - m;
    const font = (size, weight) => `${weight} ${size * k}px 'Schibsted Grotesk', system-ui, sans-serif`;
    const stars = Array.from({ length: 220 }, (_, i) => [(i * 7919 % 1000) / 1000 * W, (i * 6101 % 997) / 997 * H, (1 + i % 3 * .5) * k, .25 + i % 5 * .13]);
    return (source, info) => {
      g.fillStyle = '#060b1a'; g.fillRect(0, 0, W, H);
      for (const [x, y, r, a] of stars) { g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(x, y, r, r); }
      g.drawImage(source, 0, 0, W, H);
      brand(g, W - m, tall ? H * .13 : m, 26 * k, font(22, 700));
      const shade = g.createLinearGradient(0, B - 230 * k, 0, B);
      shade.addColorStop(0, 'rgba(12,19,42,0)'); shade.addColorStop(1, 'rgba(12,19,42,.85)');
      g.fillStyle = shade; g.fillRect(0, B - 230 * k, W, H - B + 230 * k);
      const y = B - 62 * k, len = right - m, at = m + len * info.progress;
      g.fillStyle = 'rgba(238,243,255,.35)'; g.fillRect(m, y - 1.5 * k, len, 3 * k);
      for (const s of segments) {
        g.fillStyle = s.color; g.globalAlpha = s.from <= info.progress ? 1 : .4;
        g.beginPath(); g.roundRect(m + len * s.from, y - 5 * k, Math.max(len * (s.to - s.from), 2 * k), 10 * k, 3 * k); g.fill();
      }
      g.globalAlpha = 1; g.beginPath(); g.arc(at, y, 10 * k, 0, 7); g.fillStyle = info.color; g.fill();
      g.lineWidth = 3 * k; g.strokeStyle = '#fff'; g.stroke();
      g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillStyle = '#fff';
      g.font = font(46, 700); g.fillText(info.big, m, y - 26 * k);
      g.font = font(20, 500); g.fillStyle = '#d5def5'; g.fillText(info.small, m, y - 76 * k);
      g.textAlign = 'right'; g.fillStyle = '#fff'; g.font = font(30, 700); g.fillText(info.km, right, y - 26 * k);
      g.fillStyle = '#d5def5'; g.font = font(13, 400); g.fillText(credits, right, B - 22 * k, len);
    };
  }

  async function make(options, canvas, onProgress, signal) {
    const size = SIZES[options.format], box = map.getContainer(), css = box.style.cssText, ratio = map.getPixelRatio();
    canvas.width = size.w * size.ratio; canvas.height = size.h * size.ratio;
    const config = await pickCodec(canvas.width, canvas.height, options.seconds);
    const clock = createClock();
    // Così il browser non sospende la scheda
    let release = () => {};
    navigator.locks?.request('video', () => new Promise((ok) => { release = ok; })).catch(() => {});
    const samples = []; let description = null, broken = null;
    const encoder = new VideoEncoder({
      output: (chunk, meta) => {
        const d = new Uint8Array(chunk.byteLength); chunk.copyTo(d);
        samples.push({ data: d, key: chunk.type === 'key' });
        if (meta && meta.decoderConfig && meta.decoderConfig.description) { const c = meta.decoderConfig.description; description = new Uint8Array(c.buffer ? c.buffer.slice(c.byteOffset, c.byteOffset + c.byteLength) : c.slice(0)); }
      },
      error: (e) => { broken = e; },
    });
    try {
      encoder.configure(config);
      view.begin(options);
      map.setPixelRatio(size.ratio);
      box.style.cssText = `inset:0 auto auto 0;width:${size.w}px;height:${size.h}px`;
      map.resize();
      map.setPadding({ left: 0, top: 0, right: 0, bottom: size.h * (options.format === 'tall' ? .24 : .12) });
      const paint = painter(canvas, view.credits(), view.segments());
      const side = Math.min(3, options.seconds * .2), intro = Math.round(side * FPS), body = Math.round(options.seconds * FPS), outro = intro, total = intro + body + outro;
      const cam = {}; let wide = null, last = null;
      for (let i = 0; i < total; i++) {
        const p = Math.min(1, Math.max(0, (i - intro) / (body - 1))), info = view.frame(p), dt = 1 / FPS;
        const ground = map.queryTerrainElevation([info.x, info.y]) || 0;
        if (i < intro) {
          const f = ease(i / intro);
          Object.assign(cam, { x: info.x, y: info.y, zoom: mix(1.6, info.zoom, f), pitch: mix(0, 48, f), ground: ground * f });
        } else if (i < intro + body) {
          const a = 1 - Math.exp(-dt * 4);
          cam.x = mix(cam.x, info.x, a); cam.y = mix(cam.y, info.y, a); cam.ground = mix(cam.ground, ground, a);
          cam.zoom = mix(cam.zoom, info.zoom, 1 - Math.exp(-dt * 1.4));
        } else {
          if (!wide) { const far = view.farView(), c = far || map.cameraForBounds(view.bounds(), { padding: 60, maxZoom: 15, bearing: -12 }), at = maplibregl.LngLat.convert(c.center); wide = { x: at.lng, y: at.lat, zoom: Math.min(15, c.zoom) - .3, pitch: far ? 0 : cam.pitch }; last = { ...cam }; wide.x += Math.round((last.x - wide.x) / 360) * 360; }
          const f = ease(Math.min(1, (i - intro - body) / (outro * .7)));
          cam.x = mix(last.x, wide.x, f); cam.y = mix(last.y, wide.y, f); cam.zoom = mix(last.zoom, wide.zoom, f); cam.pitch = mix(last.pitch, wide.pitch, f);
        }
        map.jumpTo({ center: [cam.x, Math.min(85, Math.max(-85, cam.y))], zoom: cam.zoom, pitch: cam.pitch, bearing: -12, elevation: cam.ground });
        await capture((source) => paint(source, info), signal, clock);
        if (signal.aborted) return null;
        if (broken) throw broken;
        const frame = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
        encoder.encode(frame, { keyFrame: i % (FPS * 2) === 0 }); frame.close();
        while (encoder.encodeQueueSize > 4 && !broken) await clock.wait(4);
        onProgress((i + 1) / total);
      }
      await encoder.flush();
      if (broken) throw broken;
      return createMp4({ width: canvas.width, height: canvas.height, fps: FPS, description, samples });
    } finally {
      clock.stop(); release();
      if (encoder.state !== 'closed') encoder.close();
      box.style.cssText = css;
      map.setPixelRatio(ratio); map.resize();
      view.end();
    }
  }
  return { make, supported };
}
