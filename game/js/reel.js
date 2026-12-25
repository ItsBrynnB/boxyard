/* Boxyard reel: turns drawn frames and a synthesised soundtrack into an MP4, using the browser's own H.264 and AAC encoders.
   No libraries. The file is written by hand: ftyp, moov (so it starts playing at once), then picture and sound in half-second slices. */
const Reel = (() => {
  const cat_ = a => { let n = 0; a.forEach(q => n += q.length); const r = new Uint8Array(n); n = 0; a.forEach(q => { r.set(q, n); n += q.length; }); return r; };
  const u32s = v => { const r = new Uint8Array(v.length * 4), d = new DataView(r.buffer); v.forEach((x, i) => d.setUint32(i * 4, x)); return r; }, u32 = (...v) => { const r = new Uint8Array(v.length * 4), d = new DataView(r.buffer); v.forEach((x, i) => d.setUint32(i * 4, x)); return r; }, u16 = (...v) => { const r = new Uint8Array(v.length * 2), d = new DataView(r.buffer); v.forEach((x, i) => d.setUint16(i * 2, x)); return r; };
  const u8 = (...v) => new Uint8Array(v), txt = s => u8(...[...s].map(c => c.charCodeAt(0))), bx = (t, ...p) => { const b = cat_(p); return cat_([u32(b.length + 8), txt(t), b]); }, full = (t, v, ...p) => bx(t, u32(v), ...p);
  const MAT = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000];
  /* one track. o: {id, scale, n: ticks per sample, samples:[{d,key,c}], chunks:[{at,n}], w,h, entry, snd} */
  function trak(o, movie) {
    const dur = o.samples.length * o.n, S_ = o.samples, sync = S_.map((s, i) => s.key ? i + 1 : 0).filter(Boolean), late = S_.some(s => s.c), stsc = []; o.chunks.forEach((c, i) => { if (!i || c.n !== o.chunks[i - 1].n) stsc.push(i + 1, c.n, 1); });
    return bx('trak', full('tkhd', 3, u32(0, 0, o.id, 0, Math.round(dur / o.scale * movie), 0, 0), u16(0, 0, o.snd ? 0x100 : 0, 0), u32(...MAT), u32((o.w || 0) * 65536, (o.h || 0) * 65536)),
      bx('mdia', full('mdhd', 0, u32(0, 0, o.scale, dur), u16(0x55c4, 0)), full('hdlr', 0, u32(0), txt(o.snd ? 'soun' : 'vide'), u32(0, 0, 0), txt('Boxyard\0')),
        bx('minf', o.snd ? full('smhd', 0, u32(0)) : full('vmhd', 1, u32(0, 0)), bx('dinf', full('dref', 0, u32(1), full('url ', 1))),
          bx('stbl', full('stsd', 0, u32(1), o.entry), full('stts', 0, u32(1, S_.length, o.n)), ...(late ? [full('ctts', 0, u32(S_.length), u32s(S_.flatMap(s => [1, s.c])))] : []), ...(o.snd ? [] : [full('stss', 0, u32(sync.length), u32s(sync))]),
            full('stsc', 0, u32(stsc.length / 3), u32s(stsc)), full('stsz', 0, u32(0, S_.length), u32s(S_.map(s => s.n))), full('stco', 0, u32(o.chunks.length), u32s(o.chunks.map(c => c.at)))))));
  }
  function mux(v, a) {
    const slices = Math.ceil(v.samples.length / v.per), aPer = a && a.scale * v.per / v.fps / a.n, plan = []; v.chunks = []; if (a) a.chunks = [];
    for (let i = 0, k = 0; i < slices; i++) { const q = v.samples.slice(i * v.per, (i + 1) * v.per); plan.push([v, q, v.parts[i]]); if (a) { const to = i === slices - 1 ? a.samples.length : Math.min(a.samples.length, Math.round((i + 1) * aPer)); if (to > k) plan.push([a, a.samples.slice(k, to)]); k = Math.max(k, to); } }
    const lay = at => { [v, a].forEach(t => t && (t.chunks = [])); plan.forEach(([t, q]) => { t.chunks.push({ at, n: q.length }); q.forEach(s => at += s.n); }); };
    const movie = 1000, head = () => bx('moov', full('mvhd', 0, u32(0, 0, movie, Math.round(v.samples.length / v.fps * movie), 0x10000), u16(0x100, 0), u32(0, 0), u32(...MAT), u32(0, 0, 0, 0, 0, 0, 3)), trak(v, movie), ...(a ? [trak(a, movie)] : []));
    const ftyp = bx('ftyp', txt('isom'), u32(0x200), txt('isomiso2avc1mp41')); lay(0); const size = ftyp.length + head().length + 8; lay(size); const body = plan.flatMap(([, q, blob]) => blob ? [blob] : q.map(s => s.d)), n = plan.reduce((x, [, q]) => q.reduce((y, s) => y + s.n, x), 0);
    return new Blob([ftyp, head(), u32(n + 8), txt('mdat'), ...body], { type: 'video/mp4' });
  }
  const colr = c => { if (!c) return []; const p = { bt709: 1, bt470bg: 5, smpte170m: 6 }[c.primaries] || 1, t = { bt709: 1, smpte170m: 6, 'iec61966-2-1': 13 }[c.transfer] || 1, m = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6 }[c.matrix] ?? 1; return [bx('colr', txt('nclx'), u16(p, t, m), u8(c.fullRange ? 128 : 0))]; };
  const bytes = b => b ? ArrayBuffer.isView(b) ? new Uint8Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) : new Uint8Array(b.slice(0)) : null;
  const esds = asc => { const d = (t, b) => cat_([u8(t, 128, 128, 128, b.length), b]); return full('esds', 0, d(3, cat_([u8(0, 1, 0), d(4, cat_([u8(0x40, 0x15, 0, 0, 0), u32(192000, 192000), d(5, asc)])), d(6, u8(2))]))); };
  const Reel = class {
    static async can(w, h) { try { return typeof VideoEncoder !== 'undefined' && (await VideoEncoder.isConfigSupported(Reel.cfg(w, h, 30))).supported; } catch { return false; } }
    static cfg(w, h, fps, secs = 0) { return { codec: 'avc1.640028', width: w, height: h, bitrate: Math.round(Math.min(w * h * (secs > 180 ? 3.9 : 4.6), 2.8e10 / Math.max(1, secs))), framerate: fps, latencyMode: 'quality', avc: { format: 'avc' } }; }
    constructor(w, h, fps, secs) { Object.assign(this, { w, h, fps, out: [], parts: [], err: null, sounded: false }); this.enc = new VideoEncoder({ output: (c, m) => { const d = new Uint8Array(c.byteLength); c.copyTo(d); this.out.push({ d, n: d.length, key: c.type === 'key', t: c.timestamp }); if (this.out.length % (fps / 2) === 0) this.park(); if (m?.decoderConfig) this.dec = m.decoderConfig; }, error: e => this.err = e }); this.enc.configure(Reel.cfg(w, h, fps, secs)); }
    park() { const q = this.out.slice(this.parts.length * this.fps / 2); if (q.length) this.parts.push(new Blob(q.map(s => s.d))); q.forEach(s => s.d = null); }   // half a second is finished: hand it to the browser, which can keep it on disk
    async frame(cv, i) { if (this.err) throw this.err; const f = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / this.fps), duration: Math.round(1e6 / this.fps) }); this.enc.encode(f, { keyFrame: i % this.fps === 0 }); f.close(); while (this.enc.encodeQueueSize > 6 && !this.err) await new Promise(r => setTimeout(r, 2)); }
    async sound(bits) {   // bits: hands over stretches of [left, right] at 48,000 a second, one after another
      if (typeof AudioEncoder === 'undefined') return null; const SR = 48000, cfg = { codec: 'mp4a.40.2', sampleRate: SR, numberOfChannels: 2, bitrate: 192000 }; try { if (!(await AudioEncoder.isConfigSupported(cfg)).supported) return null; } catch { return null; }
      const out = []; let dec = null, err = null; const enc = new AudioEncoder({ output: (c, m) => { const d = new Uint8Array(c.byteLength); c.copyTo(d); out.push({ d, n: d.length }); if (m?.decoderConfig?.description) dec = m.decoderConfig; }, error: e => err = e }); enc.configure(cfg);
      const N = 4096; let at = 0; for await (const [L, R] of bits) { for (let i = 0; i < L.length; i += N) { const n = Math.min(N, L.length - i), d = new Float32Array(n * 2); d.set(L.subarray(i, i + n)); d.set(R.subarray(i, i + n), n); const q = new AudioData({ format: 'f32-planar', sampleRate: SR, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((at + i) / SR * 1e6), data: d }); enc.encode(q); q.close(); } at += L.length; if (err) throw err; }
      await enc.flush(); enc.close(); if (err) throw err; const asc = bytes(dec?.description) || u8(0x11, 0x90);
      return { id: 2, snd: 1, scale: SR, n: 1024, samples: out, entry: bx('mp4a', u32(0), u16(0, 1), u32(0, 0), u16(2, 16, 0, 0), u32(SR * 65536), asc[0] === 3 ? full('esds', 0, asc) : esds(asc)) };
    }
    async finish(bits) {
      await this.enc.flush(); this.enc.close(); if (this.err) throw this.err; if (this.out.length > this.parts.length * this.fps / 2) this.park(); const n = 1000, first = this.out.reduce((a, s) => Math.min(a, s.t), Infinity); let lag = 0; const c = this.out.map((s, i) => Math.round((s.t - first) * this.fps / 1e6) - i); lag = -c.reduce((a, q) => Math.min(a, q), 0);
      const v = { id: 1, w: this.w, h: this.h, fps: this.fps, per: this.fps / 2, scale: this.fps * n, n, parts: this.parts, samples: this.out.map((s, i) => ({ n: s.n, key: s.key, c: (c[i] + lag) * n })), entry: bx('avc1', u32(0), u16(0, 1), u32(0, 0, 0, 0), u16(this.w, this.h), u32(0x480000, 0x480000, 0), u16(1), new Uint8Array(32), u16(24, 0xffff), bx('avcC', bytes(this.dec.description)), ...colr(this.dec.colorSpace)) };
      const a = bits && await this.sound(bits); this.sounded = !!a; return mux(v, a);
    }
    drop() { try { this.enc.close(); } catch { } }
  };
  return Reel;
})();

