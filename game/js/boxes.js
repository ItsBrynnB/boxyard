/* Boxyard containers: the build's data, wall geometry with holes, paint canvases, fitted doors and windows. */
let S = null;                                    // the open build (plain JSON)
const uid = () => Math.random().toString(36).slice(2, 8);
const WALLS = ['F', 'B', 'L', 'R'], OUT = ['F', 'B', 'L', 'R', 'T'];
const newBuild = (name = 'My container') => ({ v: 2, id: uid(), name, brief: 'free', site: 'yard', look: 'persimmon', time: 15, boxes: [], openings: [], items: [], decks: [] });
const newBox = (len, x, z, rot, line) => ({ id: uid(), len, x, z, rot, lvl: 0, line: line ?? (S ? S.boxes.length : 0) % LINES.length, seed: 1 + Math.floor(Math.random() * 9999), paint: {}, lin: {} });
const box = id => S.boxes.find(b => b.id === id), look = () => LOOKS.find(l => l.id === S.look) || LOOKS[0];
const roleHex = r => look().c[r] || '#ff00ff';
const itemColour = it => r => (it.c && it.c[r]) || roleHex(r);

/* ---------- faces ---------- u runs right and v up when you look at the face from outside; n points out */
function face(b, f) {
  const L = LEN[b.len], a = { F: [[-L / 2, 0, W / 2], [1, 0, 0], [0, 1, 0], [0, 0, 1], L, H], B: [[L / 2, 0, -W / 2], [-1, 0, 0], [0, 1, 0], [0, 0, -1], L, H], R: [[L / 2, 0, W / 2], [0, 0, -1], [0, 1, 0], [1, 0, 0], W, H], L: [[-L / 2, 0, -W / 2], [0, 0, 1], [0, 1, 0], [-1, 0, 0], W, H], T: [[-L / 2, H, W / 2], [1, 0, 0], [0, 0, -1], [0, 1, 0], L, W], U: [[-L / 2, 0, -W / 2], [1, 0, 0], [0, 0, 1], [0, -1, 0], L, W] }[f];
  return { o: v3(...a[0]), u: v3(...a[1]), v: v3(...a[2]), n: v3(...a[3]), w: a[4], h: a[5] };
}
const boxM = b => new THREE.Matrix4().makeRotationY(b.rot * Math.PI / 2).setPosition(b.x, b.lvl * H, b.z);
function faceW(b, f) { const F = face(b, f), m = boxM(b); F.o.applyMatrix4(m); for (const k of ['u', 'v', 'n']) { F[k].transformDirection(m); for (const a of ['x', 'y', 'z']) F[k][a] = Math.round(F[k][a]); } return F; }
const onFace = (F, u, v, d = 0) => F.o.clone().addScaledVector(F.u, u).addScaledVector(F.v, v).addScaledVector(F.n, d);
const uvOf = (F, p) => { const q = p.clone().sub(F.o); return [q.dot(F.u), q.dot(F.v), q.dot(F.n)]; };
const foot = b => { const L = LEN[b.len] / 2, w = W / 2, [a, c] = b.rot % 2 ? [w, L] : [L, w]; return { x0: b.x - a, x1: b.x + a, z0: b.z - c, z1: b.z + c, a, c }; };
/* a rectangle on one container's face, as it lands on every container pressed against that face */
function touching(b, f, r) {
  const A = faceW(b, f), out = [], p = onFace(A, r.u, r.v), q = onFace(A, r.u + r.w, r.v + r.h);
  for (const o of S.boxes) if (o.id !== b.id) for (const g of ['F', 'B', 'L', 'R', 'T', 'U']) {
    const C = faceW(o, g); if (A.n.dot(C.n) > -.9 || Math.abs(uvOf(C, p)[2]) > .06) continue;
    const a = uvOf(C, p), c = uvOf(C, q), u0 = Math.max(0, Math.min(a[0], c[0])), u1 = Math.min(C.w, Math.max(a[0], c[0])), v0 = Math.max(0, Math.min(a[1], c[1])), v1 = Math.min(C.h, Math.max(a[1], c[1]));
    if (u1 - u0 > .1 && v1 - v0 > .1) out.push({ b: o.id, f: g, u: u0, v: v0, w: u1 - u0, h: v1 - v0 });
  }
  return out;
}
const contacts = (b, f) => { const F = face(b, f), r = []; for (const t of touching(b, f, { u: 0, v: 0, w: F.w, h: F.h })) r.push(...touching(box(t.b), t.f, t).filter(x => x.b === b.id && x.f === f)); return r; };
const clampHole = (b, f, r) => { const F = face(b, f), m = .14, v0 = f === 'T' || f === 'U' ? m : FT, v1 = f === 'T' || f === 'U' ? F.h - m : H - .13; const u = Math.max(m, r.u), v = Math.max(v0, r.v); return { ...r, u, v, w: Math.min(F.w - m, r.u + r.w) - u, h: Math.min(v1, r.v + r.h) - v }; };
/* every hole in a face: its own cuts plus cuts made through from the container next door */
function holes(b, f) {
  const r = S.openings.filter(o => o.cut && o.b === b.id && o.f === f).map(o => ({ ...o, own: 1, o }));
  S.openings.forEach(o => { if (o.cut && o.b !== b.id) touching(box(o.b), o.f, o).forEach(t => { if (t.b === b.id && t.f === f) { const h = clampHole(b, f, t); if (h.w > .15 && h.h > .15) r.push({ ...h, o }); } }); });
  return r;
}

