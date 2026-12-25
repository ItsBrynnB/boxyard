/* Boxyard inside: the trades that turn a steel box into a room, in the order a real build does them.
   While a container is being lined it carries b.fit = { s: step, k: [mask per step], m, c, r, fm, fc, beams }.
   A mask is a string of 0 and 1, one per pin (or per foam cell). When the last step is done b.fit goes and leaves
   b.lin (finishes), b.wire (sockets and downlights), b.trim, b.beams and b.snug behind. */
const FITS = ['Insulate the floor', 'Stand the studs', 'Run the wiring', 'Spray the foam', 'Nail up the boards', 'Lay the floor', 'Trim it out'];
const FITHINT = ['Hold over a yellow mark to drop a sheet. Pink foam first, then the subfloor.', 'Hold and walk along the walls to nail each stud.', 'Fit the sockets low on the walls and the downlights overhead.', 'Hold to spray between the studs. It swells as it sets.', 'Work from the bottom board up. One nail holds it, the rest finish it.', 'Lay the boards from one end to the other.', 'Skirting, frames round the openings, then the ceiling beams.'];
const CEIL = .105, TOPV = H - .1;
/* a box given in face coordinates: along u, up v, and d outwards (negative is into the room) */
function fbox(bd, F, u0, u1, v0, v1, d0, d1, role, fin = 'matte') { if (u1 - u0 < .004 || v1 - v0 < .004) return; const a = onFace(F, u0, v0, d0), c = onFace(F, u1, v1, d1), lo = a.clone().min(c), hi = a.max(c); bd.box(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z, (lo.x + hi.x) / 2, lo.y, (lo.z + hi.z) / 2, role, fin); }
const vsegs = (hs, u, v0, v1, pad = .02) => { let iv = [[v0, v1]]; hs.forEach(h => { if (u > h.u - pad && u < h.u + h.w + pad) iv = iv.flatMap(([a, b]) => [[a, Math.min(b, h.v)], [Math.max(a, h.v + h.h), b]].filter(([p, q]) => q - p > .02)); }); return iv; };
const longest = iv => iv.reduce((a, b) => !a || b[1] - b[0] > a[1] - a[0] + .001 ? b : a, null);
const spread = (n, a, b) => Array.from({ length: n }, (_, i) => n === 1 ? (a + b) / 2 : a + (b - a) * i / (n - 1));
const PINE = '#d9b98a', FOAM = '#c9cf7e';

