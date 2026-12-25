/* Boxyard first person: planning happens from above, work happens through your own eyes with the tool in your hand.
   A job is { name, steps:[...], at, hint, tick(dt, R, on), spot() } plus any of press, release, auto (do this step for me), next, sync, close, picks.
   Jobs keep ids, never objects, so undo can swap the whole build underneath them. */
let fp = null, fpCam = null, fpFrom = null, shake = 0, kick = 0, lastTool = null, arcOn = 0;
const REACH = 3.1, locked = () => document.pointerLockElement === canvas;
const tip = v3(), limb = new THREE.Group(); {
  const sl = new THREE.CylinderGeometry(.07, .036, 1, 16); sl.translate(0, .5, 0); const cu = new THREE.CylinderGeometry(.043, .04, .06, 14); cu.translate(0, .035, 0); const gl = new THREE.SphereGeometry(.056, 14, 10); gl.scale(1, 1.15, 1.25);
  limb.sleeve = new THREE.Mesh(sl, mat('#2f4a63', 'fabric')); limb.cuff = new THREE.Mesh(cu, mat('#e0a63a', 'fabric')); limb.glove = new THREE.Mesh(gl, mat('#d09a3c', 'matte')); limb.add(limb.sleeve, limb.cuff, limb.glove); limb.visible = false; scene.add(limb);
}
/* the scissor lift that carries you up to high walls and roofs */
const lift = new THREE.Group(); {
  const b = new B(); b.box(.9, .05, .9, 0, -.05, 0, '#ffcf1f', 'satin', { r: .01 }); b.box(.82, .012, .82, 0, -.004, 0, '#3a3d40', 'metal'); lift.add(lift.deck = meshes(b.geos(), r => r)); const s = new B(); for (const x of [-.36, .36]) for (const q of [-1, 1]) s.box(.04, 1.02, .05, x + q * .02, 0, 0, '#c9421f', 'metal', { rot: [q * .75, 0, 0] }); lift.legs = []; const gs = s.geos(); for (let i = 0; i < 8; i++) { const g = meshes(gs, r => r); lift.legs.push(g); lift.add(g); } lift.visible = false; scene.add(lift);
}
/* hand tools: the working tip is the origin, the grip is towards +z */
const mkHand = f => { const b = new B(); f(b); const g = meshes(b.geos(), r => r, false); g.visible = false; scene.add(g); return g; };
HAND.nail = mkHand(b => { b.box(.03, .05, .06, 0, -.025, .03, ST, 'metal'); b.box(.06, .085, .17, 0, -.04, .13, '#ffcf1f', 'satin', { r: .02 }); b.box(.066, .07, .05, 0, -.03, .2, '#2a2c2e', 'satin', { r: .015 }); b.box(.036, .15, .045, 0, -.17, .17, '#2a2c2e', 'satin', { r: .012, rot: [-.12, 0, 0] }); b.box(.07, .05, .1, 0, -.21, .17, '#1b1d1f', 'satin', { r: .012 }); b.box(.022, .13, .05, 0, -.155, .06, '#55595c', 'metal', { rot: [.3, 0, 0] }); });
HAND.drill = mkHand(b => { b.cyl(.004, .004, .07, 0, -.035, .035, ST, 'chrome', { rot: [1.571, 0, 0], seg: 6 }); b.cyl(.013, .022, .05, 0, -.025, .09, '#2a2c2e', 'metal', { rot: [1.571, 0, 0] }); b.cyl(.034, .036, .15, 0, -.075, .19, '#9ccc3c', 'satin', { rot: [1.571, 0, 0] }); b.box(.038, .14, .045, 0, -.15, .2, '#2a2c2e', 'satin', { r: .012, rot: [-.12, 0, 0] }); b.box(.075, .055, .11, 0, -.2, .2, '#1b1d1f', 'satin', { r: .012 }); });
HAND.caulk = mkHand(b => { b.cyl(.012, .004, .09, 0, -.045, .045, '#f4f4f0', 'satin', { rot: [1.571, 0, 0] }); b.cyl(.026, .026, .23, 0, -.115, .205, '#f4f4f0', 'satin', { rot: [1.571, 0, 0] }); b.cyl(.0264, .0264, .09, 0, -.045, .2, '#c23f1d', 'satin', { rot: [1.571, 0, 0] }); for (const i of [-1, 1]) b.box(.006, .008, .25, i * .029, -.004, .205, '#55595c', 'metal'); b.box(.066, .066, .008, 0, -.033, .325, '#55595c', 'metal'); b.cyl(.004, .004, .2, 0, -.1, .4, ST, 'chrome', { rot: [1.571, 0, 0] }); b.box(.026, .12, .035, 0, -.13, .36, '#ffcf1f', 'satin', { r: .01, rot: [-.15, 0, 0] }); b.box(.012, .1, .014, 0, -.11, .325, '#55595c', 'metal', { rot: [.2, 0, 0] }); });
HAND.foam = mkHand(b => { b.cyl(.016, .01, .09, 0, -.045, .045, '#2a2c2e', 'satin', { rot: [1.571, 0, 0] }); b.box(.06, .07, .14, 0, -.035, .15, '#c9421f', 'metal', { r: .015 }); b.box(.036, .14, .045, 0, -.16, .19, '#2a2c2e', 'satin', { r: .012, rot: [-.15, 0, 0] }); for (const i of [-1, 1]) b.cyl(.016, .016, .34, i * .03, -.17, .38, i > 0 ? '#c0392b' : '#2f6fb0', 'matte', { rot: [1.35, 0, 0] }); });
HAND.brush = mkHand(b => { b.box(.1, .022, .07, 0, -.011, .035, '#3b2a20', 'fabric', { r: .008 }); b.box(.104, .026, .045, 0, -.013, .09, ST, 'metal'); b.box(.085, .024, .06, 0, -.012, .135, '#c08a58', 'wood', { r: .01 }); b.cyl(.013, .017, .15, 0, -.075, .23, '#c08a58', 'wood', { rot: [1.571, 0, 0] }); });
HAND.finger = mkHand(b => { b.cyl(.0125, .011, .085, 0, -.0425, .045, '#3d4a52', 'matte', { rot: [1.571, 0, 0] }); b.sph(.0118, 0, 0, .006, '#3d4a52', 'matte', { seg: 10 }); b.box(.085, .034, .1, .022, -.028, .13, '#3d4a52', 'matte', { r: .016 }); for (const i of [0, 1, 2]) b.box(.018, .026, .05, .02 + i * .021, -.034, .09, '#36424a', 'matte', { r: .009 }); b.cyl(.011, .012, .06, -.028, -.05, .1, '#36424a', 'matte', { rot: [1.2, 0, .7] }); });
const GRIP = { grind: .34, weld: .3, spray: .31, nail: .17, drill: .2, caulk: .36, foam: .19, brush: .24, finger: .15 };
/* goal: where the tip should be (null = resting).  side: a direction the tool's flat side must face, for the grinder disc */
function holdTool(name, goal, dt, side) {
  const g = HAND[name], c = camera.position, q = camera.quaternion, fw = v3(0, 0, -1).applyQuaternion(q), rt = v3(1, 0, 0).applyQuaternion(q), up = v3(0, 1, 0).applyQuaternion(q);
  const to = c.clone().addScaledVector(fw, .6).addScaledVector(rt, .2).addScaledVector(up, -.17); if (goal) { const d = goal.distanceTo(c); to.copy(goal); if (d > 1.3) to.sub(c).multiplyScalar(1.3 / d).add(c); }
  if (lastTool !== name || tip.distanceTo(c) > 3.4) tip.copy(to); else tip.lerp(to, 1 - Math.exp(-dt * 26)); lastTool = name; kick *= Math.exp(-dt * 16);
  const hand = c.clone().addScaledVector(rt, .27).addScaledVector(up, -.3).addScaledVector(fw, .26), z = hand.sub(tip).normalize(), x = side ? side.clone().addScaledVector(z, -side.dot(z)).normalize() : up.clone().cross(z).normalize(); if (side && x.dot(rt) < 0) x.negate(); const y = z.clone().cross(x), at = tip.clone().addScaledVector(z, kick);
  g.matrix.makeBasis(x, y, z).setPosition(at); g.matrix.decompose(g.position, g.quaternion, g.scale); g.scale.setScalar(1.22); for (const k in HAND) HAND[k].visible = k === name; limb.visible = true;
  const grip = at.clone().addScaledVector(z, GRIP[name] * 1.22).addScaledVector(y, name === 'finger' || name === 'brush' || name === 'weld' || name === 'grind' ? -.01 : -.1), elbow = c.clone().addScaledVector(rt, .4).addScaledVector(up, -.66).addScaledVector(fw, .2), a = elbow.clone().sub(grip), l = a.length(); a.normalize();
  limb.glove.visible = name !== 'finger'; limb.glove.position.copy(grip); limb.glove.quaternion.copy(g.quaternion); limb.sleeve.position.copy(grip).addScaledVector(a, .07); limb.sleeve.scale.set(1, l, 1); limb.sleeve.quaternion.setFromUnitVectors(v3(0, 1, 0), a); limb.cuff.position.copy(grip).addScaledVector(a, .03); limb.cuff.quaternion.copy(limb.sleeve.quaternion);
}
const dropTool = () => { for (const k in HAND) HAND[k].visible = false; limb.visible = false; lastTool = null; };