/* ---------- wall skins ---------- */
const P0 = .28;
const ridge = (u, hi, lo) => { const k = ((u - .11) % P0 + P0) % P0; return k < .11 ? hi : k < .14 ? hi + (lo - hi) * (k - .11) / .03 : k < .25 ? lo : lo + (hi - lo) * (k - .25) / .03; };
function skin(F, o) {   // o: u0 u1 v0 v1 depth(u) corr holes only flip metres
  const { u0, u1, v0, v1, depth, holes = [], only, flip, metres } = o, us = new Set([u0, u1]);
  if (o.corr) for (let s = .11; s < u1 + P0; s += P0) for (const d of [0, .11, .14, .25]) if (s + d > u0 && s + d < u1) us.add(+(s + d).toFixed(4));
  holes.concat(only || []).forEach(h => { for (const u of [h.u, h.u + h.w]) if (u > u0 && u < u1) us.add(+u.toFixed(4)); });
  const U = [...us].sort((a, b) => a - b), pos = [], nor = [], uv = [];
  for (let i = 0; i < U.length - 1; i++) {
    const a = U[i], b = U[i + 1], m = (a + b) / 2; if (b - a < 1e-4 || only && (m < only.u || m > only.u + only.w)) continue;
    let iv = [only ? [only.v, only.v + only.h] : [v0, v1]];
    holes.forEach(h => { if (m > h.u && m < h.u + h.w) iv = iv.flatMap(([p, q]) => [[p, Math.min(q, h.v)], [Math.max(p, h.v + h.h), q]].filter(([x, y]) => y - x > 1e-4)); });
    const da = depth(a + 1e-5), db = depth(b - 1e-5), n = F.n.clone().multiplyScalar(b - a).addScaledVector(F.u, -(db - da)).normalize(); if (flip) n.negate();
    iv.forEach(([p, q]) => { const A = onFace(F, a, p, da), Bq = onFace(F, b, p, db), C = onFace(F, b, q, db), D = onFace(F, a, q, da), t = metres ? (x, y) => [x / metres, y / metres] : (x, y) => [x / F.w, y / F.h];
      const Q = [[A, a, p], [Bq, b, p], [C, b, q], [A, a, p], [C, b, q], [D, a, q]]; (flip ? [Q[0], Q[2], Q[1], Q[3], Q[5], Q[4]] : Q).forEach(([P, x, y]) => { pos.push(P.x, P.y, P.z); nor.push(n.x, n.y, n.z); uv.push(...t(x, y)); }); });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}
const outerSkin = (b, f, extra) => { const F = face(b, f), roof = f === 'T'; return skin(F, { u0: .05, u1: F.w - .05, v0: roof ? .05 : .13, v1: F.h - (roof ? .05 : .09), corr: 1, depth: u => ridge(u, roof ? -.012 : -.01, roof ? -.032 : -.046), ...extra }); };

/* ---------- paint ---------- one canvas per outside face. ops replay in order, so undo and saving are just a list */
const PAINT = new Map(), PX = 128, CELL = .2;
const stampCache = new Map();
function stamp(hex) { if (!stampCache.has(hex)) stampCache.set(hex, cv(64, 64, x => { const g = x.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, hex); g.addColorStop(.55, hex + 'd0'); g.addColorStop(1, hex + '00'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); })); return stampCache.get(hex); }
function paintFace(b, f) {
  const k = b.id + f, ops = b.paint[f] || []; let p = PAINT.get(k);
  if (p && p.box === b && p.n <= ops.length && p.last === ops[p.n - 1]) { while (p.n < ops.length) applyOp(p, ops[p.n++]); p.last = ops[p.n - 1]; p.tex.needsUpdate = true; return p; }
  const F = face(b, f);
  if (!p) { const c = cv(Math.round(F.w * PX), Math.round(F.h * PX), () => 0); p = { c, x: c.getContext('2d'), tex: new THREE.CanvasTexture(c) }; p.tex.encoding = THREE.sRGBEncoding; p.tex.anisotropy = 8; PAINT.set(k, p); }
  Object.assign(p, { w: F.w, h: F.h, gw: Math.ceil(F.w / CELL), gh: Math.ceil(F.h / CELL), box: b, n: 0, tally: {} }); p.pr = new Uint8Array(p.gw * p.gh); p.co = new Uint8Array(p.gw * p.gh);
  steel(p, b, f); while (p.n < ops.length) applyOp(p, ops[p.n++]); p.last = ops[p.n - 1]; p.tex.needsUpdate = true; return p;
}
function steel(p, b, f) {   // the tired paint it arrived in
  const { x, c } = p, k = PX / 72, w = c.width / k, h = c.height / k, l = LINES[b.line]; x.save(); x.scale(k, k); seed = b.seed * 13 + f.charCodeAt(0) * 101;
  x.globalAlpha = 1; x.fillStyle = l.c; x.fillRect(0, 0, w, h);
  for (let i = 0; i < w / 5; i++) { x.fillStyle = `rgba(${rnd() < .5 ? '255,240,220' : '20,10,5'},${rr(.02, .07)})`; x.fillRect(rnd() * w, 0, rr(2, 26), h); }
  if (f !== 'T' && f !== 'L') { x.fillStyle = 'rgba(255,255,255,.82)'; const s = f === 'R' ? h * .09 : h * .24; x.font = `800 ${s}px "Big Shoulders Stencil Text","Arial Narrow",sans-serif`; x.textBaseline = 'middle'; if (f !== 'R') x.fillText(l.t, w * .08, h * .45); x.font = `700 ${h * .075}px "Barlow Condensed","Arial Narrow",sans-serif`; x.textAlign = 'right'; x.fillText(`BXYU ${200000 + b.seed * 37 % 99999} ${b.seed % 10}`, w - h * .1, h * .14); x.fillText(b.len === 40 ? '45G1' : '25G1', w - h * .1, h * .23); x.textAlign = 'left'; }
  const blot = (X, Y, r) => { for (let i = 0; i < 16; i++) { x.fillStyle = `rgba(${rr(95, 150) | 0},${rr(45, 75) | 0},${rr(18, 38) | 0},${rr(.2, .6)})`; x.beginPath(); x.ellipse(X + rr(-r, r), Y + rr(-r, r) * .7, rr(.1, .5) * r, rr(.1, .4) * r, rnd() * 3, 0, 7); x.fill(); } };
  for (let i = 0; i < w / 90 + 4; i++) { const X = rnd() * w, Y = rnd() < .5 ? h * rr(.84, .98) : h * rnd(), r = rr(4, 17); blot(X, Y, r); const g = x.createLinearGradient(0, Y, 0, Y + r * 7); g.addColorStop(0, 'rgba(120,55,25,.5)'); g.addColorStop(1, 'rgba(120,55,25,0)'); x.fillStyle = g; x.fillRect(X - r * .4, Y, r * .8, r * 7); }
  for (let i = 0; i < 9; i++) { x.strokeStyle = 'rgba(225,215,205,.35)'; x.lineWidth = rr(.6, 1.6); x.beginPath(); const X = rnd() * w, Y = rnd() * h; x.moveTo(X, Y); x.lineTo(X + rr(-70, 70), Y + rr(-8, 8)); x.stroke(); }
  x.restore();
}
/* op: {k:'p' primer | 'c' colour, c:hex, r:radius, p:[u,v,...]}  or {k, c, rest:1} = everything not covered yet */
function applyOp(p, op, from = 0) {
  const s = stamp(op.c), g = op.k === 'p' ? p.pr : p.co, x = p.x;
  const dab = (u, v, r, a = 1) => {
    const gu = Math.min(p.gw - 1, Math.max(0, u / CELL | 0)), gv = Math.min(p.gh - 1, Math.max(0, v / CELL | 0)), primed = op.k === 'p' || p.pr[gv * p.gw + gu];
    x.globalAlpha = (primed ? .8 : .22) * a; x.drawImage(s, (u - r) * PX, (p.h - v - r) * PX, r * 2 * PX, r * 2 * PX); x.globalAlpha = 1;
    const R = r * .82; for (let j = Math.max(0, (v - R) / CELL | 0); j <= Math.min(p.gh - 1, (v + R) / CELL); j++) for (let i = Math.max(0, (u - R) / CELL | 0); i <= Math.min(p.gw - 1, (u + R) / CELL); i++) if (Math.hypot((i + .5) * CELL - u, (j + .5) * CELL - v) < R) { const q = j * p.gw + i; if (op.k === 'c' && !p.pr[q]) { g[q] ||= 1; } else g[q] = 2; if (op.k === 'c') p.tally[op.c] = (p.tally[op.c] || 0) + 1; }
  };
  if (op.rest) {
    if (!g.some(q => q === 2)) { const all = op.k === 'p' || p.pr.every(q => q); x.globalAlpha = all ? .97 : .3; x.fillStyle = op.c; x.fillRect(0, 0, p.c.width, p.c.height); x.globalAlpha = 1; g.fill(2); if (op.k === 'c') p.tally[op.c] = 1e5; }
    else for (let j = 0; j < p.gh; j++) for (let i = 0; i < p.gw; i++) if (g[j * p.gw + i] < 2) for (let q = 0; q < 2; q++) dab((i + .5) * CELL, (j + .5) * CELL, .27);
    return;
  }
  const n = op.p.length; if (from === 0 && n) dab(op.p[0], op.p[1], op.r);
  for (let i = Math.max(2, from); i < n; i += 2) { const [a, b, c, d] = [op.p[i - 2], op.p[i - 1], op.p[i], op.p[i + 1]], m = Math.max(1, Math.ceil(Math.hypot(c - a, d - b) / (op.r * .3))); for (let q = 1; q <= m; q++) dab(a + (c - a) * q / m, b + (d - b) * q / m, op.r); }
}
/* how much of the paintable steel is covered, 0..1 for primer and colour */
function coverage(b, f) {
  const p = paintFace(b, f), skip = [...holes(b, f), ...contacts(b, f)]; let n = 0, a = 0, c = 0;
  for (let j = 0; j < p.gh; j++) for (let i = 0; i < p.gw; i++) { const u = (i + .5) * CELL, v = (j + .5) * CELL; if (skip.some(h => u > h.u - .1 && u < h.u + h.w + .1 && v > h.v - .1 && v < h.v + h.h + .1)) continue; n++; if (p.pr[j * p.gw + i]) a++; if (p.co[j * p.gw + i] === 2) c++; }
  return n < 6 ? { p: 1, c: 1, hidden: 1 } : { p: a / n, c: c / n };
}
function railHex(b) { let t = {}, pr = 0; for (const f of WALLS) { const p = paintFace(b, f); for (const k in p.tally) t[k] = (t[k] || 0) + p.tally[k]; let a = 0; p.pr.forEach(q => a += q ? 1 : 0); pr += a / p.pr.length; } const best = Object.entries(t).sort((a, b) => b[1] - a[1])[0]; return best && best[1] > 1200 ? best[0] : pr > 2 ? PRIMER : LINES[b.line].c; }