/* ---------- the soundtrack ---------- all of it synthesised.
   o: { secs, music, work: which of the two you asked for, calm: a slow film, site, end: second the band drops out, hits:[{t,k,v}], runs:[{k,a,b}] }
   A quick film gets a small band at 120 beats a minute, so every camera cut lands on a beat. A slow one gets soft keys that never repeat exactly.
   Long films are made in 30-second stretches. Each starts 6 seconds early, so echoes carry over, and the joins are crossfaded. */
async function* score(o) {
  const SR = 48000, X = 2048, all = Math.ceil(o.secs * SR), step = all <= SR * 150 ? all : 4096 * 360; let tail = null;
  for (let at = 0; at < all; at += step) {
    const n = Math.min(step, all - at), pre = Math.min(SR * 6, at), more = Math.min(X, all - at - n), buf = await scorePart(o, (at - pre) / SR, pre + n + more), ch = [0, 1].map(c => buf.getChannelData(c).slice(pre));
    if (tail) ch.forEach((d, c) => tail[c].forEach((q, i) => { const k = i / tail[c].length; d[i] = q * (1 - k) + d[i] * k; })); tail = more ? ch.map(d => d.slice(n)) : null; yield ch.map(d => d.subarray(0, n));
  }
}
async function scorePart(o, T0, frames) {   // T0: where in the film this stretch begins. every t below is film time
  const SR = 48000, a = new OfflineAudioContext(2, frames, SR), T1 = T0 + frames / SR, noise = a.createBuffer(1, SR * 2, SR), nd = noise.getChannelData(0); let r = 7; for (let i = 0; i < nd.length; i++) { r = (r * 16807) % 2147483647; nd[i] = r / 1073741823.5 - 1; }
  const gain = (g, to) => { const v = a.createGain(); v.gain.value = g; v.connect(to); return v; }, comp = a.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .16; const master = gain(.82, a.destination); comp.connect(master); master.gain.setValueAtTime(.82, Math.max(0, o.secs - 1.1 - T0)); master.gain.linearRampToValueAtTime(0, Math.max(.01, o.secs - .02 - T0));
  /* the work is kept gentle: well under the music, with the harsh top taken off */
  const soft = a.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = o.calm ? 3600 : 4800; soft.Q.value = .4; soft.connect(comp);
  const band = gain(o.calm ? 1.5 : .8, comp), work = gain((o.music ? .2 : .75) * (o.calm ? 1.45 : 1), soft), room = a.createDelay(1), back = gain(.33, room), wet = gain(o.calm ? .45 : .26, comp); room.delayTime.value = .375; room.connect(back); room.connect(wet);
  const out = t => t < T0 || t >= T1 || t >= o.secs, rnd = n => { const q = Math.sin(n * 127.1 + 3.7) * 43758.5453; return q - Math.floor(q); };
  const env = (t, g, len, to, at = .002) => { t -= T0; const v = a.createGain(); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + at); v.gain.exponentialRampToValueAtTime(.0001, t + len); v.connect(to); return v; };
  const tone = (f, t, g, len, type, to, f2, at) => { if (out(t)) return; const q = a.createOscillator(), s = t - T0; q.type = type; q.frequency.setValueAtTime(f, s); if (f2) q.frequency.exponentialRampToValueAtTime(f2, s + len * .7); q.connect(env(t, g, len, to, at)); q.start(s); q.stop(s + len); };
  const hiss = (type, f, Q, t, g, len, to, at) => { if (out(t)) return; const s = a.createBufferSource(), fl = a.createBiquadFilter(); s.buffer = noise; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = Q; s.connect(fl); fl.connect(env(t, g, len, to, at)); s.start(t - T0, (t * 7.3) % 1.9); s.stop(t - T0 + len); };
  const pad = (n, t, len, g, cut, rise) => { if (out(t)) return; const s = t - T0; for (const d of [-4, 4]) { const q = a.createOscillator(), f = a.createBiquadFilter(), v = a.createGain(); q.type = 'sawtooth'; q.frequency.value = hz(n); q.detune.value = d; f.type = 'lowpass'; f.frequency.value = cut; v.gain.setValueAtTime(0, s); v.gain.linearRampToValueAtTime(g, s + rise); v.gain.setValueAtTime(g, s + len - rise * 1.2); v.gain.linearRampToValueAtTime(0, s + len); q.connect(f); f.connect(v); v.connect(band); q.start(s); q.stop(s + len + .05); } };
  const hz = n => 440 * 2 ** ((n - 69) / 12), end = o.end ?? o.secs - 2;
  if (o.music && o.calm) {   // soft keys over a slow pad, a chord every four seconds. every fourth half-minute the keys thin out
    const WAYS = [[[53, 57, 60, 64], [50, 57, 60, 65], [46, 53, 57, 62], [48, 55, 60, 64]], [[46, 53, 57, 60], [45, 52, 55, 60], [43, 50, 58, 65], [48, 53, 58, 64]], [[50, 57, 60, 64], [46, 53, 57, 62], [53, 57, 60, 67], [48, 55, 58, 62]]];
    for (let b = Math.max(0, Math.floor(T0 / 4)); b * 4 < Math.min(end - .5, T1); b++) {
      const t = b * 4, part = b >> 3, c = WAYS[part % 3][b % 4], thin = part % 4 === 3, len = Math.min(5, end + .8 - t); c.slice(1).forEach(n => pad(n, t, Math.max(2, len), .015, 430 + 170 * rnd(b), Math.min(1.5, len / 3)));
      tone(hz(c[0] - 12), t + .01, .2, 3.6, 'triangle', band, 0, .04); if (!thin && rnd(b + 900) > .5) tone(hz(c[0] - 5), t + 2, .09, 2, 'triangle', band, 0, .04);
      for (let i = 0; i < 8; i++) { const q = b * 8 + i, at = t + i * .5 + (rnd(q + 50) - .3) * .035; if (at >= end || i && rnd(q) > (thin ? .22 : i % 2 ? .36 : .6)) continue; const n = c[1 + Math.floor(rnd(q + 300) * 3)] + (rnd(q + 600) > .72 ? 24 : 12), g = (.075 + rnd(q + 700) * .06) * (i ? .85 : 1); tone(hz(n), at, g, 2.6, 'triangle', band, 0, .012); tone(hz(n), at, g * .6, 1.6, 'sine', room, 0, .012); tone(hz(n + 12), at, g * .16, .9, 'sine', band, 0, .008); }
    }
    [41, 53, 57, 60, 64, 69].forEach((n, i) => tone(hz(n), end + i * .07, i ? .085 : .2, Math.max(.5, o.secs - end), 'triangle', band, 0, .02));
  } else if (o.music) {   // F, D minor, B flat, C: warm, and it never quite settles until the last chord
    const CH = [[53, 57, 60, 64], [50, 57, 60, 65], [46, 53, 57, 62], [48, 55, 58, 64]], ARP = [0, 2, 1, 3, 2, 1, 3, 2], beat = .5, bars = Math.ceil(o.secs / 2);
    for (let b = 0; b < bars; b++) {
      const t = b * 2, c = CH[b % 4], full = t >= 2 && t < end - .01; if (t >= end || t + 2 < T0 || t >= T1) continue;
      for (let i = 0; i < 8; i++) { const at = t + i * beat / 2 + (i % 2 ? .018 : 0), n = c[ARP[(i + b * 3) % 8]] + 12; if (at < end) { tone(hz(n), at, .13, .42, 'triangle', band); tone(hz(n) * 4, at, .02, .09, 'sine', band); tone(hz(n + 12), at, .055, .3, 'sine', room); } }
      c.slice(1).forEach(n => pad(n, t, 2.05, .022, 620 + 500 * Math.min(1, t / end), .25));
      for (let i = 0; i < 4; i++) { const at = t + i * beat; if (t >= 2 || i > 1) if (at < end) tone(128, at, .62, .24, 'sine', band, 44); if (full) { if (i % 2) { hiss('bandpass', 1750, .8, at, .2, .13, band); hiss('highpass', 5200, .5, at, .06, .1, band); } hiss('highpass', 8200, .6, at + .25, .075, .05, band); hiss('highpass', 9500, .6, at + .125, .025, .03, band); hiss('highpass', 9500, .6, at + .375, .03, .03, band); } }
      if (full) for (const [k, g] of [[0, .3], [.75, .2], [1.25, .24], [1.5, .16]]) { tone(hz(c[0] - 12), t + k, g, .36, 'triangle', band); tone(hz(c[0] - 12), t + k, g * .35, .2, 'sawtooth', band, hz(c[0] - 12)); }
    }
    [41, 53, 57, 60, 64, 69].forEach((n, i) => { tone(hz(n), end + i * .02, i ? .1 : .26, Math.max(.5, o.secs - end), 'triangle', band, 0, .01); }); hiss('highpass', 6000, .4, end, .09, 1.6, band);
  }
  if (!o.work) return a.startRendering();
  if (o.calm) {   // outdoors behind the work, so the gaps between taps aren't dead silence: moving air, the sea at the beach, a bird now and then
    const sea = o.site === 'beach', air = a.createBuffer(1, SR * 11, SR), d = air.getChannelData(0); let q = 11, lp = 0; for (let i = 0; i < d.length; i++) { q = (q * 16807) % 2147483647; lp += (q / 1073741823.5 - 1 - lp) * .06; d[i] = lp; } for (let i = 0; i < SR; i++) { const k = i / SR; d[i] = d[i] * Math.sqrt(k) + d[d.length - SR + i] * Math.sqrt(1 - k); }   // the last second is folded into the first, so the loop has no seam
    const s = a.createBufferSource(), v = gain(0, comp), base = (sea ? .22 : .12) * (o.music ? .6 : 1), pts = Math.ceil(frames / SR * 2) + 1, swell = Float32Array.from({ length: pts }, (_, i) => { const t = T0 + i / 2; return base * (.62 + (sea ? .38 : .24) * Math.sin(t * .72) + .14 * Math.sin(t * .23 + 1)) * Math.min(1, t / 2); }); s.buffer = air; s.loop = true; s.loopEnd = 10; v.gain.setValueCurveAtTime(swell, 0, frames / SR); s.connect(v); s.start(0, T0 % 10);
    if (!sea) for (let i = Math.max(0, Math.floor(T0 / 9)); i * 9 < T1; i++) { if (rnd(i + 40) < .3) continue; const t = i * 9 + rnd(i) * 7, f = 2500 + rnd(i + 80) * 1500, n = 2 + Math.floor(rnd(i + 120) * 3), g = (.008 + rnd(i + 160) * .012) * (o.music ? .7 : 1); for (let j = 0; j < n; j++) tone(f * (1 + .06 * (j % 2)), t + j * .17, g, .13, 'sine', comp, f * (j % 2 ? .86 : 1.18), .02); }
  }
  const W1 = {   // the work
    clang: (t, v) => { [187, 341, 523, 811, 1290].forEach((f, i) => tone(f, t, .2 * v / (i + 1), 1.2 - i * .18, 'sine', work, 0, .006)); hiss('lowpass', 500, 1, t, .5 * v, .22, work, .005); }, land: (t, v) => { tone(74, t, .9 * v, .42, 'sine', work, 34, .006); hiss('lowpass', 340, 1, t, .9 * v, .32, work, .008); W1.clang(t, v * .4); },
    thunk: (t, v) => { tone(92, t, .5 * v, .16, 'sine', work, 0, .004); hiss('lowpass', 700, 1, t, .3 * v, .08, work, .004); }, nail: (t, v) => { hiss('bandpass', 2000 + (t * 977 % 400), .8, t, .32 * v, .05, work, .003); tone(150, t, .34 * v, .08, 'sine', work, 0, .003); }, screw: (t, v) => { tone(170, t, .07 * v, .16, 'sawtooth', work, 330, .01); }, drop: (t, v) => { hiss('lowpass', 480, 1, t, .5 * v, .14, work, .004); tone(74, t, .35 * v, .16, 'sine', work, 0, .004); }, pop: (t, v) => tone(360 + t * 131 % 180, t, .16 * v, .1, 'triangle', work, 620, .006),
    /* slow films only: a hammer on timber, a drill running up, something set down */
    tap: (t, v) => { hiss('bandpass', 1300 + (t * 977 % 300), 1, t, .3 * v, .06, work, .002); tone(188 + t * 53 % 22, t, .42 * v, .1, 'sine', work, 150, .003); tone(410, t, .08 * v, .05, 'triangle', work, 0, .002); }, drill: (t, v) => { tone(118, t, .055 * v, .5, 'sawtooth', work, 205, .07); hiss('bandpass', 1500, 1.5, t, .06 * v, .45, work, .08); tone(120, t + .47, .22 * v, .07, 'sine', work, 0, .003); }, set: (t, v) => { tone(128 + t * 37 % 30, t, .42 * v, .15, 'sine', work, 88, .004); hiss('lowpass', 620, 1, t, .28 * v, .1, work, .004); },
  };
  o.hits.forEach(h => W1[h.k]?.(h.t, h.v ?? 1)); const LOOP = { grind: ['bandpass', 3000, 1, .17], weld: ['highpass', 1900, .7, .11], spray: ['highpass', 3600, .5, .1], foam: ['bandpass', 1500, .6, .15], brush: ['bandpass', 2100, 1.4, .07] }, ease = o.calm ? .55 : 1;   // a grinder that runs for ten seconds has to sit further back than one that runs for one
  o.runs.forEach(q => { const L = LOOP[q.k]; if (!L || q.b - q.a < .05 || q.b <= T0 || q.a >= T1) return; const A = Math.max(0, q.a - T0), B = q.b - T0, up = q.a < T0 ? 0 : o.calm ? .12 : .05, g = L[3] * ease, s = a.createBufferSource(), f = a.createBiquadFilter(), v = a.createGain(); if (B - A < .02) return; const rise = Math.min(up, (B - A) * .4), fall = Math.min(o.calm ? .14 : .05, (B - A) * .4); s.buffer = noise; s.loop = true; f.type = L[0]; f.frequency.value = L[1]; f.Q.value = L[2]; v.gain.setValueAtTime(rise ? 0 : g, A); if (rise) v.gain.linearRampToValueAtTime(g, A + rise); v.gain.setValueAtTime(g, B - fall); v.gain.linearRampToValueAtTime(0, B); s.connect(f); f.connect(v); v.connect(work);
    if (q.k === 'weld') { const am = gain(1, v), l = a.createOscillator(), d = gain(.5, am.gain); f.disconnect(); f.connect(am); l.type = 'square'; l.frequency.value = 38; l.connect(d); l.start(A); l.stop(B); } if (q.k === 'grind') { const l = a.createOscillator(); l.type = 'sawtooth'; l.frequency.value = 212; l.connect(gain(.16, v)); l.start(A); l.stop(B); } s.start(A, (T0 + A) % 2); s.stop(B); });
  return a.startRendering();
}
