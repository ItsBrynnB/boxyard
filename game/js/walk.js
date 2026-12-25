/* Boxyard walkthrough: first person, with walls, furniture, stairs, decks and doors that open as you reach them. */
const keys = new Set(), me = { p: v3(0, 0, 6), yaw: 0, pitch: 0, vy: 0, bob: 0, y: 0, lift: 0 }, EYE = 1.62, R0 = .2;
const loc = (N, x, z) => { const a = -N.root.rotation.y, dx = x - N.root.position.x, dz = z - N.root.position.z; return [dx * Math.cos(a) + dz * Math.sin(a), -dx * Math.sin(a) + dz * Math.cos(a)]; };
let solids = [], stands = [];
function walkPrep() {   // flatten furniture into boxes the walker can bump into or stand on
  solids = []; stands = []; scene.updateMatrixWorld(true);
  INODE.forEach(({ g, d }) => { const p = g.getWorldPosition(v3()), a = new THREE.Euler().setFromQuaternion(g.getWorldQuaternion(new THREE.Quaternion()), 'YXZ').y, base = { x: p.x, z: p.z, y: p.y, c: Math.cos(a), s: Math.sin(a) }; if (d.deck || d.ramp) stands.push({ ...base, w: d.size[0] / 2, d: d.size[2] / 2, deck: d.deck, ramp: d.ramp, land: d.land || 0 }); if (d.on !== 'floor' || d.col === 0) return; (d.col || [[0, 0, d.size[0], d.size[2]]]).forEach(([x, z, w, q]) => solids.push({ ...base, x: p.x + x * base.c + z * base.s, z: p.z - x * base.s + z * base.c, w: w / 2, d: q / 2, h: d.size[1] })); });
  (S.decks || []).forEach(d => { if (d.per && d.s > 2) deckPins(d, 3).forEach((q, i) => { if (q.k === 0 && (d.s > 3 || d.k[3]?.[i] === '1')) solids.push({ x: q.p.x, z: q.p.z, y: 0, c: 1, s: 0, w: .05, d: .05, h: 2.5 }); }); });
}
const inHole = (hs, u, v) => hs.some(h => u > h.u && u < h.u + h.w && v > h.v && v < h.v + h.h);
function floorAt(x, z, y) {
  let best = 0, metal = 0; const t = (h, m) => { if (h <= y + .5 && h > best) { best = h; metal = m; } };
  NODE.forEach(N => { const [lx, lz] = loc(N, x, z), L = LEN[N.b.len], y0 = N.b.lvl * H; if (Math.abs(lx) > L / 2 || Math.abs(lz) > W / 2) return; if (!inHole(N.faces.U.hs, lx + L / 2, lz + W / 2)) t(y0 + FT, 1); if (!inHole(N.faces.T.hs, lx + L / 2, W / 2 - lz)) t(y0 + H, 1); });
  stands.forEach(s => { const dx = x - s.x, dz = z - s.z, a = dx * s.c - dz * s.s, b = dx * s.s + dz * s.c; if (Math.abs(a) < s.w && Math.abs(b) < s.d) t(s.y + (s.deck || clamp((s.d - b) / (2 * s.d - s.land), 0, 1) * s.ramp), s.ramp ? 1 : 0); });
  if (deckAt(x, z)) t(FT, 0); me.metal = metal; return best;
}
function shove(p, y) {
  NODE.forEach(N => { const y0 = N.b.lvl * H; if (y + 1.5 < y0 || y + .3 > y0 + H - .1) return; for (const f of WALLS) { const Q = N.faces[f], [u, , d] = uvOf(Q.F, v3(p.x, 0, p.z)); if (d > R0 || d < -IN - R0 || u < -R0 || u > Q.F.w + R0) continue; solid(Q.F.w, Q.hs, 0, h => h.v < FT + .1 && h.h > 1.7 && (!h.o.ins || !h.o.ok || INSERTS.find(i => i.id === h.o.ins).go)).forEach(([a, b]) => { const cu = clamp(u, a, b), cd = clamp(d, -IN - .01, 0), du = u - cu, dd = d - cd, l = Math.hypot(du, dd); if (l >= R0) return; if (l > 1e-4) { p.addScaledVector(Q.F.u, du / l * (R0 - l)); p.addScaledVector(Q.F.n, dd / l * (R0 - l)); } else p.addScaledVector(Q.F.n, d > -IN / 2 ? R0 - d : -IN - R0 - d); }); } });
  solids.forEach(s => { if (y + 1.5 < s.y || y + .32 > s.y + s.h) return; const dx = p.x - s.x, dz = p.z - s.z, a = dx * s.c - dz * s.s, b = dx * s.s + dz * s.c, ca = clamp(a, -s.w, s.w), cb = clamp(b, -s.d, s.d); let da = a - ca, db = b - cb, l = Math.hypot(da, db); if (l >= R0) return; if (l < 1e-4) { const ga = s.w - Math.abs(a), gb = s.d - Math.abs(b); if (ga < gb) { da = Math.sign(a) || 1; db = 0; l = -ga; } else { da = 0; db = Math.sign(b) || 1; l = -gb; } const m = R0 - l; p.x += (da * s.c + db * s.s) * m; p.z += (-da * s.s + db * s.c) * m; return; } const m = (R0 - l) / l; p.x += (da * s.c + db * s.s) * m; p.z += (-da * s.s + db * s.c) * m; });
}
/* one frame of walking. rise: height of the lift under your feet, when you are on the job */
function walkStep(dt, rise) {
  const k = (...a) => a.some(q => keys.has(q)), f = (k('w', 'arrowup') ? 1 : 0) - (k('s', 'arrowdown') ? 1 : 0), s = (k('d') ? 1 : 0) - (k('a') ? 1 : 0); me.yaw += ((k('arrowleft', rise === undefined ? 'q' : '-') ? 1 : 0) - (k('arrowright', rise === undefined ? 'e' : '-') ? 1 : 0)) * 1.9 * dt;
  const sp = (k('shift') ? 4.4 : 2.3) * dt, l = Math.hypot(f, s) || 1, sn = Math.sin(me.yaw), cs = Math.cos(me.yaw), dx = (-sn * f + cs * s) / l * sp, dz = (-cs * f - sn * s) / l * sp, n = Math.ceil(Math.hypot(dx, dz) / .08) || 1;
  for (let i = 0; i < n; i++) { me.p.x += dx / n; me.p.z += dz / n; shove(me.p, me.p.y); shove(me.p, me.p.y); }
  const R = Math.hypot(me.p.x, me.p.z); if (R > 40) { me.p.x *= 40 / R; me.p.z *= 40 / R; }
  const g = Math.max(floorAt(me.p.x, me.p.z, me.p.y), rise || 0); if (me.p.y > g + .02) { me.vy += 12 * dt; me.p.y = Math.max(g, me.p.y - me.vy * dt); if (me.p.y === g) me.vy = 0; } else { me.p.y = g; me.vy = 0; } me.y += (me.p.y - me.y) * Math.min(1, dt * 14);
  if (f || s) { const o = me.bob; me.bob += dt * (k('shift') ? 11 : 7.5); if (Math.floor(o / Math.PI) !== Math.floor(me.bob / Math.PI)) Snd.step(me.metal); }
  camera.position.set(me.p.x, me.y + EYE + (CALM ? 0 : Math.sin(me.bob * 2) * .012), me.p.z); camera.rotation.set(me.pitch, me.yaw, 0, 'YXZ');
  DOORS.moving = 0; DOORS.forEach(d => { if (!d.ls.length) return; const F = faceW(box(d.b.id), d.f), c = onFace(F, d.o.u + d.o.w / 2, d.o.v + 1), near = Math.hypot(c.x - me.p.x, c.z - me.p.z) < (fp ? .95 : 1.9) + d.o.w * .15 && Math.abs(c.y - 1 - me.p.y) < 1.5, t = near ? 1 : 0; if (d.t === t) return; DOORS.moving = 1; if (d.t === 0) Snd.thunk(); d.t = clamp(d.t + Math.sign(t - d.t) * dt * 1.9, 0, 1); const e = d.t * d.t * (3 - 2 * d.t); d.ls.forEach(({ g, l }) => setLeaf(g, l, e)); });
}
T.walk = {
  enter() {
    setCut(false); sel = null; view.plan = false; walkPrep(); controls.enabled = false; camera.fov = 70; camera.updateProjectionMatrix(); this.from = camera.position.clone(); flying = null;
    const go = S.openings.filter(o => o.ok && INSERTS.find(i => i.id === o.ins)?.go && o.f !== 'T' && !touching(box(o.b), o.f, o).length && !box(o.b).lvl).sort((a, b) => b.w - a.w)[0];
    if (go) { const F = faceW(box(go.b), go.f), c = onFace(F, go.u + go.w / 2, 0, 4.6).addScaledVector(F.u, .9); me.p.copy(c); const t = onFace(F, go.u + go.w / 2, 0, 0); me.yaw = Math.atan2(c.x - t.x, c.z - t.z); }
    else if (S.boxes[0]) { me.p.set(S.boxes[0].x, FT, S.boxes[0].z); me.yaw = S.boxes[0].rot * Math.PI / 2 - Math.PI / 2; tell('There’s no way in yet, so you’re starting inside.'); }
    me.pitch = 0; me.vy = 0; me.p.y = me.y = floorAt(me.p.x, me.p.z, 1); document.body.classList.add('walking'); resize();
  },
  leave() { document.body.classList.remove('walking'); document.exitPointerLock?.(); keys.clear(); camera.fov = 42; camera.updateProjectionMatrix(); controls.enabled = true; DOORS.forEach(d => { d.t = 0; d.ls.forEach(({ g, l }) => setLeaf(g, l, 0)); }); hero(.01); setTimeout(resize); },
  down(e) { this.drag = 1; if (e.pointerType === 'mouse' && !this.nolock && !document.pointerLockElement) try { const p = canvas.requestPointerLock(); p?.catch?.(() => this.nolock = 1); } catch { this.nolock = 1; } return true; },
  up() { this.drag = 0; },
  look(e) { if (document.pointerLockElement !== canvas && !this.drag) return; const s = document.pointerLockElement ? .0022 : .005; me.yaw -= e.movementX * s; me.pitch = clamp(me.pitch - e.movementY * s, -1.35, 1.35); },
  tick(dt) { walkStep(dt); camera.updateMatrixWorld(); },
};
/* pictures */
function shoot(w, h, setup, n = 3, lens = 0) { const a = { p: camera.position.clone(), q: camera.quaternion.clone(), as: camera.aspect, f: camera.fov, s: renderer.getSize(new THREE.Vector2()), pr: renderer.getPixelRatio() }, hid = [marker, sheet, beads, bead, marks, limb, lift, ...Object.values(HAND), ...[...CUTS.values()].map(c => c.g)].map(m => [m, m.visible]); hid.forEach(([m]) => m.visible = false); if (placing?.g) placing.g.visible = false; renderer.setPixelRatio(1); renderer.setSize(w, h, false); camera.aspect = w / h; setup && setup(); camera.updateProjectionMatrix(); applyView(); tickLamps(mode === 'walk' || fp ? camera.position : controls.target); dome.position.copy(camera.position); aimSun(mode === 'walk' || fp ? camera.position : controls.target); GFX.still(w, h, n, lens); const c = cv(w, h, x => x.drawImage(canvas, 0, 0)); hid.forEach(([m, v]) => m.visible = v); camera.position.copy(a.p); camera.quaternion.copy(a.q); camera.aspect = a.as; camera.fov = a.f; camera.updateProjectionMatrix(); renderer.setPixelRatio(a.pr); renderer.setSize(a.s.x, a.s.y, false); applyView(); return c; }
const heroShot = (w, h, n) => { const c0 = view.cut; view.cut = false; const c = shoot(w, h, () => { const b = bounds(), c = b.getCenter(v3()), r = b.getSize(v3()).length() / 2; camera.fov = 36; camera.position.copy(c).addScaledVector(v3(.62, .34, .9).normalize(), (r + .5) * 3.15); camera.lookAt(c.x, c.y * .8, c.z); }, n); view.cut = c0; applyView(); return c; };
