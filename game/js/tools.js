/* Boxyard tools: what the pointer does in each stage. Each tool may have down (return true to grab), move, up, click, tick, leave. */
let mode = 'site', sel = null;                    // sel: id of the selected container, opening or furnishing
const T = {}, hold = { on: false, x: 0, y: 0 };
const opening = id => S.openings.find(o => o.id === id);
const sparks = new Dust(900, .055, THREE.AdditiveBlending, 1), mist = new Dust(500, .2, THREE.NormalBlending, .28); scene.add(sparks.m, mist.m);
const flash = new THREE.PointLight('#bfe0ff', 0, 7, 1.5); scene.add(flash);
/* the hand tools */
const HAND = {}; {
  const mk = f => { const b = new B(); f(b); const g = meshes(b.geos(), roleHex2, false); g.visible = false; scene.add(g); return g; }; const roleHex2 = r => r;
  HAND.grind = mk(b => { b.cyl(.115, .115, .006, 0, 0, 0, '#6b6257', 'metal', { rot: [0, 0, 1.571], seg: 32 }); b.cyl(.03, .03, .012, 0, 0, 0, ST, 'chrome', { rot: [0, 0, 1.571] }); b.box(.05, .13, .2, .03, .0, .05, '#2a2c2e', 'metal', { r: .02 }); b.box(.075, .075, .1, .055, -.037, .02, '#3a3d40', 'metal', { r: .02 }); b.cyl(.036, .042, .26, .06, -.13, .2, '#ffcf1f', 'satin', { rot: [1.571, 0, 0] }); b.cyl(.03, .026, .12, .06, -.06, .38, '#2a2c2e', 'satin', { rot: [1.571, 0, 0] }); b.cyl(.016, .018, .14, .15, -.07, .04, '#2a2c2e', 'matte', { rot: [0, 0, 1.571] }); });
  HAND.weld = mk(b => { b.cyl(.012, .016, .1, 0, -.05, .06, '#b87333', 'chrome', { rot: [1.571, 0, 0] }); b.cyl(.017, .022, .16, 0, .0, .17, '#2a2c2e', 'satin', { rot: [.9, 0, 0] }); b.box(.045, .06, .2, 0, .07, .28, '#c9421f', 'satin', { r: .015, rot: [-.5, 0, 0] }); });
  HAND.spray = mk(b => { b.cyl(.012, .02, .05, 0, -.025, .16, ST, 'chrome', { rot: [1.571, 0, 0] }); b.box(.045, .06, .17, 0, -.03, .26, ST, 'chrome', { r: .015 }); b.box(.04, .16, .05, 0, -.17, .33, ST, 'chrome', { r: .015, rot: [-.2, 0, 0] }); b.cyl(.06, .045, .12, 0, .04, .25, '#e9e9e4', 'satin'); b.cyl(.062, .062, .012, 0, .16, .25, '#2a2c2e', 'satin'); });
}

/* ---------- 1 site ---------- */
T.site = {
  down(e, R) { const h = ray.intersectObjects([...NODE.values()].map(n => n.shell), true).find(q => shown(q.object)); if (!h) { if (sel) { sel = null; draw(); } return false; } const N = [...NODE.values()].find(n => { let m = h.object; while (m && m !== n.shell) m = m.parent; return m; }); sel = N.b.id; this.d = { b: N.b, y: h.point.y, dx: N.b.x - h.point.x, dz: N.b.z - h.point.z, was: JSON.stringify(S), moved: 0 }; draw(); return true; },
  move(e, R) { const d = this.d; if (!d) return; const t = (d.y - R.origin.y) / R.direction.y; if (t < 0 || t > 90) return; const p = R.at(t, v3()), x = Math.round((p.x + d.dx) * 10) / 10, z = Math.round((p.z + d.dz) * 10) / 10; if (!d.moved && Math.hypot(x - d.b.x, z - d.b.z) < .15) return; d.moved = 1; const l = d.b.lvl; d.b.x = clamp(x, -16, 16); d.b.z = clamp(z, -14, 14); settle(d.b); if (d.b.lvl !== l) Snd.tick(); const N = NODE.get(d.b.id); N.root.position.set(d.b.x, d.b.lvl * H, d.b.z); },
  up() { const d = this.d; this.d = null; if (d?.moved) { undoPush(d.was); gravity(); rebuildBoxes(); Snd.clang(); done(); } },
  tick() { const b = box(sel); want = []; if (!b) return; const f = foot(b), y = b.lvl * H + H + .25; want.push([v3((f.x0 + f.x1) / 2, y, f.z1), mm(f.x1 - f.x0)], [v3(f.x1, y, (f.z0 + f.z1) / 2), mm(f.z1 - f.z0)]); },
};