/* ---------- pointing ---------- */
function planeHit(R, F, d = 0) { const k = R.direction.dot(F.n); if (Math.abs(k) < .015) return null; const t = F.o.clone().addScaledVector(F.n, d).sub(R.origin).dot(F.n) / k; if (t < .05) return null; const p = R.at(t, v3()), [u, v] = uvOf(F, p); return { u, v, t, p, k, F }; }
/* nearest pin to the crosshair: within reach, facing you and ready to be done */
function aimPin(R, pins, ok, tol = .16) { let b = null; pins.forEach((q, i) => { if (!ok(i)) return; const w = q.p.clone().sub(R.origin), t = w.dot(R.direction); if (t < .15 || t > REACH || q.n && R.direction.dot(q.n) > .1) return; const d = w.addScaledVector(R.direction, -t).length(); if (d < (q.tol || tol) + t * .015 && (!b || d < b.d)) b = { i, d, t, q }; }); return b; }
/* stand in front of a point on a wall. side 1 = outside, -1 = inside, roofs are worked from on top */
function standAt(b, f, u, v, side, away = 1.45) {
  const F = faceW(b, f), t = onFace(F, u, v, side > 0 ? 0 : -IN); let p, up = 0;
  if (f === 'T') { p = onFace(F, u, v); p.y = (b.lvl + 1) * H; } else { p = onFace(F, u, 0, side > 0 ? away : -IN - Math.min(away, 1.5)); p.y = b.lvl * H + (side > 0 ? 0 : FT); if (side > 0 && b.lvl) up = p.y; }
  return { p, t, up };
}
const inBox = p => [...NODE.values()].some(N => { const [x, z] = loc(N, p.x, p.z), y = p.y - N.b.lvl * H; return Math.abs(x) < LEN[N.b.len] / 2 && Math.abs(z) < W / 2 && y > -.1 && y < H - .3; });

