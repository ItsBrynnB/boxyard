/* Boxyard outside: decks with an optional pergola, timber cladding and window casings.
   deck  { id, x0,z0,x1,z1, s: step, k: [masks], c: stain hex, per: 0|1, pu: pergola centre along the deck }  world metres, top flush with the container floor
   b.clad[face] = { u0,u1, s, k, c }   o.trim = 1 once an opening has its casing. */
const DECKS = ['Frame it', 'Lay the boards', 'Oil the timber', 'Raise the pergola'], CLADS = ['Fix the battens', 'Hang the boards'];
const RAW = '#d8b283', OIL = '#7d4a2b', TREATED = '#b8a676', out = { what: 'deck' }, DNODE = new Map(), CLD = .05;
const deck = id => (S.decks || []).find(d => d.id === id);
const deckAt = (x, z) => (S.decks || []).find(d => d.s > 1 && x > d.x0 && x < d.x1 && z > d.z0 && z < d.z1);
const groundAt = (x, z) => deckAt(x, z) ? FT : 0;
/* u runs along the boards (the long side), v across them */
function dgeo(d) { const w = d.x1 - d.x0, q = d.z1 - d.z0, X = w >= q; return { X, U: X ? w : q, V: X ? q : w, at: (u, v, y = 0) => X ? v3(d.x0 + u, y, d.z0 + v) : v3(d.x0 + v, y, d.z0 + u) }; }
function dbox(bd, g, u0, u1, v0, v1, y0, y1, role, fin = 'wood') { const a = g.at(u0, v0), c = g.at(u1, v1), lo = a.clone().min(c), hi = a.max(c); bd.box(hi.x - lo.x, y1 - y0, hi.z - lo.z, (lo.x + hi.x) / 2, y0, (lo.z + hi.z) / 2, role, fin); }
function perArea(d, g) { const w = Math.min(g.U, 3.3), c = clamp(d.pu ?? g.U / 2, w / 2, g.U - w / 2); return [c - w / 2, c + w / 2]; }
function deckPins(d, s) {
  const g = dgeo(d), up = v3(0, 1, 0), out = [], add = (u, v, y, draw, x = {}) => out.push({ p: g.at(u, v, y), n: y < 1 ? up : null, draw, ...x });
  if (s === 0) spread(Math.max(3, Math.round(g.U / .5) + 1), .025, g.U - .025).forEach(u => add(u, g.V / 2, .15, bd => dbox(bd, g, u - .022, u + .022, 0, g.V, 0, .115, TREATED), { tol: .3 }));
  if (s === 1) { const nb = Math.round(g.V / .145), us = spread(Math.max(2, Math.round(g.U / 1.7) + 1), .12, g.U - .12); us.forEach((u, c) => { for (let r = 0; r < nb; r++) add(u, g.V * (r + .5) / nb, .165, null, { r, tol: .1 }); }); }
  if (s === 3) { const [a, c] = perArea(d, g), top = 2.68; for (const u of [a + .06, c - .06]) for (const v of [.08, g.V - .08]) add(u, v, 1.25, bd => dbox(bd, g, u - .05, u + .05, v - .05, v + .05, FT, top - .16, 'dk'), { k: 0, tol: .2 }); for (const v of [.08, g.V - .08]) add((a + c) / 2, v, top - .08, bd => dbox(bd, g, a - .12, c + .12, v - .024, v + .024, top - .17, top, 'dk'), { k: 1, tol: .26 }); spread(Math.round((c - a) / .42) + 1, a, c).forEach(u => add(u, g.V / 2, top - .06, bd => dbox(bd, g, u - .022, u + .022, -.0, g.V + .12, top - .13, top + .002, 'dk'), { k: 2, tol: .24 })); }
  return out;
}
const deckReady = (d, pins) => d.s === 3 ? (i, m) => !pins.some((p, k) => p.k < pins[i].k && m[k] !== '1') : null;
/* boards are one mesh with a colour at every 20 cm, so oil goes on where the brush goes */
function deckTop(d, on, oil) {
  const g = dgeo(d), nb = Math.round(g.V / .145), nu = Math.max(2, Math.round(g.U / .2)), pos = [], uv = [], col = [], ix = [], raw = new THREE.Color(RAW), wet = new THREE.Color(d.c || OIL), cell = []; seed = 31;
  for (let r = 0; r < nb; r++) { const v0 = g.V * r / nb + .003, v1 = g.V * (r + 1) / nb - .003, off = rr(0, 4), sh = rr(.9, 1.08); for (const [a, y0, b2, y1] of [[v0, FT, v1, FT], [v0, FT - .028, v0, FT], [v1, FT, v1, FT - .028]]) { const at = pos.length / 3; for (let i = 0; i <= nu; i++) { const u = g.U * i / nu; for (const [v, y] of [[a, y0], [b2, y1]]) { const p = g.at(u, v, y); pos.push(p.x, p.y, p.z); uv.push(u * .55 + off, v * 2 + off); const c = r * (nu + 1) + i, k = oil === true || oil?.[c] === '1'; cell.push(c, sh); const q = (k ? wet : raw); col.push(q.r * sh, q.g * sh, q.b * sh); } } if (on === true || on[r]) for (let i = 0; i < nu; i++) { const k = at + i * 2; g.X ? ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) : ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } } }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); q.setIndex(ix); q.computeVertexNormals(); deckMat.map ||= tex('wood'); const m = new THREE.Mesh(q, deckMat); m.receiveShadow = true; m.castShadow = true; m.userData = { g, nb, nu, cell, raw, wet, cells: nb * (nu + 1) }; return m;
}
const deckMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, side: 2 });
function oilCell(m, c) { const C = m.geometry.attributes.color, { cell, wet } = m.userData; for (let i = 0; i < C.count; i++) if (cell[i * 2] === c) { const sh = cell[i * 2 + 1]; C.setXYZ(i, wet.r * sh, wet.g * sh, wet.b * sh); } C.needsUpdate = true; }
function buildDeck(d) {
  const old = DNODE.get(d.id); if (old) { old.g.parent?.remove(old.g); old.g.traverse(m => m.geometry?.dispose()); } const G = new THREE.Group(), g = dgeo(d), N = { g: G, d }, bd = new B(), col = r => r === 'dk' ? d.c || OIL : roleHex(r);
  const p0 = deckPins(d, 0), k = i => d.k[i] || '', pin = (s, i) => d.s > s || k(s)[i] === '1'; if (d.s === 0) for (const v of [.022, g.V - .022]) dbox(bd, g, 0, g.U, v - .022, v + .022, 0, .115, TREATED); if (d.s < 2) p0.forEach((q, i) => pin(0, i) && q.draw(bd));
  if (d.s >= 1) { const p1 = deckPins(d, 1), rows = d.s > 1 ? true : []; if (d.s === 1) p1.forEach((q, i) => { if (k(1)[i] === '1') { rows[q.r] = 1; const p = q.p; bd.box(.009, .003, .009, p.x, FT, p.z, '#4a3a2c'); } }); N.top = deckTop(d, rows, d.s > 2 ? true : d.s === 2 ? k(2) : ''); G.add(N.top); if (d.s >= 2) for (const [a, b2, c, e] of [[-.03, 0, -.03, g.V + .03], [g.U, g.U + .03, -.03, g.V + .03], [0, g.U, -.03, 0], [0, g.U, g.V, g.V + .03]]) dbox(bd, g, a, b2, c, e, -.01, FT - .002, d.s > 2 ? 'dk' : RAW); }
  if (d.per && d.s >= 3) deckPins(d, 3).forEach((q, i) => pin(3, i) && q.draw(bd)); if (bd.p.length) G.add(meshes(bd.geos(), col)); scene.add(G); DNODE.set(d.id, N); return N;
}
function buildDecks() { for (const [id, N] of DNODE) if (!deck(id)) { N.g.parent?.remove(N.g); DNODE.delete(id); } (S.decks || []).forEach(buildDeck); }
const deckEnd = d => d.per ? 4 : 3;
const deckFinish = d => { d.s = d.per ? 4 : 3; d.k = ['', '', '', '']; raiseItems(d); };
const raiseItems = d => S.items.forEach(i => { if (!i.b && i.y < FT && i.x > d.x0 && i.x < d.x1 && i.z > d.z0 && i.z < d.z1) { i.y = FT; } });
/* keep a deck clear of containers and other decks, giving up as little of it as possible */
function fitDeck(r) {
  const obs = [...S.boxes.filter(b => !b.lvl).map(foot), ...(S.decks || [])]; for (let k = 0; k < 4; k++) for (const o of obs) { if (Math.min(r.x1, o.x1) - Math.max(r.x0, o.x0) < .02 || Math.min(r.z1, o.z1) - Math.max(r.z0, o.z0) < .02) continue; const c = [{ ...r, x1: o.x0 }, { ...r, x0: o.x1 }, { ...r, z1: o.z0 }, { ...r, z0: o.z1 }].map(q => [Math.max(0, q.x1 - q.x0) * Math.max(0, q.z1 - q.z0), q]).sort((a, b) => b[0] - a[0])[0]; r = c[1]; }
  return r.x1 - r.x0 > .9 && r.z1 - r.z0 > .9 ? r : null;
}
function wallDeck(h) { const F = h.F, a = onFace(F, 0, 0, 0), c = onFace(F, F.w, 0, 2.4); return fitDeck({ x0: Math.min(a.x, c.x), x1: Math.max(a.x, c.x), z0: Math.min(a.z, c.z), z1: Math.max(a.z, c.z) }); }
/* put the pergola over the doorway, if the deck has one */
function doorU(d) { const g = dgeo(d); let u = null; S.openings.forEach(o => { if (!o.cut || o.f === 'T' || o.v > FT + .1 || box(o.b).lvl) return; const p = onFace(faceW(box(o.b), o.f), o.u + o.w / 2, 0, .4); if (p.x > d.x0 && p.x < d.x1 && p.z > d.z0 && p.z < d.z1) u ??= g.X ? p.x - d.x0 : p.z - d.z0; }); return u ?? g.U / 2; }

