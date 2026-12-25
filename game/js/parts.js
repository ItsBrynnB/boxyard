/* Boxyard parts: materials and the little part-builder every model uses. */
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const cv = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a);
/* finishes: roughness, metalness, surface (see tex.js), relief */
const FIN = { matte: [.8, 0, 'board', .22], satin: [.42, 0, 'board', .12], gloss: [.14, 0], metal: [.38, .8, 'metal', .4], chrome: [.1, 1], wood: [.6, 0, 'wood', .7], fabric: [.95, 0, 'fabric', .55], carpet: [1, 0, 'carpet', 1], boards: [.42, 0, 'boards', .7], herring: [.38, 0, 'herring', .7], check: [.2, 0, 'check', .5], conc: [.42, 0, 'conc', .6], raw: [.8, 0, 'ply', .8], ply: [.68, 0, 'ply', .7], groove: [.5, 0, 'groove', .8], ship: [.5, 0, 'ship', .8], slat: [.6, 0, 'slat', .9], brick: [.92, 0, 'brick', 1], board: [.75, 0, 'board', .3], bare: [.5, .4, 'bare', .5], leaf: [.55, 0], bark: [1, 0, 'bark', 1] };
const MATS = new Map(), GLOW = new Set(); let glowLevel = 1; const ENV = .5;   // how hard the studio lights hit the catalogue pictures; the yard has its own light in gfx.js
function mat(hex, fin = 'matte') {
  const k = hex + fin; if (MATS.has(k)) return MATS.get(k);
  let m;
  if (fin === 'glass') { m = new THREE.MeshStandardMaterial({ color: hex, roughness: .03, metalness: 0, transparent: true, opacity: .07, depthWrite: false, side: 2 }); m.defines.GLASSY = 1; }
  else if (fin === 'water') { m = new THREE.MeshStandardMaterial({ color: hex, roughness: .06 }); m.defines.POOL = 1; }
  else if (fin === 'glow') { m = new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: glowLevel, roughness: .5 }); GLOW.add(m); }
  else if (fin === 'screen') { m = new THREE.MeshStandardMaterial({ color: '#111', emissive: hex, emissiveIntensity: glowLevel * .7, roughness: .1 }); GLOW.add(m); m.userData.g = .42; }
  else { const f = FIN[fin] || FIN.matte, t = f[2] && surface(f[2]); m = new THREE.MeshStandardMaterial({ color: hex, roughness: t ? Math.min(2, f[0] * 2) : f[0], metalness: f[1], side: fin === 'leaf' ? 2 : 0, ...t }); if (t) m.normalScale.setScalar(f[3]); if (t && f[2] === 'board') m.map = null; if (fin === 'leaf') m.defines.LEAFY = 1; }
  m.envMapIntensity = ENV; m.userData.fin = fin; MATS.set(k, m); return m;
}
/* B collects parts, then merges them into one mesh per colour+finish. y is the BOTTOM of boxes and cylinders. */
class B {
  constructor() { this.p = []; this.lights = []; }
  add(g, role, fin, x, y, z, rot, scale) {
    g = g.index ? g.toNonIndexed() : g; if (scale) g.scale(...scale);
    const P = g.attributes.position, N = g.attributes.normal, n = P.count, uv = new Float32Array(n * 2); g.computeBoundingBox();
    const s = g.boundingBox.getSize(v3()), long = fin === 'wood' || fin === 'raw' ? (s.x >= s.y && s.x >= s.z ? 0 : s.y >= s.z ? 1 : 2) : -1, off = (this.p.length * .37) % 1;
    for (let i = 0; i < n; i += 3) {
      const a = [0, 0, 0]; for (let j = 0; j < 3; j++) { a[0] += Math.abs(N.getX(i + j)); a[1] += Math.abs(N.getY(i + j)); a[2] += Math.abs(N.getZ(i + j)); }
      const d = a[0] > a[1] && a[0] > a[2] ? 0 : a[1] > a[2] ? 1 : 2; let ax = d === 0 ? [2, 1] : d === 1 ? [0, 2] : [0, 1]; if (long === ax[1]) ax = [ax[1], ax[0]];
      for (let j = 0; j < 3; j++) { const q = [P.getX(i + j), P.getY(i + j), P.getZ(i + j)]; uv[(i + j) * 2] = q[ax[0]] + off; uv[(i + j) * 2 + 1] = q[ax[1]] + off; }
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)));
    g.translate(x, y, z); this.p.push([g, role, fin]); return this;
  }
  box(w, h, d, x, y, z, role, fin = 'matte', o = {}) { const r = o.r ?? 0; return this.add(r ? new THREE.RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d), role, fin, x, y + h / 2, z, o.rot); }
  cyl(a, b, h, x, y, z, role, fin = 'matte', o = {}) { return this.add(new THREE.CylinderGeometry(a, b, h, o.seg || 20, 1, !!o.open), role, fin, x, y + h / 2, z, o.rot); }
  sph(r, x, y, z, role, fin = 'matte', o = {}) { return this.add(new THREE.SphereGeometry(r, o.seg || 18, o.seg2 || 12), role, fin, x, y, z, o.rot, o.s); }
  tor(R, r, x, y, z, role, fin = 'matte', o = {}) { return this.add(new THREE.TorusGeometry(R, r, 8, 28, o.arc || 6.2832), role, fin, x, y, z, o.rot); }
  legs(w, d, h, role, fin, t = .04, y = 0) { for (const i of [-1, 1]) for (const j of [-1, 1]) this.box(t, h, t, i * (w / 2 - t / 2), y, j * (d / 2 - t / 2), role, fin); return this; }
  light(x, y, z, c = '#ffd9a0', i = 1.1, d = 6) { this.lights.push({ x, y, z, c, i, d }); return this; }
  geos() {   // [{role,fin,geo}]
    const m = new Map(); this.p.forEach(([g, r, f]) => { const k = r + '|' + f; m.has(k) ? m.get(k).push(g) : m.set(k, [g]); });
    return [...m].map(([k, gs]) => { const [role, fin] = k.split('|'); return { role, fin, geo: mergeG(gs) }; });
  }
}
function mergeG(gs) {
  const n = gs.reduce((a, g) => a + g.attributes.position.count, 0), out = new THREE.BufferGeometry();
  for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(n * s); let o = 0; gs.forEach(g => { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }); out.setAttribute(k, new THREE.BufferAttribute(a, s)); }
  return out;
}
function meshes(geos, colour, shadow = true) {
  const g = new THREE.Group();
  geos.forEach(({ role, fin, geo }) => { const m = new THREE.Mesh(geo, mat(role[0] === '#' ? role : colour(role), fin)); const see = fin === 'glass' || fin === 'glow'; m.castShadow = shadow && !see; m.receiveShadow = !see; if (fin === 'glass') { m.renderOrder = 3; m.layers.set(1); } g.add(m); });
  return g;
}
