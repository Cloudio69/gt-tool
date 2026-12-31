// Mette i fotogrammi H.264 in un file MP4
function createMp4({ width, height, fps, description, samples }) {
  const u16 = (n) => [n >>> 8 & 255, n & 255];
  const u32 = (n) => [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255];
  const zeros = (n) => new Array(n).fill(0);
  const text = (s) => [...s].map((c) => c.charCodeAt(0));
  const box = (type, ...parts) => {
    const size = parts.reduce((n, p) => n + p.length, 8), out = new Uint8Array(size);
    out.set(u32(size)); out.set(text(type), 4);
    let at = 8;
    for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
  };
  const SCALE = 1000, length = samples.length * SCALE;
  const matrix = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].flatMap(u32);
  const keys = samples.flatMap((s, i) => (s.key ? [i + 1] : []));

  const avc1 = box('avc1', zeros(6), u16(1), zeros(16), u16(width), u16(height), u32(0x480000), u32(0x480000), u32(0), u16(1), zeros(32), u16(24), [255, 255], box('avcC', description));
  const moov = (offset) => box('moov',
    box('mvhd', zeros(12), u32(fps * SCALE), u32(length), u32(0x10000), u16(0x100), zeros(10), matrix, zeros(24), u32(2)),
    box('trak',
      box('tkhd', [0, 0, 0, 3], zeros(8), u32(1), zeros(4), u32(length), zeros(16), matrix, u16(width), [0, 0], u16(height), [0, 0]),
      box('mdia',
        box('mdhd', zeros(12), u32(fps * SCALE), u32(length), u16(0x55c4), zeros(2)),
        box('hdlr', zeros(8), text('vide'), zeros(12), text('Video'), [0]),
        box('minf',
          box('vmhd', [0, 0, 0, 1], zeros(8)),
          box('dinf', box('dref', zeros(4), u32(1), box('url ', [0, 0, 0, 1]))),
          box('stbl',
            box('stsd', zeros(4), u32(1), avc1),
            box('stts', zeros(4), u32(1), u32(samples.length), u32(SCALE)),
            box('stss', zeros(4), u32(keys.length), keys.flatMap(u32)),
            box('stsc', zeros(4), u32(1), u32(1), u32(samples.length), u32(1)),
            box('stsz', zeros(8), u32(samples.length), samples.flatMap((s) => u32(s.data.length))),
            box('stco', zeros(4), u32(1), u32(offset)))))));

  const ftyp = box('ftyp', text('isom'), u32(0x200), text('isomiso2avc1mp41'));
  // L'indice va prima dei dati, così il video parte subito
  const offset = ftyp.length + moov(0).length + 8, bytes = samples.reduce((n, s) => n + s.data.length, 8);
  return new Blob([ftyp, moov(offset), new Uint8Array([...u32(bytes), ...text('mdat')]), ...samples.map((s) => s.data)], { type: 'video/mp4' });
}
if (typeof module !== 'undefined') module.exports = createMp4;