/* ---------- 2 cut ---------- */
const CUTS = new Map(); let stencil = 'door';
const peri = o => 2 * (o.w + o.h);
const periPt = (o, p) => { const P = peri(o); p = ((p % P) + P) % P; return p < o.w ? [o.u + p, o.v] : p < o.w + o.h ? [o.u + o.w, o.v + p - o.w] : p < 2 * o.w + o.h ? [o.u + o.w - (p - o.w - o.h), o.v + o.h] : [o.u, o.v + o.h - (p - 2 * o.w - o.h)]; };
const nearPeri = (o, u, v) => { let best = [9, 0]; const t = (d, p) => { if (d < best[0]) best = [d, p]; }, cu = clamp(u, o.u, o.u + o.w), cv2 = clamp(v, o.v, o.v + o.h); t(Math.hypot(u - cu, v - o.v), cu - o.u); t(Math.hypot(u - o.u - o.w, v - cv2), o.w + cv2 - o.v); t(Math.hypot(u - cu, v - o.v - o.h), o.w + o.h + o.u + o.w - cu); t(Math.hypot(u - o.u, v - cv2), 2 * o.w + o.h + o.v + o.h - cv2); return best; };
const chalkMat = new THREE.MeshBasicMaterial({ toneMapped: false });
function chalk(o) {
  let c = CUTS.get(o.id); if (c) return c; const P = peri(o), n = Math.ceil(P / .045); c = { n, seg: new Uint8Array(n), hot: new Float32Array(n), disc: null, side: 1, g: new THREE.Group() };
  const F = faceW(box(o.b), o.f), g = new THREE.PlaneGeometry(1, 1); c.m = [.012, -IN - .012].map(d => { const m = new THREE.InstancedMesh(g, chalkMat, n), M = new THREE.Matrix4(); for (let i = 0; i < n; i++) { const [u, v] = periPt(o, (i + .5) * P / n), [a] = periPt(o, (i + .4) * P / n), hz = Math.abs(a - u) > .0001; const s = d > 0 ? 1 : -1; M.makeBasis(F.u.clone().multiplyScalar(s * (hz ? P / n * .72 : .02)), F.v.clone().multiplyScalar(hz ? .02 : P / n * .72), F.n.clone().multiplyScalar(s)).setPosition(onFace(F, u, v, d)); m.setMatrixAt(i, M); m.setColorAt(i, new THREE.Color('#ffffff')); } m.frustumCulled = false; c.g.add(m); return m; });
  scene.add(c.g); CUTS.set(o.id, c); return c;
}
function dropChalk(id) { const c = CUTS.get(id); if (c) { scene.remove(c.g); c.g.traverse(m => m.geometry?.dispose()); CUTS.delete(id); } }
function syncChalk() { for (const id of CUTS.keys()) { const o = opening(id); if (!o || o.cut) dropChalk(id); } S.openings.forEach(o => { if (!o.cut) chalk(o); }); CUTS.forEach(c => c.g.visible = mode === 'cut'); }
const fitsWall = (b, f, r, skip) => r.w > .3 && r.h > .3 && !holes(b, f).concat(S.openings.filter(o => !o.cut && o.b === b.id && o.f === f)).some(h => h.id !== skip && r.u < h.u + h.w + .08 && r.u + r.w > h.u - .08 && r.v < h.v + h.h + .08 && r.v + r.h > h.v - .08);
const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .3, side: 2, depthTest: false })); sheet.visible = false; sheet.renderOrder = 9; scene.add(sheet);
function showSheet(b, f, r, side, ok) { const F = faceW(b, f); sheet.visible = true; sheet.material.color.set(ok ? '#ffe36b' : '#ff4a2c'); place(sheet, F, r.u + r.w / 2, r.v + r.h / 2, side > 0 ? .05 : -IN - .05); sheet.scale.set(r.w, r.h, 1); const q = side > 0 ? .08 : -.15, mu = r.u + r.w / 2, mv = r.v + r.h / 2; want = [[onFace(F, mu, mv, q), `${r.w.toFixed(2)} × ${r.h.toFixed(2)} m`], [onFace(F, r.u / 2, mv, q), mm(r.u)], [onFace(F, (r.u + r.w + F.w) / 2, mv, q), mm(F.w - r.u - r.w)]]; if (f !== 'T' && r.v > FT + .05) want.push([onFace(F, mu, r.v / 2, q), mm(r.v - FT)]); }
T.cut = {
  rect(h) { const s = STENCILS.find(q => q.id === stencil), roof = h.f === 'T'; if (!s || !!s.roof !== roof) return null; const F = h.F, g = v => Math.round(v * 20) / 20; let v = s.floor ? FT : h.v - s.h / 2; if (s.sill !== undefined && Math.abs(v - s.sill - FT) < .22) v = s.sill + FT; let u = h.u - s.w / 2; if (Math.abs(h.u - F.w / 2) < .12) u = F.w / 2 - s.w / 2; else u = g(u); const c = clampHole(h.b, h.f, { u: 0, v: 0, w: F.w, h: F.h }), w = Math.min(s.w, c.w), hh = Math.min(s.h, c.h); return { u: clamp(u, c.u, c.u + c.w - w), v: clamp(s.floor ? v : roof ? g(v) : v, c.v, c.v + c.h - hh), w, h: hh }; },
  near(h) { if (!h) return null; let best = null; S.openings.forEach(o => { if (o.cut || o.b !== h.b.id || o.f !== h.f) return; const [d] = nearPeri(o, h.u, h.v), i = h.u > o.u && h.u < o.u + o.w && h.v > o.v && h.v < o.v + o.h; if ((d < .22 || i) && (!best || d < best.d)) best = { o, d }; }); return best; },
  down(e, R) { const h = pickWall(R, view.cut); if (!this.near(h) && h && stencil === 'own') { this.free = { h, u: h.u, v: h.v }; return true; } return false; },
  move(e, R) {
    const h = pickWall(R, view.cut); sheet.visible = false; want = [];
    if (this.free) { if (!h || h.f !== this.free.h.f || h.b !== this.free.h.b) return; const a = this.free, g = v => Math.round(v * 20) / 20, r = clampHole(h.b, h.f, { u: g(Math.min(a.u, h.u)), v: g(Math.min(a.v, h.v)), w: g(Math.abs(h.u - a.u)), h: g(Math.abs(h.v - a.v)) }); if (r.v < FT + .12 && h.f !== 'T') { r.h += r.v - FT; r.v = FT; } a.r = r; showSheet(h.b, h.f, r, h.side, fitsWall(h.b, h.f, r)); return; }
    if (this.near(h)) { canvas.style.cursor = 'pointer'; this.hover = null; return; } canvas.style.cursor = ''; this.hover = null; if (!h || stencil === 'own') return; const r = this.rect(h); if (!r) return; const ok = fitsWall(h.b, h.f, r); this.hover = ok && { h, r }; showSheet(h.b, h.f, r, h.side, ok);
  },
  mark(b, f, r, side = 1, go = true) { edit(() => { const o = { id: uid(), b: b.id, f, u: +r.u.toFixed(3), v: +r.v.toFixed(3), w: +r.w.toFixed(3), h: +r.h.toFixed(3), cut: 0, ins: null, wd: [], ok: 0 }; S.openings.push(o); sel = o.id; }); const o = opening(sel); chalk(o).side = side; sheet.visible = false; Snd.tick(); if (go) lookAtHole(o, side); tell('Marked. Mark another, or pick up the grinder.', ['Cut it by hand', 'cuthand:' + o.id]); },
  up() { if (this.free) { const a = this.free; this.free = null; sheet.visible = false; if (a.r && fitsWall(a.h.b, a.h.f, a.r)) this.mark(a.h.b, a.h.f, a.r, a.h.side); } },
  click(e, R) { const h = pickWall(R, view.cut), n = this.near(h); if (n) return goFP(cutJob(n.o.id, h.side)); if (this.hover) { const { h, r } = this.hover; this.hover = null; this.mark(h.b, h.f, r, h.side); } },
  tick() { CUTS.forEach((c, id) => tintChalk(c, id)); },
  leave() { this.free = this.hover = null; sheet.visible = false; canvas.style.cursor = ''; },
};
let falling = [];
function dropPanel(o, side) {
  const b = box(o.b), F = faceW(b, o.f), g = new THREE.Group(), pv = new THREE.Group(), base = onFace(F, o.u + o.w / 2, o.v); const m = new THREE.Mesh(outerSkin(b, o.f, { only: o }), skinMat(b, o.f).clone()); m.material.side = 2; m.material.transparent = true; m.castShadow = true; m.applyMatrix4(boxM(b)); m.position.sub(base); g.add(m); g.position.copy(base); pv.add(g); scene.add(pv);
  const ax = F.u.clone().multiplyScalar(-side); falling.push({ g, ax, n: F.n.clone().multiplyScalar(side), t: 0, vy: 0, y1: o.f === 'T' ? b.lvl * H + FT + .05 : (side > 0 ? 0 : b.lvl * H + FT) + .04, roof: o.f === 'T', m: m.material, hit: 0, pv });
}
function tickFalling(dt) { falling = falling.filter(f => { f.t += dt; if (f.roof) { f.vy += 9 * dt; f.g.position.y = Math.max(f.y1, f.g.position.y - f.vy * dt); if (f.g.position.y === f.y1 && !f.hit) { f.hit = 1; Snd.clang(); } } else { const k = Math.min(1, f.t / .85); f.g.quaternion.setFromAxisAngle(f.ax, -k * k * 1.571); f.g.position.addScaledVector(f.n, dt * .35 * (1 - k)); if (k > .35) { f.vy += 9 * dt; f.g.position.y = Math.max(f.y1, f.g.position.y - f.vy * dt); } if (k === 1 && !f.hit) { f.hit = 1; Snd.clang(); for (let i = 0; i < 26; i++) mist.put(f.g.position.clone().addScaledVector(f.n, Math.random() * 1.6).add(jit(.8)).setY(f.y1 + .05), jit(1.4).setY(.4), .7, '#cfc6b8', 0, 2); } } if (f.t > 2.2) f.m.opacity = Math.max(0, 1 - (f.t - 2.2) / .8); if (f.t < 3) return true; scrap(f); return false; }); }
function scrap(f) { scene.remove(f.pv); f.pv.traverse(m => m.geometry?.dispose()); }