/* ---------- doors, windows and frames ---------- built flat: x across, y up, z out, centred on the hole */
function insertParts(o, w, h, shared) {
  const s = new B(), leaves = [], id = o.ins, t = .05, roof = o.f === 'T', d = shared ? (roof ? .24 : .3) : roof ? .13 : .18, z = shared ? 0 : roof ? -.045 : -.07, T = 'trim';
  const ring = (b, W2, H2, x, y, tk, dp, zz, role = T, fin = 'metal') => { b.box(W2, tk, dp, x, y - H2 / 2, zz, role, fin); b.box(W2, tk, dp, x, y + H2 / 2 - tk, zz, role, fin); for (const i of [-1, 1]) b.box(tk, H2 - 2 * tk, dp, x + i * (W2 / 2 - tk / 2), y - H2 / 2 + tk, zz, role, fin); };
  const floor = !roof && o.v <= FT + .02;
  if (floor) { s.box(w, t, d, 0, h / 2 - t, z, T, 'metal'); for (const i of [-1, 1]) s.box(t, h - t, d, i * (w / 2 - t / 2), -h / 2, z, T, 'metal'); s.box(w, .012, d, 0, -h / 2 - .004, z, T, 'metal'); } else ring(s, w, h, 0, 0, t, d, z);
  const iw = w - 2 * t, ih = h - (floor ? t : 2 * t), cy = floor ? -t / 2 : 0, by = cy - ih / 2;
  const pane = (b, pw, ph, x, y, zz = z) => { ring(b, pw, ph, x, y, .045, .045, zz); b.box(pw - .08, ph - .08, .012, x, y - ph / 2 + .04, zz, GL, 'glass'); };
  const handle = (b, x, y) => { for (const i of [-1, 1]) { b.box(.02, .2, .02, x, y, i * .055, ST, 'chrome', { r: .006 }); } };
  const leaf = (x, sg, fn) => { const b = new B(); fn(b); leaves.push({ b, at: [x, 0, z], kind: 'swing', to: sg * 1.75 }); };
  const slab = (b, lw, role, fin) => b.box(lw - .008, ih - .012, .045, 0, by + .006, 0, role, fin, { r: .006 });
  if (id === 'steel') leaf(-iw / 2, -1, b => { const q = new B(); slab(q, iw, 'acc', 'satin'); q.box(iw * .4, ih * .28, .05, 0, by + ih * .58, 0, T, 'metal'); q.box(iw * .33, ih * .24, .054, 0, by + ih * .6, 0, '#a9c9d4', 'gloss'); handle(q, iw * .4, by + 1); q.p.forEach(([g]) => g.translate(iw / 2, 0, 0)); b.p = q.p; });
  if (id === 'timber') leaf(-iw / 2, -1, b => { const q = new B(); for (let i = 0; i < 6; i++) q.box(iw / 6 - .006, ih - .012, .045, -iw / 2 + iw / 6 * (i + .5), by + .006, 0, 'wood', 'wood'); for (const y of [.18, .72]) q.box(iw - .02, .09, .06, 0, by + ih * y, 0, 'wood', 'wood'); handle(q, iw * .4, by + .95); q.p.forEach(([g]) => g.translate(iw / 2, 0, 0)); b.p = q.p; });
  if (id === 'glass') leaf(-iw / 2, -1, b => { pane(b, iw - .01, ih - .012, iw / 2, cy, 0); handle(b, iw - .09, by + .95); });
  if (id === 'french') for (const i of [-1, 1]) leaf(i * iw / 2, i, b => { const lw = iw / 2 - .006, x = -i * lw / 2; pane(b, lw, ih - .012, x, cy, 0); for (const y of [.3, .62]) b.box(lw - .08, .022, .03, x, by + ih * y, 0, T, 'metal'); handle(b, -i * (lw - .06), by + .95); });
  if (id === 'slider') { pane(s, iw / 2 + .03, ih, -iw / 4 + .015, cy, z - .03); const b = new B(); pane(b, iw / 2 + .03, ih - .01, 0, cy, 0); handle(b, -iw / 4 + .06, by + .95); leaves.push({ b, at: [iw / 4 - .015, 0, z + .025], kind: 'slide', to: -(iw / 2 - .05) }); }
  if (id === 'barn') { s.box(w * 2, .045, .02, -w / 2 + .02, h / 2 + .05, .035, T, 'metal'); const b = new B(); for (let i = 0; i < 7; i++) b.box(w / 7 - .004, h + .02, .035, -w / 2 + w / 7 * (i + .5), -h / 2 + .01, 0, 'wood', 'wood'); for (const y of [.03, .47, .92]) b.box(w - .02, .1, .02, 0, -h / 2 + h * y, .026, 'wood', 'wood'); for (const i of [-1, 1]) { b.box(.03, .22, .015, i * w * .32, h / 2 - .06, .04, T, 'metal'); b.cyl(.045, .045, .02, i * w * .32, h / 2 + .075, .03, T, 'metal', { rot: [1.571, 0, 0] }); } b.box(.03, .3, .04, w * .4, -.1, .05, T, 'metal', { r: .01 }); leaves.push({ b, at: [0, 0, .055], kind: 'slide', to: -(w - .04) }); }
  if (id === 'roll') { s.box(w, .26, .26, 0, h / 2 - .1, -.2, T, 'metal', { r: .04 }); const b = new B(), n = Math.round(ih / .09); for (let i = 0; i < n; i++) b.box(iw, ih / n - .012, .03, 0, by + ih / n * i, 0, 'feat', 'metal', { r: .008 }); b.box(iw, .05, .05, 0, by, 0, T, 'metal'); leaves.push({ b, at: [0, 0, z], kind: 'roll', to: ih * .96 }); }
  if (id === 'fixed') pane(s, iw, ih, 0, cy);
  if (id === 'grid') { s.box(iw, ih, .01, 0, by, z, GL, 'glass'); const nx = Math.max(2, Math.round(iw / .38)), ny = Math.max(2, Math.round(ih / .42)); for (let i = 1; i < nx; i++) s.box(.022, ih, .04, -iw / 2 + iw / nx * i, by, z, T, 'metal'); for (let i = 1; i < ny; i++) s.box(iw, .022, .04, 0, by + ih / ny * i, z, T, 'metal'); }
  if (id === 'sash') { pane(s, iw, ih / 2 + .02, 0, cy + ih / 4 - .01, z + .015); pane(s, iw, ih / 2 + .02, 0, cy - ih / 4 + .01, z - .03); s.box(w + .1, .03, .16, 0, -h / 2 - .03, .04, 'wood', 'wood'); }
  if (id === 'louvre') { s.box(iw, ih, .01, 0, by, z - .04, GL, 'glass'); const n = Math.round(ih / .085); for (let i = 0; i < n; i++) s.box(iw, .012, .085, 0, by + ih / n * (i + .4), z + .01, 'wood', 'wood', { rot: [.6, 0, 0] }); }
  if (id === 'port') { const r = Math.min(iw, ih) / 2 - .03; const sh = new THREE.Shape(); sh.moveTo(-iw / 2, by); sh.lineTo(iw / 2, by); sh.lineTo(iw / 2, by + ih); sh.lineTo(-iw / 2, by + ih); const ho = new THREE.Path(); ho.absarc(0, cy, r, 0, 6.2832, true); sh.holes.push(ho); s.add(new THREE.ExtrudeGeometry(sh, { depth: .05, bevelEnabled: false, curveSegments: 28 }), T, 'metal', 0, 0, z - .025); s.tor(r, .035, 0, cy, z + .03, 'acc', 'metal', {}); s.cyl(r, r, .012, 0, cy - .006, z, GL, 'glass', { rot: [1.571, 0, 0], seg: 32 }); for (let i = 0; i < 8; i++) s.sph(.012, Math.cos(i * .785) * r, cy + Math.sin(i * .785) * r, z + .065, ST, 'chrome', { seg: 8 }); }
  if (id === 'hatch') { s.box(w + .1, .04, .42, 0, -h / 2 - .02, .16, 'wood', 'wood', { r: .01 }); const b = new B(); b.box(iw, ih - .01, .035, 0, -ih + .005, 0, 'acc', 'satin'); b.box(iw - .12, ih - .14, .04, 0, -ih + .07, 0, 'feat', 'satin'); leaves.push({ b, at: [0, h / 2 - t, .03], kind: 'flap', to: -1.75, rest: .93 }); for (const i of [-1, 1]) s.box(.015, .015, .55, i * (iw / 2 - .02), h / 2 - .3, .26, ST, 'chrome', { rot: [-.7, 0, 0] }); }
  if (id === 'sky') { ring(s, w + .06, h + .06, 0, 0, .06, .14, .05); s.box(w - .04, h - .04, .014, 0, -h / 2 + .02, .09, GL, 'glass'); s.box(.025, h - .06, .03, 0, -h / 2 + .03, .09, T, 'metal'); }
  if (id === 'well') { const y1 = H - H + 1; for (const [x, y] of [[-w / 2, -h / 2], [0, -h / 2], [w / 2, -h / 2], [-w / 2, h / 2], [0, h / 2], [w / 2, h / 2]]) s.box(.035, .035, y1, x, y - .0175, y1 / 2 + (shared ? .1 : 0), T, 'metal'); for (const zz of [.55, 1]) { const q = zz + (shared ? .1 : 0); for (const i of [-1, 1]) s.box(w, .03, .03, 0, i * h / 2 - .015, q, T, 'metal'); s.box(.03, h, .03, -w / 2, -h / 2, q, T, 'metal'); } }
  return { s, leaves };
}
const setLeaf = (g, l, t) => { const k = Math.max(t, l.rest || 0) * l.to; if (l.kind === 'swing') g.rotation.y = k; else if (l.kind === 'slide') g.position.x = l.at[0] + k; else if (l.kind === 'flap') g.rotation.x = k; else { g.position.y = k; g.scale.y = Math.max(.04, 1 - Math.max(t, 0) * .96); g.position.y = l.to * t / 2; } };