function deckJob(id) {
  const D = () => deck(id);
  const j = { name: 'Build the deck', steps: DECKS, at: 0, next: null, sync() { if (!D()) return false; buildDecks(); this.set(); }, bar() { return this.over ? 1 : this.frac || 0; },
    spot() { const d = D(), g = dgeo(d), c = g.at(g.U / 2, g.V / 2); let far = null; for (const [u, v] of [[.2, g.V / 2], [g.U - .2, g.V / 2], [g.U / 2, g.V + .7], [g.U / 2, -.7]]) { const p = g.at(u, v), clear = Math.min(...S.boxes.filter(b => !b.lvl).map(b => { const f = foot(b); return Math.hypot(Math.max(f.x0 - p.x, 0, p.x - f.x1), Math.max(f.z0 - p.z, 0, p.z - f.z1)); }), 1.2); if (!far || clear > far.c + .05) far = { p, c: clear }; } const t = c.clone().lerp(far.p, .35); return { p: far.p, t: t.setY(d.s === 3 ? 1.4 : .1) }; },
    set() { const d = D(); this.steps = d.per ? DECKS : DECKS.slice(0, 3); this.aimed = -1; this.oil = null; if (d.s >= deckEnd(d)) { this.at = 9; this.over = d.per ? 'Deck down, pergola up.' : 'That’s a deck.'; this.auto = null; return; } this.at = d.s; this.hint = ['Hold over a yellow mark to screw a joist down.', 'Hold and sweep across the boards. Every screw you cross goes in.', 'Hold and brush the oil along the grain.', 'Posts first, then the beams, then the rafters.'][d.s]; this.pins = d.s === 2 ? [] : deckPins(d, d.s); this.pins.forEach((p, i) => p.ghost = p.draw && (() => { const bd = new B(); p.draw(bd); return meshes(bd.geos(), roleHex2nd, false); })); },
    auto() { this.cool = 0; }, step() { const d = D(); this.busy = 0; hold.on = false; Snd.loop('brush', false); d.k[d.s] = ''; d.s++; if (d.s === 2) raiseItems(d); if (d.s === 2 || d.s >= deckEnd(d)) S.items.forEach(buildItem); dirty(); commit(); buildDeck(d); d.s >= deckEnd(d) ? Snd.fanfare() : Snd.good(); walkPrep(); this.set(); say(['', 'Solid as a rock', 'Decked', 'Lovely colour', 'Up she goes'][d.s] || 'Done'); hud(); },
    tick(dt, R, on) {
      const d = D(); if (!d) return; if (this.over) { marks.count = 0; setGhost(null); holdTool('drill', null, dt); return; }
      if (d.s === 2) {
        marks.count = 0; setGhost(null); const m = (DNODE.get(id).top ? DNODE.get(id) : buildDeck(d)).top, { g, nb, nu, cells } = m.userData; this.oil ||= (d.k[2] || '').padEnd(cells, '0').split(''); const t = (FT - R.origin.y) / R.direction.y, p = t > 0 && t < 3.6 ? R.at(t, v3()) : null, q = p && (g.X ? [p.x - d.x0, p.z - d.z0] : [p.z - d.z0, p.x - d.x0]), ok = q && q[0] > -.2 && q[1] > -.2 && q[0] < g.U + .2 && q[1] < g.V + .2; holdTool('brush', ok ? (on ? p.clone().setY(FT + .02) : p.clone().setY(FT + .14)) : null, dt); let n = 0;
        const dab = (u, v, r) => { for (let b = 0; b < nb; b++) { const vv = g.V * (b + .5) / nb; if (Math.abs(vv - v) > r) continue; for (let i = 0; i <= nu; i++) if (Math.hypot(g.U * i / nu - u, vv - v) < r) { const c = b * (nu + 1) + i; if (this.oil[c] !== '1') { this.oil[c] = '1'; oilCell(m, c); n++; } } } };
        if (this.busy) { this.sweep = (this.sweep || 0) + dt * 4; for (let v = 0; v <= g.V; v += .25) dab(this.sweep, v, .3); if (this.sweep > g.U + .3) { this.sweep = 0; this.oil.fill('1'); } } else if (on && ok) dab(q[0], q[1], .24); Snd.loop('brush', !!(on && ok || this.busy)); if (n) dirty(); this.frac = this.oil.filter(c => c === '1').length / cells; if (this.frac > .985) { d.c ||= OIL; this.step(); } return;
      }
      const o = this.o ||= {}; Object.assign(o, { pins: this.pins, tool: 'drill', snd: 'screw', gap: d.s === 1 ? .045 : .16, get: () => (d.k[d.s] || '').padEnd(this.pins.length, '0'), set: i => { d.k[d.s] = setBit(d.k[d.s], i, this.pins.length); buildDeck(d); }, ready: deckReady(d, this.pins), dust: '#d8c39a' }); if (pinWork(this, o, dt, R, on)) this.step();
    },
    release() { const d = D(); if (d?.s === 2 && this.oil) d.k[2] = this.oil.join(''); Snd.loop('brush', false); } };
  j.set(); return j;
}
const roleHex2nd = r => r === 'dk' ? OIL : roleHex(r);