/* ---------- 3 weld ---------- */
const weldPts = o => { const a = .03, x0 = o.u + a, x1 = o.u + o.w - a, y0 = o.v + a, y1 = o.v + o.h - a, p = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; if (o.h > 1.5) p.splice(2, 0, [x1, (y0 + y1) / 2]), p.push([x0, (y0 + y1) / 2]); if (o.w > 1.5) p.splice(1, 0, [(x0 + x1) / 2, y0]), p.push([(x0 + x1) / 2, y1]); return p; };
const beads = new THREE.Group(); scene.add(beads); const sideOf = o => touching(box(o.b), o.f, o).length ? -1 : 1;
function drawBeads() { beads.clear(); const o = mode === 'weld' && opening(sel); if (!o || !o.cut || !o.ins || o.ok) return; const F = faceW(box(o.b), o.f), s = sideOf(o); weldPts(o).forEach(([u, v], i) => { const q = o.wd[i], m = new THREE.Mesh(new THREE.SphereGeometry(q ? .038 : .045, 12, 8), q ? mat('#8c8f93', 'chrome') : new THREE.MeshBasicMaterial({ color: '#ffcf1f', toneMapped: false })); m.position.copy(onFace(F, u, v, s > 0 ? .035 : -IN - .035)); m.userData.i = i; if (q) m.scale.set(1.5, .8, .6); beads.add(m); }); }
T.weld = {
  enter() { if (!opening(sel)?.cut) sel = (S.openings.find(o => o.cut && !o.ok) || S.openings.find(o => o.cut))?.id || null; if (sel) { const o = opening(sel), s = sideOf(o); setCut(s < 0); if (s < 0) view.lvl = box(o.b).lvl; lookAtHole(o, s); } },
  click(e, R) { const h = [pickWall(R, view.cut), pickWall(R, true), pickWall(R, false)].filter(Boolean).map(q => ({ q, o: S.openings.find(o => { if (!o.cut) return false; const F = faceW(box(o.b), o.f), k = R.direction.dot(F.n), t = F.o.clone().sub(R.origin).dot(F.n) / k; if (t < 0) return false; const [u, v] = uvOf(F, R.at(t, v3())); return u > o.u && u < o.u + o.w && v > o.v && v < o.v + o.h && t < q.t + 3; }) })).find(q => q.o); if (h) { if (sel === h.o.id && h.o.ins && (!h.o.ok || !h.o.seal && sealable(h.o))) return goFP(weldJob(sel)); sel = h.o.id; draw(); drawBeads(); lookAtHole(h.o, sideOf(h.o)); } },
  tick() { beads.children.forEach((m, i) => { if (m.material.isMeshBasicMaterial) m.scale.setScalar(1 + Math.sin(performance.now() / 180 + i) * .18); }); },
  leave() { beads.clear(); },
};
const weldWord = o => { const a = o.wd.reduce((x, y) => x + y, 0) / (o.wd.length || 1); return a > 2.7 ? 'Stack of dimes' : a > 1.8 ? 'Solid' : 'Rough but strong'; };