/* ---------- 3D nodes ---------- */
const NODE = new Map(), DOORS = new Map();   // box id -> {root, shell, faces, items}; opening id -> live door
const paintMat = new Map();
function skinMat(b, f) { const k = b.id + f, p = paintFace(b, f); if (!paintMat.has(k)) { const m = new THREE.MeshStandardMaterial({ map: p.tex, roughness: .5, metalness: 0, shadowSide: 2 }); m.defines.SKINNY = 1; paintMat.set(k, m); } return paintMat.get(k); }
/* the floor stops behind the steel, except where another box carries it on */
function tuckFloor(b, F) { const t = { u0: 0, u1: F.w, v0: 0, v1: F.h }; for (const f of ['F', 'B', 'L', 'R']) { if (contacts(b, f).length) continue; const W2 = face(b, f), [u, v] = uvOf(F, onFace(W2, W2.w / 2, 0, 0)); if (u < .1) t.u0 = .052; else if (u > F.w - .1) t.u1 = F.w - .052; else if (v < .1) t.v0 = .052; else t.v1 = F.h - .052; } return t; }
const liningOf = (b, f) => { if (b.fit && (f === 'U' ? b.fit.s <= 5 : b.fit.s <= 4)) return f === 'U' ? { t: { id: 'base' }, hex: '#46403a' } : { t: LININGS[0], hex: '#8f9497' }; const l = b.lin[f] || {}, t = (f === 'U' ? FLOORS : LININGS).find(x => x.id === (l.m || (f === 'U' ? 'raw' : 'bare'))); return { t, hex: l.c || (t.id === 'bare' ? '#8f9497' : t.id === 'raw' && !l.m ? '#94765a' : roleHex(l.r || t.role || 'wall')) }; };
function buildShell(b) {
  let N = NODE.get(b.id); if (!N) { N = { root: new THREE.Group(), items: new THREE.Group() }; N.root.add(N.items); NODE.set(b.id, N); }
  if (N.shell) { N.root.remove(N.shell); N.shell.traverse(m => m.geometry && !m.userData.keep && m.geometry.dispose()); }
  N.b = b; N.shell = new THREE.Group(); N.root.add(N.shell); N.faces = {}; N.root.position.set(b.x, b.lvl * H, b.z); N.root.rotation.y = b.rot * Math.PI / 2;
  const L = LEN[b.len], rail = railHex(b), add = (p, g, m, see) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = !see; p.add(q); return q; };
  const fr = new B(); for (const s of [-1, 1]) { fr.box(L - .02, .142, .055, 0, 0, s * (W / 2 - .0275), 'r', 'satin'); fr.box(.055, .142, W - .02, s * (L / 2 - .0275), 0, 0, 'r', 'satin'); }
  for (const s of [-1, 1]) for (const q of [-1, 1]) { fr.box(.12, H - .02, .06, s * (L / 2 - .06), .01, q * (W / 2 - .03), 'r', 'satin'); fr.box(.06, H - .02, .12, s * (L / 2 - .03), .01, q * (W / 2 - .06), 'r', 'satin'); fr.box(.18, .12, .165, s * (L / 2 - .087), -.002, q * (W / 2 - .08), 'r', 'satin'); }
  N.frame = meshes(fr.geos(), () => rail); N.shell.add(N.frame); N.rail = rail;
  const top = new B(); for (const s of [-1, 1]) { top.box(L - .02, .095, .06, 0, H - .1, s * (W / 2 - .03), 'r', 'satin'); top.box(.06, .095, W - .02, s * (L / 2 - .03), H - .1, 0, 'r', 'satin'); for (const q of [-1, 1]) top.box(.18, .1, .165, s * (L / 2 - .087), H - .098, q * (W / 2 - .08), 'r', 'satin'); }
  for (const f of ['F', 'B', 'L', 'R', 'T', 'U']) {
    const F = face(b, f), hs = holes(b, f), G = N.faces[f] = { full: new THREE.Group(), F: faceW(b, f), hs }; N.shell.add(G.full);
    if (f !== 'U') { const m = add(G.full, outerSkin(b, f, { holes: hs }), skinMat(b, f)); m.userData.skin = 1; } else add(G.full, skin(F, { u0: 0, u1: F.w, v0: 0, v1: F.h, depth: () => -.02, holes: hs }), mat('#3c3a38'));
    const li = liningOf(b, f), tuck = f === 'U' && tuckFloor(b, F), dep = f === 'U' ? (li.t.id === 'base' ? .09 : FT) : f === 'T' ? .105 : IN;
    const lm = mat(li.hex, li.t.id);
    if (li.t.id === 'bare') add(G.full, outerSkin(b, f, { holes: hs, flip: 1, corr: 1, depth: u => ridge(u, f === 'T' ? -.012 : -.01, f === 'T' ? -.032 : -.046) - .006, metres: 1 }), lm);
    else add(G.full, skin(F, { u0: f === 'U' ? tuck.u0 : .06, u1: f === 'U' ? tuck.u1 : F.w - .06, v0: f === 'U' ? tuck.v0 : f === 'T' ? .06 : FT, v1: f === 'U' ? tuck.v1 : f === 'T' ? F.h - .06 : H - .1, depth: () => -dep, holes: hs, flip: 1, metres: { check: 1.6, herring: .8, boards: .72, brick: .9, ply: 1.22, groove: .8, slat: .7, ship: .4417 }[li.t.id] || 1 }), lm);
    hs.forEach(h => {   // the raw edge of the cut
      const e = new B(), z = -dep / 2; const fl = f !== 'T' && f !== 'U' && h.v <= FT + .02; for (const i of [0, 1]) { e.box(.006, h.h, dep, h.u + i * h.w + (i ? .003 : -.003), h.v, z, '#6f7376', 'metal'); if (i || !fl) e.box(h.w, .006, dep, h.u + h.w / 2, h.v + i * h.h - (i ? 0 : .006), z, '#6f7376', 'metal'); else e.box(h.w, .006, .06, h.u + h.w / 2, h.v - .007, -.03, '#6f7376', 'metal'); }
      const g = meshes(e.geos(), roleHex); place(g, F, 0, 0); G.full.add(g);
      if (h.own && h.o.ins) { const sh = touching(b, f, h.o).length > 0, ip = insertParts(h.o, h.w, h.h, sh), q = new THREE.Group(), col = r => (h.o.c && h.o.c[r]) || roleHex(r); place(q, F, h.u + h.w / 2, h.v + h.h / 2);
        if (h.o.ok) { if (h.o.seal && f !== 'T') { const c = new B(); for (const i of [-1, 1]) { c.box(.022, h.h + .02, .012, i * h.w / 2, -h.h / 2 - .01, .018, 'r', 'satin'); c.box(h.w + .02, .022, .012, 0, i * h.h / 2 - .011, .018, 'r', 'satin'); } q.add(meshes(c.geos(), () => rail)); } q.add(meshes(ip.s.geos(), col)); const ls = ip.leaves.map(l => { const g2 = meshes(l.b.geos(), col); g2.position.set(...l.at); q.add(g2); setLeaf(g2, l, 0); return { g: g2, l }; }); DOORS.set(h.o.id, { ls, t: 0, o: h.o, b, f }); }
        else { const only = insertParts({ ...h.o, ins: 'open' }, h.w, h.h, sh); q.add(meshes(only.s.geos(), () => '#8b9094')); }
        G.full.add(q); }
    });
    if (f === 'R' && !hs.length && !contacts(b, f).length) { const r = new B(); for (const x of [.42, .92, 1.52, 2.02]) { r.cyl(.018, .018, H - .3, x, .15, .035, 'r', 'metal'); r.box(.035, .035, .05, x, .9, .05, 'r', 'metal'); r.box(.2, .025, .02, x + (x < 1.2 ? .09 : -.09), .95, .06, ST, 'metal'); for (const y of [.3, 2.5]) r.box(.09, .06, .05, x, y, .015, 'r', 'metal'); } r.box(.02, H - .24, .012, 1.22, .14, .0, DK); const g = meshes(r.geos(), () => rail); place(g, F, 0, 0); G.full.add(g); }
    if (f === 'T') G.full.add(meshes(top.geos(), () => rail));
    if (WALLS.includes(f)) { const st = new B(); solid(F.w, hs, .35).forEach(([a, c]) => st.box(c - a, .36, IN, (a + c) / 2, .0, -IN / 2, 'r', 'satin')); G.stub = meshes(st.geos(), () => rail); place(G.stub, F, 0, 0); G.stub.visible = false; N.shell.add(G.stub); }
  }
  drawFit(b, N); drawOut(b, N); return N;
}
const place = (g, F, u, v, d = 0) => { const p = onFace(F, u, v, d); g.matrix.makeBasis(F.u, F.v, F.n).setPosition(p); g.matrix.decompose(g.position, g.quaternion, g.scale); return g; };
/* the parts of a wall still standing at height y, as [from,to] along u */
function solid(w, hs, y, pass) { let iv = [[0, w]]; hs.forEach(h => { if (pass ? !pass(h) : !(h.v < y && h.v + h.h > y)) return; iv = iv.flatMap(([a, b]) => [[a, Math.min(b, h.u)], [Math.max(a, h.u + h.w), b]].filter(([p, q]) => q - p > .01)); }); return iv; }