/* every pin in a step. each: p (room coordinates), n, draw(builder) and, for skins, face/row data */
function fitPins(b, s) {
  const out = [], L = LEN[b.len], add = (F, u, v, d, draw, x = {}) => out.push({ l: onFace(F, u, v, d), nl: F.n.clone().negate(), draw, ...x });
  if (s === 0) { const F = face(b, 'U'), n = Math.round(L / 1.22); for (const lay of [0, 1]) for (let i = 0; i < n; i++) add(F, L * (i + .5) / n, W / 2, lay ? -.15 : -.13, null, { lay, u0: L * i / n + .006, u1: L * (i + 1) / n - .006, tol: .34 }); }
  if (s === 1) {
    for (const f of WALLS) {
      const F = face(b, f), hs = holes(b, f), jack = hs.flatMap(h => [h.u - .025, h.u + h.w + .025]).filter(u => u > .13 && u < F.w - .13), reg = spread(Math.max(3, Math.round((F.w - .3) / .6) + 1), .15, F.w - .15).filter(u => !jack.some(j => Math.abs(j - u) < .16));
      [...reg, ...jack].sort((a, c) => a - c).forEach(u => { const iv = vsegs(hs, u, FT + .04, TOPV - .04, 0), g = longest(iv); if (g) add(F, u, clamp(1.25, g[0] + .06, g[1] - .06), -.13, bd => iv.forEach(([p, q]) => fbox(bd, F, u - .02, u + .02, p, q, -.114, -.056, PINE, 'wood'))); });
      hs.forEach(h => { const t = h.v + h.h < TOPV - .1, c = h.v > FT + .1; if (t || c) add(F, h.u + h.w / 2, t ? h.v + h.h + .025 : h.v - .025, -.13, bd => { if (t) fbox(bd, F, h.u - .005, h.u + h.w + .005, h.v + h.h + .005, h.v + h.h + .045, -.114, -.056, PINE, 'wood'); if (c) fbox(bd, F, h.u - .005, h.u + h.w + .005, h.v - .045, h.v - .005, -.114, -.056, PINE, 'wood'); }); });
    }
    const F = face(b, 'T'), hs = holes(b, 'T'); spread(Math.round(L / 1.1), .3, L - .3).forEach(u => { const iv = vsegs(hs, u, .12, W - .12), g = longest(iv); if (g) add(F, u, (g[0] + g[1]) / 2, -.12, bd => iv.forEach(([p, q]) => fbox(bd, F, u - .02, u + .02, p, q, -.098, -.05, PINE, 'wood'))); });
  }
  if (s === 2) {
    for (const f of ['F', 'B']) { const F = face(b, f), hs = holes(b, f); spread(Math.max(2, Math.round(L / 2.1)), 1.15, L - 1.15).forEach(u => { if (hs.some(h => u > h.u - .15 && u < h.u + h.w + .15)) return; add(F, u, FT + .38, -.125, bd => { fbox(bd, F, u - .045, u + .045, FT + .32, FT + .45, -.118, -.06, '#2f5f9e', 'satin'); fbox(bd, F, u - .006, u + .006, FT + .45, 2.62, -.112, -.1, '#f4f1e6', 'satin'); }, { f, u, tol: .2 }); }); }
    const F = face(b, 'T'), hs = holes(b, 'T'), n = Math.max(2, Math.round(L / 2.2)); spread(n, L / n / 2, L - L / n / 2).forEach(u => { if (hs.some(h => u > h.u - .1 && u < h.u + h.w + .1 && W / 2 > h.v - .1 && W / 2 < h.v + h.h + .1)) return; add(F, u, W / 2, -.12, bd => { const p = onFace(F, u, W / 2, -.12); bd.tor(.06, .006, p.x, p.y - .03, p.z, '#f4f1e6', 'satin', { rot: [.4, u, 0] }); fbox(bd, F, u - .006, u + .006, .14, W / 2, -.104, -.098, '#f4f1e6', 'satin'); }, { f: 'T', u, tol: .2 }); });
  }
  if (s === 4) for (const f of ['F', 'B', 'L', 'R', 'T']) {
    const F = face(b, f), hs = holes(b, f), roof = f === 'T', v0 = roof ? .06 : FT, v1 = roof ? F.h - .06 : TOPV, nr = 6, rh = (v1 - v0) / nr, us = spread(Math.max(2, Math.round((F.w - .4) / 1.15) + 1), .24, F.w - .24); let under = null;
    for (let r = 0; r < nr; r++) { const a = v0 + rh * r, c = a + rh, v = (a + c) / 2, mine = [], row = { f, r, v0: a, v1: c, under, pins: mine }, free = u => !hs.some(h => u > h.u - .03 && u < h.u + h.w + .03 && v > h.v - .03 && v < h.v + h.h + .03); let uu = us.filter(free); if (!uu.length) { const g = longest(solid(F.w, hs, v)); if (g && g[1] - g[0] > .12) uu = [(g[0] + g[1]) / 2]; } uu.forEach(u => { mine.push(out.length); add(F, u, v, (roof ? -CEIL : -IN) - .012, null, { row, tol: .2 }); }); if (mine.length) under = row; }
  }
  if (s === 5) { const F = face(b, 'U'), n = Math.round(L / .6); for (let i = 0; i < n; i++) add(F, L * (i + .5) / n, W / 2, -FT - .012, null, { u0: L * i / n, u1: L * (i + 1) / n, tol: .3 }); }
  if (s === 6) trimParts(b).forEach(t => { const F = face(b, t.f); add(F, t.u, t.v, t.d, bd => t.draw(bd, F), { f: t.f }); });
  return out;
}
/* skirting, casings and beams, as pieces. also used once the room is finished */
function trimParts(b) {
  const out = [], L = LEN[b.len], c = 'wall', D = -IN;
  for (const f of WALLS) {
    const F = face(b, f), hs = holes(b, f); solid(F.w, hs, FT + .05).forEach(([p, q]) => { const a = Math.max(p, IN), z = Math.min(q, F.w - IN); if (z - a < .12) return; const n = Math.max(1, Math.ceil((z - a) / 3.4)); for (let i = 0; i < n; i++) { const u0 = a + (z - a) * i / n, u1 = a + (z - a) * (i + 1) / n; out.push({ f, u: (u0 + u1) / 2, v: FT + .06, d: D - .03, draw: (bd, F) => fbox(bd, F, u0, u1, FT, FT + .1, D - .015, D, c, 'satin') }); } });
    hs.forEach(h => { if (touching(b, f, h).length) return; const fl = h.v <= FT + .02, a = Math.max(h.u - .07, IN), z = Math.min(h.u + h.w + .07, F.w - IN), t = Math.min(h.v + h.h + .07, TOPV), bt = fl ? FT : h.v - .07, m = clamp(1.3, h.v + .05, h.v + h.h - .05), P = (u, v, u0, u1, v0, v1, dd = .02) => out.push({ f, u, v, d: D - dd - .015, draw: (bd, F) => fbox(bd, F, u0, u1, v0, v1, D - dd, D, c, 'satin') }); if (h.u - a > .015) P((a + h.u) / 2, m, a, h.u, bt, t); if (z - h.u - h.w > .015) P((z + h.u + h.w) / 2, m, h.u + h.w, z, bt, t); if (t - h.v - h.h > .015) P(h.u + h.w / 2, (h.v + h.h + t) / 2, h.u, h.u + h.w, h.v + h.h, t); if (!fl) P(h.u + h.w / 2, h.v - .02, a - .02, z + .02, h.v - .035, h.v, .06); });
  }
  if ((b.fit || b).beams) { const hs = holes(b, 'T'), n = Math.max(2, Math.round(L / 2.2)); for (let i = 0; i <= n; i++) { const u = clamp(L * i / n, IN + .06, L - IN - .06); if (hs.some(h => u > h.u - .08 && u < h.u + h.w + .08)) continue; out.push({ f: 'T', u, v: W / 2, d: -CEIL - .13, beam: 1, draw: (bd, F) => fbox(bd, F, u - .06, u + .06, IN, W - IN, -CEIL - .11, -CEIL, 'wood', 'wood') }); } }
  return out;
}
const metresFor = id => ({ check: 1.6, herring: .8, boards: .72, brick: .9, ply: 1.22, groove: .8, slat: .7, ship: .4417 })[id] || 1;
const fitFinish = (b, fl) => { const q = b.fit, id = fl ? q.fm : q.m, t = (fl ? FLOORS : LININGS).find(x => x.id === id), c = fl ? q.fc : q.c; return mat(c?.[0] === '#' ? c : roleHex(c || t.role || 'wall'), id); };
/* one step's worth of finished work, in room coordinates */
function fitLayer(b, s, mask, plan) {
  const g = new THREE.Group(), bd = new B(), on = i => mask === true || mask[i] === '1', addSkin = (geo, m) => { const q = new THREE.Mesh(geo, m); q.receiveShadow = true; g.add(q); };
  if (s === 3) return g; plan ||= fitPins(b, s);
  if (s === 0) { const F = face(b, 'U'), hs = holes(b, 'U'); plan.forEach((q, i) => { if (on(i)) addSkin(skin(F, { u0: q.u0, u1: q.u1, v0: .06, v1: W - .06, depth: () => q.lay ? -.143 : -.128, holes: hs, flip: 1, metres: 1.22 }), q.lay ? mat('#cfa873', 'raw') : mat('#e79ab8', 'matte')); }); }
  else if (s === 5) { const F = face(b, 'U'), hs = holes(b, 'U'), m = fitFinish(b, 1); plan.forEach((q, i) => { if (on(i)) addSkin(skin(F, { u0: q.u0, u1: q.u1, v0: 0, v1: W, depth: () => -FT, holes: hs, flip: 1, metres: metresFor(b.fit.fm) }), m); }); }
  else if (s === 4) {
    const m = fitFinish(b), seen = new Set(); plan.forEach((q, i) => { if (!on(i)) return; const r = q.row, F = face(b, r.f), hs = holes(b, r.f), dep = r.f === 'T' ? CEIL : IN; if (!seen.has(r)) { seen.add(r); addSkin(skin(F, { u0: .06, u1: F.w - .06, v0: r.v0, v1: r.v1, depth: () => -dep, holes: hs, flip: 1, metres: metresFor(b.fit.m) }), m); solid(F.w, hs, r.v0).forEach(([a, c]) => fbox(bd, F, Math.max(a, .06), Math.min(c, F.w - .06), r.v0 - .002, r.v0 + .002, -dep - .0012, -dep, '#6b6257')); } const p = q.l; bd.box(.011, .011, .011, p.x, p.y - .0055, p.z, '#6b6257'); });
  } else {
    if (s === 1 && b.fit?.s >= 1) for (const f of WALLS) { const F = face(b, f), hs = holes(b, f); solid(F.w, hs, FT + .02).forEach(([a, c]) => fbox(bd, F, Math.max(a, .06), Math.min(c, F.w - .06), FT, FT + .04, -.114, -.056, PINE, 'wood')); solid(F.w, hs, TOPV - .02).forEach(([a, c]) => fbox(bd, F, Math.max(a, .06), Math.min(c, F.w - .06), TOPV - .04, TOPV, -.114, -.056, PINE, 'wood')); }
    if (s === 2) { for (const f of ['F', 'B']) { const us = plan.filter((q, i) => q.f === f && on(i)).map(q => q.u); if (us.length > 1) fbox(bd, face(b, f), Math.min(...us), Math.max(...us), 2.61, 2.625, -.112, -.1, '#f4f1e6', 'satin'); } }
    plan.forEach((q, i) => on(i) && q.draw(bd));
  }
  if (bd.p.length) g.add(meshes(bd.geos(), roleHex)); return g;
}