/* ---------- in and out ---------- */
function goFP(job) {
  if (!job) return; const from = { p: camera.position.clone(), q: camera.quaternion.clone(), f: camera.fov }; if (fp) endJob(); else { fpCam = { p: camera.position.clone(), t: controls.target.clone() }; keys.clear(); }
  stopPlacing(); sheet.visible = false; want = []; flying = null; press = null; hold.on = false; fp = job; fpFrom = { ...from, t: 0 }; view.plan = false; controls.enabled = false; canvas.style.cursor = ''; document.body.classList.add('hands'); $('#toast').classList.remove('on'); applyView(); walkPrep();
  const s = job.spot(); me.p.copy(s.p); me.lift = s.up || 0; me.vy = 0; for (let i = 0; i < 3; i++) shove(me.p, me.p.y); if (!s.up && s.p.y < 1) me.p.y = floorAt(me.p.x, me.p.z, me.p.y + .2); me.y = me.p.y; const d = s.t.clone().sub(me.p); d.y -= EYE; me.yaw = Math.atan2(-d.x, -d.z); me.pitch = clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)), -1.35, 1.35); expose(); hud(); resize();
}
function endJob() { const j = fp; if (!j) return; hold.on = false; commit(); j.close?.(); dropTool(); Object.keys(Snd.loops).forEach(k => Snd.loop(k, false)); $('#ring').hidden = $('#meter').hidden = true; $('#visor').style.opacity = 0; flash.intensity = 0; marks.count = 0; setGhost(null); }
function leaveFP(quiet) {
  if (!fp) return; endJob(); fp = null; document.exitPointerLock?.(); document.body.classList.remove('hands'); keys.clear(); lift.visible = false; me.lift = 0; camera.fov = 42; camera.rotation.z = 0; DOORS.forEach(d => { d.t = 0; d.ls.forEach(({ g, l }) => setLeaf(g, l, 0)); }); resize(); controls.enabled = true;
  if (fpCam) { camera.position.copy(fpCam.p); controls.target.copy(fpCam.t); } flying = null; controls.update(); expose(); rebuildBoxes(); buildDecks(); applyView(); if (!quiet) done();
}
/* one undo step per squeeze of the trigger */
function dirty() { if (fp) fp.changed = 1; }
function commit() { if (fp?.changed) { fp.changed = 0; undoPush(fp.was); done(); } }
function fpPress() { if (!fp || fpFrom) return; fp.was = JSON.stringify(S); hold.on = true; fp.press?.(); }
function fpRelease() { if (!fp || !hold.on) return; hold.on = false; fp.release?.(); if (!fp.busy) commit(); }
function fpHelp() { if (!fp?.auto || fp.busy) return; fp.was = JSON.stringify(S); fp.busy = 1; fp.auto(); }
const helpDone = () => { if (fp) { fp.busy = 0; commit(); } };
function fpKey(k, e) {
  if (k === 'tab') { e.preventDefault(); leaveFP(); } else if (k === 'escape' && !locked()) leaveFP(); else if (k === 'f') fpHelp(); else if (k === 'enter' && fp.next) { const n = fp.next(); n ? goFP(n) : leaveFP(); } else if (/^[1-9]$/.test(k) && fp.picks) { const p = fp.picks()[k - 1]; if (p) { p.go(); hud(); } } else if (k === 'l') ACT.lights();
}