/* ---------- cladding ---------- */
const cladRows = Math.round((TOPV + .02 - .15) / .145);
function cladPins(b, f, q, s) {
  const F = face(b, f), hs = holes(b, f), res = [], w = q.u1 - q.u0, add = (u, v, d, x) => res.push({ l: onFace(F, u, v, d), nl: F.n.clone(), ...x });
  if (s === 0) spread(Math.max(2, Math.round(w / .5) + 1), q.u0 + .03, q.u1 - .03).forEach(u => { const iv = vsegs(hs, u, .15, TOPV + .02, .04), g = longest(iv); if (g) add(u, clamp(1.3, g[0] + .05, g[1] - .05), .045, { draw: bd => iv.forEach(([p, r]) => fbox(bd, F, u - .024, u + .024, p, r, -.046, .03, PINE, 'wood')) }); });
  else { const us = spread(Math.max(2, Math.round(w / 1) + 1), q.u0 + .06, q.u1 - .06), rh = (TOPV + .02 - .15) / cladRows; let under = null; for (let r = 0; r < cladRows; r++) { const v0 = .15 + rh * r, v = v0 + rh / 2, iv = solid(F.w, hs, v).map(([a, c]) => [Math.max(a, q.u0), Math.min(c, q.u1)]).filter(([a, c]) => c - a > .03), row = { r, under, pins: [], draw: bd => iv.forEach(([a, c]) => fbox(bd, F, a, c, v0, v0 + rh - .005, .03, CLD, 'cl', 'wood')) }; let uu = us.filter(u => iv.some(([a, c]) => u > a + .02 && u < c - .02)); if (!uu.length && iv.length) { const g = longest(iv); uu = [(g[0] + g[1]) / 2]; } uu.forEach(u => { row.pins.push(res.length); add(u, v, CLD + .012, { row, tol: .1 }); }); if (row.pins.length) under = row; } }
  return res;
}
function cladGroup(b, f, q) {
  const g = new THREE.Group(), F = face(b, f), bd = new B(), col = r => r === 'cl' ? q.c || roleHex('wood') : roleHex(r), k = s => q.s > s ? true : q.k[s] || ''; if (q.s < 2) cladPins(b, f, q, 0).forEach((p, i) => (k(0) === true || k(0)[i] === '1') && p.draw(bd));
  if (q.s >= 1) { const pins = cladPins(b, f, q, 1), seen = new Set(); pins.forEach((p, i) => { if (k(1) !== true && k(1)[i] !== '1' || seen.has(p.row)) return; seen.add(p.row); p.row.draw(bd); }); }
  if (q.s > 1) { const v1 = TOPV + .035; for (const [a, c] of [[q.u0 - .025, q.u0 + .02], [q.u1 - .02, q.u1 + .025]]) solidV(holes(b, f), a, c, .14, v1).forEach(([p, r]) => fbox(bd, F, a, c, p, r, -.02, CLD + .008, 'cl', 'wood')); fbox(bd, F, q.u0 - .025, q.u1 + .025, v1, v1 + .02, -.02, CLD + .035, 'trim', 'metal'); holes(b, f).forEach(h => casing(bd, F, h, CLD, 'cl', q)); }
  g.add(meshes(bd.geos(), col)); return g;
}
const solidV = (hs, a, c, v0, v1) => vsegs(hs, (a + c) / 2, v0, v1, .02);
const inClad = (b, f, u) => { const q = b.clad?.[f]; return q && q.s > 1 && u > q.u0 && u < q.u1; };
function casePieces(F, h) { const t = .075, fl = h.v <= FT + .02, a = Math.max(h.u - t, .01), z = Math.min(h.u + h.w + t, F.w - .01), top = Math.min(h.v + h.h + t, H - .02), bt = fl ? .15 : h.v - t, m = clamp(1.4, h.v + .1, h.v + h.h - .1), r = [[(a + h.u) / 2, m, a, h.u, bt, top], [(z + h.u + h.w) / 2, m, h.u + h.w, z, bt, top], [h.u + h.w / 2, (top + h.v + h.h) / 2, h.u, h.u + h.w, h.v + h.h, top]]; if (!fl) r.push([h.u + h.w / 2, (bt + h.v) / 2, h.u, h.u + h.w, bt, h.v]); return r; }
const casing = (bd, F, h, base, role) => casePieces(F, h).forEach(p => fbox(bd, F, p[2], p[3], p[4], p[5], base ? -.02 : -.045, base + .03, role, 'wood'));
/* called by buildShell */
function drawOut(b, N) {
  for (const f in b.clad || {}) { if (contacts(b, f).some(c => c.u < b.clad[f].u1 && c.u + c.w > b.clad[f].u0)) continue; const g = cladGroup(b, f, b.clad[f]); N.faces[f].clad = g; N.faces[f].full.add(g); }
  S.openings.forEach(o => { if (o.b !== b.id || !o.trim || !o.cut || o.f === 'T' || inClad(b, o.f, o.u + o.w / 2)) return; const bd = new B(), F = face(b, o.f); casing(bd, F, o, 0, 'cs'); N.faces[o.f].full.add(meshes(bd.geos(), () => o.tc || roleHex('wood'))); });
}
/* lift lanterns and signs onto the new face of the wall */
function bringOut(b, f, d) { const F = face(b, f), q = b.clad[f]; S.items.forEach(i => { if (i.b !== b.id || i.w !== f) return; const [u, , n] = uvOf(F, v3(i.x, i.y, i.z)); if (n < -.02 || u < q.u0 || u > q.u1) return; const p = v3(i.x, i.y, i.z).addScaledVector(F.n, d); i.x = p.x; i.z = p.z; buildItem(i); }); }
function cladJob(id, f) {
  const Bx = () => box(id), Q = () => Bx()?.clad?.[f];
  const j = { name: 'Clad the wall', steps: CLADS, at: 0, next: null, bar() { return this.over ? 1 : this.frac || 0; }, sync() { if (!Q()) return false; this.set(); }, spot() { const q = Q(); return standAt(Bx(), f, q.u0 + Math.min(.9, (q.u1 - q.u0) / 2), 1.2, 1, 1.6); },
    set() { const b = Bx(), q = Q(), n = NODE.get(id); this.aimed = -1; if (q.s > 1) { this.at = 9; this.over = 'Clad, capped and trimmed.'; this.auto = null; return; } this.at = q.s; this.hint = ['Hold on a yellow mark to fix each upright to the steel.', 'Start at the bottom and sweep upwards. Each board locks onto the last.'][q.s]; n.root.updateMatrixWorld(true); this.pins = cladPins(b, f, q, q.s); this.pins.forEach(p => { p.p = n.root.localToWorld(p.l.clone()); p.n = p.nl.clone().applyQuaternion(n.root.quaternion); p.ghost = () => { const bd = new B(); (p.draw || p.row.draw)(bd); return meshes(bd.geos(), () => '#ffffff', false); }; }); },
    auto() { this.cool = 0; }, draw() { const b = Bx(), F = NODE.get(id).faces[f]; F.clad?.traverse(m => m.geometry?.dispose()); F.full.remove(F.clad); F.full.add(F.clad = cladGroup(b, f, Q())); },
    step() { const q = Q(); this.busy = 0; hold.on = false; q.k[q.s] = ''; q.s++; if (q.s > 1) { bringOut(Bx(), f, CLD); Snd.fanfare(); } else Snd.good(); dirty(); commit(); this.draw(); this.set(); say(q.s > 1 ? 'Looks like a home' : 'Battens on'); hud(); },
    tick(dt, R, on) { const q = Q(); if (!q) return; if (this.over) { marks.count = 0; setGhost(null); holdTool('nail', null, dt); return; } const o = this.o ||= {}; Object.assign(o, { pins: this.pins, root: NODE.get(id).shell, tool: q.s ? 'nail' : 'drill', snd: q.s ? 'nail' : 'screw', gap: .05, get: () => (q.k[q.s] || '').padEnd(this.pins.length, '0'), set: i => { q.k[q.s] = setBit(q.k[q.s], i, this.pins.length); this.draw(); }, ready: q.s ? (i, m) => { const u = this.pins[i].row.under; return !u || u.pins.some(k => m[k] === '1'); } : null }); if (pinWork(this, o, dt, R, on)) this.step(); } };
  j.set(); return j;
}