/* ---------- items ---------- */
const INODE = new Map();
function buildItem(it) {
  const old = INODE.get(it.id); if (old) old.g.parent?.remove(old.g);
  const d = itemGeo(it.t), g = meshes(d.geo, itemColour(it)); const lampy = it.b && d.lights.length && d.size[0] * d.size[2] < .25; g.traverse(m => { m.userData.item = it.id; if (m.geometry) m.userData.keep = 1; if (lampy) m.castShadow = false; });   // a lamp must not stand in its own light
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.r * Math.PI / 180; (it.b && NODE.get(it.b) ? NODE.get(it.b).items : yardItems).add(g); INODE.set(it.id, { g, it, d }); return g;
}
const yardItems = new THREE.Group();
function buildAll() {
  for (const [id, N] of NODE) if (!box(id)) { N.root.parent?.remove(N.root); N.root.traverse(m => m.geometry?.dispose()); NODE.delete(id); }
  for (const [id, n] of INODE) { n.g.parent?.remove(n.g); INODE.delete(id); } DOORS.clear();
  S.boxes.forEach(b => { const N = buildShell(b); if (!N.root.parent) scene.add(N.root); }); S.items.forEach(buildItem); buildDecks();
}
function rebuildBoxes() { DOORS.clear(); S.boxes.forEach(b => { const N = buildShell(b); if (!N.root.parent) scene.add(N.root); }); }