/* ---------- 4 paint ---------- */
const gun = { coat: 'p', hex: null, r: .32, m: 'ship', fm: 'boards', what: 'wall', c: null };
T.paint = {
  enter() { setCut(false); hero(); },
  move(e, R) { canvas.style.cursor = pickWall(R, false) ? 'pointer' : ''; },
  click(e, R) { const h = pickWall(R, false); if (h) goFP(paintJob(h)); },
  /* once a side is nearly covered, fill in the specks nobody would go back for */
  tidy(set) { let msg = null; set.forEach(q => { const [id, f] = q.split('|'), b = box(id), c = coverage(b, f), k = gun.coat; if (c[k] > .86 && c[k] < 1) { b.paint[f].push({ k, c: k === 'p' ? PRIMER : b.paint[f][b.paint[f].length - 1].c, rest: 1 }); paintFace(b, f); msg = k === 'p' ? 'That side’s primed' : 'That side’s painted'; } else if (k === 'c' && c.p < .5) msg = 'Paint won’t hold on bare rust. Prime it first'; }); return msg; },
  all(k) { edit(() => S.boxes.forEach(b => OUT.forEach(f => (b.paint[f] ||= []).push({ k, c: k === 'p' ? PRIMER : gun.hex || roleHex('ext'), rest: 1 })))); rebuildBoxes(); applyView(); done(); Snd.good(); if (!fp) tell(k === 'p' ? 'Primer’s on everywhere. Pick a colour next.' : 'Every bare patch is painted.'); if (k === 'p') { gun.coat = 'c'; draw(); } },
  strip() { edit(() => S.boxes.forEach(b => b.paint = {})); rebuildBoxes(); done(); },
  leave() { canvas.style.cursor = ''; },
};
/* ---------- 5 inside ---------- */
T.line = {
  enter() { setCut(true); hero(); if (!box(sel)) sel = S.boxes[0]?.id || null; },
  click(e, R) { let h = pickWall(R, true); const fl = floorHit(R); if (gun.what === 'floor') h = fl && { b: fl.b, f: 'U' }; if (!h) return; sel = h.b.id; if (h.b.fit) return draw(); edit(() => line(h.b, h.f)); rebuildBoxes(); done(); Snd.thunk(); },
  leave() { },
};
function line(b, f) { b.lin[f] = f === 'U' ? { m: gun.fm, ...(gun.c ? { c: gun.c } : {}) } : { m: gun.m, ...(gun.c ? gun.c[0] === '#' ? { c: gun.c } : { r: gun.c } : {}) }; }
const lineAll = () => { edit(() => S.boxes.filter(b => !b.fit).forEach(b => (gun.what === 'floor' ? ['U'] : ['F', 'B', 'L', 'R', 'T']).forEach(f => line(b, f)))); rebuildBoxes(); done(); Snd.thunk(); };
function floorHit(R) { return S.boxes.filter(b => b.lvl <= view.lvl).sort((a, b) => b.lvl - a.lvl).map(b => { const y = b.lvl * H + FT, t = (y - R.origin.y) / R.direction.y; if (t < 0) return null; const p = R.at(t, v3()), f = foot(b); return p.x > f.x0 && p.x < f.x1 && p.z > f.z0 && p.z < f.z1 ? { b, p } : null; }).find(Boolean); }