/* ---------- casings round the openings ---------- */
const bareOpenings = () => S.openings.filter(o => o.cut && o.ok && !o.trim && o.f !== 'T' && sealable(o) && !(box(o.b).clad?.[o.f] && o.u + o.w / 2 > box(o.b).clad[o.f].u0 && o.u + o.w / 2 < box(o.b).clad[o.f].u1));
function trimJob(id) {
  const O = () => opening(id), nx = () => bareOpenings().find(o => o.id !== id);
  const j = { name: 'Case the ' + holeName(O()).toLowerCase(), steps: ['Nail up the casing'], at: 0, mask: '', next: nx() ? () => nx() && trimJob(nx().id) : null, nextName: 'Next opening', hint: 'Hold on each yellow mark to nail a piece of the surround.', bar() { return this.over ? 1 : this.frac || 0; }, sync() { if (!O() || O().trim) return false; }, spot: () => cutSpot(O(), 1), auto() { this.cool = 0; },
    set() { const o = O(), F = faceW(box(o.b), o.f), L = face(box(o.b), o.f); this.pins = casePieces(F, o).map(p => ({ p: onFace(F, p[0], p[1], .06), n: F.n, tol: .16, draw: bd => fbox(bd, L, p[2], p[3], p[4], p[5], -.045, .03, 'wood', 'wood'), ghost: () => { const bd = new B(); fbox(bd, L, p[2], p[3], p[4], p[5], -.045, .03, 'wood', 'wood'); return meshes(bd.geos(), roleHex, false); } })); },
    paintUp() { this.g?.parent?.remove(this.g); const bd = new B(); this.pins.forEach((p, i) => this.mask[i] === '1' && p.draw(bd)); this.g = meshes(bd.geos(), roleHex); NODE.get(O().b).shell.add(this.g); }, close() { this.g?.parent?.remove(this.g); },
    tick(dt, R, on) { if (this.over) { marks.count = 0; setGhost(null); holdTool('nail', null, dt); return; } const o = this.o ||= {}; Object.assign(o, { pins: this.pins, root: NODE.get(O().b).shell, tool: 'nail', snd: 'nail', gap: .16, get: () => this.mask.padEnd(this.pins.length, '0'), set: i => { this.mask = setBit(this.mask, i, this.pins.length); this.paintUp(); } }); if (pinWork(this, o, dt, R, on)) { this.busy = 0; hold.on = false; O().trim = 1; dirty(); commit(); rebuildBoxes(); applyView(); this.g = null; this.over = 'Cased in.'; this.auto = null; Snd.good(); hud(); } } };
  j.set(); return j;
}