/* ---------- arranging containers ---------- */
function settle(b, snap = true) {   // flush to neighbours, pushed out of small overlaps, lifted onto big ones
  const others = S.boxes.filter(o => o !== b);
  if (snap) { let f = foot(b); for (const [ax, lo, hi, half, xlo, xhi] of [['x', 'x0', 'x1', 'a', 'z0', 'z1'], ['z', 'z0', 'z1', 'c', 'x0', 'x1']]) { let best = .5, to = null; others.forEach(o => { const q = foot(o); if (f[xlo] > q[xhi] + .6 || f[xhi] < q[xlo] - .6) return; for (const v of [q[lo] - f[half], q[hi] + f[half], q[lo] + f[half], q[hi] - f[half], o[ax]]) { const d = Math.abs(v - b[ax]); if (d < best) { best = d; to = v; } } }); if (to !== null) b[ax] = to; f = foot(b); } }
  let lvl = 0;
  for (let k = 0; k < 4; k++) for (const o of others) { const f = foot(b), q = foot(o), ox = Math.min(f.x1, q.x1) - Math.max(f.x0, q.x0), oz = Math.min(f.z1, q.z1) - Math.max(f.z0, q.z0); if (ox < .01 || oz < .01) continue; if (Math.min(ox, oz) > .8) { if (o.lvl < 2) lvl = Math.max(lvl, o.lvl + 1); } else if (ox < oz) b.x += b.x < o.x ? -ox : ox; else b.z += b.z < o.z ? -oz : oz; }
  b.lvl = lvl;
}
const overlap = (a, b) => { const f = foot(a), q = foot(b); return Math.min(f.x1, q.x1) - Math.max(f.x0, q.x0) > .3 && Math.min(f.z1, q.z1) - Math.max(f.z0, q.z0) > .3; };
function gravity() { [...S.boxes].sort((a, b) => a.lvl - b.lvl).forEach(b => { while (b.lvl > 0 && !S.boxes.some(o => o !== b && o.lvl === b.lvl - 1 && overlap(o, b))) b.lvl--; }); }

