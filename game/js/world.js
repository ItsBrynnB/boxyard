/* Boxyard world: renderer, sky, sun, lamps, camera moves, roof-off view. */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
THREE.ColorManagement.legacyMode = false;
const CALM = matchMedia('(prefers-reduced-motion:reduce)').matches;
const canvas = $('#c'), renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMappingExposure = 1.05; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, .06, 400), controls = new THREE.OrbitControls(camera, canvas);
Object.assign(controls, { enableDamping: true, dampingFactor: .12, maxPolarAngle: 1.54, minDistance: 1.2, maxDistance: 45, screenSpacePanning: false });
controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };
camera.position.set(11, 7, 13); controls.target.set(0, 1.2, 0); scene.add(yardItems);
const sun = new THREE.DirectionalLight('#fff', 2.4); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 90 }); sun.shadow.bias = -.00012; sun.shadow.normalBias = .014; scene.add(sun, sun.target);
const LAMPS = Array.from({ length: 4 }, (_, i) => { const l = new THREE.PointLight('#fff', 0, 5, 1.6); if (i < 3) { l.castShadow = true; l.shadow.mapSize.set(512, 512); l.shadow.camera.near = .14; l.shadow.bias = -.006; l.shadow.normalBias = .02; l.shadow.radius = 2.6; l.shadow.autoUpdate = false; } scene.add(l); return l; });   // the nearest three throw shadows, the fourth is the head torch, and the next twelve are drawn by gfx.js
const skyU = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, dir: { value: v3(0, 1, 0) }, night: { value: 0 }, disc: { value: 1 }, cover: { value: .5 }, lit: { value: new THREE.Color() }, gNoise: GU.gNoise, gT: GU.gT, gC: { value: 0 } };   // gC: extra seconds for the clouds, so they can race in a timelapse
const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({ side: 1, depthWrite: false, toneMapped: false, uniforms: skyU, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform vec3 top,low,glow,dir,lit;uniform float night,disc,cover,gT,gC;uniform sampler2D gNoise;varying vec3 d;
float h(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.7)))*43758.5);}
float cl(vec2 p){vec2 w=vec2((gT+gC)*.0011,(gT+gC)*.0004);return texture2D(gNoise,p*.05+w).g*.5+texture2D(gNoise,p*.13+w*2.+.3).r*.3+texture2D(gNoise,p*.37+w*3.).g*.2;}
void main(){vec3 n=normalize(d),L=normalize(dir);float y=max(n.y,0.),s=max(dot(n,L),0.);vec3 c=mix(low,top,pow(y,.46));c+=glow*(pow(s,5.)*.22+pow(s,40.)*.35)*(1.-night*.7);
{vec3 p=n*210.,q=floor(p);float a=h(q);c+=vec3(1.,.97,.92)*step(.9965,a)*smoothstep(.34,.0,length(p-q-.5+(vec3(h(q+2.),h(q+3.),h(q+4.))-.5)*.3))*smoothstep(.6,1.,night)*smoothstep(.02,.3,n.y)*(.3+1.6*pow(h(q+1.),3.));}
if(n.y>.015){vec2 p=n.xz/(n.y+.12)*1.6;float a=cl(p),b=cl(p+L.xz*.35),t=1.-cover*.86,k=smoothstep(t-.02,t+.17,a),li=clamp(.55+(a-b)*4.5-(a-t)*.8,0.,1.);vec3 cc=mix(mix(top,low,.6)*.82,lit,li)+glow*pow(s,12.)*(1.-k)*.7;c=mix(c,cc,k*smoothstep(.015,.17,n.y)*.93);c+=lit*disc*(1.-k*.93)*smoothstep(night>.5?.9996:.99988,night>.5?.9997:.99994,s)*(night>.5?1.6:26.);}
else if(n.y<0.)c=mix(low,low*.72,smoothstep(0.,-.12,n.y));gl_FragColor=vec4(c,1.);}` })); dome.frustumCulled = false; dome.renderOrder = -9; dome.layers.set(1); scene.add(dome);
scene.fog = new THREE.Fog('#dde', 50, 190);
const land = new THREE.Group(); scene.add(land);
const lerpC = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t), clamp = (v, a, b) => Math.min(b, Math.max(a, v)); let dayK = 1;
function setTime() {
  const t = S.time, s = SITES.find(q => q.id === S.site) || SITES[0], el = Math.sin((t - 6) / 12 * Math.PI), az = (t - 6) / 12 * Math.PI, d = dayK = clamp(el * 3 + .15, 0, 1), dusk = clamp(1 - Math.abs(el) * 2.6, 0, 1);
  const dir = v3(Math.cos(az) * .9, Math.max(.2, Math.abs(el) * 1.05), .62).normalize(); sun.userData.dir = dir; sun.color.copy(d > .02 ? lerpC('#ff9a5c', '#fff3e2', clamp(el * 2.6, 0, 1)) : new THREE.Color('#8fa8e0')); sun.intensity = d > .02 ? 2.7 * clamp(el * 3 + .25, .1, 1) : .34;
  const top = skyU.top.value.copy(lerpC('#0c1634', s.sky[0], d)).multiplyScalar(.55 + .3 * (1 - d)), low = skyU.low.value.copy(lerpC('#2a3a66', s.sky[1], d)).multiplyScalar(.9).lerp(new THREE.Color('#f08a50'), dusk * .5 * clamp(d + .15, 0, 1)); skyU.glow.value.set(d > .02 ? '#ffc890' : '#46557f'); skyU.lit.value.copy(sun.color).multiplyScalar(d > .02 ? .45 + .75 * d : .09).lerp(low, .25); skyU.dir.value.copy(dir); skyU.night.value = 1 - d; scene.fog.color.copy(low);
  GU.gSky.value.set(low.r, low.g, low.b).lerp(v3(top.r, top.g, top.b), .4).multiplyScalar(1.15); const g = GU.gG1.value, k = sun.intensity * dir.y * .75; GU.gGnd.value.set(g.r * (k * sun.color.r + low.r * .7), g.g * (k * sun.color.g + low.g * .7), g.b * (k * sun.color.b + low.b * .7)); GFX.sky();
  setGlow();
}
const expose = () => renderer.toneMappingExposure = 1;
function setGlow() { expose(); glowLevel = S.lights === false ? .03 : 2.2 + (1 - dayK) * 1.4; GFX.dirty(); GLOW.forEach(m => m.emissiveIntensity = glowLevel * (m.userData.g || 1)); }
let lampSpots = [];
function gatherLamps() { lampSpots = []; scene.updateMatrixWorld(true); INODE.forEach(({ g, it, d }) => d.lights.forEach(l => lampSpots.push({ p: g.localToWorld(v3(l.x, l.y, l.z)), c: l.c[0] === '#' ? l.c : itemColour(it)(l.c), i: l.i, d: l.d }))); lampSpots.push(...wireLamps()); lampSpots.forEach(l => { l.b = S.boxes.findIndex(b => { const f = foot(b); return l.p.x > f.x0 + .03 && l.p.x < f.x1 - .03 && l.p.z > f.z0 + .03 && l.p.z < f.z1 - .03 && l.p.y > b.lvl * H && l.p.y < (b.lvl + 1) * H - .03; }); }); GFX.dirty(); }
function tickLamps(at) {
  const tall = (mode === 'walk' || fp || film?.in) && S.boxes.some(b => { const f = foot(b); return at.x > f.x0 && at.x < f.x1 && at.z > f.z0 && at.z < f.z1; }) ? 4 : 1;   // indoors, lamps on your own floor come first
  const near = lampSpots.map(l => [(l.p.x - at.x) ** 2 + (l.p.z - at.z) ** 2 + ((l.p.y - at.y) * tall) ** 2, l]).sort((a, b) => a[0] - b[0]), on = S.lights === false ? 0 : .6 + (1 - dayK) * 1, again = GFX.lamps; GFX.lamps = 0;
  LAMPS.forEach((L, i) => { const l = i < 3 && near[i]?.[1]; if (!l) { L.intensity = 0; return; } if (again || L.position.distanceToSquared(l.p) > 1e-6) { L.shadow.camera.far = l.d; L.shadow.needsUpdate = true; } L.position.copy(l.p); L.color.set(l.c); L.distance = l.d; L.intensity = l.i * on; });
  let n = 0; const rest = on ? near.slice(3).map(q => q[1]) : [], put = l => { lampC.set(l.c).multiplyScalar(l.i * on); GU.gLp.value[n].set(l.p.x, l.p.y, l.p.z, l.b); GU.gLc.value[n++].set(lampC.r, lampC.g, lampC.b, l.d); }; rest.filter(l => l.b < 0).slice(0, 4).forEach(put); GU.gLN.value = n; rest.filter(l => l.b >= 0).slice(0, 18 - n).forEach(put); GU.gLV.value = n; GU.gVon.value = n > GU.gLN.value ? 1 : 0; const id = near.slice(0, 3).map(q => q[0] && lampSpots.indexOf(q[1])).join(); if (id !== lampIds || again) { lampIds = id; GFX.grid = 1; }   // lamps outdoors first, then the ones indoors
  if (film?.in && !film.over) { const L = LAMPS[3], b = box(film.in); if (b) { L.position.set(b.x, b.lvl * H + 2.45, b.z); L.color.set('#ffe9c8'); L.distance = 9; L.intensity = .8; } }   // a site light, until there are lamps
  if (fp) { const L = LAMPS[3]; L.position.copy(camera.position); L.color.set('#fff1dc'); L.distance = 7; L.intensity = .75; }   // a head torch, so an unlit box can still be worked in
}
const lampC = new THREE.Color(); let lampIds = '';

const uiOnly = o => o.traverse(m => m.layers.set(2));   // tools and markers: drawn, but never in a reflection or a contact shadow
/* keep the sun's shadow map tight round what you are looking at, moving it in big whole-texel steps so edges don't crawl and it is rarely redrawn */
function aimSun(c) {
  const near = mode === 'walk' || !!fp || !!film?.in, R = near ? 13 : 20, k = sun.shadow.camera, d = sun.userData.dir; if (k.right !== R) { k.left = k.bottom = -R; k.right = k.top = R; k.updateProjectionMatrix(); }
  const x = v3(0, 1, 0).cross(d).normalize(), y = d.clone().cross(x), s = 2 * R / 4096 * 512, t = v3(clamp(c.x, -9, 9), 1, clamp(c.z, -9, 9)), a = t.dot(x), b = t.dot(y); t.addScaledVector(x, Math.round(a / s) * s - a).addScaledVector(y, Math.round(b / s) * s - b); if (sun.target.position.distanceToSquared(t) > 1e-6 || hold.on || placing || falling.length || fp || DOORS.moving) GFX.shade = Math.max(GFX.shade, 1); sun.target.position.copy(t); sun.position.copy(t).addScaledVector(d, 45); GU.gSoft.value = 89 * .017 / (2 * R);
}

/* ---------- views ---------- */
const view = { cut: false, plan: false, lvl: 2 }; let flying = null;
const bounds = () => { const b = new THREE.Box3(); S.boxes.forEach(q => { const f = foot(q); b.expandByPoint(v3(f.x0, q.lvl * H, f.z0)); b.expandByPoint(v3(f.x1, (q.lvl + 1) * H, f.z1)); }); if (b.isEmpty()) b.set(v3(-3, 0, -3), v3(3, 2.9, 3)); return b; };
function fly(p, t, s = .8) { if (CALM) s = .01; flying = { a: camera.position.clone(), b: p, c: controls.target.clone(), d: t, t: 0, s }; }
function hero(s = .8, dir) { const b = bounds(), c = b.getCenter(v3()), r = b.getSize(v3()).length() / 2, asp = clamp(camera.aspect, .5, 1.5); const D = (dir || v3(.62, .5, .86)).clone().normalize(); fly(c.clone().addScaledVector(D, (r + .8) * 3.1 / asp * (view.cut ? .82 : 1)), c.clone().setY(view.cut ? view.lvl * H + .7 : c.y * .85), s); }
function planView() { const b = bounds(), c = b.getCenter(v3()), s = b.getSize(v3()), h = Math.max(s.z + 3, (s.x + 3) / camera.aspect) / (2 * Math.tan(camera.fov * Math.PI / 360)); fly(v3(c.x, h + c.y + 2, c.z + .02), v3(c.x, c.y, c.z)); }
function lookAtHole(o, side) { const b = box(o.b), F = faceW(b, o.f), c = onFace(F, o.u + o.w / 2, o.v + o.h / 2), d = Math.max(3.4, o.w * 1.25 + 2.1, o.h * 1.1 + 2); if (o.f === 'T') return fly(c.clone().add(v3(1.2, d + .8, 2.6)), c); fly(c.clone().addScaledVector(F.n, d * side).addScaledVector(F.u, .7).add(v3(0, side < 0 ? 2.6 : .7, 0)), c); }
const topLvl = () => S.boxes.reduce((m, b) => Math.max(m, b.lvl), 0);
function applyView() {   // roof off: hide roofs, upper floors and any wall standing between you and the room
  const cut = view.cut && mode !== 'walk' && !fp;
  NODE.forEach(N => {
    if (!N.faces) return; N.root.visible = !cut || N.b.lvl <= view.lvl; const gone = {};
    for (const f of OUT) { const F = N.faces[f].F; let show = true; if (cut) show = f === 'T' ? N.b.lvl < view.lvl : N.b.lvl < view.lvl ? true : !view.plan && F.n.dot(camera.position.clone().sub(onFace(F, F.w / 2, F.h / 2))) < 0; N.faces[f].full.visible = show; if (N.faces[f].stub) N.faces[f].stub.visible = !show; gone[f] = !show; }
    N.items.children.forEach(g => { const it = S.items.find(q => INODE.get(q.id)?.g === g); if (it) g.visible = !(cut && (it.y >= H - .01 && N.b.lvl >= view.lvl || it.w && gone[it.w])); });
  });
}

/* ---------- pointing ---------- */
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
const aim = e => { const r = canvas.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ptr, camera); return ray.ray; };
/* nearest wall under the pointer. inside = the room side of walls (roof-off view) */
function pickWall(R, inside, roofToo = true) {
  let best = null;
  S.boxes.forEach(b => { const N = NODE.get(b.id); if (!N || !N.root.visible) return; for (const f of OUT) { if (f === 'T' && (inside || !roofToo)) continue; const F = N.faces[f].F, k = R.direction.dot(F.n); if (inside ? k <= .02 || !N.faces[f].full.visible : k >= -.02) continue; const t = F.o.clone().addScaledVector(F.n, inside ? -IN : 0).sub(R.origin).dot(F.n) / k; if (t < .05 || best && t >= best.t) continue; const p = R.at(t, v3()), [u, v] = uvOf(F, p); if (u < 0 || v < 0 || u > F.w || v > F.h) continue; best = { b, f, u, v, t, p, F, side: inside ? -1 : 1 }; } });
  return best;
}
const shown = m => { while (m) { if (!m.visible) return false; m = m.parent; } return true; };
function pickItem(skip) { const gs = [...INODE.values()].filter(n => n.it.id !== skip).map(n => n.g); return ray.intersectObjects(gs, true).find(h => shown(h.object)); }

const pickTop = skip => ray.intersectObjects([...INODE.values()].filter(n => n.it.id !== skip && (n.d.on === 'floor' || n.d.on === 'wall') && !n.d.flat).map(n => n.g), true).find(h => shown(h.object) && h.face.normal.clone().transformDirection(h.object.matrixWorld).y > .9);

/* ---------- floating measurements ---------- */
const labels = []; let want = [];
function tickLabels() { const r = canvas.getBoundingClientRect(); while (labels.length < want.length) { const d = document.createElement('div'); d.className = 'dim'; $('#labels').append(d); labels.push(d); } labels.forEach((d, i) => { const w = want[i]; if (!w) { d.hidden = true; return; } const p = w[0].clone().project(camera); d.hidden = p.z > 1; d.style.transform = `translate(-50%,-50%) translate(${(p.x + 1) / 2 * r.width}px,${(1 - p.y) / 2 * r.height}px)`; if (d.textContent !== w[1]) d.textContent = w[1]; }); }
const mm = v => v.toFixed(2) + ' m';