/* ---------- the card in the corner ---------- */
let hudKey = '';
function hud(bar) {
  if (!fp) return; const j = fp, ps = j.picks?.() || [], k = [j.name, j.at, j.hint, j.over, j.steps.join(), !!j.auto, !!j.next, ps.map(p => p.hex + p.on + p.name).join()].join('|');
  if (k !== hudKey || !$('#job').firstChild) { hudKey = k; $('#job').innerHTML = `<h2>${esc(j.name)}</h2><ol>${j.steps.map((s, i) => `<li class="${i < j.at || j.over ? 'ok' : i === j.at ? 'now' : ''}">${esc(s)}</li>`).join('')}</ol><div class="bar"><i></i></div><p>${j.over || j.hint || ''}</p><div class="row">${j.over ? (j.next ? btn('next', `${esc(j.nextName || 'Next one')} <kbd>Enter</kbd>`, 'go') : '') : j.auto ? btn('helpme', 'Do this step for me <kbd>F</kbd>') : ''}${btn('stepback', 'Step back <kbd>Tab</kbd>', j.over && !j.next ? 'go' : '')}</div>`;
    $('#picks').innerHTML = ps.map((p, i) => `<button data-a="pick:${i}" aria-pressed="${!!p.on}"><i style="background:${p.hex}"></i><kbd>${i + 1}</kbd>${esc(p.name)}</button>`).join(''); $('#picks').hidden = !ps.length; }
  if (bar !== undefined) $('#job .bar i').style.width = Math.round(clamp(bar, 0, 1) * 100) + '%';
}

/* ---------- every frame ---------- */
function fpTick(dt) {
  const j = fp, k = (...a) => a.some(q => keys.has(q)), inside = inBox(me.p); if (!locked() && !fpFrom && T.walk.nolock) { const w = canvas.clientWidth, x = hold.x / w - .5; if (!press?.look && Math.abs(x) > .4 && hold.over) me.yaw -= (x - Math.sign(x) * .4) * 14 * dt; }
  const el = (k('e') ? 1 : 0) - (k('q') ? 1 : 0); if (inside) me.lift = 0; else if (el) { const g = floorAt(me.p.x, me.p.z, me.p.y); if (el > 0 && me.lift < me.p.y) me.lift = me.p.y; const o = me.lift; me.lift = clamp(me.lift + el * 1.9 * dt, 0, 9.4); if (el < 0 && me.lift <= g) me.lift = 0; if (me.lift !== o && me.lift) me.p.y = Math.max(g, me.lift); Snd.loop('motor', me.lift > 0 && me.lift < 9.4); } if (!el || inside) Snd.loop('motor', false);
  walkStep(dt, me.lift); const g0 = floorAt(me.p.x, me.p.z, me.p.y), up = me.lift > g0 + .04 && Math.abs(me.p.y - me.lift) < .05; lift.visible = up; if (up) { lift.position.set(me.p.x, me.y, me.p.z); lift.rotation.y = me.yaw * 0; const n = clamp(Math.ceil(me.lift / .7), 1, 8), hh = me.y / n; lift.legs.forEach((g, i) => { g.visible = i < n; g.position.y = -me.y + i * hh - .02; g.scale.y = hh / .74; }); }
  shake *= Math.exp(-dt * 9); if (shake > .0005 && !CALM) { camera.rotation.x += (Math.random() - .5) * shake; camera.rotation.y += (Math.random() - .5) * shake; } camera.fov = 68;
  if (fpFrom) { const f = fpFrom, q = camera.quaternion.clone(), p = camera.position.clone(); f.t += dt / (CALM ? .01 : .75); const e = Math.min(1, f.t), s = e * e * (3 - 2 * e); camera.position.lerpVectors(f.p, p, s); camera.quaternion.slerpQuaternions(f.q, q, s); camera.fov = f.f + (68 - f.f) * s; if (e === 1) fpFrom = null; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); if (fpFrom) return; } else { camera.updateProjectionMatrix(); camera.updateMatrixWorld(); }
  if (locked()) { hold.x = canvas.clientWidth / 2; hold.y = canvas.clientHeight / 2; ptr.set(0, 0); } else ptr.set(hold.x / canvas.clientWidth * 2 - 1, 1 - hold.y / canvas.clientHeight * 2); ray.setFromCamera(ptr, camera);
  flash.intensity = 0; arcOn = 0; j.tick(dt, ray.ray, hold.on); if (fp !== j) return; $('#visor').style.opacity = arcOn; hud(j.bar?.());
}
const lookFP = e => { const s = locked() ? .0022 : .005; me.yaw -= e.movementX * s; me.pitch = clamp(me.pitch - e.movementY * s, -1.35, 1.35); };