/* ---------- foam: a grid on each wall whose points swell outwards ---------- */
const GS = .13, foamMat = new THREE.MeshStandardMaterial({ color: FOAM, roughness: .8, side: 2, envMapIntensity: .25 });
function foamPlan(b) { let n = 0; return ['F', 'B', 'L', 'R', 'T'].map(f => { const F = face(b, f), hs = holes(b, f), v0 = f === 'T' ? .08 : FT, v1 = f === 'T' ? W - .08 : TOPV, nu = Math.round((F.w - .16) / GS) + 1, nv = Math.round((v1 - v0) / GS) + 1, us = spread(nu, .08, F.w - .08), vs = spread(nv, v0, v1), q = { f, F, hs, nu, nv, us, vs, at: n, out: [] }; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) q.out.push(inHole(hs, us[i], vs[j]) ? 1 : 0); n += nu * nv; q.n = nu * nv; return q; }); }
class Foam {
  constructor(b, mask, instant) {
    this.g = new THREE.Group(); this.parts = foamPlan(b); this.size = this.parts.reduce((a, q) => a + q.n, 0); this.cov = new Uint8Array(this.size); for (let i = 0; i < this.size; i++) if (mask === true || mask?.[i] === '1') this.cov[i] = 2; this.h = new Float32Array(this.size); if (instant) this.cov.forEach((c, i) => this.h[i] = c / 2);
    this.parts.forEach(q => { const geo = q.geo = new THREE.BufferGeometry(), ix = []; geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(q.n * 3), 3)); for (let j = 0; j < q.nv - 1; j++) for (let i = 0; i < q.nu - 1; i++) { if (inHole(q.hs, (q.us[i] + q.us[i + 1]) / 2, (q.vs[j] + q.vs[j + 1]) / 2)) continue; const a = j * q.nu + i, c = a + q.nu; ix.push(a, c, a + 1, a + 1, c, c + 1); } geo.setIndex(ix); const m = new THREE.Mesh(geo, foamMat); m.receiveShadow = true; m.frustumCulled = false; this.g.add(m); this.shape(q); });
  }
  shape(q) { const P = q.geo.attributes.position; for (let i = 0; i < q.n; i++) { const k = q.at + i, h = this.h[k], u = i % q.nu, v = i / q.nu | 0, lump = Math.sin(u * 1.5 + v * .9 + Math.sin(v * .7) * 2) * .5 + Math.sin(u * .7 - v * 1.9 + Math.sin(u * .5) * 2) * .5, p = onFace(q.F, q.us[u], q.vs[v], h < .02 ? -.004 : -.012 - h * (.079 + lump * .02) * (q.f === 'T' ? .83 : 1)); P.setXYZ(i, p.x, p.y, p.z); } P.needsUpdate = true; q.geo.computeVertexNormals(); }
  tick(dt) { for (const q of this.parts) { let ch = 0; for (let i = q.at; i < q.at + q.n; i++) { const t = this.cov[i] / 2; if (this.h[i] < t) { this.h[i] = Math.min(t, this.h[i] + dt * 1.6 * (t + .12 - this.h[i])); ch = 1; } } if (ch) this.shape(q); } }
  spray(q, u, v, r) { let n = 0; for (let i = 0; i < q.n; i++) { if (this.cov[q.at + i] > 1) continue; const d = Math.hypot(q.us[i % q.nu] - u, q.vs[i / q.nu | 0] - v), c = d < r * .72 ? 2 : d < r ? 1 : 0; if (c > this.cov[q.at + i]) { this.cov[q.at + i] = c; n++; } } return n; }
  share() { let n = 0, c = 0; this.parts.forEach(q => { for (let i = 0; i < q.n; i++) if (!q.out[i]) { n++; c += this.cov[q.at + i] ? 1 : 0; } }); return c / n; }
  mask() { return Array.from(this.cov, c => c ? 1 : 0).join(''); }
}