/* builds saved before walls had real depth: move what stood against the old, thinner lining out to the new one */
function migrate(s) {
  if ((s.v || 1) >= 2) return s; const was = .07, now = S; S = s; s.v = 2; s.decks ||= [];
  s.items.forEach(i => { const b = i.b && s.boxes.find(q => q.id === i.b), d = ITEMS[i.t]; if (!b || !d) return;
    if (i.w) { const F = face(b, i.w), n = uvOf(F, v3(i.x, i.y, i.z))[2]; if (Math.abs(n + was) < .02) { const p = v3(i.x, i.y, i.z).addScaledVector(F.n, was - IN); i.x = p.x; i.z = p.z; } return; }
    if (d.on === 'ceil' || i.y >= H - .01) return; const a = i.r * Math.PI / 180, c = Math.abs(Math.cos(a)), k = Math.abs(Math.sin(a)), ex = (c * d.size[0] + k * d.size[2]) / 2, ez = (k * d.size[0] + c * d.size[2]) / 2, push = (v, e, half) => { const o = half - was, m = half - IN, far = Math.abs(v) + e; return far > o + .03 || far <= m || e > m ? v : Math.sign(v) * Math.max(0, m - e); }; i.x = push(i.x, ex, LEN[b.len] / 2); i.z = push(i.z, ez, W / 2); });
  S = now; return s;
}