/* ---------- pins: yellow marks you fix something at ---------- */
const marks = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), 400); marks.frustumCulled = false; marks.count = 0; scene.add(marks);
const YEL = new THREE.Color('#ffc400'), HOT = new THREE.Color('#ffffff'); marks.setColorAt(0, YEL); const ghostMat = new THREE.MeshBasicMaterial({ color: '#ffe36b', transparent: true, opacity: .34, depthWrite: false, toneMapped: false, side: 2 }); let ghost = null;
function setGhost(g) { if (ghost) { ghost.parent?.remove(ghost); ghost.traverse(m => m.geometry?.dispose()); } ghost = g; if (g) g.traverse(m => { if (m.isMesh) { m.material = ghostMat; m.castShadow = m.receiveShadow = false; m.renderOrder = 4; } }); }
function showMarks(pins, ok, hot) { let n = 0; const M = new THREE.Matrix4(), c = camera.position, pulse = 1 + Math.sin(performance.now() / 170) * .16; for (let i = 0; i < pins.length && n < 400; i++) { if (!ok(i)) continue; const q = pins[i]; if (q.p.distanceToSquared(c) > 64 || q.n && q.n.dot(v3().subVectors(q.p, c)) > 0) continue; const s = (i === hot ? .036 : .023) * pulse; M.makeScale(s, s, s).setPosition(q.p); marks.setMatrixAt(n, M); marks.setColorAt(n, i === hot ? HOT : YEL); n++; } marks.count = n; marks.instanceMatrix.needsUpdate = true; if (marks.instanceColor) marks.instanceColor.needsUpdate = true; }
/* a step made of pins. o: pins[{p,n,ghost()}], get() mask string, set(i), tool, snd, ready(i) */
function pinWork(j, o, dt, R, on) {
  const m = o.get(), ok = i => m[i] !== '1' && (!o.ready || o.ready(i, m)); j.cool = Math.max(0, (j.cool || 0) - dt); let hit = null;
  if (j.busy) { j.cool -= dt; if (j.cool <= 0) { let i = 0; while (i < o.pins.length && !ok(i)) i++; if (i < o.pins.length) { o.set(i); dirty(); Snd[o.snd](); j.cool = Math.min(.07, 1.6 / o.pins.length); hit = { q: o.pins[i], i }; } } }
  else hit = aimPin(R, o.pins, ok, o.tol);
  if (j.aimed !== (hit?.i ?? -1) || j.aimStep !== j.at) { j.aimed = hit?.i ?? -1; j.aimStep = j.at; setGhost(!j.busy && hit && hit.q.ghost ? hit.q.ghost() : null); if (ghost) (o.root || scene).add(ghost); }
  const far = hit ? hit.q.p : null; holdTool(o.tool, j.busy ? null : far ? camera.position.clone().lerp(far, on ? 1 : .86) : null, dt);
  if (!j.busy && on && hit && !j.cool) { o.set(hit.i); pinRun.push(hit.i); dirty(); Snd[o.snd](); kick = o.kick ?? .05; shake = Math.max(shake, .008); j.cool = o.gap || .085; j.aimed = -2; for (let k = 0; k < 5; k++) mist.put(hit.q.p, jit(.9).addScaledVector(R.direction, -.5), .3, o.dust || '#d8c39a', 3, 2); }
  showMarks(o.pins, i => { const mm = o.get(); return mm[i] !== '1' && (!o.ready || o.ready(i, mm)); }, hit?.i); const t = o.get(); let left = 0, done = 0; o.pins.forEach((_, i) => t[i] === '1' ? done++ : left++); j.frac = o.pins.length ? done / o.pins.length : 1; return !left;
}
const setBit = (s, i, n) => { s = (s || '').padEnd(n, '0'); return s.slice(0, i) + '1' + s.slice(i + 1); };

/* ---------- cutting ---------- */
function cutJob(id, side) {
  const O = () => opening(id), o0 = O(); side ??= sideOf(o0); const c0 = chalk(o0); c0.side = side; const near = () => { const o = O(); return S.openings.filter(q => !q.cut && q.id !== id).sort((a, b) => (a.b === o.b ? 0 : 1) - (b.b === o.b ? 0 : 1))[0]; };
  return { name: holeName(o0), steps: ['Cut round the chalk'], at: 0, hint: 'Hold the mouse on the chalk line and walk it round.',
    spot: () => cutSpot(O(), side),
    sync: () => { const o = O(); if (!o || o.cut) return false; chalk(o).side = side; }, bar() { const o = O(), c = o && CUTS.get(id); return this.over ? 1 : c ? c.seg.reduce((a, q) => a + q, 0) / c.n : 0; },
    auto() { }, next: near() ? () => near() && cutJob(near().id) : () => { sel = id; setTimeout(() => setMode('weld')); return null; }, nextName: near() ? 'Next opening' : 'On to welding',
    tick(dt, R, on) {
      if (this.over) { holdTool('grind', null, dt); return; } const o = O(), c = CUTS.get(id); if (!o || !c) return; const F = faceW(box(o.b), o.f), h = planeHit(R, F, side > 0 ? 0 : -IN), P = peri(o), [d, p] = h ? nearPeri(o, h.u, h.v) : [9, 0], can = h && h.t < REACH + .3 && d < .42; tintChalk(c, id);
      if (can && (on || this.busy) && c.disc == null || can && on && !this.was2 && d < .3) c.disc = p; this.was2 = on; if (this.busy) c.disc ??= 0;
      if (!(on && can || this.busy) || c.disc == null) { Snd.loop('grind', false); const [u, v] = can ? periPt(o, p) : []; holdTool('grind', can ? onFace(F, u, v, side > 0 ? .1 : -IN - .1) : null, dt); return; }
      let q; if (this.busy) q = 3.6 * dt; else { q = ((p - c.disc) % P + P) % P; if (q > P / 2) q -= P; q = clamp(q, -1.9 * dt, 1.9 * dt); }
      const n = Math.max(1, Math.ceil(Math.abs(q) / .02)); for (let k = 0; k <= n; k++) { const i = Math.floor((((c.disc + q * k / n) % P + P) % P) / P * c.n) % c.n; c.seg[i] = 1; c.hot[i] = 1; } c.disc += q; Snd.loop('grind', true); shake = Math.max(shake, .0045);
      const [u, v] = periPt(o, c.disc), at = onFace(F, u, v, side > 0 ? 0 : -IN), nn = F.n.clone().multiplyScalar(side), tan = v3().subVectors(onFace(F, ...periPt(o, c.disc + .05)), onFace(F, u, v)).normalize(); holdTool('grind', at.clone().addScaledVector(nn, .06).add(jit(.004)), dt, tan.clone().cross(nn)); tan.multiplyScalar(q < 0 ? 1 : -1); if (tan.y > .5) tan.multiplyScalar(-.4);
      for (let k = 0; k < 11; k++) sparks.put(at, nn.clone().multiplyScalar(.8 + Math.random() * 2).addScaledVector(tan, 2 + Math.random() * 3).add(jit(1.7)), .25 + Math.random() * .5, Math.random() < .5 ? '#ffb347' : '#ffe2a0'); flash.color.set('#ffb060'); flash.position.copy(at).addScaledVector(nn, .2); flash.intensity = 1.2 + Math.random();
      const left = c.seg.reduce((a, q2) => a + (q2 ? 0 : 1), 0); if (left <= c.n * .015) this.through(o, c);
    },
    through(o, c) { Snd.loop('grind', false); this.busy = 0; this.auto = null; dropPanel(o, c.side); o.cut = 1; dropChalk(id); dirty(); rebuildBoxes(); applyView(); walkPrep(); Snd.clang(); shake = .03; this.over = 'Panel out.'; commit(); hud(1); },
    release() { Snd.loop('grind', false); } };
}
function tintChalk(c, id) { for (let i = 0; i < c.n; i++) if (c.hot[i] > 0 || !c.seg[i]) { c.hot[i] = Math.max(0, c.hot[i] - .008); const col = c.seg[i] ? new THREE.Color('#1c1a19').lerp(new THREE.Color('#ff7a1c'), c.hot[i]) : new THREE.Color(id === sel || fp ? '#fff4b8' : '#e8e8e8'); c.m.forEach(m => m.setColorAt(i, col)); } c.m.forEach(m => m.instanceColor.needsUpdate = true); }