/* called by buildShell: whatever this container's lining has reached */
function drawFit(b, N) {
  N.fitG = {}; const put = (k, g) => { N.fitG[k] = g; N.shell.add(g); };
  if (b.fit) { const q = b.fit; for (let s = 0; s <= q.s && s < 7; s++) { if (q.s > 4 && s < 5) continue; if (q.s > 5 && s === 5) continue; if (s === 3) { const f = new Foam(b, q.s > 3 ? true : q.k[3] || '', true); N.foam = f; put(3, f.g); } else put(s, fitLayer(b, s, s < q.s ? true : q.k[s] || '')); } }
  if (b.trim && !b.fit) { const by = {}; trimParts(b).forEach(t => t.draw(by[t.f] ||= new B(), face(b, t.f))); for (const f in by) N.faces[f].full.add(meshes(by[f].geos(), roleHex)); }
  const w = b.wire; if (w && (!b.fit || b.fit.s > 4)) { const by = {}, cov = (f, u, v) => inHole(N.faces[f].hs, u, v); w.s.forEach(([f, u]) => { if (cov(f, u, FT + .38)) return; const F = face(b, f), bd = by[f] ||= new B(); fbox(bd, F, u - .045, u + .045, FT + .32, FT + .45, -IN - .008, -IN, '#f7f7f3', 'satin'); for (const y of [.352, .412]) fbox(bd, F, u - .016, u + .016, FT + y - .014, FT + y + .014, -IN - .0095, -IN - .008, '#c9cbc7', 'satin'); }); w.l.forEach(u => { if (cov('T', u, W / 2)) return; const p = onFace(face(b, 'T'), u, W / 2, -CEIL), bd = by.T ||= new B(); bd.cyl(.07, .07, .008, p.x, p.y - .008, p.z, '#f7f7f3', 'satin'); bd.cyl(.055, .055, .003, p.x, p.y - .0105, p.z, WARM, 'glow'); }); for (const f in by) N.faces[f].full.add(meshes(by[f].geos(), roleHex)); }
}
const wireLamps = () => S.boxes.flatMap(b => b.wire && NODE.get(b.id) && (!b.fit || b.fit.s > 4) ? b.wire.l.filter(u => !inHole(holes(b, 'T'), u, W / 2)).map(u => ({ p: NODE.get(b.id).root.localToWorld(onFace(face(b, 'T'), u, W / 2, -CEIL - .06)), c: WARM, i: .75, d: 5 })) : []);