/* ---------- planning it from above ---------- */
T.out = {
  enter() { setCut(false); hero(); },
  flat(r, ok) { sheet.visible = true; sheet.material.color.set(ok ? '#ffe36b' : '#ff4a2c'); sheet.position.set((r.x0 + r.x1) / 2, FT + .03, (r.z0 + r.z1) / 2); sheet.quaternion.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)); sheet.scale.set(r.x1 - r.x0, r.z1 - r.z0, 1); want = [[v3((r.x0 + r.x1) / 2, .4, r.z1 + .2), mm(r.x1 - r.x0)], [v3(r.x1 + .2, .4, (r.z0 + r.z1) / 2), mm(r.z1 - r.z0)]]; },
  ground(R) { const t = -R.origin.y / R.direction.y, p = t > 0 && R.at(t, v3()); return p && Math.hypot(p.x, p.z) < 26 ? p : null; },
  clad(h) { if (!h || h.f === 'T' || h.b.clad?.[h.f] || contacts(h.b, h.f).length) return null; const w = h.F.w, o = holes(h.b, h.f).find(q => q.v <= FT + .05 && h.u > q.u - .5 && h.u < q.u + q.w + .5); return o ? { u0: Math.max(.1, o.u - .42), u1: Math.min(w - .1, o.u + o.w + .42) } : { u0: .1, u1: w - .1 }; },
  down(e, R) { const h = pickWall(R, false); if (out.what === 'deck' && !h) { const p = this.ground(R); if (!p) return false; this.a = p; this.r = null; return true; } if (out.what === 'clad' && h && this.clad(h)) { this.c = { h, u: h.u }; return true; } return false; },
  move(e, R) {
    sheet.visible = false; want = []; const h = pickWall(R, false); canvas.style.cursor = h || out.what === 'deck' ? 'crosshair' : '';
    if (this.a) { const p = this.ground(R); if (!p) return; const s = v => Math.round(v * 10) / 10, a = this.a; let r = { x0: s(Math.min(a.x, p.x)), x1: s(Math.max(a.x, p.x)), z0: s(Math.min(a.z, p.z)), z1: s(Math.max(a.z, p.z)) }; S.boxes.filter(b => !b.lvl).forEach(b => { const f = foot(b); for (const k of ['x0', 'x1']) for (const q of ['x0', 'x1']) if (Math.abs(r[k] - f[q]) < .3) r[k] = f[q]; for (const k of ['z0', 'z1']) for (const q of ['z0', 'z1']) if (Math.abs(r[k] - f[q]) < .3) r[k] = f[q]; }); r.x1 = Math.min(r.x1, r.x0 + 12.2); r.z1 = Math.min(r.z1, r.z0 + 12.2); const ok = r.x1 - r.x0 > .9 && r.z1 - r.z0 > .9 && fitDeck(r); this.r = ok || null; this.flat(ok || r, ok); return; }
    if (this.c) { if (!h || h.b !== this.c.h.b || h.f !== this.c.h.f) return; this.c.go ||= Math.abs(h.u - this.c.u) > .3; if (this.c.go) this.c.r = { u0: clamp(Math.min(h.u, this.c.u), .1, h.F.w - .7), u1: clamp(Math.max(h.u, this.c.u), .7, h.F.w - .1) }; const r = this.c.go ? this.c.r : this.clad(h); showSheet(h.b, h.f, { u: r.u0, v: .15, w: r.u1 - r.u0, h: H - .25 }, 1, r.u1 - r.u0 > .55); return; }
    if (!h) return; if (out.what === 'deck' && !h.b.lvl && h.f !== 'T') { const r = wallDeck(h); if (r) this.flat(r, 1); } if (out.what === 'clad') { const r = this.clad(h); if (r) showSheet(h.b, h.f, { u: r.u0, v: .15, w: r.u1 - r.u0, h: H - .25 }, 1, 1); }
  },
  newDeck(r) { edit(() => { const d = { id: uid(), ...r, s: 0, k: ['', '', '', ''], c: null, per: 0 }; d.pu = doorU(d); (S.decks ||= []).push(d); sel = d.id; buildDeck(d); }); Snd.thunk(); tell('Set out. Pick up the drill when you’re ready.', ['Build it by hand', 'deckhand:' + sel]); },
  newClad(b, f, r) { if (r.u1 - r.u0 < .55) return; edit(() => { (b.clad ||= {})[f] = { u0: +r.u0.toFixed(2), u1: +r.u1.toFixed(2), s: 0, k: ['', ''] }; }); rebuildBoxes(); done(); Snd.thunk(); tell('Marked out for cladding.', ['Build it by hand', `cladhand:${b.id}|${f}`]); },
  up() { sheet.visible = false; if (this.a) { const r = this.r; this.a = null; if (r) this.newDeck(r); } if (this.c) { const c = this.c; this.c = null; this.newClad(c.h.b, c.h.f, c.r || this.clad(c.h)); } },
  click(e, R) { const h = pickWall(R, false); if (!h) return; if (out.what === 'deck' && !h.b.lvl && h.f !== 'T') { const r = wallDeck(h); r ? this.newDeck(r) : tell('There’s no room for a deck there.'); } },
  leave() { this.a = this.c = null; sheet.visible = false; canvas.style.cursor = ''; },
};