/* ---------- welding, then a bead of sealant, then smoothing it with a finger ---------- */
const sealable = o => !touching(box(o.b), o.f, o).length;
const bead = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ color: '#e6e6e0', roughness: .32 }), 700); bead.count = 0; bead.frustumCulled = false; scene.add(bead);
function weldJob(id) {
  const O = () => opening(id), side = sideOf(O()), nx = () => S.openings.find(p => p.cut && p.id !== id && (!p.ok || !p.seal && sealable(p)) && p.ins);
  const j = { name: holeName(O()), side, steps: ['Weld the frame', ...(sealable(O()) ? ['Run the sealant', 'Smooth it off'] : [])], at: 0,
    spot: () => cutSpot(O(), side), sync() { const o = O(); if (!o || !o.cut || !o.ins) return false; this.set(); }, bar() { return this.over ? 1 : this.frac || 0; }, auto() { this.wait = 0; },
    set() { const o = O(); sel = id; this.over = null; this.w = null; if (!o.ok) { this.at = 0; this.hint = 'Hold on a yellow point. Let go when the ring turns gold.'; } else if (this.steps.length > 1 && !o.seal) { if (this.at !== 2) { this.at = 1; this.fresh(); } this.hint = this.at === 1 ? 'Hold and follow the edge of the frame at a steady pace.' : 'Hold and run your finger round the bead.'; } else this.finish(); drawBeads(); },
    fresh() { const o = O(), n = Math.min(690, Math.ceil(peri(o) / .035)); this.fat = new Float32Array(n); this.flat = new Uint8Array(n); this.last = null; }, finish() { this.over = holeName(O()) + (this.steps.length > 1 ? ' is in and watertight.' : ' is in.'); this.auto = null; bead.count = 0; },
    next: nx() ? () => nx() && weldJob(nx().id) : null, nextName: 'Next opening',
    tick(dt, R, on) {
      const o = O(); if (!o) return; const F = faceW(box(o.b), o.f), n = F.n.clone().multiplyScalar(side), ring = $('#ring'); if (this.over) { ring.hidden = true; holdTool(this.steps.length > 1 ? 'caulk' : 'weld', null, dt); return; }
      if (this.at === 0) {
        const pts = weldPts(o), pos = i => onFace(F, ...pts[i], side > 0 ? .035 : -IN - .035); beads.children.forEach((m, i) => { if (m.material.isMeshBasicMaterial) m.scale.setScalar(1 + Math.sin(performance.now() / 180 + i) * .18); }); this.frac = pts.filter((_, i) => o.wd[i]).length / pts.length;
        const lay = (i, q) => { o.wd[i] = q; dirty(); if (q === 3) { Snd.good(); say('Perfect bead'); } else { Snd.tick(); say(q === 1 ? 'Bit cold, but it holds' : 'Solid'); } drawBeads(); if (pts.every((_, k) => o.wd[k])) { o.ok = 1; this.busy = 0; Snd.loop('weld', false); ring.hidden = true; rebuildBoxes(); applyView(); walkPrep(); Snd.thunk(); commit(); this.set(); hud(); } };
        const arc = i => { const p = pos(i); holdTool('weld', p.clone().add(jit(.012)), dt); Snd.loop('weld', true); arcOn = .93; flash.color.set('#a9d4ff'); flash.position.copy(p).addScaledVector(n, .15); flash.intensity = 4 + Math.random() * 6; for (let q = 0; q < 6; q++) sparks.put(p, n.clone().multiplyScalar(Math.random() * 1.6).add(jit(2.6)), .2 + Math.random() * .4, Math.random() < .6 ? '#d8ecff' : '#ffd08a'); if (Math.random() < .3) mist.put(p, v3(0, .5, 0).add(jit(.2)), .9, '#c9ced2', 0, .5); };
        if (this.busy) { const i = pts.findIndex((_, k) => !o.wd[k]); arc(i); this.wait += dt; if (this.wait > .22) { this.wait = 0; lay(i, 2); } return; }
        const pins = pts.map((_, i) => ({ p: pos(i) })), h = this.w ? { i: this.w.i } : aimPin(R, pins, i => !o.wd[i], .2);
        if (on && h && !this.stop) { this.w ||= { i: h.i, t: 0 }; this.w.t += dt; const k = this.w.t / 1.15; arc(this.w.i); ring.hidden = false; ring.style.left = hold.x + 'px'; ring.style.top = hold.y + 'px'; ring.style.setProperty('--p', Math.min(1, k)); ring.dataset.z = k < .62 ? '' : k < .88 ? 'gold' : 'hot'; if (k >= 1.12) { this.stop = 1; this.w = null; Snd.loop('weld', false); lay(h.i, 2); } return; }
        if (this.w) { const w = this.w, k = w.t / 1.15; this.w = null; Snd.loop('weld', false); if (k < .3) say('Hold a little longer'); else lay(w.i, k >= .62 && k < .88 ? 3 : k < .62 ? 1 : 2); } if (!on) this.stop = 0; ring.hidden = true; holdTool('weld', h ? camera.position.clone().lerp(pos(h.i), .9) : null, dt); return;
      }
      const P = peri(o), N = this.fat.length, h = planeHit(R, F, side > 0 ? .02 : -IN - .02), [d, p] = h ? nearPeri(o, h.u, h.v) : [9, 0], two = this.at === 2, tool = two ? 'finger' : 'caulk', loop = two ? 'rub' : 'caulk'; let at = null;
      if (this.busy) { this.last = (this.last ?? 0); at = this.last + 4 * dt; } else if (h && h.t < REACH + .3 && d < .3) { if (on) { this.last ??= p; let q = ((p - this.last) % P + P) % P; if (q > P / 2) q -= P; at = this.last + clamp(q, -2.4 * dt, 2.4 * dt); if (Math.abs(q) > .6 && !this.was2) at = this.last = p; } else this.last = null; }
      this.was2 = on && at != null; if (at != null) { const q = at - this.last, s = Math.max(1, Math.ceil(Math.abs(q) / .015)); for (let k = 0; k <= s; k++) { const i = Math.floor((((this.last + q * k / s) % P + P) % P) / P * N) % N; if (two) this.flat[i] = 1; else this.fat[i] = Math.min(2.1, (this.fat[i] || .7) + dt * (this.busy ? 0 : 1.1)); } this.last = at; }
      Snd.loop(loop, at != null); const w = at != null ? onFace(F, ...periPt(o, at), side > 0 ? .03 : -IN - .03) : h && d < .3 ? onFace(F, ...periPt(o, p), side > 0 ? .09 : -IN - .09) : null; holdTool(tool, w, dt); this.beads(o, F, P, N);
      const c = (two ? [...this.flat] : [...this.fat]).filter(Boolean).length; this.frac = c / N; if (c >= N * .975) { this.fat.forEach((v, i) => { if (!v) this.fat[i] = 1; }); this.last = null; this.busy = 0; hold.on = false; Snd.loop(loop, false); if (!two) { this.at = 2; Snd.good(); this.set(); } else { const neat = [...this.fat].filter(v => v < 1.35).length / N; o.seal = neat > .8 ? 3 : 2; dirty(); say(o.seal === 3 ? 'Neat as you like' : 'Lumpy, but watertight'); Snd.good(); rebuildBoxes(); applyView(); commit(); this.set(); } }
    },
    beads(o, F, P, N) { const M = new THREE.Matrix4(); let n = 0; for (let i = 0; i < N; i++) { if (!this.fat[i]) continue; const s = (i + .5) * P / N, [u, v] = periPt(o, s), [a] = periPt(o, s - .004), hz = Math.abs(a - u) > 1e-5, r = this.flat[i] ? .011 : .011 * this.fat[i] * (1 + Math.sin(i * 2.7) * .16), dep = this.flat[i] ? .35 : 1, L = P / N * .72; M.makeBasis(F.u.clone().multiplyScalar(hz ? L : r * (this.flat[i] ? 1.5 : 1)), F.v.clone().multiplyScalar(hz ? r * (this.flat[i] ? 1.5 : 1) : L), F.n.clone().multiplyScalar(r * dep)).setPosition(onFace(F, u, v, side > 0 ? .024 : -IN - .012)); bead.setMatrixAt(n++, M); } bead.count = n; bead.instanceMatrix.needsUpdate = true; },
    release() { ['caulk', 'rub'].forEach(k => Snd.loop(k, false)); }, close() { bead.count = 0; beads.clear(); } };
  j.set(); return j;
}
function cutSpot(o, side) { const b = box(o.b); if (o.f === 'T') { const F = face(b, 'T'), u = o.u > 1 ? o.u - .45 : o.u + o.w + .45, s = standAt(b, 'T', clamp(u, .3, F.w - .3), o.v + o.h / 2, 1); s.t = onFace(faceW(b, 'T'), o.u + o.w / 2, o.v + o.h / 2); return s; } return standAt(b, o.f, o.u + o.w / 2, clamp(o.v + o.h / 2, .5, 2), side, clamp(o.w * .5 + .6, 1.05, 1.7)); }