/* ---------- 5 furnish ---------- */
const ring4 = { B: 0, F: 180, L: 90, R: 270 }; let placing = null; const marker = new THREE.BoxHelper(new THREE.Object3D(), '#ffcf1f'); marker.material.depthTest = false; marker.material.toneMapped = false; marker.visible = false; scene.add(marker);
function spot(t, R, st, skip) {   // where would this furnishing go?
  const d = ITEMS[t], cut = view.cut, r5 = v => Math.round(v * 20) / 20; let r = st.r || 0;
  if (d.on === 'wall') { const h = pickWall(R, cut, false); if (!h) return null; const at = (d.at ?? 1.2) + FT; let v = h.v - d.size[1] / 2; if (Math.abs(v - at) < .3) v = at; v = clamp(v, FT, H - .12 - Math.min(d.size[1], 2.4)); const m = d.size[0] / 2 + .08, u = h.F.w > 2 * m ? clamp(r5(h.u), m, h.F.w - m) : h.F.w / 2; const p = onFace(face(h.b, h.f), u, v, cut ? -IN : inClad(h.b, h.f, u) ? CLD + .004 : .005); return { b: h.b.id, x: p.x, y: p.y, z: p.z, r: ring4[h.f] + (cut ? 0 : 180), w: h.f }; }
  if (d.on === 'top') { const h = pickTop(skip); if (h) { const it = INODE.get(h.object.userData.item).it, p = h.point.clone(); if (it.b) NODE.get(it.b).root.worldToLocal(p); return { b: it.b, x: p.x, y: p.y, z: p.z, r }; } }
  let hit = null; if (cut) { hit = floorHit(R); if (!hit) { const q = pickWall(R, true, false); if (q) hit = { b: q.b, p: q.p.clone().addScaledVector(q.F.n, -.02).setY(q.b.lvl * H + FT) }; } } else { hit = [...S.boxes].sort((a, b) => b.lvl - a.lvl).map(b => { const y = (b.lvl + 1) * H, q = (y - R.origin.y) / R.direction.y; if (q < 0) return null; const p = R.at(q, v3()), f = foot(b); return p.x > f.x0 && p.x < f.x1 && p.z > f.z0 && p.z < f.z1 && !S.boxes.some(o => { const g = foot(o); return o.lvl === b.lvl + 1 && p.x > g.x0 && p.x < g.x1 && p.z > g.z0 && p.z < g.z1; }) ? { b, p, roof: 1 } : null; }).find(Boolean); }
  if (!hit) { if (d.on === 'ceil') return null; const q = -R.origin.y / R.direction.y; if (q < 0) return null; const p = R.at(q, v3()); if (Math.hypot(p.x, p.z) > 26) return null; return { b: 0, x: r5(p.x), y: d.deck ? 0 : groundAt(p.x, p.z), z: r5(p.z), r }; }
  if (hit.roof && d.on === 'ceil') return null; const b = hit.b, N = NODE.get(b.id), p = N.root.worldToLocal(hit.p.clone()), L = LEN[b.len] / 2 - IN, Z = W / 2 - IN; let x = r5(p.x), z = r5(p.z); if (d.on === 'ceil') return { b: b.id, x, y: H - .105, z: Math.abs(z) < .15 ? 0 : z, r }; if (hit.roof) return { b: b.id, x, y: H, z, r };
  const open = (f, u) => holes(b, f).some(h => u > h.u && u < h.u + h.w && h.v < FT + .1);
  const D = d.size[2] / 2; if (!st.turned && !d.flat) { const c = [['B', z + Z], ['F', Z - z], ['L', x + L], ['R', L - x]].sort((a, q) => a[1] - q[1])[0]; if (c[1] < D + .3) r = ring4[c[0]]; }
  const a = r * Math.PI / 180, ex = Math.abs(Math.cos(a)) * d.size[0] / 2 + Math.abs(Math.sin(a)) * D, ez = Math.abs(Math.sin(a)) * d.size[0] / 2 + Math.abs(Math.cos(a)) * D, FL = LEN[b.len] / 2;
  const lim = (v, e, M, lo, hi) => e > M ? 0 : v < -M + e + (lo ? 0 : .12) && !lo ? -M + e : v > M - e - (hi ? 0 : .12) && !hi ? M - e : v;
  x = lim(x, ex, L, open('L', z + W / 2), open('R', W / 2 - z)); z = lim(z, ez, Z, open('B', FL - x), open('F', x + FL)); return { b: b.id, x, y: FT, z, r };
}
T.fit = {
  enter() { setCut(true); hero(); },
  down(e, R) { if (placing) return false; const h = pickItem(); if (!h) { if (sel) { sel = null; draw(); } return false; } const it = INODE.get(h.object.userData.item).it; sel = it.id; this.d = { it, x: e.clientX, y: e.clientY, was: JSON.stringify(S), st: { r: it.r, turned: ITEMS[it.t].on === 'floor' } }; draw(); return true; },
  move(e, R) { const d = this.d; if (d) { if (!d.go && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return; d.go = 1; const p = spot(d.it.t, R, d.st, d.it.id); if (p) { delete d.it.w; Object.assign(d.it, p); buildItem(d.it); } return; } if (placing) this.ghost(R); else canvas.style.cursor = pickItem() ? 'grab' : ''; },
  ghost(R) { const p = placing.p = spot(placing.t, R, placing); let g = placing.g; if (!g) { g = placing.g = meshes(itemGeo(placing.t).geo, roleHex, false); scene.add(g); } g.visible = !!p; if (!p) return; const w = v3(p.x, p.y, p.z); let ry = p.r * Math.PI / 180; if (p.b) { const N = NODE.get(p.b); N.root.localToWorld(w); ry += N.root.rotation.y; } g.position.copy(w); g.rotation.y = ry; },
  up() { const d = this.d; this.d = null; if (d?.go) { undoPush(d.was); Snd.thunk(); done(); } },
  click(e, R) { if (!placing) return; this.ghost(R); if (!placing.p) return tell(ITEMS[placing.t].on === 'ceil' ? 'That hangs from a ceiling, so point inside a container.' : 'Point at a wall for that one.'); const p = placing.p, t = placing.t; edit(() => { const it = { id: uid(), t, ...p }; S.items.push(it); sel = it.id; buildItem(it); }); Snd.thunk(); const n = INODE.get(sel).g; n.scale.setScalar(.86); pops.push({ g: n, t: 0 }); if (!e.shiftKey) stopPlacing(); done(); },
  tick() { const n = INODE.get(sel); marker.visible = !!n && !placing && shown(n.g); if (marker.visible) { marker.setFromObject(n.g); } want = []; if (placing?.p?.b && ITEMS[placing.t].on === 'floor') { const b = box(placing.p.b), N = NODE.get(b.id); const s = ITEMS[placing.t].size; want.push([placing.g.position.clone().setY(placing.g.position.y + s[1] + .2), `${s[0].toFixed(2)} × ${s[2].toFixed(2)} m`]); } },
  leave() { this.d = null; stopPlacing(); marker.visible = false; canvas.style.cursor = ''; },
};
let pops = []; const tickPops = dt => pops = pops.filter(p => { p.t += dt * 4; const k = Math.min(1, p.t); p.g.scale.setScalar(.86 + .14 * k + Math.sin(k * Math.PI) * .06); return k < 1; });
function stopPlacing() { if (placing?.g) scene.remove(placing.g); placing = null; }
function turn(dir = 1) { if (placing) { placing.r = ((placing.p?.r ?? placing.r ?? 0) + 90 * dir + 360) % 360; placing.turned = true; T.fit.ghost(ray.ray); return; } const it = S.items.find(i => i.id === sel); if (it && ITEMS[it.t].on !== 'wall') { edit(() => { it.r = (it.r + 45 * dir + 360) % 360; buildItem(it); }); Snd.tick(); return; } const b = box(sel); if (b) { edit(() => { b.rot = (b.rot + 1) % 4; settle(b); gravity(); }); rebuildBoxes(); done(); Snd.clang(); } }