/* finish a container outright, or start it from bare steel */
function fitEnd(b) { const q = b.fit; b.lin = { ...b.lin }; for (const f of ['F', 'B', 'L', 'R', 'T']) b.lin[f] = { m: q.m, ...(q.c ? q.c[0] === '#' ? { c: q.c } : { r: q.c } : {}) }; b.lin.U = { m: q.fm, ...(q.fc ? { c: q.fc } : {}) }; b.wire ||= wirePlan(b); b.beams = q.beams ? 1 : 0; b.trim = 1; b.snug = 1; delete b.fit; }
const wirePlan = (b, m = true) => { const p = fitPins(b, 2).filter((_, i) => m === true || m[i] === '1'); return { s: p.filter(q => q.f !== 'T').map(q => [q.f, +q.u.toFixed(3)]), l: p.filter(q => q.f === 'T').map(q => +q.u.toFixed(3)) }; };
const fitStart = b => { b.fit = { s: 0, k: ['', '', '', '', '', '', ''], m: gun.m === 'bare' ? 'ship' : gun.m, c: gun.what === 'floor' ? null : gun.c, fm: gun.fm === 'raw' ? 'boards' : gun.fm, fc: null, beams: gun.beams === false ? 0 : 1 }; };
function fitJob(id) {
  const Bx = () => box(id), N = () => NODE.get(id);
  const j = { name: 'Fit it out', steps: FITS, at: 0, next: null, spot() { const b = Bx(), n = N(); n.root.updateMatrixWorld(true); const x = LEN[b.len] / 2 - 1.3, P = X => n.root.localToWorld(v3(X, FT, 0)); return { p: P(-x), t: P(x).setY(b.lvl * H + 1.1) }; }, bar() { return this.over ? 1 : this.frac || 0; }, sync() { if (!Bx()) return false; this.set(); if (!Bx().fit && !this.over) return false; },
    set() {
      const b = Bx(), n = N(), q = b.fit; this.aimed = -1; this.foam = null; if (!q) { this.at = 7; this.over = 'Every wall is lined, wired and warm.'; this.auto = null; this.pins = []; return; } this.at = q.s; this.hint = FITHINT[q.s]; if (q.s === 3) { this.foam = n.foam; return; }
      n.root.updateMatrixWorld(true); const r = n.root, qn = r.quaternion; this.pins = fitPins(b, q.s); this.pins.forEach((p, i) => { p.p = r.localToWorld(p.l.clone()); p.n = p.nl.clone().applyQuaternion(qn); p.ghost = () => fitGhost(b, q.s, this.pins, i); });
    },
    auto() { this.cool = 0; },
    step() { const b = Bx(), q = b.fit; this.busy = 0; Snd.loop('foam', false); if (q.s === 2) b.wire = wirePlan(b); if (q.s === 4) for (const f of ['F', 'B', 'L', 'R', 'T']) b.lin[f] = { m: q.m, ...(q.c ? q.c[0] === '#' ? { c: q.c } : { r: q.c } : {}) }; if (q.s === 5) b.lin.U = { m: q.fm, ...(q.fc ? { c: q.fc } : {}) }; q.s++; if (q.s > 6) { fitEnd(b); Snd.fanfare(); } else Snd.good(); dirty(); hold.on = false; commit(); buildShell(b); applyView(); gatherLamps(); this.set(); say(['', 'Warm underfoot', 'All framed up', 'Wired', 'Not a gap left', 'Boarded', 'Floor’s down', 'Finished'][this.at]); hud(); },
    tick(dt, R, on) {
      const b = Bx(), n = N(); if (!b || !n) return; if (this.over) { marks.count = 0; setGhost(null); holdTool('nail', null, dt); return; } const s = b.fit.s;
      if (s === 3) {
        marks.count = 0; setGhost(null); let best = null; for (const q of this.foam.parts) { const h = planeHit(R, faceW(b, q.f), -.08); if (h && h.k > 0 && h.u > 0 && h.v > 0 && h.u < q.F.w && h.v < q.F.h && (!best || h.t < best.t)) best = { ...h, q }; }
        const go = on && best && best.t < 4.4; holdTool('foam', best ? camera.position.clone().lerp(best.p, best.t < 1.4 ? .6 : .5) : null, dt); Snd.loop('foam', !!(go || this.busy)); let add = 0;
        if (this.busy) { this.sweep = (this.sweep || 0) + dt * 5; for (const q of this.foam.parts) add += this.foam.spray(q, this.sweep, q.F.h / 2, 2.2); if (this.sweep > LEN[b.len] + 1) { this.foam.cov.fill(2); this.sweep = 0; } }
        else if (go) { add = this.foam.spray(best.q, best.u, best.v, .34); const d = v3().subVectors(best.p, tip).normalize(); for (let i = 0; i < 4; i++) mist.put(tip.clone(), d.clone().multiplyScalar(6).add(jit(1.1)), .16, FOAM, 0, 1); mist.put(best.p, jit(.7), .5, FOAM, 1, 2); }
        if (add) dirty(); this.foam.tick(dt); this.frac = this.foam.share(); if (!on && !this.busy && this.stale) { b.fit.k[3] = this.foam.mask(); this.stale = 0; } if (add) this.stale = 1;
        if (this.frac > .965) { this.foam.cov.fill(2); this.wait = (this.wait || 0) + dt; hold.on = false; if (this.wait > 1.1) { this.wait = 0; b.fit.k[3] = ''; this.step(); } } return;
      }
      const o = this.o ||= {}; Object.assign(o, { pins: this.pins, root: n.shell, tool: [,'nail', 'drill', , 'nail', 'nail', 'nail'][s] || 'caulk', snd: s === 2 ? 'screw' : s === 0 ? 'drop' : 'nail', gap: s === 0 || s === 5 ? .16 : .085, tol: .17, get: () => (b.fit.k[s] || '').padEnd(this.pins.length, '0'), set: i => { b.fit.k[s] = setBit(b.fit.k[s], i, this.pins.length); n.shell.remove(n.fitG[s]); n.fitG[s].traverse(m => m.geometry?.dispose()); n.shell.add(n.fitG[s] = fitLayer(b, s, b.fit.k[s], this.pins)); }, ready: s === 0 ? (i, m) => !this.pins[i].lay || !this.pins.some((p, k) => !p.lay && m[k] !== '1') : s === 4 ? (i, m) => { const u = this.pins[i].row.under; return !u || u.pins.some(k => m[k] === '1'); } : s === 5 ? (i, m) => !i || m[i - 1] === '1' : null });
      if (pinWork(this, o, dt, R, on)) this.step();
    },
    release() { const b = Bx(); if (b?.fit?.s === 3 && this.foam) { b.fit.k[3] = this.foam.mask(); this.stale = 0; } Snd.loop('foam', false); } };
  j.set(); return j;
}
/* the see-through preview of the piece you are aiming at */
function fitGhost(b, s, pins, i) { const q = pins[i]; if (s === 0 || s === 5 || s === 4) { const m = pins.map((_, k) => k === i ? '1' : '0').join(''); if (s === 4 && q.row.pins.some(k => (b.fit.k[4] || '')[k] === '1')) return new THREE.Group(); return fitLayer(b, s, m, pins); } const bd = new B(); q.draw(bd); return meshes(bd.geos(), roleHex, false); }