/* ---------- spraying ---------- */
function paintJob(h) {
  const set = c => { gun.coat = c === 'p' ? 'p' : 'c'; if (c !== 'p') gun.hex = c; Snd.pop(); };
  return { name: 'Spray booth', steps: ['Primer', 'Colour'], at: 0, h0: h, next: null,
    get hint() { return gun.coat === 'p' ? 'Hold to spray. Primer first, so the rust stays put.' : 'Hold to spray. Mix colours for stripes or a mural.'; },
    picks() { const cur = gun.hex || roleHex('ext'), hx = [...new Set([cur, ...['ext', 'feat', 'soft', 'acc', 'trim', 'wall'].map(roleHex)])].slice(0, 7); return [{ name: 'Primer', hex: PRIMER, on: gun.coat === 'p', go: () => set('p') }, ...hx.map(x => ({ name: '', hex: x, on: gun.coat === 'c' && x === cur, go: () => set(x) }))]; },
    spot: () => standAt(h.b, h.f, h.f === 'T' ? clamp(h.u, .5, h.F.w - .5) : clamp(h.u, .4, h.F.w - .4), h.f === 'T' ? h.v : clamp(h.v, .6, 1.9), 1, 1.5), sync() { this.op = null; if (!S.boxes.length) return false; }, bar() { return this.pc || 0; },
    auto() { T.paint.all(gun.coat); fp.busy = 0; fp.changed = 0; hud(); },
    tick(dt, R, on) {
      this.at = gun.coat === 'p' ? 0 : 1; const q = pickWall(R, false), h = q && q.t < 4.5 ? q : null; holdTool('spray', h ? camera.position.clone().lerp(h.p, .62) : null, dt); if (h && (this.n = (this.n || 0) + 1) % 12 === 0) this.pc = coverage(h.b, h.f)[gun.coat];
      if (!on || !h) { this.op = null; Snd.loop('spray', false); return; } Snd.loop('spray', true); const c = gun.coat === 'p' ? PRIMER : gun.hex || roleHex('ext'), key = h.b.id + '|' + h.f;
      if (!this.op || this.key !== key) { this.key = key; (this.touched ||= new Set()).add(key); this.op = { k: gun.coat, c, r: gun.r, p: [+h.u.toFixed(2), +h.v.toFixed(2)] }; (h.b.paint[h.f] ||= []).push(this.op); this.pf = paintFace(h.b, h.f); dirty(); } else { const P = this.op.p, n = P.length; if (Math.hypot(P[n - 2] - h.u, P[n - 1] - h.v) > .04) { P.push(+h.u.toFixed(2), +h.v.toFixed(2)); applyOp(this.pf, this.op, n); this.pf.tex.needsUpdate = true; dirty(); } }
      const d = v3().subVectors(h.p, tip).normalize(); for (let i = 0; i < 4; i++) mist.put(tip.clone().addScaledVector(d, .05), d.clone().multiplyScalar(5).add(jit(1.5)), .16, c, 0, 1); for (let i = 0; i < 2; i++) mist.put(h.p.clone().addScaledVector(h.F.n, .05), h.F.n.clone().multiplyScalar(.4).add(jit(1.1)), .4, c, 0, 2);
    },
    release() { this.op = null; Snd.loop('spray', false); const msg = T.paint.tidy(this.touched || []); this.touched = null; if (msg) { say(msg); if (!/hold/.test(msg)) Snd.good(); } if (S.boxes.some(b => railHex(b) !== NODE.get(b.id).rail)) { rebuildBoxes(); applyView(); } } };
}
/* some browsers (and pages inside a frame) refuse to hide the pointer. then the tool follows the cursor and the view turns at the edges */
function noLock() { T.walk.nolock = 1; document.body.classList.add('free'); }
/* a locked pointer cannot be captured, and trying throws */
function grabPointer(e) { if (!locked()) try { canvas.setPointerCapture(e.pointerId); } catch { } }
