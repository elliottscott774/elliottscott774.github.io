// The sea, the island and the boat on the home page.
// Coastline: Natural Earth (public domain), in kilometres. x is east, z is south.
import * as THREE from 'three';
import './book.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import coast from './coast.json';

const canvas = document.getElementById('sea');
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const C = h => new THREE.Color(h), V = (x, y, z) => new THREE.Vector3(x, y, z);
const SMALL = innerWidth < 700; // a phone gets a slightly simpler world
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const ease = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v) };
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

// ---------- island shape ----------
const rings = coast.map(r => r.map(([x, y]) => [x, -y]));
function sd(x, z) { // distance to the shore: positive on land
  let best = 1e9, inside = false;
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [ax, az] = r[j], [bx, bz] = r[i], dx = bx - ax, dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)), ex = x - ax - dx * t, ez = z - az - dz * t;
    best = Math.min(best, ex * ex + ez * ez);
    if ((az > z) !== (bz > z) && x < dx * (z - az) / dz + ax) inside = !inside;
  }
  return (inside ? 1 : -1) * Math.sqrt(best) + .12;
}
const GW = 374, GH = 308, GRID = new Float32Array(GW * GH);
function survey() { for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) GRID[j * GW + i] = sd(B.x0 + (i + .5) / GW * B.w, B.z0 + (j + .5) / GH * B.h) }
function near2(x, z) { const a = clamp((x - B.x0) / B.w * GW - .5, 0, GW - 1.001), b = clamp((z - B.z0) / B.h * GH - .5, 0, GH - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * GW + i; return mix(mix(GRID[k], GRID[k + 1], u), mix(GRID[k + GW], GRID[k + GW + 1], u), v) }
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) };
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}
const PADS = { light: [-7.0, 7.35, .5, .5], drone: [-10.62, 5.95, .75, .16], pitch: [.45, 1.75, 1.25, .16], castle: [8.65, -5.55, 1.05, .42] };
function height(x, z, d = sd(x, z)) {
  if (d < 0) return d * .42;
  const low = 1 - clamp(d / .28), edge = ease(0, .26, d); let h = .078 * (1 - low * low) + ease(.12, 1, d) * (.12 + .62 * noise(x * .9 + 3, z * .9) * noise(x * .37, z * .37 + 9));
  for (const [px, pz, r, ph] of Object.values(PADS)) h = mix(ph > .3 ? ph * ease(0, ph > .45 ? .34 : .5, d) : ph * edge, h, ease(r * .85, r * 1.6, Math.hypot(x - px, z - pz)));
  return mix(.4 * ease(-.02, .42, d), h, ease(.34, 1.45, Math.hypot(x - PADS.castle[0] - .625, z - PADS.castle[1] + .7))); // a level spot for the painter

}

const B = { x0: -17, z0: -13, w: 34, h: 28 };
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, .1, 160);
const world = new THREE.Group(); scene.add(world); scene.fog = new THREE.Fog('#fff', 17, 64);
const std = (o) => new THREE.MeshStandardMaterial({ roughness: .85, flatShading: true, ...o });
const add = (geo, mat, x = 0, y = 0, z = 0, p = world) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; p.add(m); return m };

// Polished materials mirror a small painted sky, dimmed after dark
let ENV; const shiny = [];
function mirror() {
  const cv = document.createElement('canvas'), k = cv.getContext('2d'); cv.width = 256; cv.height = 128; const g = k.createLinearGradient(0, 0, 0, 128); [[0, '#5fb2df'], [.38, '#cfeaf2'], [.49, '#fffaf0'], [.52, '#5fb7bf'], [.7, '#1c7488'], [1, '#0b4354']].forEach(([a, c]) => g.addColorStop(a, c)); k.fillStyle = g; k.fillRect(0, 0, 256, 128);
  for (const [x, y, q, a] of [[70, 34, 26, 1], [190, 40, 34, .7], [128, 26, 20, .6]]) { const h = k.createRadialGradient(x, y, 2, x, y, q); h.addColorStop(0, `rgba(255,255,255,${a})`); h.addColorStop(1, 'rgba(255,255,255,0)'); k.fillStyle = h; k.fillRect(0, 0, 256, 128) }
  const t = new THREE.CanvasTexture(cv); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.PMREMGenerator(renderer); ENV = m.fromEquirectangular(t).texture; m.dispose(); t.dispose();
}
const gloss = (color, roughness = .3, metalness = 0, o = {}, k = 1) => { const m = std({ color, roughness, metalness, flatShading: false, envMap: ENV, ...o }); shiny.push([m, k]); return m };
const memo = fn => { const seen = new Map(); return (...a) => { const k = a.join(); return seen.get(k) || (seen.set(k, fn(...a)), seen.get(k)) } }; // the same small part is built once and reused; never reshape one in place
const rbox = memo((w, h, d, q = Math.min(w, h, d) * .28, n = 3) => new RoundedBoxGeometry(w, h, d, SMALL ? Math.min(n, 1) : n, q)), wire = (pts, q, n = 24, m = 6, loop = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(a => V(...a)), loop), n, q, m, loop), rod = (a, b, q, m = 6) => new THREE.TubeGeometry(new THREE.LineCurve3(V(...a), V(...b)), 1, q, m), cyl = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n);
const canvasTx = (w, h, fn, u = 1, v = 1) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; fn(cv.getContext('2d')); const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(u, v); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t };
function loft(rows, { n = 36, m = 30, pow = 2.6, half = 0 } = {}) { // a smooth skin through cross-sections: x, half width, height above, depth below, centre height
  const at = u => { const f = u * (rows.length - 1), i = Math.min(Math.floor(f), rows.length - 2), t = f - i, [a, b, c, d] = [i - 1, i, i + 1, i + 2].map(k => rows[clamp(k, 0, rows.length - 1)]); return b.map((v, k) => .5 * (2 * v + (c[k] - a[k]) * t + (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * t * t + (3 * v - a[k] - 3 * c[k] + d[k]) * t * t * t)) };
  const pos = [], uv = [], id = [], a0 = half < 0 ? Math.PI : 0, len = half ? Math.PI : Math.PI * 2, e = 2 / pow, sg = v => Math.sign(v) * Math.abs(v) ** e;
  for (let i = 0; i <= n; i++) { const [x, w, up, down, y] = at(i / n); for (let j = 0; j <= m; j++) { const a = a0 + len * j / m, c = Math.cos(a), q = Math.sin(a); pos.push(x, y + (q > 0 ? up : down) * sg(q), Math.max(0, w) * sg(c)); uv.push(i / n, j / m) } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; id.push(a, b, a + 1, b, b + 1, a + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); g.computeVertexNormals(); return g;
}

const live = m => { m.userData.live = 1; return m };
const M4 = new THREE.Matrix4(), N3 = new THREE.Matrix3();
function join(list, mapped) { // copies moved geometry straight into one set of arrays
  let nv = 0, ni = 0; for (const [g] of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), T = mapped && new Float32Array(nv * 2), I = new Uint32Array(ni); let v = 0, k = 0;
  for (const [g, m] of list) {
    const p = g.attributes.position.array, n = g.attributes.normal.array, t = mapped && g.attributes.uv && g.attributes.uv.array, c = g.attributes.position.count, e = m.elements, q = N3.getNormalMatrix(m).elements, flip = m.determinant() < 0;
    for (let i = 0, o = v * 3; i < c * 3; i += 3, o += 3) { const x = p[i], y = p[i + 1], z = p[i + 2], a = n[i], b = n[i + 1], d = n[i + 2]; P[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; const A = q[0] * a + q[3] * b + q[6] * d, B = q[1] * a + q[4] * b + q[7] * d, D = q[2] * a + q[5] * b + q[8] * d, l = Math.sqrt(A * A + B * B + D * D) || 1; N[o] = A / l; N[o + 1] = B / l; N[o + 2] = D / l }
    if (t) T.set(t.subarray(0, c * 2), v * 2); const from = k; if (g.index) { const x = g.index.array; for (let i = 0; i < x.length; i++) I[k++] = x[i] + v } else for (let i = 0; i < c; i++) I[k++] = v + i; if (flip) for (let i = from; i < k; i += 3) { const x = I[i]; I[i] = I[i + 1]; I[i + 1] = x } v += c;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); if (T) g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
function bake(g) { // joins every still mesh in a group that shares a material, so the page draws far fewer objects
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), sets = new Map();
  g.traverse(m => { if (!m.isMesh || m.isInstancedMesh || Array.isArray(m.material)) return; for (let q = m; q && q !== g; q = q.parent) if (q.userData.live) return; const k = m.material.uuid + m.castShadow; sets.has(k) || sets.set(k, []); sets.get(k).push(m) });
  for (const ms of sets.values()) {
    if (ms.length < 2) continue;
    const geo = join(ms.map(m => [m.geometry, M4.clone().multiplyMatrices(inv, m.matrixWorld)]), !!ms[0].material.map);
    const one = add(geo, ms[0].material, 0, 0, 0, g); one.castShadow = ms[0].castShadow; ms.forEach(m => m.removeFromParent());
  }
}
const tint = (geo, hex) => { const q = geo.index ? geo.toNonIndexed() : geo; q.deleteAttribute('uv'); const c = C(hex), a = new Float32Array(q.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) c.toArray(a, i); return q.setAttribute('color', new THREE.BufferAttribute(a, 3)) };
const windy = (m, k) => { m.onBeforeCompile = s => { s.uniforms.wt = U.t; s.vertexShader = 'uniform float wt;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
 vec2 wp=instanceMatrix[3].xz;float wv=max(position.y,0.)*${k.toFixed(2)}*(sin(wt*1.5+wp.x*1.3+wp.y)+.5*sin(wt*2.7+wp.x*3.));transformed.x+=wv;transformed.z+=wv*.5;`) }; return m };
const ROAD = [[-10.75, 4.9], [-10.95, 6.55], [-10.2, 7.35], [-8.9, 7.62], [-7.45, 7.0], [-5.7, 6.3], [-4.2, 5.45], [-2.4, 4.35], [-1.5, 3.55], [-.95, 2.75]], ROAD2 = [[1.75, 1.15], [2.3, .75], [3.2, .15], [4.5, -.45], [5.3, -1.1]];
const road = new THREE.CatmullRomCurve3(ROAD.map(([x, z]) => V(x, 0, z))), roadPts = road.getSpacedPoints(200), road2 = new THREE.CatmullRomCurve3(ROAD2.map(([x, z]) => V(x, 0, z))).getSpacedPoints(70), roads = [...roadPts, ...road2].filter((_, i) => i % 2 === 0);
const offRoad = (x, z, r) => roads.every(q => (q.x - x) ** 2 + (q.z - z) ** 2 > r * r);
function lane() {
  const pos = [], idx = []; let n = 0;
  const strip = (pts, w, up) => { let open = false; for (let i = 0; i < pts.length; i++) { const q = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / l * w, nz = (b.x - a.x) / l * w; if (sd(q.x, q.z) < .1) { open = false; continue } for (const k of [-1, 1]) { const x = q.x + nx * k, z = q.z + nz * k; pos.push(x, Math.max(height(x, z), height(q.x, q.z) - .01) + up, z) } if (open) idx.push(n - 2, n, n - 1, n - 1, n, n + 1); open = true; n += 2 } };
  strip(roadPts, .055, .022); strip(road2, .055, .022); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  add(g, std({ color: '#efe3d2', side: THREE.DoubleSide, flatShading: false })).castShadow = false;
  const pink = std({ color: '#f58fa4', flatShading: false, roughness: .5 }), pale = std({ color: '#fff' }), glass = glow('#ffe6a8', '#33505e'), tyre = std({ color: '#222d33' }); // Bermuda's buses are pink
  for (let i = 0; i < 3; i++) { const b = live(new THREE.Group()); world.add(b); add(new THREE.BoxGeometry(.15, .046, .05), pink, 0, .042, 0, b); add(new THREE.BoxGeometry(.142, .018, .052), glass, 0, .058, 0, b); add(new THREE.BoxGeometry(.146, .008, .048), pale, 0, .071, 0, b); for (const x of [-.045, .045]) for (const z of [-1, 1]) add(new THREE.CylinderGeometry(.012, .012, .008, 10).rotateX(Math.PI / 2), tyre, x, .014, z * .024, b); bake(b); buses.push([b, i * .31 + .1]) }
}
const buses = [];

function island() {
  const s = SMALL ? .115 : .082, nx = Math.ceil(B.w / s), nz = Math.ceil(B.h / s), pts = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = B.x0 + (i + (hash(i, j) - .5) * .6) * s, z = B.z0 + (j + (hash(j, i + 9) - .5) * .6) * s, d = near2(x, z);
    pts.push([x, d < -.5 ? -.2 : height(x, z, d), z, d]);
  }
  const at = (i, j) => pts[clamp(j, 0, nz) * (nx + 1) + clamp(i, 0, nx)];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const q = at(i, j); if (q[3] < -.4) { q.push(0, 1, 0); continue } const l = at(i - 1, j), r = at(i + 1, j), u = at(i, j - 1), b = at(i, j + 1), n = V(-(r[1] - l[1]) / (r[0] - l[0] || 1), 1, -(b[1] - u[1]) / (b[2] - u[2] || 1)).normalize(); q.push(n.x, n.y, n.z) }
  const pos = [], nor = [], col = [], wet = C('#dba892'), sand = C('#f9cdb9'), pale = C('#fde6d6'), g1 = C('#9cc47d'), g2 = C('#74ad6a'), g3 = C('#4f8f62'), rock = C('#cdbba6'), rock2 = C('#b7a596'), turf = C(), c = C(), face = V(0, 0, 0), e1 = V(0, 0, 0), e2 = V(0, 0, 0);
  const tri = (a, b, e) => {
    const d = (a[3] + b[3] + e[3]) / 3; if (Math.max(a[3], b[3], e[3]) < -.3) return;
    const k = hash(a[2], a[0]), n = noise(a[0] * 1.7, a[2] * 1.7) + (hash(a[0], a[2]) - .5) * .22, wood = noise(a[0] * 1.6, a[2] * 1.6), steep = 1 - (a[5] + b[5] + e[5]) / 3;
    turf.copy(n > .55 ? g1 : g2).lerp(g3, n < .33 ? .6 : clamp((wood - .34) * 2.2) * .5).lerp(k > .5 ? rock : rock2, ease(.27, .46, steep + (k - .5) * .1) * .85); // bare limestone where it is steep
    face.crossVectors(e1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), e2.set(e[0] - a[0], e[1] - a[1], e[2] - a[2])).normalize();
    for (const q of [a, b, e]) { const v = q[3] + (noise(q[0] * 4, q[2] * 4) - .5) * .06; c.copy(wet).lerp(sand, ease(.0, .07, v)).lerp(pale, ease(.04, .14, v) * .7 + k * .14).lerp(turf, ease(.155, .225, v)); pos.push(q[0], q[1], q[2]); col.push(c.r, c.g, c.b); e1.set(q[4], q[5], q[6]).lerp(face, .3).normalize(); nor.push(e1.x, e1.y, e1.z) }
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = at(i, j), b = at(i + 1, j), e = at(i, j + 1), f = at(i + 1, j + 1); tri(a, e, b); tri(b, e, f) }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  add(g, std({ vertexColors: true, flatShading: false, roughness: .95 })).castShadow = false;
}

const lit = []; // materials that glow after dark
const glow = (hex, day = '#38505c') => { const m = new THREE.MeshBasicMaterial({ color: day }); lit.push([m, C(day), C(hex)]); return m };
function scatter() {
  const free = (x, z, r) => Object.values(PADS).every(([px, pz, pr]) => Math.hypot(x - px, z - pz) > pr + r);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = V(0, 1, 0), homes = [], T1 = [], T2 = [], palms = [], rocks = [], shades = [];
  const spot = () => { const x = B.x0 + rnd() * B.w, z = B.z0 + rnd() * B.h; return [x, z, near2(x, z)] };
  for (let n = 0; n < 9000 && homes.length < 300; n++) { const [x, z, d] = spot(); if (d > .24 && free(x, z, .12) && offRoad(x, z, .16) && homes.every(h => Math.hypot(h[0] - x, h[2] - z) > .27)) homes.push([x, height(x, z, d), z]) }
  const clear = (x, z, r) => homes.every(h => (h[0] - x) ** 2 + (h[2] - z) ** 2 > r * r) && offRoad(x, z, .1);
  for (let n = 0; n < 30000 && T1.length + T2.length < 1500; n++) { const [x, z, d] = spot(); if (d > .24 && free(x, z, 0) && noise(x * 1.6, z * 1.6) > .32 && clear(x, z, .15)) (noise(x * .8 + 5, z * .8) > .62 ? T2 : T1).push([x, height(x, z, d), z]) }
  for (let n = 0; n < 30000 && palms.length < 300; n++) { const [x, z, d] = spot(); if (d > .13 && d < .3 && free(x, z, .05) && clear(x, z, .13)) palms.push([x, height(x, z, d), z]) }
  for (let n = 0; n < 40000 && rocks.length < 420; n++) { const [x, z, d] = spot(); if (d > -.16 && d < .05 && noise(x * 1.1 + 2, z * 1.1) > .5) rocks.push([x, d, z]) }
  for (let n = 0; n < 40000 && shades.length < 90; n++) { const [x, z, d] = spot(); if (d > .07 && d < .14 && noise(x * .9 + 8, z * .9 + 2) > .52 && shades.every(h => Math.hypot(h[0] - x, h[2] - z) > .12)) shades.push([x, height(x, z, d), z]) }
  const inst = (geo, mat, list, put, paint) => { const m = new THREE.InstancedMesh(geo, mat, list.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; list.forEach((a, i) => { const [p, s, r = rnd() * 6.3] = put(a, i); m.setMatrixAt(i, M.compose(p, r.isQuaternion ? r : Q.setFromAxisAngle(up, r), s)); paint && m.setColorAt(i, C(paint(i))) }); world.add(m); return m };
  // Houses: painted walls, white stepped roofs, a chimney, shutters and a door
  const turn = homes.map(([x, , z]) => { let b = 9, a = 0; roads.forEach(q => { const d = Math.hypot(q.x - x, q.z - z); if (d < b) { b = d; a = Math.atan2(-(q.z - z), q.x - x) + Math.PI / 2 } }); return b < 1.2 ? a : rnd() * 6.3 }), size = homes.map(() => .85 + rnd() * .45), at = ([x, y, z], i) => [V(x, y, z), V(size[i], size[i], size[i]), turn[i]];
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), step = (w, d, y, h) => new THREE.CylinderGeometry(.5, .62, 1, 4, 1).rotateY(Math.PI / 4).scale(w * 1.28, h, d * 1.28).translate(0, y, 0);
  const paint = ['#ffb3a7', '#ffd9a0', '#a8dcd9', '#f7f2ea', '#f59d9d', '#c9e2b0', '#b9cdf0', '#ffc6d3'];
  inst(mergeGeometries([box(.16, .1, .11, 0, .045, 0), box(.08, .075, .08, .05, .032, .08)]), std({}), homes, at, i => paint[i % paint.length]);
  inst(mergeGeometries([step(.13, .09, .104, .018), step(.095, .06, .12, .016), step(.055, .03, .135, .015), box(.024, .06, .024, -.055, .13, .012), step(.07, .07, .077, .014), step(.04, .04, .09, .013)]), std({ color: '#ffffff' }), homes, at);
  inst(mergeGeometries([box(.024, .028, .113, -.05, .058, 0), box(.024, .028, .113, .05, .058, 0), box(.163, .03, .026, 0, .055, -.012), box(.03, .028, .003, .05, .042, .1205)]), glow('#ffd58a'), homes, at).castShadow = false;
  inst(mergeGeometries([box(.02, .05, .114, -.012, .022, 0), box(.006, .032, .115, -.0665, .058, 0), box(.006, .032, .115, -.0335, .058, 0)]), std({ color: '#2f6f73' }), homes, at).castShadow = false;
  // Trees that move in the wind, shaded darker underneath
  const deep = (q, lo, hi) => { const a = q.attributes.position, c = q.attributes.color; for (let i = 0; i < a.count; i++) { const k = mix(.62, 1.12, ease(lo, hi, a.getY(i))); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * mix(1, k, .85)) } return q };
  const ball = (r, x, y, z, h) => deep(tint(new THREE.IcosahedronGeometry(r, 1).scale(1, .85, 1).translate(x, y, z), h), .03, .14), stem = (r, h, c) => tint(new THREE.CylinderGeometry(r * .7, r, h, 5).translate(0, h / 2, 0), c);
  const leaf = windy(std({ vertexColors: true }), .16), greens = ['#6fae6b', '#8fc476', '#5c9c68', '#a6cf7f'];
  const lift = s => ([x, y, z]) => { const k = s + rnd() * s * 1.1; return [V(x, y - .006, z), V(k, k * (.9 + rnd() * .4), k)] };
  inst(mergeGeometries([stem(.011, .06, '#8a6a4f'), ball(.056, 0, .083, 0, '#a8c890'), ball(.041, .038, .068, .014, '#8cb57c'), ball(.036, -.03, .064, -.024, '#98be84'), ball(.03, .004, .116, .012, '#c2dba0')]), leaf, T1, lift(.72), i => greens[i % 4]);
  const cone = (r, h, y, c) => deep(tint(new THREE.ConeGeometry(r, h, 8).translate(0, y, 0), c), y - h * .75, y + h * .45);
  inst(mergeGeometries([stem(.01, .05, '#7a5b45'), cone(.05, .08, .075, '#7fae88'), cone(.039, .07, .115, '#8dbb92'), cone(.025, .06, .155, '#a2cba0')]), leaf, T2, lift(.75), i => ['#5f9d78', '#4f8d6e'][i % 2]);
  const frond = a => { const p = [], n = 5; for (let i = 0; i < n; i++) { const f = u => [Math.sin(u * 2.1) * .085, .165 + .03 * Math.sin(u * 3) - u * u * .05, .02 * Math.sin(Math.PI * Math.min(1, u * .9 + .12))], [x, y, w] = f(i / n), [X, Y, W] = f((i + 1) / n); for (const k of [-1, 1]) p.push(x, y, 0, X, Y, 0, x, y - .009, w * k, X, Y, 0, X, Y - .009, W * k, x, y - .009, w * k) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return tint(g.rotateY(a), a % 2 > 1 ? '#7fbf6d' : '#5da765').translate(.022, 0, 0) };
  const trunk = tint(new THREE.CylinderGeometry(.005, .009, .17, 6, 5).translate(0, .085, 0), '#a88763'), tp = trunk.attributes.position; for (let i = 0; i < tp.count; i++) tp.setX(i, tp.getX(i) + (tp.getY(i) / .17) ** 2 * .022);
  inst(mergeGeometries([trunk, ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => frond(i * .785 + (i % 2) * .2)), tint(new THREE.IcosahedronGeometry(.011, 0).translate(.022, .158, 0), '#8a5a35')]), windy(std({ vertexColors: true, side: THREE.DoubleSide }), .11), palms, ([x, y, z]) => { const k = .85 + rnd() * .75; return [V(x, y - .006, z), V(k, k, k)] });
  inst(new THREE.DodecahedronGeometry(.05, 0), std({}), rocks, ([x, d, z]) => { const k = .4 + rnd() * rnd() * 1.7; return [V(x, Math.max(d * .4, -.01), z), V(k * 1.3, k * .75, k)] }, i => ['#e9c5b4', '#d9b3a6', '#f2d6c6', '#c9a9a0'][i % 4]);
  const lean = new THREE.Quaternion(), tilt = () => lean.setFromEuler(new THREE.Euler((rnd() - .5) * .4, rnd() * 6, (rnd() - .5) * .4)).clone(), one = V(1, 1, 1);
  inst(mergeGeometries([new THREE.ConeGeometry(.036, .016, 8).translate(0, .064, 0), new THREE.CylinderGeometry(.002, .002, .06, 4).translate(0, .03, 0)]), std({}), shades, ([x, y, z]) => [V(x, y, z), one, tilt()], i => ['#ff7f6b', '#ffffff', '#ffd27a', '#4cc3bd'][i % 4]);
  inst(new THREE.BoxGeometry(.05, .004, .022), std({}), shades, ([x, y, z]) => [V(x + .03, y + .005, z + .02), one], i => ['#ffffff', '#4cc3bd', '#ff9d8a', '#ffe2a6'][i % 4]);
  const keep = seed; seed = 515; const bushes = [];
  homes.forEach(([x, , z], i) => { for (let k = 0; k < 3; k++) { const a = rnd() * 6.3, r = (.12 + rnd() * .04) * size[i], bx = x + Math.cos(a) * r, bz = z + Math.sin(a) * r, d = near2(bx, bz); if (d > .2 && free(bx, bz, .02) && offRoad(bx, bz, .075)) bushes.push([bx, height(bx, bz, d), bz]) } });
  const bud = ['#ff6f91', '#ff9db0', '#ff8a5c', '#fff1f3', '#d667b8'], lobe = (r, x, y, z, h) => tint(new THREE.IcosahedronGeometry(r, 1).scale(1, .85, 1).translate(x, y, z), h), shrub = c => { const q = [lobe(.03, 0, .018, 0, '#4f8a4f'), lobe(.022, .022, .013, .01, '#457c48'), lobe(.021, -.019, .014, -.013, '#5b9756')]; for (let i = 0; i < 16; i++) { const a = i * 2.4, u = .1 + i / 18, w = Math.sqrt(1 - u * u); q.push(tint(new THREE.OctahedronGeometry(.0046, 0).translate(Math.cos(a) * w * .029, .018 + u * .0255, Math.sin(a) * w * .029), c)) } return mergeGeometries(q) };
  bud.forEach((c, k) => { const l = bushes.filter((_, i) => i % 5 === k); inst(shrub(c), leaf, l, ([x, y, z]) => { const q = .75 + rnd() * .6; return [V(x, y - .004, z), V(q, q, q)] }).castShadow = false });
  const moor = []; for (let n = 0; n < 20000 && moor.length < 13; n++) { const [x, z, d] = spot(); if (d < -.42 && d > -.95 && x < 6 && Math.hypot(x + 2, z - 13) > 8.3 && moor.every(q => Math.hypot(q[0] - x, q[1] - z) > 1)) moor.push([x, z]) }
  moor.push([-6.2, -5.2], [1.4, -7.5], [-12.5, -2.2], [16.5, 1.5], [-15.6, 11.5]);
  const flat = (pts, c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); g.computeVertexNormals(); return tint(g, c) }, shell = new THREE.SphereGeometry(1, 14, 6, 0, 7, Math.PI / 2, Math.PI / 2).scale(.17, .06, .045).translate(0, .035, 0);
  fleet = inst(mergeGeometries([tint(shell, '#ffffff'), tint(new THREE.CylinderGeometry(1, 1, .004, 14).scale(.168, 1, .044).translate(0, .034, 0), '#d9a878'), tint(new THREE.BoxGeometry(.1, .022, .045).translate(.01, .046, 0), '#f4f7f7'), tint(new THREE.CylinderGeometry(.002, .003, .42, 5).translate(.03, .24, 0), '#e9e4da'), flat([[.025, .08, 0], [-.14, .08, .02], [.025, .43, 0]], '#ffffff'), flat([[.16, .05, 0], [.04, .075, .015], [.032, .39, 0]], '#ffffff')]), std({ vertexColors: true, side: THREE.DoubleSide, emissive: '#fff', emissiveIntensity: .22 }), moor, ([x, z]) => [V(x, 0, z), V(1, 1, 1)], i => ['#ffffff', '#ffe9d6', '#d8f0ef', '#ffd9d2'][i % 4]); fleet.userData.at = moor.map(([x, z], i) => [x, z, rnd() * 6.3, i < 13 ? .72 + rnd() * .3 : 1.5]);
  seed = keep; docks();
}
let fleet;
function docks() { // small piers with boats tied up alongside
  const wood = std({ color: '#c9a079' }), white = std({ color: '#fff' }), paint = ['#ff7f6b', '#4cc3bd', '#ffd27a', '#ffffff', '#7ea6e0'], g = new THREE.Group(); world.add(g); let n = 0;
  for (const [x0, z0] of [[-3.2, 6.6], [-5.4, 7.6], [-9.2, 5.3], [-8.6, 3.0], [-3.6, 3.0], [-1.6, 1.4], [2.3, .1], [2.2, -1.9], [6.6, -1.6], [7.4, -4.3], [10.3, -4.4], [8.0, -8.0], [3.0, 1.2], [-11.7, 5.4]]) {
    let x = x0, z = z0, gx, gz; for (let k = 0; k < 30; k++) { const e = .02; gx = sd(x + e, z) - sd(x - e, z); gz = sd(x, z + e) - sd(x, z - e); const l = Math.hypot(gx, gz) || 1; gx /= l; gz /= l; const d = sd(x, z); x -= gx * d * .7; z -= gz * d * .7 }
    if (Object.values(PADS).some(([a, b, r]) => Math.hypot(a - x, b - z) < r * .8)) continue;
    const q = new THREE.Group(); q.position.set(x, 0, z); q.rotation.y = Math.atan2(gz, -gx); g.add(q);
    add(new THREE.BoxGeometry(.62, .012, .075), wood, .16, .05, 0, q); for (let i = 0; i < 5; i++) for (const k of [-1, 1]) add(new THREE.CylinderGeometry(.006, .006, .13, 5), wood, i * .115, .02, k * .036, q);
    for (const k of [-1, 1]) if (rnd() < .85) { const b = live(new THREE.Group()); b.position.set(.22 + rnd() * .2, .012, k * .085); q.add(b); const h = new THREE.SphereGeometry(1, 10, 6, 0, 7, Math.PI / 2, Math.PI / 2).scale(.085, .035, .032); add(h, std({ color: paint[n++ % 5], side: THREE.DoubleSide, flatShading: false }), 0, .018, 0, b); add(new THREE.BoxGeometry(.012, .005, .056), white, .01, .013, 0, b); bobs.push([b, rnd() * 6]) }
  }
  bake(g);
}
const bobs = [];

// ---------- birds and dolphins ----------
let frothTx; const froth = () => { // a ring of broken foam
  if (frothTx) return frothTx; const cv = document.createElement('canvas'), k = cv.getContext('2d'); cv.width = cv.height = 256; for (let i = 0; i < 520; i++) { const a = hash(i, 1) * 6.283, b = hash(i, 2), r = 100 + (hash(i, 3) + hash(i, 4) - 1) * 24 - b * b * 34, q = 3 + hash(i, 5) * 9, g = k.createRadialGradient(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 0, 128 + Math.cos(a) * r, 128 + Math.sin(a) * r, q); g.addColorStop(0, `rgba(255,255,255,${.5 * (.4 + .6 * noise(Math.cos(a) * 3 + 9, Math.sin(a) * 3 + 9))})`); g.addColorStop(1, 'rgba(255,255,255,0)'); k.fillStyle = g; k.fillRect(128 + Math.cos(a) * r - q, 128 + Math.sin(a) * r - q, q * 2, q * 2) }
  return frothTx = new THREE.CanvasTexture(cv) };
let gulls, pod = [], podT = 0, moved = 0;
function animals() {
  const w = [], lift = x => .03 * Math.sin(Math.min(1, x / .07) * 1.57) - Math.max(0, x - .07) * .28, q = (x, z, k) => [x * k, lift(x), z]; // wing: root, wrist, tip
  for (const k of [-1, 1]) { const a = q(.006, -.024, k), b = q(.006, .02, k), c = q(.065, -.03, k), d = q(.065, .008, k), e = q(.135, .012, k); w.push(...a, ...c, ...b, ...b, ...c, ...d, ...c, ...e, ...d) }
  const wings = new THREE.BufferGeometry(); wings.setAttribute('position', new THREE.Float32BufferAttribute(w, 3)); wings.computeVertexNormals();
  const plain = g => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q }, g = mergeGeometries([wings, plain(new THREE.SphereGeometry(1, 10, 8).scale(.0105, .0105, .042)), plain(new THREE.SphereGeometry(.0092, 8, 6).translate(0, .004, -.041)), plain(new THREE.ConeGeometry(.012, .03, 6).rotateX(-Math.PI / 2).scale(1, .3, 1).translate(0, 0, .05))]);
  const m = new THREE.MeshLambertMaterial({ color: '#fff', emissive: '#cfd9dc', emissiveIntensity: .35, side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.wt = U.t; s.vertexShader = 'uniform float wt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph=float(gl_InstanceID)*1.7;transformed.y+=max(0.,abs(position.x)-.012)*sin(wt*7.+ph)*.55*(.35+.65*smoothstep(-.2,.6,sin(wt*.7+ph)));') };
  gulls = new THREE.InstancedMesh(g, m, 20); gulls.frustumCulled = false; scene.add(gulls);
  const skinny = std({ color: '#6f8ea3', flatShading: false, roughness: .35 }), belly = std({ color: '#dfe9ec', flatShading: false, roughness: .4 });
  for (let i = 0; i < 3; i++) { const d = new THREE.Group(); d.visible = false; scene.add(d); add(new THREE.SphereGeometry(1, 16, 12).scale(.15, .04, .036), skinny, 0, 0, 0, d); add(new THREE.SphereGeometry(1, 12, 8).scale(.115, .03, .03), belly, .01, -.013, 0, d); add(new THREE.ConeGeometry(.013, .06, 8).rotateZ(-Math.PI / 2), skinny, .165, -.004, 0, d); add(new THREE.ConeGeometry(.02, .042, 12).scale(1, 1, .22).rotateZ(.55), skinny, -.018, .047, 0, d); add(new THREE.CapsuleGeometry(.013, .05, 4, 8).rotateZ(Math.PI / 2), skinny, -.15, 0, 0, d); for (const k of [-1, 1]) { add(new THREE.SphereGeometry(1, 10, 6).scale(.013, .004, .034).rotateY(k * -.55), skinny, -.192, 0, k * .026, d); add(new THREE.SphereGeometry(1, 10, 6).scale(.014, .004, .032).rotateY(k * -.6), skinny, .055, -.018, k * .04, d) } bake(d); const s = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', map: froth(), transparent: true, depthWrite: false })); s.position.y = .012; scene.add(s); pod.push([d, s]) }
}
const GM = new THREE.Matrix4(), GE = new THREE.Euler(), GQ = new THREE.Quaternion();
function move(t, night, hi) {
  const gone = t - moved, dt = moved < 0 || gone > .1 || gone < 0 ? .016 : Math.min(gone, .05); moved = t; // after a pause the animals carry on from where they were
  surface(dt);
  for (let i = 0; i < 20; i++) { const home = [[-6.6, 1.75, 8.2], [-.8, 1.7, 7], [-10.6, 2.0, 5.2], [3.6, 1.15, -.4], [7.2, 2.5, -4.2]][i % 5], a = t * (.22 + (i % 7) * .025) + i * 2.1, r = .8 + (i * 37 % 10) * .13, s = (1.05 + (i % 3) * .2) * (1 - night); GM.compose(tmp2.set(home[0] + Math.cos(a) * r * 1.3, home[1] + Math.sin(t * .4 + i) * .16 + (i % 4) * .13, home[2] + Math.sin(a) * r), GQ.setFromEuler(GE.set(0, -a + Math.PI, .32)), tmp3.set(s, s, s)); gulls.setMatrixAt(i, GM) } gulls.instanceMatrix.needsUpdate = true;
  fleet.userData.at.forEach(([x, z, a, k], i) => { const c = k > 1.2 ? t * .035 : 0; GM.compose(tmp2.set(x + Math.sin(c + a) * (k > 1.2 ? 1.6 : 0), Math.sin(t * 1.3 + a) * .006 - .004, z), GQ.setFromEuler(GE.set(Math.sin(t * 1.1 + a * 2) * .05, a + Math.sin(t * .15 + a) * .2, 0)), tmp3.set(k, k, k)); fleet.setMatrixAt(i, GM) }); fleet.instanceMatrix.needsUpdate = true;
  for (const [b, o] of bobs) { b.position.y = .012 + Math.sin(t * 1.6 + o) * .005; b.rotation.x = Math.sin(t * 1.2 + o) * .09 }
  for (const [b, o] of buses) { const u = 1 - Math.abs(((t * .008 + o) % 1) * 2 - 1), k = ((t * .008 + o) % 1) < .5 ? 1 : -1, q = road.getPointAt(clamp(u * .94 + .03)), a = road.getTangentAt(clamp(u * .94 + .03)); b.position.set(q.x - a.z * .024 * k, height(q.x, q.z) + .022, q.z + a.x * .024 * k); b.rotation.y = Math.atan2(-a.z, a.x) }
  const here = 1 - ease(1.25, 1.45, p) + ease(4.6, 4.8, p); podT += dt; pod.forEach((q, i) => { // they keep pace beside the boat; a leap stays where it began, however the page scrolls
    const [d, s] = q, c = 3.4, n = (podT + i * 1.13) / c, turn = Math.floor(n), k = n - turn - .08, up = k / .36; if (q.turn !== turn) { q.turn = turn; q.on = here > .5; (q.from ||= new THREE.Vector4()).copy(U.boat.value) }
    const on = q.on && !calm.matches, f = q.from, side = (.95 + i * .1) * SIDE, put = (m, al) => { m.position.x = f.x + f.z * al + f.w * side; m.position.z = f.y + f.w * al - f.z * side }, v = up * 2 - 1; d.visible = on && up < 1.22; s.visible = on && k > .02 && k < .62;
    put(d, -.35 - i * .62 + v * .375); d.position.y = .24 - .3 * v * v; d.rotation.set(0, Math.atan2(-f.w, f.z), -v * .95, 'YXZ');
    const land = k > .34, a = land ? (k - .34) / .28 : k / .28; put(s, -.35 - i * .62 + (land ? .375 : -.375)); s.scale.setScalar(.03 + Math.max(0, a) * .17); s.material.opacity = Math.max(0, .75 * (1 - a)) });
}
// ---------- a humpback: its back rolls out of the water, it blows, then lifts its tail and slips under. At sunset it jumps first ----------
let humpback, blow, splash, foamA, foamB, dive = null; const BEND = { value: 0 };
const spray = (n, tall, wide, size) => { // droplets thrown up and falling back; k runs from 0 to 1
  const a = [], b = []; for (let i = 0; i < n; i++) { const q = rnd() * 6.283, s = Math.sqrt(rnd()); a.push(Math.cos(q) * s, .55 + rnd() * .45, Math.sin(q) * s); b.push(rnd()) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.setAttribute('s', new THREE.Float32BufferAttribute(b, 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 0 }, h: PX, night: U.night }, vertexShader: `attribute float s;uniform float k,h;varying float a;void main(){float q=clamp(k*1.25-s*.25,0.,1.);vec3 v=vec3(position.x*${wide.toFixed(3)}*(.12+q*.88),${tall.toFixed(3)}*position.y*(q*3.4-q*q*3.4),position.z*${wide.toFixed(3)}*(.12+q*.88));a=smoothstep(0.,.06,q)*(1.-smoothstep(.45,1.,q));vec4 e=modelViewMatrix*vec4(v,1.);gl_Position=projectionMatrix*e;gl_PointSize=h*length(modelMatrix[0].xyz)*${size.toFixed(3)}*(.5+s*.6+q*.7)/-e.z;}`, fragmentShader: 'uniform float night;varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(mix(vec3(1.),vec3(.45,.52,.68),night),a*.62*smoothstep(1.,.25,d));}' }));
  m.frustumCulled = false; m.visible = false; scene.add(m); return m };
function whale() {
  seed = 77; humpback = new THREE.Group(); humpback.visible = false; scene.add(humpback);
  const flex = m => { m.onBeforeCompile = s => { s.uniforms.bn = BEND; s.vertexShader = 'uniform float bn;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y-=bn*position.x*position.x;') }; return m };
  const hide = flex(std({ color: '#fff', vertexColors: true, flatShading: false, roughness: .42 })), slate = flex(std({ color: '#3d566b', flatShading: false, roughness: .42, side: THREE.DoubleSide })), pale = flex(std({ color: '#e3ebec', flatShading: false, roughness: .5, side: THREE.DoubleSide })), black = flex(std({ color: '#16222c', flatShading: false, roughness: .2 }));
  // Body: rings along the length, dark above and pale below, with the pleats of the throat
  const line = new THREE.CatmullRomCurve3([[.64, .012, -.012], [.61, .046, -.012], [.53, .078, -.01], [.4, .104, -.012], [.22, .124, -.01], [.02, .122, 0], [-.18, .096, .008], [-.35, .06, .012], [-.49, .032, .008], [-.6, .019, 0]].map(a => V(...a))), n = 44, m = 40, pos = [], col = [], id = [], top = C('#3d566b'), under = C('#e3ebec'), fold = C('#9fb2bb'), c = C();
  for (let i = 0; i <= n; i++) { const q = line.getPoint(i / n); for (let j = 0; j <= m; j++) { const a = j / m * Math.PI * 2, y = Math.cos(a), z = Math.sin(a), jaw = q.x > .14 ? -.12 : mix(-.5, -.12, clamp((q.x + .35) / .49)); pos.push(q.x, q.z + y * q.y * (y < 0 ? 1.06 : .92), z * q.y); const low = ease(jaw + .07, jaw - .07, y); c.copy(top).lerp(under, low); if (low > .6 && q.x > -.08 && j % 2) c.lerp(fold, .85 * ease(-.08, .06, q.x)); col.push(c.r, c.g, c.b) } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; id.push(a, a + 1, b, b, a + 1, b + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(id); g.computeVertexNormals(); hide.side = THREE.DoubleSide; add(g, hide, 0, 0, 0, humpback);
  // Flukes, long white flippers, the small back fin, eyes and the knobs on the head
  const tail = (k, z) => { const s = new THREE.Shape(); s.moveTo(.06, 0); s.quadraticCurveTo(.03, .07 * k, -.045, .215 * k); s.quadraticCurveTo(-.075, .1 * k, -.07, .055 * k); s.quadraticCurveTo(-.07, .02 * k, -.045, 0); s.quadraticCurveTo(-.07, -.02 * k, -.07, -.055 * k); s.quadraticCurveTo(-.075, -.1 * k, -.045, -.215 * k); s.quadraticCurveTo(.03, -.07 * k, .06, 0); return new THREE.ExtrudeGeometry(s, { depth: .006, bevelEnabled: true, bevelSize: .004, bevelThickness: .005, bevelSegments: 2, curveSegments: 14 }).rotateX(Math.PI / 2).translate(0, z, 0) };
  add(tail(1, .003), slate, -.615, 0, 0, humpback); add(tail(.8, -.009), pale, -.612, 0, 0, humpback);
  for (const k of [-1, 1]) { const f = new THREE.Shape(); f.moveTo(.045, 0); f.quadraticCurveTo(.05, .2, -.05, .37); f.quadraticCurveTo(-.085, .36, -.075, .3); f.quadraticCurveTo(-.05, .14, -.04, 0); const q = new THREE.ExtrudeGeometry(f, { depth: .006, bevelEnabled: true, bevelSize: .007, bevelThickness: .006, bevelSegments: 2, curveSegments: 12 }).rotateX(Math.PI / 2).scale(1, 1, k); q.rotateX(k * .55); if (k < 0) q.computeVertexNormals(); add(q, pale, .25, -.055, k * .095, humpback); add(new THREE.SphereGeometry(.0085, 10, 8), black, .4, -.02, k * .1, humpback); for (let i = 0; i < 4; i++) add(new THREE.SphereGeometry(.0075, 8, 6), slate, .6 - i * .05, .034 + i * .013, k * (.02 + i * .008), humpback) }
  const fin = new THREE.Shape(); fin.moveTo(.055, 0); fin.quadraticCurveTo(-.01, .045, -.045, .042); fin.quadraticCurveTo(-.03, .02, -.04, 0); add(new THREE.ExtrudeGeometry(fin, { depth: .008, bevelEnabled: true, bevelSize: .004, bevelThickness: .004, bevelSegments: 2 }).translate(0, 0, -.004), slate, -.19, .09, 0, humpback); add(new THREE.SphereGeometry(1, 10, 6).scale(.02, .007, .013), black, .3, .101, 0, humpback); bake(humpback);
  blow = spray(130, .6, .15, .042); splash = spray(620, .5, .62, .024); const ring = () => { const s = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', map: froth(), transparent: true, depthWrite: false })); s.position.y = .014; s.visible = false; scene.add(s); return s }; foamA = ring(); foamB = ring();
}
// seconds, forward, height, pitch, roll, arch of the back
const SWIM = [[0, -.6, -.46, .22, 0, .12], [1.9, -.14, -.075, .09, 0, .2], [3.6, .22, -.06, -.16, 0, .32], [5, .44, -.13, -.6, 0, .24], [6.4, .58, -.32, -1.12, 0, .08], [7.6, .64, -.42, -1.38, 0, 0], [9.6, .66, -1.4, -1.5, 0, 0], [16, .66, -1.4, -1.5, 0, 0]], LEAP = 7;
const FINALE = [[0, -1.25, -1.35, 1.15, 0, 0], [.9, -1.05, -.5, 1.12, .1, 0], [1.8, -.66, .27, .86, .6, -.12], [2.6, -.26, .12, .26, 1.15, -.1], [3.3, -.04, -.26, -.05, 1.3, 0], [4.4, .04, -1.2, -.1, 1.3, 0], [5.6, -.6, -1.2, .2, 0, 0], ...SWIM.map(([a, ...b]) => [a + LEAP, ...b])];
const POSE = [0, 0, 0, 0, 0], HOMES = [[0, -.65, 8.93, Math.PI - .75, .95], [1, -7.99, 10.51, Math.PI - .5, .78], [5, -.95, .78, Math.PI - .5, .66]], // stop, place, heading, size, always on the near side of the boat; the last is measured from it
  TALL = [[0, -1.37, 9.9, Math.PI - .7, .8], [1, -5.95, 11.17, Math.PI - .6, .55], [5, .02, 1.62, Math.PI - .5, .5]]; // on a phone, in the open water below it
// Once it starts, a dive plays through on its own clock at one spot in the sea. Scrolling never moves or restarts it.
const nearby = () => (W / H < .9 ? TALL : HOMES).find(h => Math.abs(p - h[0]) < .45), begin = (home, s) => ({ home, s, sink: 0, scared: false, x: home[1] + (home[0] === 5 ? stopsAt.x : 0), z: home[2] + (home[0] === 5 ? stopsAt.z : 0) });
const gap = d => Math.hypot(U.boat.value.x - d.x, U.boat.value.y - d.z), inView = d => [-1.2, 0, 1].some(k => { tmp.set(d.x + Math.cos(d.home[3]) * d.home[4] * k, 0, d.z - Math.sin(d.home[3]) * d.home[4] * k).project(cam); return Math.abs(tmp.x) < 1.3 && Math.abs(tmp.y) < 1.3 && tmp.z < 1 });
function surface(dt) {
  cam.updateMatrixWorld(); const near = nearby(), still = calm.matches;
  if (still) { dive = near ? begin(near, 2.8 + (near[0] === 5 ? LEAP : 0)) : null; if (dive && gap(dive) < .6) dive = null }
  else {
    if (dive) { const end = dive.home[0] === 5 ? LEAP : 0; dive.s += dt; if (gap(dive) < .62) dive.scared = true; if (dive.scared) dive.sink = Math.min(1, dive.sink + dt * .7); // the boat is too close: it slips under
      if (dive.s >= end + 16) { if (near === dive.home) dive.s -= end + 16; else dive = null } else if (dive.sink === 1 || !inView(dive) || (dive.s > end + 9.6 && near !== dive.home)) dive = null }
    if (!dive && near && Math.abs(p - near[0]) < .15) { const d = begin(near, near[0] === 5 ? 0 : 15.2); if (gap(d) > .7) dive = d }
  }
  if (!dive) { for (const m of [humpback, blow, splash, foamA, foamB]) m.visible = false; return }
  const { home, s, x, z } = dive, jump = home[0] === 5, path = jump ? FINALE : SWIM, lead = jump ? LEAP : 0; let i = 0; while (s > path[i + 1][0]) i++; const a = path[i], b = path[i + 1], o = path[Math.max(0, i - 1)], e = path[Math.min(path.length - 1, i + 2)], d = b[0] - a[0], u = (s - a[0]) / d;
  for (let n = 1; n < 6; n++) { const m0 = i ? (b[n] - o[n]) / (b[0] - o[0]) * d : 0, m1 = i < path.length - 2 ? (e[n] - a[n]) / (e[0] - a[0]) * d : 0, u2 = u * u, u3 = u2 * u; POSE[n - 1] = (2 * u3 - 3 * u2 + 1) * a[n] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b[n] + (u3 - u2) * m1 }
  const h = home[3], size = home[4], cx = Math.cos(h) * size, sz = -Math.sin(h) * size, put = (m, al) => { m.position.x = x + cx * al; m.position.z = z + sz * al };
  humpback.visible = true; put(humpback, POSE[0]); humpback.scale.setScalar(size); humpback.position.y = (POSE[1] - ease(0, 1, dive.sink) * 1.6) * size; humpback.rotation.set(POSE[3], h, POSE[2], 'YZX'); BEND.value = POSE[4];
  const run = (m, from, len, al, y = 0) => { const k = (s - from) / len; m.visible = k > 0 && k < 1; if (m.visible) { put(m, al); m.position.y = y; m.scale.setScalar(size); m.material.uniforms.k.value = k } }; run(blow, 1.7 + lead, 2.6, .18, .06); splash.visible = false; if (jump && s < 6) (s < 2.55 ? run(splash, 1.1, 1.4, -1) : run(splash, 2.6, 2.1, -.05));
  const pool = (m, from, len, al, wide) => { const k = (s - from) / len; m.visible = k > 0 && k < 1; if (m.visible) { put(m, al); m.scale.set(size * wide * (.25 + k * .75), 1, size * wide * (.2 + k * .55)); m.rotation.y = h; m.material.opacity = .6 * (1 - k) * (1 - k) * Math.min(1, k * 8) } }; if (s < lead - 1) { pool(foamA, 1.05, 2.8, -.9, .7); pool(foamB, 2.65, 3.3, -.1, 1.3) } else { pool(foamA, 1.2 + lead, 4.2, .05, .85); pool(foamB, 5.7 + lead, 3.6, .42, .5) }
}
let stopsAt = new THREE.Vector3();
const tmp2 = new THREE.Vector3(), tmp3 = new THREE.Vector3(), SIDE = -1;

// ---------- the four places ----------
let beam; const std0 = std({ color: '#fbeee4' });
function lighthouse() {
  const [x, z, , y] = PADS.light, g = new THREE.Group(); g.position.set(x, y, z); world.add(g);
  const white = std({ color: '#fffaf3', flatShading: false }), red = std({ color: '#e4574a' });
  add(new THREE.CylinderGeometry(.075, .14, .8, 20), white, 0, .4, 0, g); add(new THREE.CylinderGeometry(.115, .115, .025, 20), red, 0, .81, 0, g);
  add(new THREE.CylinderGeometry(.055, .055, .1, 12), glow('#fff0b8', '#9fc4cc'), 0, .87, 0, g); add(new THREE.ConeGeometry(.085, .08, 16), red, 0, .96, 0, g);
  add(new THREE.BoxGeometry(.3, .13, .2), std({ color: '#ffd9a0' }), .26, .065, .04, g); add(new THREE.CylinderGeometry(.03, .23, .09, 4).rotateY(Math.PI / 4), white, .26, .175, .04, g);
  add(new THREE.CylinderGeometry(.2, .23, .035, 24), std({ color: '#e9d8cb' }), 0, .012, 0, g); const win = glow('#ffd58a'), rail = std({ color: '#fffaf3' });
  for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(.026, .045, .02), win, Math.sin(i * 1.3 + .3) * (.128 - i * .014), .2 + i * .15, Math.cos(i * 1.3 + .3) * (.128 - i * .014), g).rotation.y = i * 1.3 + .3;
  add(new THREE.BoxGeometry(.05, .085, .02), std({ color: '#2f6f73' }), 0, .07, .134, g); add(new THREE.TorusGeometry(.115, .003, 5, 32).rotateX(Math.PI / 2), rail, 0, .865, 0, g); add(new THREE.TorusGeometry(.115, .003, 5, 32).rotateX(Math.PI / 2), rail, 0, .845, 0, g);
  for (let i = 0; i < 14; i++) add(new THREE.CylinderGeometry(.0025, .0025, .045, 4), rail, Math.cos(i * .449) * .115, .845, Math.sin(i * .449) * .115, g); for (let i = 0; i < 6; i++) add(new THREE.CylinderGeometry(.003, .003, .1, 4), red, Math.cos(i * 1.047) * .056, .87, Math.sin(i * 1.047) * .056, g);
  add(new THREE.CylinderGeometry(.003, .003, .1, 4), rail, 0, 1.03, 0, g); for (let i = 0; i < 16; i++) { const a = .75 + i * .3; add(new THREE.BoxGeometry(.1, .035, .02), std0, Math.cos(a) * .42, .012, Math.sin(a) * .42, g).rotation.y = -a + Math.PI / 2 } bake(g);
  const b = new THREE.ConeGeometry(.55, 5, 24, 1, true).translate(0, -2.5, 0).rotateZ(Math.PI / 2);
  beam = new THREE.Mesh(b, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 } }, vertexShader: 'varying float d;void main(){d=length(position.xyz)/5.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float a;varying float d;void main(){gl_FragColor=vec4(1.,.9,.65,a*.3*pow(max(0.,1.-d),1.6));}' }));
  beam.position.set(x, y + .87, z); world.add(beam);
}

const hex = m => '#' + m.color.getHexString();
function figure(shirt, shorts, { arms = [-1, 1], hair = '#3b2a22', socks = shorts, face = '#d79f7c' } = {}) { // one mesh with painted parts; 'limb' says which parts swing, and from what height
  const list = [], put = (g, c, amp = 0, top = 0) => { const q = tint(g, c), a = new Float32Array(q.attributes.position.count * 2); for (let i = 0; i < a.length; i += 2) { a[i] = amp; a[i + 1] = top } q.setAttribute('limb', new THREE.BufferAttribute(a, 2)); list.push(q) };
  put(new THREE.CapsuleGeometry(.0148, .026, SMALL ? 2 : 4, SMALL ? 7 : 10).scale(1.08, 1, .76), shirt, 0, 0); put(new THREE.CylinderGeometry(.0145, .0155, .017, 10).scale(1.05, 1, .8).translate(0, -.024, 0), shorts); list.forEach(q => q.translate(0, .072, 0));
  for (const k of [-1, 1]) { put(new THREE.CylinderGeometry(.0068, .0062, .02, 8).translate(k * .0078, .036, 0), face, k, .046); put(new THREE.CylinderGeometry(.0062, .005, .026, 8).translate(k * .0078, .014, 0), socks, k, .046); put(new THREE.SphereGeometry(.0062, SMALL ? 6 : 8, SMALL ? 3 : 6).scale(1, .62, 1.55).translate(k * .0078, .004, .0035), '#2a2f36', k, .046) }
  for (const k of arms) { put(new THREE.CapsuleGeometry(.0053, .012, SMALL ? 1 : 3, SMALL ? 5 : 8).rotateZ(k * .34).translate(k * .0195, .08, 0), shirt, -k, .09); put(new THREE.CapsuleGeometry(.0042, .016, SMALL ? 1 : 3, SMALL ? 5 : 8).rotateZ(k * .2).translate(k * .0245, .0615, 0), face, -k, .09) }
  put(new THREE.CylinderGeometry(.005, .0055, .012, 8).translate(0, .1, 0), face); put(new THREE.SphereGeometry(.0138, SMALL ? 9 : 14, SMALL ? 7 : 10).scale(.95, 1.06, 1).translate(0, .1175, 0), face); put(new THREE.SphereGeometry(.0146, SMALL ? 9 : 14, SMALL ? 4 : 8, 0, 7, 0, 1.55).rotateX(-.42).translate(0, .1195, -.0008), hair);
  return mergeGeometries(list);
}
const HAIR = ['#2b1d17', '#5a3a2a', '#8a5a35', '#1d1a1c', '#c99a5b'], TONE = ['#d79f7c', '#b97f5c', '#8a5a3f', '#e8b898'];
let bodyMat; const people = () => bodyMat ||= std({ vertexColors: true, flatShading: false, roughness: .8 });
function person(shirt, shorts, p, x, z, s = 1, y = 0, o) { const m = add(figure(hex(shirt), hex(shorts), o), people(), x, y, z, p); m.scale.setScalar(s); return live(m) }
const skin = std({ color: '#d79f7c', flatShading: false });
function pitch() {
  const [x, z, , y] = PADS.pitch, g = new THREE.Group(); g.position.set(x, y + .012, z); g.rotation.y = -.5; world.add(g);
  const cv = document.createElement('canvas'), k = cv.getContext('2d'), W = 1050, H = 680; cv.width = W + 80; cv.height = H + 80; k.fillStyle = '#5fae62'; k.fillRect(0, 0, W + 80, H + 80); k.translate(40, 40);
  k.fillStyle = '#6cba6c'; for (let i = 0; i < 10; i += 2) k.fillRect(i * 105, 0, 105, H);
  k.strokeStyle = '#fff'; k.lineWidth = 7; k.strokeRect(0, 0, W, H); k.beginPath(); k.moveTo(W / 2, 0); k.lineTo(W / 2, H); k.stroke(); k.beginPath(); k.arc(W / 2, H / 2, 91, 0, 7); k.stroke();
  for (const s of [0, 1]) { k.strokeRect(s ? W - 165 : 0, 138, 165, 404); k.strokeRect(s ? W - 55 : 0, 248, 55, 184) }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const u = 1.7 / 105, base = add(new THREE.BoxGeometry(113 * u, .02, 76 * u), [0, 1, 2, 3, 4, 5].map(i => std(i === 2 ? { map: t } : { color: '#f9d8c6' })), 0, 0, 0, g); base.castShadow = false;
  const at = (a, b) => [(a - 52.5) * u, (b - 34) * u], w = std({ color: '#ffffff', flatShading: false }), co = std({ color: '#ff6f5e', flatShading: false }), nv = std({ color: '#17324d', flatShading: false });
  const L = [[4, [34]], [20, [10, 26, 42, 58]], [33, [17, 34, 51]], [46, [11, 34, 57]]], R = [[101, [34]], [85, [10, 26, 42, 58]], [72, [9, 25.5, 42.5, 59]], [58, [26, 42]]];
  const run = std({ vertexColors: true, flatShading: false, roughness: .8 }); run.onBeforeCompile = s => { s.uniforms.wt = U.t; s.vertexShader = 'uniform float wt;attribute vec2 limb;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nif(limb.x!=0.){float la=sin(wt*6.5+float(gl_InstanceID)*2.1)*limb.x*.55,lc=cos(la),ls=sin(la),ly=transformed.y-limb.y;transformed.y=limb.y+ly*lc-transformed.z*ls;transformed.z=ly*ls+transformed.z*lc;}') };
  for (const [team, m, s, k] of [[L, w, nv, '#ffffff'], [R, co, w, '#ff6f5e']]) { const spots = team.flatMap(([a, bs]) => bs.map(b => at(a, b))), sets = [[0], spots.map((_, i) => i).filter(i => i % 2), spots.map((_, i) => i).filter(i => i && !(i % 2))]; sets.forEach((ids, n) => { const q = new THREE.InstancedMesh(figure(n ? hex(m) : '#ffd45c', n ? hex(s) : '#20323d', { hair: HAIR[n + (team === L ? 0 : 2)], face: TONE[n + (team === L ? 0 : 1)], socks: n ? k : '#ffd45c' }), run, ids.length); q.castShadow = true; q.receiveShadow = true; q.frustumCulled = false; g.add(q); ids.forEach((i, j) => { const f = { position: V(spots[i][0], .01, spots[i][1]), mesh: q, slot: j }; if (team === L) ours[i] = f; players.push([f, spots[i][0], spots[i][1], rnd() * 6, n ? 1 : .4]) }) }) }
  person(nv, nv, g, ...at(38, 73.5), 1.25, .01).rotation.y = Math.PI; ball = live(add(new THREE.SphereGeometry(.0105, 12, 10), w, 0, .022, 0, g));
  for (const s of [-1, 1]) { const gx = s * 52.5 * u; for (const q of [-1, 1]) add(new THREE.CylinderGeometry(.005, .005, .07, 6), w, gx, .045, q * .06, g); add(new THREE.CylinderGeometry(.005, .005, .12, 6).rotateX(Math.PI / 2), w, gx, .08, 0, g); for (let i = 0; i < 7; i++) { add(new THREE.CylinderGeometry(.0011, .0011, .078, 3).rotateZ(s * -.5), w, gx + s * .018, .045, (i - 3) * .02, g); if (i < 4) add(new THREE.CylinderGeometry(.0011, .0011, .12, 3).rotateX(Math.PI / 2), w, gx + s * (.036 - i * .01), .016 + i * .018, 0, g) } }
  const lamp = glow('#fff3c9', '#dfe8ea'), post = std({ color: '#e8edf0' }), seat = std({ color: '#17324d' }), pane = std({ color: '#bfe3e6' });
  for (const a of [-1, 1]) for (const b of [-1, 1]) { add(new THREE.CylinderGeometry(.006, .009, .5, 6), post, a * .8, .25, b * .62, g); const h = add(new THREE.BoxGeometry(.1, .05, .014), lamp, a * .8, .51, b * .61, g); h.rotation.x = b * .5; add(new THREE.CylinderGeometry(.0025, .0025, .07, 4), w, a * 52.5 * u, .045, b * 34 * u, g); add(new THREE.BoxGeometry(.02, .013, .003), co, a * 52.5 * u + .01, .072, b * 34 * u, g) }
  for (const a of [-1, 1]) { add(new THREE.BoxGeometry(.2, .012, .05), seat, a * .22, .03, .655, g); add(new THREE.BoxGeometry(.22, .07, .008), pane, a * .22, .055, .688, g); add(new THREE.BoxGeometry(.22, .006, .07), pane, a * .22, .092, .658, g); for (let i = 0; i < 4; i++) person(a < 0 ? w : co, a < 0 ? nv : w, g, a * .22 + (i - 1.5) * .045, .648, .8, .018, { hair: HAIR[i] }).rotation.y = Math.PI }
  const fans = [], cast = [], shirts = ['#ffffff', '#ff6f5e', '#17324d', '#ffd27a', '#4cc3bd', '#ffffff']; for (let k = 0; k < 3; k++) { add(new THREE.BoxGeometry(1.1, .035, .06), std0, 0, .018 + k * .035, -.66 - k * .06, g); add(new THREE.BoxGeometry(1.102, .008, .012), co, 0, .032 + k * .035, -.631 - k * .06, g); for (let i = 0; i < 19; i++) if (rnd() < .8) { const who = Math.floor(rnd() * 12), q = (cast[who] ||= figure(shirts[who % 6], ['#17324d', '#51646c', '#c9b28f'][who % 3], { hair: HAIR[who * 3 % 5], face: TONE[who * 7 % 4] })).clone(), o = rnd() * 6.3, l = q.attributes.limb; for (let n = 0; n < l.count; n++) l.setXY(n, o, l.getY(n) === .09 ? 1 : 0); fans.push(q.rotateY((rnd() - .5) * .5).scale(.85, .82 + rnd() * .1, .85).translate((i - 9) * .057, .035 + k * .035, -.66 - k * .06)) } }
  const cheer = std({ vertexColors: true, flatShading: false, roughness: .8 }); cheer.onBeforeCompile = s => { s.uniforms.wt = U.t; s.vertexShader = 'uniform float wt;attribute vec2 limb;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat up=smoothstep(.35,.9,sin(wt*.9+limb.x+position.x*2.));transformed.y+=abs(sin(wt*5.+limb.x))*.014*up+limb.y*up*.042;') }; live(add(mergeGeometries(fans), cheer, 0, 0, 0, g));
  const wall = std({ color: '#e6d3c2' }), cap = std({ color: '#fff6ec' }); add(new THREE.BoxGeometry(115 * u, .2, 78 * u), wall, 0, -.108, 0, g); add(new THREE.BoxGeometry(116 * u, .012, 79 * u), cap, 0, -.012, 0, g); // the ground stands on a low stone terrace
  bake(g);
}
const players = [], ours = [], PASS = [0, 2, 5, 3, 6, 9, 6, 7, 10, 7, 4, 1, 5, 8, 9, 6]; let ball;

const parts = []; let drone, nozzle; // parts: what, where it sits, which way it comes apart
function workshop() {
  const [x, z, , y] = PADS.drone, slate = std({ color: '#f2efe9' }), dark = std({ color: '#20323d', roughness: .5 }), co = std({ color: '#ff6f5e', roughness: .5 });
  add(new THREE.CylinderGeometry(.5, .54, .05, 32), slate, x, y + .02, z); add(new THREE.TorusGeometry(.36, .012, 6, 40).rotateX(Math.PI / 2), co, x, y + .048, z);
  for (const [w, a, b] of [[.035, -.07, 0], [.035, .07, 0], [.14, 0, 0]]) add(new THREE.BoxGeometry(w === .14 ? .12 : .035, .006, w === .14 ? .035 : .24), co, x + a, y + .047, z + b);
  const hut = new THREE.Group(); hut.position.set(x + .1, y, z - .78); hut.rotation.y = -.35; world.add(hut); const wall = std({ color: '#bfe3df' }), wood = std({ color: '#d9a878' }), inside = glow('#ffe0a3', '#5d7f86');
  add(new THREE.BoxGeometry(.5, .24, .3), wall, 0, .11, 0, hut); add(new THREE.CylinderGeometry(.03, .36, .1, 4).rotateY(Math.PI / 4).scale(1.05, 1, .68), std0, 0, .28, 0, hut); add(new THREE.BoxGeometry(.2, .15, .01), inside, .08, .1, .152, hut); add(new THREE.BoxGeometry(.07, .16, .012), co, -.14, .08, .152, hut);
  add(new THREE.BoxGeometry(.34, .014, .11), wood, .1, .07, .27, hut); for (const a of [-.05, .25]) add(new THREE.BoxGeometry(.012, .07, .1), wood, a, .035, .27, hut); // a bench with a 3D printer on it
  add(new THREE.BoxGeometry(.09, .008, .08), dark, .03, .082, .27, hut); for (const a of [-1, 1]) add(new THREE.BoxGeometry(.008, .1, .012), dark, .03 + a * .042, .13, .27, hut); add(new THREE.BoxGeometry(.092, .008, .012), dark, .03, .18, .27, hut); nozzle = live(add(new THREE.BoxGeometry(.018, .022, .02), co, .03, .14, .27, hut)); add(new THREE.TorusGeometry(.02, .004, 6, 20).rotateX(Math.PI / 2), slate, .03, .09, .27, hut); add(new THREE.TorusGeometry(.03, .004, 6, 24).rotateX(Math.PI / 2), co, .16, .082, .27, hut); add(new THREE.BoxGeometry(.05, .03, .035), dark, .22, .092, .27, hut);
  person(std({ color: '#ffd27a' }), dark, hut, -.03, .4, 1.3).rotation.y = Math.PI; bake(hut);
  drone = new THREE.Group(); drone.position.set(x, y + .75, z); drone.scale.setScalar(1.15); world.add(drone); quad();
}
function quad() { // a quadcopter that comes apart: shell, electronics, frame, battery, camera, legs, arms, motors, propellers and printed guards
  const weave = canvasTx(32, 32, k => { k.fillStyle = '#fff'; k.fillRect(0, 0, 32, 32); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { k.fillStyle = (i + j) % 2 ? '#b9c2c8' : '#e8edf0'; k.fillRect(i * 8, j * 8, 8, 8); k.fillStyle = '#00000022'; (i + j) % 2 ? k.fillRect(i * 8, j * 8, 8, 1) : k.fillRect(i * 8, j * 8, 1, 8) } }, 5, 5);
  const shell = gloss('#f6f3ec', .26, 0, { side: THREE.DoubleSide }, .8), carbon = gloss('#39424a', .34, .15, { map: weave }, .9), dark = gloss('#1d252b', .42, .1, { side: THREE.DoubleSide }, .7), steel = gloss('#cfd8dd', .2, .9), copper = gloss('#e08a45', .3, .85), co = gloss('#ff6c5a', .38, 0, { side: THREE.DoubleSide }, .6), glass = gloss('#0a1822', .04, .4, {}, 1.6), rubber = std({ color: '#262d33', flatShading: false }), pcb = gloss('#1f7f5f', .5), gold = gloss('#ffc84f', .25, .8), lamp = glow('#9dffc4', '#5fe39a');
  const piece = (x, y, z, out, fn) => { const q = new THREE.Group(); q.position.set(x, y, z); drone.add(q); fn((geo, mat, a = 0, b = 0, c = 0) => add(geo, mat, a, b, c, q), q); bake(q); parts.push([q, V(x, y, z), out]); return q };
  const rim = (rows, y, k, q) => { const a = rows.map(([x, w]) => [x, y, w * k]); return wire([...a, ...a.slice(1, -1).reverse().map(([x, h, w]) => [x, h, -w])], q, 90, 6, true) };
  const body = [[-.178, .012, .004, .006, .008], [-.16, .056, .024, .02, .008], [-.1, .088, .047, .032, .008], [-.02, .096, .056, .037, .008], [.07, .086, .05, .035, .008], [.14, .06, .03, .024, .008], [.178, .014, .005, .006, .008]];
  piece(0, 0, 0, V(0, .36, 0), put => { // shell
    put(loft(body, { half: 1, n: 44 }), shell); put(rim(body, .0085, 1.004, .0034), co);
    put(loft([[-.095, .022, .002, 0, 0], [-.07, .034, .006, 0, 0], [0, .037, .0075, 0, 0], [.06, .026, .005, 0, 0], [.082, .008, .001, 0, 0]], { half: 1, pow: 2.2 }), dark, 0, .058, 0);
    for (const k of [-1, 1]) { for (let i = 0; i < 5; i++) { const q = put(rbox(.0045, .003, .03, .0012, 2), dark, -.128 + i * .0095, .0465 + i * .0028, k * .047); q.rotation.x = k * .52; q.rotation.z = .24 } put(new THREE.SphereGeometry(.0092, 16, 12), glass, .152, .021, k * .031); const o = put(new THREE.TorusGeometry(.0096, .0018, 8, 22), dark, .156, .0215, k * .032); o.rotation.y = Math.PI / 2 - k * .5; put(cyl(.0018, .0024, .085, 8).rotateX(k * .35).rotateZ(.32), rubber, -.158, .05, k * .044); put(new THREE.SphereGeometry(.0034, 8, 8), co, -.172, .09, k * .0585) }
    put(cyl(.0045, .006, .022, 12), dark, -.045, .072, 0); put(cyl(.021, .0225, .008, 28), shell, -.045, .086, 0); put(new THREE.SphereGeometry(.021, 24, 8, 0, 7, 0, 1.57).scale(1, .28, 1), shell, -.045, .09, 0); put(new THREE.TorusGeometry(.0222, .0012, 6, 30).rotateX(Math.PI / 2), co, -.045, .0855, 0); for (let i = 0; i < 4; i++) put(new THREE.SphereGeometry(.0021, 8, 6), lamp, .022 + i * .0085, .0665 - i * .0009, 0) });
  piece(0, .012, 0, V(0, .17, 0), put => { // electronics on standoffs
    put(rbox(.11, .004, .074, .0012, 2), pcb); put(rbox(.05, .0035, .044, .001, 2), pcb, -.01, .02, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) { put(cyl(.0024, .0024, .03, 8), gold, a * .02 - .01, .006, b * .018); put(cyl(.0034, .0034, .003, 6), steel, a * .049, .003, b * .031) }
    put(rbox(.02, .005, .02, .001, 2), dark, -.01, .0245, 0); for (const [a, b, w, d] of [[.03, .014, .016, .012], [.034, -.018, .012, .018], [-.042, .02, .012, .01], [-.04, -.018, .014, .016]]) put(rbox(w, .005, d, .001, 2), dark, a, .0045, b); for (let i = 0; i < 4; i++) put(cyl(.0042, .0042, .012, 12), i % 2 ? steel : co, .012 + i * .0002, .008, -.03 + i * .0095); for (let i = 0; i < 7; i++) put(rbox(.0022, .003, .012, .0005, 1), gold, .046, .0035, -.022 + i * .0072);
    for (let i = 0; i < 6; i++) put(wire([[-.05, .004, -.02 + i * .008], [-.07, .014, -.018 + i * .007], [-.082, .002, -.012 + i * .005]], .0014, 10, 5), [co, dark, gold][i % 3]) });
  piece(0, 0, 0, V(0, .02, 0), put => { // frame: a lower tray and two carbon plates
    put(loft(body.map(([x, w, a, b, y]) => [x * .985, w * .985, a, b, y]), { half: -1, n: 40 }), dark); put(rbox(.2, .005, .13, .0018, 2), carbon, 0, .006, 0); put(rbox(.17, .005, .11, .0018, 2), carbon, 0, -.018, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) put(cyl(.0042, .0042, .024, 6), steel, a * .078, -.006, b * .05); for (let i = 0; i < 6; i++) for (const k of [-1, 1]) put(rbox(.014, .0025, .003, .001, 1), co, -.055 + i * .022, -.022, k * .066) });
  piece(-.028, -.047, 0, V(-.06, -.24, 0), put => { // battery, with a charge meter
    put(rbox(.158, .046, .078, .009, 4), co); put(rbox(.02, .048, .08, .008, 3), dark, -.074, 0, 0); for (const a of [-.03, .038]) put(rbox(.012, .0482, .0802, .009, 3), dark, a, 0, 0); for (const k of [-1, 1]) { put(rbox(.044, .022, .001, .0004, 1), shell, .004, 0, k * .0394); for (let i = 0; i < 4; i++) put(rbox(.0068, .014, .001, .0004, 1), i < 3 ? lamp : dark, -.0085 + i * .0085, 0, k * .0401) } put(rbox(.016, .012, .02, .003, 2), gold, -.092, .004, 0); for (const k of [-1, 1]) put(wire([[-.098, .004, k * .005], [-.115, .012, k * .008], [-.112, .032, k * .008], [-.09, .038, k * .006]], .0028, 16, 7), k > 0 ? co : rubber) });
  piece(.118, -.03, 0, V(.27, -.07, 0), put => { // camera on a three-axis gimbal
    put(rbox(.05, .004, .056, .0015, 2), carbon); for (const a of [-1, 1]) for (const b of [-1, 1]) put(new THREE.SphereGeometry(.0052, 12, 8), rubber, a * .018, -.006, b * .021); put(rbox(.044, .0035, .05, .0014, 2), steel, 0, -.0125, 0); put(cyl(.0125, .0125, .014, 24), dark, -.004, -.021, 0); put(cyl(.013, .013, .0025, 24), co, -.004, -.0285, 0);
    put(wire([[-.004, -.03, 0], [-.016, -.034, .016], [-.018, -.044, .034], [-.012, -.06, .037]], .0046, 22, 9), shell); put(cyl(.0105, .0105, .011, 22).rotateX(Math.PI / 2), dark, -.006, -.062, .034); put(rbox(.046, .041, .05, .01, 4), shell, .004, -.062, 0); put(rbox(.006, .034, .043, .003, 2), dark, .0265, -.062, 0);
    put(cyl(.0165, .0175, .013, 32).rotateZ(-Math.PI / 2), dark, .035, -.062, -.003); put(cyl(.0148, .0148, .004, 32).rotateZ(-Math.PI / 2), steel, .0425, -.062, -.003); put(new THREE.SphereGeometry(.0135, 24, 12, 0, 7, 0, 1.4).rotateZ(-Math.PI / 2).scale(.42, 1, 1), glass, .0415, -.062, -.003); put(new THREE.TorusGeometry(.0172, .0012, 6, 32).rotateY(Math.PI / 2), co, .038, -.062, -.003); put(new THREE.SphereGeometry(.0022, 8, 6), glow('#ff8a7a', '#ff4a3c'), .0298, -.048, .017) });
  for (const k of [-1, 1]) piece(0, 0, 0, V(0, -.2, k * .16), put => { // landing legs
    for (const a of [-1, 1]) { put(wire([[a * .055, -.018, k * .052], [a * .066, -.05, k * .07], [a * .078, -.12, k * .1], [a * .086, -.172, k * .112]], .0056, 20, 9), carbon); put(rbox(.024, .012, .018, .004, 2), dark, a * .055, -.019, k * .053); put(new THREE.SphereGeometry(.0078, 12, 10), co, a * .085, -.171, k * .112) }
    put(wire([[-.15, -.16, k * .114], [-.135, -.176, k * .113], [-.08, -.179, k * .112], [.08, -.179, k * .112], [.135, -.176, k * .113], [.15, -.16, k * .114]], .0056, 44, 9), carbon); for (const a of [-1, 1]) put(cyl(.0092, .0092, .05, 14).rotateZ(Math.PI / 2), rubber, a * .105, -.1785, k * .112) });
  const blade = dir => { // a twisted, tapered propeller blade
    const pos = [], id = [], n = 18, m = 6; for (let i = 0; i <= n; i++) { const u = i / n, x = mix(.009, .168, u), c = .043 * Math.pow(Math.sin(Math.PI * Math.min(.985, .13 + u * .87)), .55) * (1 - .32 * u), a = mix(.68, .2, Math.sqrt(u)); for (let j = 0; j <= m; j++) { const w = (j / m - .38) * c, h = .11 * c * Math.sin(Math.PI * j / m); pos.push(x, Math.sin(a) * w * -1 + h * Math.cos(a) + u * u * .004, dir * (Math.cos(a) * w + h * Math.sin(a) - .012 * u * u)) } }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; dir > 0 ? id.push(a, a + 1, b, b, a + 1, b + 1) : id.push(a, b, a + 1, b, b + 1, a + 1) } const cutAt = 15 * m * 6, part = l => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(l); g.computeVertexNormals(); return g }; return [part(id.slice(0, cutAt)), part(id.slice(cutAt))] };
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), R = .37, front = c > 0, o = V(c * .2, .02, s * .2), dir = i % 2 ? 1 : -1;
    piece(0, 0, 0, o, put => { // arm, hinge, collar and motor wires
      put(loft([[.074, .026, .013, .013, 0], [.12, .021, .0115, .0115, 0], [.2, .0155, .0095, .0095, .001], [.3, .013, .0082, .0082, .002], [.352, .0145, .0085, .0085, .003]], { m: 22, n: 24, pow: 3 }), carbon); put(cyl(.0195, .0195, .033, 26), dark, .108, 0, 0); put(cyl(.0085, .0085, .036, 6), steel, .108, 0, 0); put(loft([[.143, .0208, .0122, .0122, 0], [.146, .0222, .0136, .0136, 0], [.158, .0214, .0129, .0129, 0], [.161, .0198, .0115, .0115, 0]], { m: 22, n: 10, pow: 3 }), co);
      for (const k of [-1, 0, 1]) put(wire([[.115, -.016, k * .005], [.17, -.0135, k * .005], [.3, -.0088, k * .0042], [.345, -.011, k * .0042]], .0017, 20, 5), [co, gold, rubber][k + 1]) }).rotation.y = -a;
    piece(c * R, 0, s * R, o.clone().multiplyScalar(1.7), put => { // motor: cup, copper windings, slotted bell and a running light
      put(cyl(.0285, .024, .024, 30), dark, 0, 0, 0); put(cyl(.0315, .0315, .003, 30), co, 0, .0125, 0); put(cyl(.013, .013, .016, 20), steel, 0, .02, 0); for (let j = 0; j < 12; j++) { const q = put(rbox(.0105, .0115, .0068, .0024, 2), copper, Math.cos(j * .5236) * .0215, .0205, Math.sin(j * .5236) * .0215); q.rotation.y = -j * .5236 }
      put(cyl(.0305, .0305, .017, 36), dark, 0, .0355, 0); put(cyl(.0205, .0302, .006, 36), steel, 0, .0468, 0); for (let j = 0; j < 9; j++) { const q = put(rbox(.0125, .0022, .0042, .001, 1), dark, Math.cos(j * .698) * .0215, .0478, Math.sin(j * .698) * .0215); q.rotation.y = -j * .698; q.rotation.z = -.5 } put(new THREE.TorusGeometry(.0306, .001, 6, 36).rotateX(Math.PI / 2), steel, 0, .0295, 0); put(cyl(.0034, .0034, .022, 10), steel, 0, .058, 0);
      put(new THREE.SphereGeometry(.0105, 16, 10, 0, 7, Math.PI / 2, Math.PI / 2), front ? glow('#ff9a8a', '#ff5a48') : glow('#a8ffd0', '#43d991'), 0, -.0115, 0) });
    const prop = piece(c * R, .067, s * R, V(c * .4, .3, s * .4), (put, q) => { const [inner, tip] = blade(dir), m1 = i % 2 ? co : dark, m2 = i % 2 ? shell : co; for (const t of [0, Math.PI]) { put(inner, m1).rotation.y = t; put(tip, m2).rotation.y = t } put(cyl(.0118, .0128, .009, 22), dark); put(new THREE.SphereGeometry(.0088, 16, 8, 0, 7, 0, 1.57).scale(1, 1.25, 1), steel, 0, .0045, 0);
      const blur = live(put(new THREE.RingGeometry(.02, .168, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: i % 2 ? '#ffb3a8' : '#dfe8ec', transparent: true, opacity: .13, depthWrite: false, side: THREE.DoubleSide }))); blur.castShadow = blur.receiveShadow = false; blurs.push(blur) }); prop.userData.spin = dir;
    piece(c * R, 0, s * R, V(c * .62, .1, s * .62), put => { // the 3D-printed guard and its struts
      put(new THREE.TorusGeometry(.183, .0062, 10, 64).rotateX(Math.PI / 2).scale(1, 1.7, 1), shell, 0, .058, 0); put(new THREE.TorusGeometry(.183, .0022, 6, 64).rotateX(Math.PI / 2), co, 0, .0695, 0); for (let j = 0; j < 3; j++) { const t = -a + (j - 1) * 1.9, w = Math.cos(t), v = -Math.sin(t); put(wire([[w * .026, -.006, v * .026], [w * .09, -.004, v * .09], [w * .15, .016, v * .15], [w * .181, .052, v * .181]], .0042, 22, 8), shell); const q = put(rbox(.014, .024, .034, .004, 2), co, w * .1835, .056, v * .1835); q.rotation.y = -Math.atan2(v, w) } });
  }
}
const blurs = [];

const flags = []; let crowns;
function castle() {
  const [x, z, , y] = PADS.castle, g = new THREE.Group(); g.position.set(x, y - .005, z); g.rotation.y = 1.96; g.scale.setScalar(1.12); world.add(g); seed = 99;
  // Stone blocks and roof slates, drawn once and repeated at the same size everywhere
  const paintTile = (base, rows, cols, fn) => { const cv = document.createElement('canvas'), k = cv.getContext('2d'); cv.width = cv.height = 512; k.fillStyle = base; k.fillRect(0, 0, 512, 512); const h = 512 / rows, w = 512 / cols; for (let j = 0; j < rows; j++) for (let i = -1; i <= cols; i++) { const v = hash(((i + cols) % cols) + j * 17, j * 3.1); fn(k, i * w + (j % 2) * w / 2, j * h, w, h, v) } const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t };
  const blocks = paintTile('#b3a7b2', 8, 5, (k, a, b, w, h, v) => { const l = 214 + v * 34; k.fillStyle = `rgb(${l},${l - 9},${l - 4})`; k.beginPath(); k.roundRect(a + 2, b + 2, w - 4, h - 4, 6); k.fill(); k.fillStyle = '#ffffff50'; k.fillRect(a + 6, b + 4, w - 12, 5) });
  const slates = paintTile('#2c2152', 8, 8, (k, a, b, w, h, v) => { const l = v * 26; k.fillStyle = `rgb(${88 + l},${66 + l},${142 + l})`; k.beginPath(); k.moveTo(a + 1, b - 8); k.lineTo(a + w - 1, b - 8); k.lineTo(a + w - 1, b + h * .5); k.quadraticCurveTo(a + w / 2, b + h * 1.12, a + 1, b + h * .5); k.fill() });
  const S = .25, stone = std({ map: blocks, bumpMap: blocks, bumpScale: 1.6, flatShading: false, roughness: .92 }), slate = gloss('#ffffff', .52, 0, { map: slates, bumpMap: slates, bumpScale: 2.2, side: THREE.DoubleSide }, .55), trim = std({ color: '#f4ece9', flatShading: false, roughness: .7 }), dark = std({ color: '#4a3b46' }), wood = std({ color: '#7d5236' }), pave = std({ color: '#d8c7b8' }), lead = canvasTx(64, 64, k => { k.fillStyle = '#fff'; k.fillRect(0, 0, 64, 64); k.strokeStyle = '#3a2c3c'; k.lineWidth = 5; for (const o of [-64, 0, 64]) { k.beginPath(); k.moveTo(o, 0); k.lineTo(o + 64, 64); k.moveTo(o + 64, 0); k.lineTo(o, 64); k.stroke() } }, 62, 62), leaded = (a, b) => { const m = glow(a, b); m.map = lead; return m }, pane = leaded('#ffcf70', '#5a6684'), rose = leaded('#ff8fa0', '#8a6080'), teal = leaded('#7fe3e0', '#55828f'), leaf = std({ color: '#4f8d5e' });
  stone.onBeforeCompile = q => { q.vertexShader = 'varying vec3 hp;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nhp=position;'); q.fragmentShader = 'varying vec3 hp;\n' + NOISE + '\n' + q.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat wn=fb(hp.xz*9.+hp.y*7.),foot=smoothstep(.17,.0,hp.y+(wn-.5)*.12);diffuseColor.rgb*=mix(1.06,.7,foot)*(.86+wn*.28);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.25,.13),foot*smoothstep(.45,.75,fb(hp.xz*16.+hp.y*20.))*.6);') };
  const gold = gloss('#ffd05c', .28, .75, { emissive: '#f0980e', side: THREE.DoubleSide }), cloth = std({ color: '#ff7f6b', side: THREE.DoubleSide, flatShading: false, emissive: '#ff7f6b', emissiveIntensity: .22 }); crowns = gold;
  const scale = (q, u, v) => { const a = q.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u, a.getY(i) * v); return q };
  const drum = (a, b, h, n = 28, open = false) => scale(new THREE.CylinderGeometry(a, b, h, n, 1, open), Math.max(1, Math.round(Math.PI * 2 * a / S)), h / S);
  const block = (w, h, d) => { const q = new THREE.BoxGeometry(w, h, d), a = q.attributes.uv, m = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; for (let i = 0; i < 24; i++) a.setXY(i, a.getX(i) * m[i >> 2][0] / S, a.getY(i) * m[i >> 2][1] / S); return q };
  const arch = (w, h) => { const q = new THREE.Shape(); q.moveTo(-w / 2, 0); q.lineTo(w / 2, 0); q.lineTo(w / 2, h - w / 2); q.quadraticCurveTo(w / 2, h - w * .12, 0, h); q.quadraticCurveTo(-w / 2, h - w * .12, -w / 2, h - w / 2); return q };
  const stand = (geo, mat, a, b, c, turn, p = g) => { const m = add(geo, mat, a, b, c, p); m.rotation.y = turn; return m };
  const paneG = memo((w, h) => new THREE.ShapeGeometry(arch(w, h), 8)), frameG = memo((w, h) => new THREE.ExtrudeGeometry(arch(w, h), { depth: .008, bevelEnabled: false, curveSegments: 8 }));
  const light = (a, b, c, turn, w = .026, h = .062, mat = pane) => { const nx = Math.sin(turn), nz = Math.cos(turn); stand(frameG(w * 1.5, h * 1.22), trim, a, b - h * .08, c, turn); stand(paneG(w, h), mat, a + nx * .0095, b, c + nz * .0095, turn).castShadow = false; stand(new THREE.BoxGeometry(.003, h * .85, .002), dark, a + nx * .0105, b + h * .43, c + nz * .0105, turn); stand(new THREE.BoxGeometry(w * 1.7, .006, .016), trim, a + nx * .004, b - h * .09, c + nz * .004, turn) };
  const crest = (k) => { const q = new THREE.Shape(); q.moveTo(-1, -.6); q.lineTo(1, -.6); q.lineTo(1.12, .55); q.lineTo(.52, .02); q.lineTo(0, .8); q.lineTo(-.52, .02); q.lineTo(-1.12, .55); q.closePath(); return new THREE.ShapeGeometry(q).scale(k, k, k) }; // a flat crown for the banners and the gate
  const pennon = (a, b, c, k) => { add(new THREE.CylinderGeometry(.0016, .0042, k * .62, 8), gold, a, b + k * .3, c, g); add(new THREE.SphereGeometry(.0105, 12, 10), gold, a, b + .004, c, g); add(new THREE.SphereGeometry(.0062, 10, 8), gold, a, b + k * .62, c, g); const q = new THREE.PlaneGeometry(k, k * .3, 12, 1).translate(k / 2, 0, 0), v = q.attributes.position; for (let i = 0; i < v.count; i++) v.setY(i, v.getY(i) * (1 - v.getX(i) / k * .94)); const f = live(add(q, cloth, a, b + k * .43, c, g)); f.rotation.y = -.55; f.castShadow = false; flags.push(f) };
  const seam = gloss('#3b2d72', .4, .2, {}, .5), oak = std({ color: '#5b3b28', flatShading: false }), plaster = std({ color: '#f3e3cf', flatShading: false });
  // A pitched roof with stone gable ends and a crested ridge
  const pitched = (a, b, c, span, len, h, turn, crest2 = true) => { const q = new THREE.Group(); q.position.set(a, b, c); q.rotation.y = turn; g.add(q); const l = Math.hypot(span / 2 + .012, h), ang = Math.atan2(h, span / 2 + .012); for (const k of [-1, 1]) { const m = add(scale(new THREE.BoxGeometry(len + .02, l, .008), (len + .02) / S * 1.4, l / S * 1.4), slate, 0, h / 2 + .002, k * (span / 4 + .006), q); m.rotation.x = k * (ang - Math.PI / 2) } const t = new THREE.Shape(); t.moveTo(-span / 2, 0); t.lineTo(span / 2, 0); t.lineTo(0, h); for (const k of [-1, 1]) { const m = add(new THREE.ExtrudeGeometry(t, { depth: .01, bevelEnabled: false }), stone0, k * len / 2 - .005, 0, 0, q); m.rotation.y = Math.PI / 2 } add(cyl(.0042, .0042, len + .026, 10).rotateZ(Math.PI / 2), gold, 0, h + .006, 0, q); if (crest2) for (let i = 0; i <= len / .026; i++) add(new THREE.ConeGeometry(.0036, .015, 6), gold, -len / 2 + i * .026, h + .014, 0, q); for (const k of [-1, 1]) add(new THREE.SphereGeometry(.0072, 12, 10), gold, k * (len / 2 + .012), h + .012, 0, q); return q };
  const dormer = (a, b, c, turn, k) => { const q = new THREE.Group(); q.position.set(a, b, c); q.rotation.y = turn; q.scale.setScalar(k); g.add(q); add(new THREE.BoxGeometry(.034, .04, .05), stone0, 0, .018, -.02, q); add(paneG(.018, .032), pane, 0, .003, .0056, q).castShadow = false; add(frameG(.024, .037), trim, 0, 0, -.0028, q); const t = new THREE.Shape(); t.moveTo(-.023, 0); t.lineTo(.023, 0); t.lineTo(0, .034); add(new THREE.ExtrudeGeometry(t, { depth: .06, bevelEnabled: false }).translate(0, 0, -.052), seam, 0, .037, 0, q); add(new THREE.SphereGeometry(.0042, 8, 8), gold, 0, .073, .008, q) };
  const spire = (a, b, c, e, h) => { if (e > .08) { const n = e > .13 ? 12 : 8; for (let i = 0; i < n; i++) { const w = (i + .5) / n * Math.PI * 2, l = []; for (let j = 0; j <= 9; j++) { const t = j / 9.6, d = e * Math.pow(1 - t, 1.32) * 1.012 + .001; l.push([a + Math.sin(w) * d, b + h * t, c + Math.cos(w) * d]) } add(wire(l, .0019, 16, 5), seam, 0, 0, 0, g) } for (const [t, n2, o, k] of e > .13 ? [[.13, 4, .0, 1.05], [.4, 3, .5, .72]] : [[.16, 3, 0, .74]]) for (let i = 0; i < n2; i++) { const w = i / n2 * Math.PI * 2 + o, d = e * Math.pow(1 - t, 1.32) * .93; dormer(a + Math.sin(w) * d, b + h * t, c + Math.cos(w) * d, w, k) } } const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push(new THREE.Vector2(Math.max(.0001, e * (Math.pow(1 - t, 1.32) + (i ? 0 : .06))), h * t - (i ? 0 : .012))) } add(scale(new THREE.LatheGeometry(pts, 32), Math.round(Math.PI * 2 * e / S * 1.4) || 1, h / S * 1.2), slate, a, b, c, g); add(new THREE.TorusGeometry(e * 1.03, .006, 6, 32).rotateX(Math.PI / 2), trim, a, b - .004, c, g) };
  const battlement = (a, c, b, rr, n) => { add(drum(rr * 1.2, rr, .05), stone, a, b - .02, c, g); for (let i = 0; i < n * 2; i++) { const t = i / n * Math.PI; stand(new THREE.BoxGeometry(.014, .03, .024), trim, a + Math.sin(t) * rr * 1.08, b - .035, c + Math.cos(t) * rr * 1.08, t) } add(drum(rr * 1.22, rr * 1.22, .035, 32), stone, a, b + .02, c, g); add(new THREE.TorusGeometry(rr * 1.225, .005, 6, 36).rotateX(Math.PI / 2), trim, a, b + .004, c, g); for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, w = rr * 1.22 * Math.PI * 2 / n * .56; stand(new THREE.BoxGeometry(w, .034, .022), stone0, a + Math.sin(t) * rr * 1.13, b + .054, c + Math.cos(t) * rr * 1.13, t); stand(new THREE.BoxGeometry(w * 1.12, .006, .027), trim, a + Math.sin(t) * rr * 1.13, b + .073, c + Math.cos(t) * rr * 1.13, t) } };
  const stone0 = std({ color: '#d9cfd6', flatShading: false, roughness: .95 });
  const tower = (a, c, rr, h, { n = 12, wins = 6, roof = 3.1, king = 1, face = 0 } = {}) => {
    add(drum(rr, rr * 1.05, h), stone, a, h / 2, c, g); add(drum(rr * 1.09, rr * 1.24, .07), stone, a, .03, c, g); add(new THREE.TorusGeometry(rr * 1.09, .006, 6, 32).rotateX(Math.PI / 2), trim, a, .068, c, g); add(new THREE.TorusGeometry(rr * 1.03, .005, 6, 32).rotateX(Math.PI / 2), trim, a, h * .56, c, g); battlement(a, c, h, rr, n);
    const neck = rr * .9, top = h + .13; add(drum(neck, neck, .13), stone, a, h + .075, c, g); for (let i = 0; i < 6; i++) { const t = i * 1.047 + face; light(a + Math.sin(t) * neck * .98, h + .078, c + Math.cos(t) * neck * .98, t, .018, .04) }
    spire(a, top + .01, c, rr * 1.14, rr * roof); const tip = top + .01 + rr * roof; pennon(a, tip, c, king === 2 ? .19 : .125);
    for (const q of h > .6 ? [.24, .4, .68, .84] : [.3, .74]) for (let i = 0; i < wins; i++) { const t = i / wins * Math.PI * 2 + face + (q > .5 ? .3 : 0); if (hash(i + a * 9, q * 7) > .3) light(a + Math.sin(t) * rr * 1.015, h * q, c + Math.cos(t) * rr * 1.015, t) } };
  const X = .58, Z = .46, WH = .25;
  tower(0, -.12, .15, .92, { king: 2, roof: 3.3, n: 14, wins: 7 }); tower(-.27, -.2, .088, .72, { face: .3 }); tower(.27, -.17, .095, .62, { face: -.2 });
  for (const [a, c] of [[-X, -Z], [X, -Z], [-X, Z], [X, Z]]) tower(a, c, .098, .4, { face: a });
  for (let i = 0; i < 7; i++) { const w = (i + .5) / 7 * Math.PI * 2; stand(block(.02, .47, .016), stone, Math.sin(w) * .158, .235, -.12 + Math.cos(w) * .158, w); stand(new THREE.ConeGeometry(.0145, .03, 4).rotateY(Math.PI / 4), trim, Math.sin(w) * .158, .485, -.12 + Math.cos(w) * .158, w) }
  { const q = new THREE.Group(); q.position.set(0, .6, .022); g.add(q); add(new THREE.CylinderGeometry(.074, .064, .016, 28, 1, false, -Math.PI / 2, Math.PI), trim, 0, 0, 0, q); add(new THREE.CylinderGeometry(.06, .012, .055, 24, 1, false, -Math.PI / 2, Math.PI), stone0, 0, -.035, 0, q); add(new THREE.TorusGeometry(.068, .0036, 8, 28, Math.PI).rotateX(Math.PI / 2), trim, 0, .046, 0, q); for (let i = 0; i <= 12; i++) { const w = i / 12 * Math.PI; add(new THREE.LatheGeometry([[.0032, 0], [.0018, .006], [.0036, .014], [.0016, .026], [.0028, .036]].map(e => new THREE.Vector2(...e)), 8), trim, Math.cos(w) * .068, .008, Math.sin(w) * .068, q) } add(frameG(.05, .095), trim, 0, .006, .006, q); add(paneG(.036, .082), pane, 0, .006, .0155, q).castShadow = false; }
  tower(X + .012, -.02, .062, .33, { n: 9, wins: 4, roof: 2.5, face: Math.PI / 2 }); tower(-X - .012, -.02, .062, .33, { n: 9, wins: 4, roof: 2.5, face: -Math.PI / 2 });
  // Walls with a walkway, merlons, arrow slits and buttresses
  const wall = (a, c, len, turn, gap) => { const q = new THREE.Group(); q.position.set(a, 0, c); q.rotation.y = turn; g.add(q); const run = gap ? [[-(len + gap) / 4, (len - gap) / 2], [(len + gap) / 4, (len - gap) / 2]] : [[0, len]]; for (const [o, l] of run) { add(block(l, WH, .07), stone, o, WH / 2, 0, q); add(block(l, .05, .1), stone, o, .022, 0, q); add(new THREE.BoxGeometry(l, .008, .092), trim, o, WH, .002, q); add(new THREE.BoxGeometry(l, .024, .014), stone0, o, WH + .014, .036, q); const n = Math.round(l / .062); for (let i = 0; i < n; i++) { const e = o - l / 2 + (i + .5) * l / n; add(new THREE.BoxGeometry(.035, .034, .016), stone0, e, WH + .04, .036, q); add(new THREE.BoxGeometry(.04, .005, .021), trim, e, WH + .059, .036, q); add(new THREE.BoxGeometry(.012, .022, .02), trim, e + .03, WH - .015, .038, q); if (i % 3 === 1) add(new THREE.BoxGeometry(.006, .045, .004), dark, e, WH * .52, .0355, q) } for (let i = 1; i < l / .22; i++) { const e = o - l / 2 + i * .22; add(block(.03, .18, .035), stone, e, .09, .045, q); add(new THREE.BoxGeometry(.034, .01, .04), trim, e, .182, .045, q) } } };
  wall(0, Z, X * 2, 0, .34); wall(0, -Z, X * 2, Math.PI); wall(X, 0, Z * 2, Math.PI / 2); wall(-X, 0, Z * 2, -Math.PI / 2);
  // Gatehouse
  for (const q of [-1, 1]) { const a = q * .135; add(drum(.066, .07, .39), stone, a, .195, Z + .03, g); add(drum(.076, .088, .06), stone, a, .028, Z + .03, g); battlement(a, Z + .03, .39, .066, 9); spire(a, .43, Z + .03, .062, .19); add(new THREE.SphereGeometry(.008, 10, 8), gold, a, .625, Z + .03, g); light(a, .22, Z + .098, 0); light(a + q * .064, .27, Z + .03, q * Math.PI / 2); }
  add(block(.22, .36, .13), stone, 0, .18, Z + .01, g); add(new THREE.BoxGeometry(.23, .008, .145), trim, 0, .36, Z + .012, g); for (let i = -2; i <= 2; i++) add(new THREE.BoxGeometry(.026, .034, .016), stone0, i * .044, .38, Z + .075, g); light(-.032, .265, Z + .076, 0); light(.032, .265, Z + .076, 0);
  stand(frameG(.135, .215), trim, 0, 0, Z + .072, 0); stand(paneG(.108, .195), pane, 0, 0, Z + .0815, 0).castShadow = false; for (let i = -3; i <= 3; i++) add(new THREE.BoxGeometry(.004, .19 - Math.abs(i) * .012, .004), dark, i * .015, .1, Z + .084, g); for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(.104, .004, .004), dark, 0, .04 + i * .034, Z + .084, g);
  add(crest(.017), gold, 0, .262, Z + .0835, g); stand(frameG(.185, .25), stone0, 0, 0, Z + .0705, 0); stand(frameG(.16, .233), trim, 0, 0, Z + .0712, 0); for (const q of [-1, 1]) { add(cyl(.0062, .0068, .135, 14), trim, q * .076, .068, Z + .086, g); add(rbox(.02, .01, .018, .002, 2), trim, q * .076, .005, Z + .086, g); add(new THREE.CylinderGeometry(.011, .0065, .014, 12), trim, q * .076, .141, Z + .086, g) }
  for (let i = 0; i < 9; i++) add(rbox(.124, .008, .0165, .002, 2), i % 2 ? wood : oak, 0, .012, Z + .096 + i * .0172, g); for (const q of [-1, 1]) { add(rbox(.007, .011, .162, .002, 2), dark, q * .058, .0135, Z + .166, g); for (let i = 0; i < 29; i++) { const u = i / 28, m = add(new THREE.TorusGeometry(.0058, .0013, 5, 10).scale(.62, 1, 1), seam, q * mix(.066, .058, u), mix(.216, .018, u) - Math.sin(Math.PI * u) * .012, Z + mix(.084, .236, u), g); m.rotation.set(.95, i % 2 ? 1.57 : 0, 0) }
    const armour = std({ color: '#aeb6c8' }), k = person(std({ color: '#ff7f6b' }), armour, g, q * .098, Z + .168, .58, .006, { hair: '#aeb6c8' }); k.rotation.y = q * -.15; add(cyl(.0016, .0016, .125, 6), oak, q * .117, .066, Z + .172, g); add(new THREE.ConeGeometry(.0048, .017, 4), gold, q * .117, .136, Z + .172, g) }
  // Great hall with a steep roof and coloured glass
  add(block(.4, .33, .24), stone, .02, .165, .14, g); add(new THREE.BoxGeometry(.415, .01, .255), trim, .02, .33, .14, g);
  pitched(.02, .333, .14, .27, .42, .19, 0);
  { const q = new THREE.Group(); q.position.set(.02, .333, .262); g.add(q); const t = new THREE.Shape(); t.moveTo(-.078, -.02); t.lineTo(.078, -.02); t.lineTo(.078, .045); t.lineTo(0, .165); t.lineTo(-.078, .045); add(new THREE.ExtrudeGeometry(t, { depth: .016, bevelEnabled: false }), stone0, 0, 0, -.006, q); for (const k of [-1, 1]) { const m = add(scale(new THREE.BoxGeometry(.012 + .14, .008, .13), .8, .8), slate, k * .0405, .109, -.052, q); m.rotation.z = -k * .994; add(new THREE.ConeGeometry(.009, .04, 8), trim, k * .078, .068, .004, q); add(rbox(.017, .075, .02, .002, 1), stone0, k * .078, .012, .004, q) }
    add(new THREE.TorusGeometry(.0335, .0052, 10, 36), trim, 0, .058, .0115, q); add(new THREE.CircleGeometry(.032, 32), rose, 0, .058, .0108, q).castShadow = false; add(new THREE.CircleGeometry(.0105, 20), pane, 0, .058, .0125, q).castShadow = false; for (let i = 0; i < 8; i++) { const w = i * Math.PI / 4; add(rod([Math.cos(w) * .009, .058 + Math.sin(w) * .009, .0125], [Math.cos(w) * .031, .058 + Math.sin(w) * .031, .0125], .0016, 5), trim, 0, 0, 0, q); add(new THREE.TorusGeometry(.0072, .0011, 6, 14), trim, Math.cos(w + .393) * .0225, .058 + Math.sin(w + .393) * .0225, .012, q) } add(new THREE.SphereGeometry(.007, 10, 8), gold, 0, .172, .002, q); }
  for (const e of [-.155, .165]) dormer(.02 + e, .378, .236, 0, .95); for (const [e, k] of [[-.12, 1], [.17, .85]]) { add(block(.036, .13 * k, .03), stone, .02 + e, .49, .09, g); add(rbox(.046, .01, .04, .002, 1), trim, .02 + e, .49 + .066 * k, .09, g); for (const o of [-1, 1]) add(cyl(.0062, .0076, .022, 10), std({ color: '#c9694f' }), .02 + e + o * .009, .506 + .066 * k, .09, g) }
  [-.13, -.065, 0, .065, .13].forEach((e, i) => light(.02 + e, .17, .262, 0, .034, .11, [pane, rose, teal, rose, pane][i]));
  { const a = -.385, c = .13; add(block(.15, .25, .3), stone, a, .125, c, g); add(new THREE.BoxGeometry(.162, .009, .312), trim, a, .25, c, g); pitched(a, .254, c, .17, .31, .15, Math.PI / 2); add(drum(.0195, .0215, .06, 8), stone, a, .425, c + .07, g); for (let i = 0; i < 4; i++) light(a + Math.sin(i * 1.571) * .0195, .41, c + .07 + Math.cos(i * 1.571) * .0195, i * 1.571, .011, .03); spire(a, .455, c + .07, .026, .19); add(new THREE.SphereGeometry(.0055, 10, 8), gold, a, .648, c + .07, g); add(rbox(.0032, .03, .0032, .001, 1), gold, a, .664, c + .07, g); add(rbox(.017, .0032, .0032, .001, 1), gold, a, .668, c + .07, g);
    add(new THREE.CircleGeometry(.026, 28), teal, a, .315, c + .1665, g).castShadow = false; add(new THREE.TorusGeometry(.0275, .0042, 8, 28), trim, a, .315, c + .167, g); for (let i = 0; i < 3; i++) add(rbox(.0025, .052, .003, .0008, 1), trim, a, .315, c + .1675, g).rotation.z = i * 1.047; for (let i = 0; i < 4; i++) light(a + .0765, .13, c - .1 + i * .066, Math.PI / 2, .026, .085, [rose, teal, pane, rose][i]) }
  { const a = .4, c = .16, q = new THREE.Group(); q.position.set(a, 0, c); g.add(q); add(block(.17, .15, .22), stone, 0, .075, 0, q); add(new THREE.BoxGeometry(.186, .125, .236), plaster, 0, .212, 0, q); for (const k of [-1, 1]) { for (const h of [.153, .212, .272]) add(rbox(.198, .0085, .008, .002, 1), oak, 0, h, k * .12, q); for (let i = -2; i <= 2; i++) add(rbox(.0085, .124, .008, .002, 1), oak, i * .0455, .212, k * .12, q); for (const o of [-1, 1]) { add(rbox(.007, .072, .007, .002, 1), oak, o * .0685, .242, k * .1195, q).rotation.z = o * .8; add(paneG(.022, .034), pane, o * .0228, .222, k * .1185 + .0006 * k, q).rotation.y = k > 0 ? 0 : Math.PI } } pitched(a, .276, c, .25, .2, .135, 0, false); add(block(.034, .19, .034), stone, a + .07, .36, c - .05, g); add(rbox(.044, .009, .044, .002, 1), trim, a + .07, .457, c - .05, g) }
  // A small turret hanging off the keep, a bridge between towers
  add(drum(.045, .045, .15, 20), stone, .125, .66, -.03, g); add(new THREE.ConeGeometry(.047, .08, 20).rotateX(Math.PI), stone0, .125, .546, -.03, g); spire(.125, .735, -.03, .054, .15); add(new THREE.SphereGeometry(.007, 8, 8), gold, .125, .887, -.03, g); light(.16, .655, .0, .85, .018, .05);
  add(block(.2, .035, .045), stone, -.17, .5, -.16, g).rotation.y = -.3; for (const q of [-1, 0, 1]) add(new THREE.BoxGeometry(.03, .022, .05), stone0, -.17 + q * .055, .528, -.16 - q * -.017, g);
  // Forecourt, steps, torches, trees and climbing plants
  add(new THREE.CylinderGeometry(.78, .82, .014, 40).scale(1, 1, .84), std({ color: '#8fae78' }), 0, .001, 0, g); for (let i = 0; i < 30; i++) add(new THREE.CylinderGeometry(.026 + rnd() * .016, .03, .01, 7), pave, (rnd() - .5) * .14 + Math.sin(i * .16) * .05, .008, Z + .12 + i * .012, g).rotation.y = rnd() * 6;
  const glows = [], fire = glow('#ffd36b', '#a5784e');
  for (const [a, c] of [[-.085, Z + .09], [.085, Z + .09], [-.11, Z + .3], [.12, Z + .3], [-.07, Z + .46]]) { const post = c > Z + .2, h = post ? .1 : .13; add(new THREE.CylinderGeometry(.004, .005, post ? .1 : .04, 6), wood, a, post ? .05 : h - .015, c, g); add(new THREE.SphereGeometry(.0095, 8, 8).scale(1, 1.5, 1), fire, a, h + .012, c, g).castShadow = false; glows.push([a, h + .014, c, .2]) }
  for (const a of [-.4, -.24, .24, .4]) { const q = new THREE.Shape(); q.moveTo(-.027, 0); q.lineTo(.027, 0); q.lineTo(.027, -.12); q.lineTo(0, -.1); q.lineTo(-.027, -.12); add(new THREE.ShapeGeometry(q), cloth, a, .215, Z + .066, g); add(new THREE.CylinderGeometry(.0035, .0035, .064, 6).rotateZ(Math.PI / 2), gold, a, .215, Z + .066, g); add(crest(.0125), gold, a, .162, Z + .0675, g) }
  for (const [a, c, k] of [[-.4, Z + .17, .8], [-.28, Z + .2, .6], [.76, .2, .9], [.77, -.12, .75], [-.78, .15, .9]]) { add(new THREE.ConeGeometry(.034 * k, .19 * k, 9), leaf, a, .11 * k, c, g); add(new THREE.CylinderGeometry(.006, .007, .04, 5), wood, a, .012, c, g) }
  { const pos = [], col = [], c = C(), up = V(0, 1, 0), n0 = V(0, 0, 0), side = V(0, 0, 0), o = V(0, 0, 0), tip = V(0, 0, 0), greens = ['#4f8d5e', '#3f7a4f', '#6aa565', '#86b56a'].map(C);
    const sprig = (x0, y0, z0, turn) => { n0.set(Math.sin(turn), .25 + rnd() * .5, Math.cos(turn)).normalize(); side.crossVectors(up, n0).normalize().applyAxisAngle(n0, (rnd() - .5) * 1.8); const l = .011 + rnd() * .009, w = l * .42; tip.crossVectors(side, n0).multiplyScalar(l); o.set(x0, y0, z0); const A = o.clone(), D = o.clone().add(tip), M = o.clone().addScaledVector(tip, .45).addScaledVector(n0, .0035), L = M.clone().addScaledVector(side, w).addScaledVector(n0, -.0045), R = M.clone().addScaledVector(side, -w).addScaledVector(n0, -.0045); c.copy(greens[Math.floor(rnd() * 4)]); for (const f of [A, L, M, M, L, D, A, M, R, R, M, D]) { pos.push(f.x, f.y, f.z); col.push(c.r, c.g, c.b) } };
    for (let i = 0; i < 26; i++) { const q = i % 2 ? 1 : -1; let u = .215 + hash(i, 3) * .27, h = 0; const top = .06 + hash(i, 5) * .19; while (h < top) { h += .0045; u += (rnd() - .5) * .011; for (let k = 0; k < 3; k++) sprig(q * u + (rnd() - .5) * .022 * (1.3 - h / top), h + (rnd() - .5) * .01, Z + .04 + rnd() * .006, 0) } }
    for (const [tx, tz, tr] of [[X, Z, .1], [-X, Z, .1], [X, -Z, .1]]) for (let i = 0; i < 6; i++) { let w = i * .32 - .5 + (tx < 0 ? -.4 : .6), h = 0; const top = .08 + rnd() * .26; while (h < top) { h += .0045; w += (rnd() - .5) * .12; for (let k = 0; k < 2; k++) { const v = w + (rnd() - .5) * .2, d = tr * mix(1.16, 1.0, ease(0, .09, h)) + .003 + (h < .075 ? .008 : 0); sprig(tx + Math.sin(v) * d, h, tz + Math.cos(v) * d, v) } } }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); q.computeVertexNormals(); live(add(q, std({ vertexColors: true, side: THREE.DoubleSide, flatShading: false }), 0, 0, 0, g)) }
  for (const [a, h, c] of [[-.135, .64, Z + .03], [.135, .64, Z + .03]]) { add(new THREE.CylinderGeometry(.0028, .0035, h > .6 ? .13 : .24, 6), trim, a, h - (h > .6 ? -.03 : .1), c, g); const f = live(add(new THREE.PlaneGeometry(.1, .045, 8, 1).translate(.05, 0, 0), cloth, a, h + (h > .6 ? .07 : 0), c, g)); f.rotation.y = -.9; flags.push(f) }
  glows.push([0, .12, Z + .12, .55], [.02, .24, .3, .5]); bake(g);
  // Soft halos, and fireflies in the grass
  const dots = (list, twinkle, a, parent) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(e => e.slice(0, 3)), 3)); q.setAttribute('w', new THREE.Float32BufferAttribute(list.map(e => e[3]), 1)); const m = new THREE.Points(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: U.t, a: U.night, h: PX }, vertexShader: `attribute float w;uniform float t,h;varying float g;void main(){vec3 q=position;g=${a.toFixed(2)}*(.9+.1*sin(t*9.+position.x*50.));${twinkle ? 'q+=vec3(sin(t*.5+position.z*9.),sin(t*.7+position.x*7.),cos(t*.4+position.x*8.))*.06;g*=.2+pow(max(0.,sin(t*1.7+position.x*40.)),2.);' : ''}vec4 v=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*v;gl_PointSize=h*w/-v.z;}`, fragmentShader: 'uniform float a;varying float g;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,.78,.4,a*g*pow(max(0.,1.-d),2.4));}' })); m.frustumCulled = false; parent.add(m) };
  dots(glows, false, .55, g); const fly = []; for (let i = 0; i < 90; i++) { const a = rnd() * 6.3, e = .75 + rnd() * 1.2, fx = x + Math.cos(a) * e, fz = z + Math.sin(a) * e; fly.push([fx, height(fx, fz) + .05 + rnd() * .3, fz, .035]) } dots(fly, true, 1, world);
}
const PX = { value: 800 };

function studio() { // someone painting the castle by lamplight
  const [cx, cz] = PADS.castle, g = new THREE.Group(), x = cx + .625, z = cz - .7; g.position.set(x, height(x, z) - .004, z); g.rotation.y = 2.45; g.scale.setScalar(1.1); world.add(g); const c0 = Math.cos(2.45), s0 = Math.sin(2.45), floor = (a, b) => (height(x + 1.1 * (c0 * a + s0 * b), z + 1.1 * (c0 * b - s0 * a)) - g.position.y) / 1.1;
  const cv = document.createElement('canvas'), k = cv.getContext('2d'), W = 480, H = 360; cv.width = W; cv.height = H; seed = 41;
  const wash = (c, x, y, w, h, n, a = .1) => { k.fillStyle = c; k.globalAlpha = a; for (let i = 0; i < n; i++) { k.beginPath(); k.ellipse(x + (rnd() - .5) * w, y + (rnd() - .5) * h, 18 + rnd() * w * .14, 4 + rnd() * h * .16, (rnd() - .5) * .3, 0, 7); k.fill() } k.globalAlpha = 1 };
  k.fillStyle = '#fff8ec'; k.fillRect(0, 0, W, H); wash('#5b58a8', 240, 40, 480, 110, 110, .12); wash('#c47fb0', 240, 130, 480, 70, 90, .12); wash('#ffb089', 240, 190, 480, 60, 90, .16); wash('#2a86a0', 60, 245, 260, 50, 70, .2); wash('#2a86a0', 440, 240, 160, 40, 40, .18);
  k.fillStyle = '#fff3cf'; k.beginPath(); k.arc(84, 62, 17, 0, 7); k.fill(); wash('#5f9a62', 250, 318, 460, 90, 170, .2); wash('#3f7a55', 240, 345, 480, 40, 70, .2);
  // The same towers as the real one, each a stone wash with a shaded side, a slate roof and lit windows
  const tow = (x, w, top, foot, roof, win = 2) => {
    k.fillStyle = '#d9cadb'; k.fillRect(x - w / 2, top, w, foot - top); k.fillStyle = '#8d7fae88'; k.fillRect(x + w * .1, top, w * .4, foot - top); k.fillStyle = '#efe2ea'; k.fillRect(x - w * .6, top - 3, w * 1.2, 9);
    k.fillStyle = '#4b3b93'; k.beginPath(); k.moveTo(x - w * .66, top - 2); k.quadraticCurveTo(x - w * .16, top - roof * .45, x, top - roof); k.quadraticCurveTo(x + w * .16, top - roof * .45, x + w * .66, top - 2); k.fill(); k.fillStyle = '#7d6cc4aa'; k.beginPath(); k.moveTo(x - w * .6, top - 3); k.quadraticCurveTo(x - w * .16, top - roof * .45, x, top - roof); k.lineTo(x - w * .1, top - 3); k.fill();
    k.fillStyle = '#ff7f6b'; k.beginPath(); k.moveTo(x, top - roof - 15); k.lineTo(x + 15, top - roof - 11); k.lineTo(x, top - roof - 6); k.fill(); k.fillStyle = '#b98455'; k.fillRect(x - 1, top - roof - 15, 2, 16); k.fillStyle = '#ffb930'; for (let i = 0; i < win; i++) k.fillRect(x - w * .2 + (i % 2) * w * .22, top + 18 + i * 24, 5, 11) };
  tow(178, 30, 128, 250, 62, 3); tow(302, 32, 142, 250, 60, 2); tow(240, 52, 106, 260, 84, 4); k.fillStyle = '#5a49a3'; k.beginPath(); k.moveTo(196, 218); k.lineTo(212, 184); k.lineTo(290, 184); k.lineTo(306, 218); k.fill();
  k.fillStyle = '#cdbdd0'; k.fillRect(110, 226, 262, 62); k.fillStyle = '#efe2ea'; for (let i = 0; i < 22; i++) k.fillRect(112 + i * 12, 219, 7, 8); k.fillStyle = '#ff7f6b'; for (const a of [150, 178, 292, 320]) k.fillRect(a, 238, 11, 26);
  tow(206, 26, 208, 294, 34, 1); tow(262, 26, 208, 294, 34, 1); tow(112, 38, 184, 300, 66, 2); tow(370, 38, 184, 300, 66, 2); k.fillStyle = '#ffc24a'; k.beginPath(); k.moveTo(223, 294); k.lineTo(223, 262); k.quadraticCurveTo(234, 244, 245, 262); k.lineTo(245, 294); k.fill();
  wash('#4b8a5a', 60, 306, 130, 26, 34, .26); wash('#4b8a5a', 425, 306, 120, 26, 34, .26); wash('#e8cfa6', 236, 322, 60, 36, 24, .2);
  k.globalAlpha = .5; k.strokeStyle = '#6b5a78'; k.lineWidth = 1.2; for (const [a, b, c, d] of [[93, 184, 93, 300], [131, 184, 131, 300], [351, 184, 351, 300], [389, 184, 389, 300], [214, 106, 214, 184], [266, 106, 266, 184]]) { k.beginPath(); k.moveTo(a, b); k.lineTo(c + 1, d); k.stroke() } k.globalAlpha = 1; k.strokeStyle = '#fffaf0'; k.lineWidth = 14; k.strokeRect(0, 0, W, H);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; const wood = std({ color: '#b98455' }), page = std({ color: '#fff' });
  // A small deck, so everything stands level on the slope
  const lift = Math.max(...[-.27, 0, .27].flatMap(a => [-.19, 0, .19].map(b => floor(a, b)))) + .012, plank = std({ color: '#a87850' }), plank2 = std({ color: '#b98a60' }); g.position.y += lift * 1.1; for (let i = 0; i < 11; i++) add(new THREE.BoxGeometry(.047, .012, .4), i % 2 ? plank : plank2, -.25 + i * .05, -.006, 0, g); for (const b of [-.17, .17]) add(new THREE.BoxGeometry(.54, .018, .014), plank, 0, -.02, b, g); for (const a of [-.25, 0, .25]) for (const b of [-.17, .17]) add(new THREE.BoxGeometry(.016, .16, .016), plank, a, -.09, b, g);
  // Easel: the frame leans back as one piece, the canvas sits on the tray in front of the legs, and a third leg props it from behind
  const rig = new THREE.Group(); rig.rotation.x = -.16; g.add(rig); const bar = (a, b, r = .0055, q = rig) => add(new THREE.TubeGeometry(new THREE.LineCurve3(V(...a), V(...b)), 1, r, 6), wood, 0, 0, 0, q);
  bar([-.11, 0, -.006], [-.016, .372, -.006]); bar([.11, 0, -.006], [.016, .372, -.006]); bar([-.084, .075, -.006], [.084, .075, -.006], .0045); add(new THREE.BoxGeometry(.013, .33, .007), wood, 0, .238, -.008, rig); add(new THREE.BoxGeometry(.05, .014, .014), wood, 0, .372, -.006, rig); bar([0, .36, -.066], [0, 0, -.175], .0055, g);
  add(new THREE.BoxGeometry(.19, .009, .034), wood, 0, .121, .012, rig); add(new THREE.BoxGeometry(.19, .016, .004), wood, 0, .127, .029, rig); add(new THREE.BoxGeometry(.262, .199, .01), page, 0, .226, .005, rig); add(new THREE.BoxGeometry(.028, .016, .03), wood, 0, .331, .004, rig);
  live(add(new THREE.PlaneGeometry(.256, .192), new THREE.MeshStandardMaterial({ map: tx, color: '#c4c0cc', emissive: '#fff', emissiveMap: tx, emissiveIntensity: .13, roughness: 1 }), 0, .226, .0106, rig)).castShadow = false;
  const smock = std({ color: '#ff8f7a', flatShading: false }), jeans = std({ color: '#5b7fb5', flatShading: false }), hat = std({ color: '#2f3f74', flatShading: false }), q = person(smock, jeans, g, .192, .115, 1.75, 0, { arms: [1], hair: '#5a3a2a' }); q.rotation.y = .85; painter = new THREE.Group(); painter.position.set(-.012, .088, -.006); q.add(painter); add(new THREE.CapsuleGeometry(.006, .03, 3, 8), smock, 0, -.018, 0, painter); add(new THREE.SphereGeometry(.0075, 8, 8), skin, 0, -.04, 0, painter); add(new THREE.CylinderGeometry(.0015, .0015, .035, 5), wood, 0, -.055, 0, painter); q.userData.live = 1;
  add(new THREE.SphereGeometry(.0172, 14, 8, 0, 7, 0, 1.5), std({ color: '#5a3a2a', flatShading: false }), 0, .119, .0015, q).rotation.x = .75; const beret = add(new THREE.SphereGeometry(.0215, 16, 10).scale(1, .42, 1), hat, .004, .1345, 0, q); beret.rotation.z = -.22; add(new THREE.SphereGeometry(.003, 6, 6), hat, .006, .1445, 0, q);
  add(new THREE.CylinderGeometry(.05, .05, .008, 14), wood, -.21, .1, .06, g); add(new THREE.CylinderGeometry(.006, .006, .1, 5), wood, -.21, .05, .06, g); ['#ff6f5e', '#ffd27a', '#4cc3bd', '#7a6fc0', '#ffffff'].forEach((c, i) => add(new THREE.CylinderGeometry(.0085, .0085, .013, 8), std({ color: c }), -.21 + Math.cos(i * 1.257) * .03, .11, .06 + Math.sin(i * 1.257) * .03, g));
  add(new THREE.CylinderGeometry(.004, .004, .32, 5), wood, -.17, .16, -.07, g); add(new THREE.SphereGeometry(.022, 12, 10), glow('#ffd98a', '#e9eef0'), -.17, .32, -.07, g).castShadow = false; lamp = new THREE.PointLight('#ffc070', 0, 1.5, 1.6); lamp.position.set(-.12, .32, .14); g.add(lamp); bake(g);
}
let painter, lamp;

// ---------- boat ----------
const boat = new THREE.Group(), hull = new THREE.Group(); boat.add(hull); scene.add(boat);
let main, jib, pennant; const cloths = [], cloth = c => { const m = std({ color: c, emissive: c, side: THREE.DoubleSide, flatShading: false }); cloths.push(m); return m };
function sloop() {
  const n = 40, m = 30, half = t => .155 * Math.pow(Math.sin(Math.PI * (.2 + .8 * t)), .75), y = t => .1 + .075 * t * t, X = t => mix(-.5, .56, t), T = x => (x + .5) / 1.06, pos = [], idx = [];
  // Hull: full sections aft, fine at the bow, with a red bottom and a flat transom
  const side = (t, a) => { const c = Math.cos(a), q = Math.sin(a), w = t > .985 ? 0 : half(t), k = mix(.66, 1.05, ease(.35, 1, t)); return [X(t) - .1 * q * t + .02 * (1 - t) * (1 - q) * 0, y(t) - q * (.16 + y(t) * .6), Math.sign(c) * Math.pow(Math.abs(c), k) * w] };
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const q = side(i / n, Math.PI * j / m); pos.push(...q) }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, a + 1, b, b, a + 1, b + 1) }
  { const k = pos.length / 3; for (let j = 0; j <= m; j++) { const q = side(0, Math.PI * j / m); pos.push(...q) } pos.push(-.5, .06, 0); for (let j = 0; j < m; j++) idx.push(k + m + 1, k + j, k + j + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const paint = gloss('#ffffff', .22, 0, { side: THREE.DoubleSide, emissive: '#8fb9c4', emissiveIntensity: .12 }, .75); paint.onBeforeCompile = q => { q.vertexShader = 'varying float hy;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nhy=position.y;'); q.fragmentShader = 'varying float hy;\n' + q.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat aa=fwidth(hy);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.035,.08),smoothstep(-aa,aa,.0345-hy));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),smoothstep(-aa,aa,.0265-hy));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.52,.035,.025),smoothstep(-aa,aa,.0235-hy));') }; add(g, paint, 0, 0, 0, hull);
  const white = gloss('#ffffff', .3, 0, { side: THREE.DoubleSide }, .6), chrome = gloss('#e3eaed', .14, .95), steel = gloss('#c4ced3', .3, .7), navy = gloss('#17324d', .4, 0, {}, .5), canvas = std({ color: '#1f4468', flatShading: false, side: THREE.DoubleSide, roughness: .95 }), glass = gloss('#10242f', .05, .4, {}, 1.5), coral = gloss('#ff6f5e', .4, 0, {}, .5), rope = std({ color: '#f4efe2', flatShading: false }), rope2 = std({ color: '#e4574a', flatShading: false }), black = gloss('#1d252b', .4), cabinLight = glow('#ffd58a', '#1b3543');
  const planks = canvasTx(128, 128, k => { k.fillStyle = '#e6b882'; k.fillRect(0, 0, 128, 128); for (let i = 0; i < 8; i++) { const v = hash(i, 4); k.fillStyle = `rgba(${v > .5 ? 255 : 110},${v > .5 ? 214 : 66},${v > .5 ? 160 : 30},${.1 + Math.abs(v - .5) * .3})`; k.fillRect(0, i * 16, 128, 16); k.fillStyle = '#4a2f1c'; k.fillRect(0, i * 16, 128, 1.6); k.fillRect(hash(i, 7) * 128, i * 16, 1.6, 16); k.fillStyle = '#7a4a2418'; for (let j = 0; j < 5; j++) k.fillRect(0, i * 16 + 3 + j * 2.7, 128, .8) } });
  const deckTx = planks.clone(); deckTx.repeat.set(3, 9); deckTx.needsUpdate = true; const teakDeck = std({ map: deckTx, side: THREE.DoubleSide, roughness: .8, flatShading: false }), teak = gloss('#b57a48', .5, 0, {}, .4);
  // Deck of laid teak, with a hole for the cockpit
  const sh = new THREE.Shape(), ed = []; for (let i = 0; i <= n; i++) ed.push([X(i / n), (i / n > .985 ? 0 : half(i / n)) * .985]); ed.forEach(([a, b], i) => i ? sh.lineTo(a, b) : sh.moveTo(a, b)); ed.slice().reverse().forEach(([a, b]) => sh.lineTo(a, -b)); const well = new THREE.Path(); well.moveTo(-.44, -.098); well.lineTo(-.44, .098); well.lineTo(-.155, .098); well.lineTo(-.155, -.098); well.closePath(); sh.holes.push(well);
  const deck = add(new THREE.ShapeGeometry(sh).rotateX(Math.PI / 2), teakDeck, 0, -.004, 0, hull), dp = deck.geometry.attributes.position; for (let i = 0; i < dp.count; i++) dp.setY(i, y(T(dp.getX(i)))); deck.geometry.computeVertexNormals();
  // Cockpit: sole, slatted seats, coamings, winches and a wheel on its pedestal
  add(rbox(.288, .006, .2, .002, 2), white, -.298, .05, 0, hull); for (let i = 0; i < 6; i++) add(rbox(.26, .004, .0135, .001, 1), teak, -.298, .055, -.04 + i * .016, hull); for (const a of [-.442, -.153]) add(rbox(.005, .056, .2, .002, 1), white, a, .077, 0, hull);
  for (const q of [-1, 1]) {
    add(rbox(.284, .036, .046, .004, 2), white, -.298, .07, q * .076, hull); for (let i = 0; i < 4; i++) add(rbox(.276, .0045, .0092, .0015, 1), teak, -.298, .0905, q * (.0595 + i * .0108), hull);
    add(wire([[-.45, .106, q * .098], [-.44, .13, q * .104], [-.3, .134, q * .107], [-.17, .136, q * .104], [-.12, .128, q * .098]], .0095, 30, 10), white, 0, 0, 0, hull); add(wire([[-.43, .141, q * .104], [-.3, .1445, q * .107], [-.18, .1465, q * .104]], .0036, 20, 6), teak, 0, 0, 0, hull);
    for (const [a, k] of [[-.2, 1], [-.35, .8]]) { add(new THREE.LatheGeometry([[.0135, 0], [.0135, .005], [.0088, .009], [.0078, .017], [.0098, .023], [.0098, .026], [.0001, .027]].map(e => new THREE.Vector2(e[0] * k, e[1] * k)), 20), chrome, a, .143, q * .106, hull); add(new THREE.TorusGeometry(.0088 * k, .0016, 6, 18).rotateX(Math.PI / 2), rope2, a, .143 + .014 * k, q * .106, hull) }
  }
  add(new THREE.CylinderGeometry(.009, .013, .075, 14), white, -.262, .09, 0, hull); add(new THREE.SphereGeometry(.0135, 16, 10, 0, 7, 0, 1.57), black, -.262, .127, 0, hull); add(new THREE.SphereGeometry(.0105, 16, 8, 0, 7, 0, 1.57), glass, -.262, .131, 0, hull); add(new THREE.TorusGeometry(.041, .0024, 8, 36).rotateY(Math.PI / 2), chrome, -.279, .118, 0, hull); add(new THREE.SphereGeometry(.0055, 10, 8), chrome, -.28, .118, 0, hull); for (let i = 0; i < 5; i++) add(rod([-.28, .118, 0], [-.279, .118 + Math.sin(i * 1.257) * .04, Math.cos(i * 1.257) * .04], .0013, 5), chrome, 0, 0, 0, hull);
  // Cabin with portholes, hatches, handrails, vents and a canvas sprayhood over the companionway
  { const top = new THREE.Shape(); top.moveTo(-.12, .1); top.lineTo(.22, .1); top.quadraticCurveTo(.31, .118, .325, .14); top.quadraticCurveTo(.27, .166, .2, .182); top.quadraticCurveTo(.05, .196, -.115, .194); top.closePath(); const c = new THREE.ExtrudeGeometry(top, { depth: .108, bevelEnabled: true, bevelSize: .007, bevelThickness: .014, bevelSegments: 5, curveSegments: 14 }).translate(0, 0, -.054), e = c.attributes.position; for (let i = 0; i < e.count; i++) e.setZ(i, e.getZ(i) * mix(1, .62, ease(.12, .34, e.getX(i))) * mix(1.06, .92, ease(.11, .2, e.getY(i)))); c.computeVertexNormals(); add(c, white, 0, 0, 0, hull); }
  for (const q of [-1, 1]) for (const [a, l, z] of [[-.05, .062, .0672], [.035, .055, .0668], [.112, .046, .0645]]) { add(new THREE.CapsuleGeometry(.0095, l - .02, 4, 12).rotateZ(Math.PI / 2).scale(1, 1, .3), cabinLight, a, .155, q * z, hull); add(new THREE.CapsuleGeometry(.0122, l - .02, 4, 14).rotateZ(Math.PI / 2).scale(1, 1, .2), chrome, a, .155, q * (z - .0004), hull) }
  for (const [a, h, w, tilt] of [[.055, .1935, .064, -.03], [.225, .177, .046, -.27]]) { const k = new THREE.Group(); k.position.set(a, h, 0); k.rotation.z = tilt; hull.add(k); add(rbox(w + .014, .007, w * .8 + .014, .003, 2), chrome, 0, 0, 0, k); add(rbox(w, .008, w * .8, .003, 2), cabinLight, 0, .0018, 0, k) }
  { const k = new THREE.Group(); k.position.set(.43, .163, 0); k.rotation.z = .06; hull.add(k); add(rbox(.056, .008, .05, .003, 2), white, 0, 0, 0, k); add(rbox(.044, .008, .038, .003, 2), glass, 0, .002, 0, k) }
  for (const q of [-1, 1]) { const h = []; for (let i = 0; i <= 8; i++) h.push([-.02 + i * .026, .1985 - i * .0012 + (i % 2) * .0065 * 0 + .006, q * .046]); add(wire(h, .0026, 20, 6), teak, 0, 0, 0, hull); for (let i = 0; i < 5; i++) add(cyl(.0018, .0018, .01, 6), teak, -.02 + i * .052, .199 - i * .0024, q * .046, hull); add(wire([[.165, .182, q * .036], [.165, .204, q * .036], [.17, .211, q * .036], [.18, .211, q * .036]], .0052, 14, 10), white, 0, 0, 0, hull); add(cyl(.0085, .006, .006, 14).rotateZ(-Math.PI / 2), coral, .182, .211, q * .036, hull) }
  const hood = [[-.185, .083, .078, 0, .182], [-.15, .0835, .082, 0, .182], [-.1, .08, .076, 0, .182], [-.062, .073, .045, 0, .183], [-.04, .068, .006, 0, .186]]; add(loft(hood, { half: 1, pow: 3.2 }), canvas, 0, 0, 0, hull); add(wire([[-.186, .182, .084], [-.187, .235, .0785], [-.187, .261, .05], [-.187, .2625, 0], [-.187, .261, -.05], [-.187, .235, -.0785], [-.186, .182, -.084]], .0024, 40, 7), chrome, 0, 0, 0, hull); for (const q of [-1, 0, 1]) { const w = add(rbox(.0015, .03, q ? .034 : .044, .0007, 1), glass, -.0545, .2175, q * .043, hull); w.rotation.set(0, q * -.12, .78) }
  add(rbox(.006, .066, .056, .002, 1), teak, -.128, .155, 0, hull); for (let i = 0; i < 3; i++) add(rbox(.0072, .002, .048, .0006, 1), black, -.1282, .137 + i * .016, 0, hull);
  // Rails, stanchions, lifelines, pulpit and the gear on deck
  const edge = (t, k = .955) => [X(t), y(t), half(t) * k];
  for (const q of [-1, 1]) {
    const toe = [], cove = [], hi = [], lo = []; for (let i = 0; i <= 22; i++) { const t = .005 + i * .0442, [a, b, c] = edge(t, 1); toe.push([a, b + .003, q * c * .99]); if (i < 22) cove.push([a - .02 * t, b - .02, q * c * 1.0]) } toe.push([.556, y(.99) + .003, 0]); add(wire(toe, .0052, 70, 7), teak, 0, 0, 0, hull); add(wire(cove, .0032, 60, 6), gloss('#ffcf6b', .3, .5), 0, 0, 0, hull);
    for (let i = 0; i < 8; i++) { const [a, b, c] = edge(.1 + i * .1); add(rod([a, b, q * c], [a, b + .084, q * c * .985], .0021, 6), chrome, 0, 0, 0, hull); add(cyl(.0045, .0055, .006, 10), chrome, a, b + .003, q * c, hull); hi.push([a, b + .083, q * c * .985]); lo.push([a, b + .045, q * c * .99]) } add(wire(hi, .0011, 40, 4), steel, 0, 0, 0, hull); add(wire(lo, .0011, 40, 4), steel, 0, 0, 0, hull);
    for (const t of [.05, .5, .88]) { const [a, b, c] = edge(t, .9); add(wire([[a - .014, b + .0075, q * c], [a - .006, b + .0062, q * c], [a + .006, b + .0062, q * c], [a + .014, b + .0075, q * c]], .0022, 10, 6), chrome, 0, 0, 0, hull); add(rbox(.01, .006, .005, .002, 1), chrome, a, b + .003, q * c, hull) }
    for (const t of [.42, .53, .63]) { const h = .043 + t * .012, [a, , c] = edge(t, 1), d = (half(t + .02) - half(t - .02)) / .0424, w = add(new THREE.CapsuleGeometry(.0062, .032, 4, 10).rotateZ(Math.PI / 2).scale(1, 1, .3), glass, a - .012, y(t) - h, q * c * .994, hull); w.rotation.y = -Math.atan(d) * q; const o = add(new THREE.CapsuleGeometry(.0078, .032, 4, 12).rotateZ(Math.PI / 2).scale(1, 1, .2), chrome, a - .012, y(t) - h, q * c * .993, hull); o.rotation.y = w.rotation.y }
    add(new THREE.SphereGeometry(.0042, 12, 8), glow(q > 0 ? '#8affc0' : '#ff8a7a', q > 0 ? '#2fae74' : '#d8402f'), .553, .258, q * .017, hull);
  }
  const rail = h => { const e = edge(.9), z = edge(.965); return [[e[0], e[1] + h, e[2]], [z[0], z[1] + h + .004, z[2] + .004], [.578, y(1) + h + .01, 0], [z[0], z[1] + h + .004, -z[2] - .004], [e[0], e[1] + h, -e[2]]] }; add(wire(rail(.084), .0028, 40, 8), chrome, 0, 0, 0, hull); add(wire(rail(.045), .002, 40, 6), chrome, 0, 0, 0, hull); for (const q of [-1, 1]) for (const t of [.9, .965]) { const [a, b, c] = edge(t); add(rod([a, b, q * c], [a, b + .086, q * (c + (t > .95 ? .004 : 0))], .0026, 7), chrome, 0, 0, 0, hull) }
  for (const h of [.084, .046]) add(wire([[-.394, y(.1) + h, .122], [-.47, y(.03) + h, .108], [-.496, y(0) + h, .085], [-.498, y(0) + h, 0], [-.496, y(0) + h, -.085], [-.47, y(.03) + h, -.108], [-.394, y(.1) + h, -.122]], h > .06 ? .0028 : .002, 50, 7), chrome, 0, 0, 0, hull); for (const q of [-1, 1]) for (const [a, c] of [[-.47, .108], [-.497, .045]]) add(rod([a, .1, q * c], [a, .186, q * c], .0025, 7), chrome, 0, 0, 0, hull);
  add(rbox(.05, .006, .014, .002, 1), chrome, .555, .183, 0, hull); add(cyl(.006, .006, .012, 12).rotateX(Math.PI / 2), black, .578, .184, 0, hull); add(rod([.52, .19, 0], [.586, .176, 0], .0028, 7), steel, 0, 0, 0, hull); add(new THREE.ConeGeometry(.013, .036, 4).scale(1, 1, .35).rotateZ(2.5), steel, .588, .158, 0, hull); add(cyl(.011, .013, .018, 16), chrome, .485, .175, 0, hull);
  add(rod([-.506, .1, .03], [-.512, -.01, .03], .002, 6), chrome, 0, 0, 0, hull); add(rod([-.506, .1, .058], [-.512, -.01, .058], .002, 6), chrome, 0, 0, 0, hull); for (let i = 0; i < 4; i++) add(rod([-.508, .078 - i * .022, .03], [-.508, .078 - i * .022, .058], .0018, 6), chrome, 0, 0, 0, hull); add(rbox(.034, .16, .009, .004, 2), navy, -.512, -.03, 0, hull);
  { const k = new THREE.Group(); k.position.set(-.44, .148, -.1165); k.rotation.y = .16; hull.add(k); add(new THREE.TorusGeometry(.026, .0082, 12, 32), coral, 0, 0, 0, k); for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(.026, .0086, 12, 6, .34).rotateZ(i * 1.571 + .6), white, 0, 0, 0, k); }
  // Mast with spreaders and shrouds, boom, tackle and halyards
  const mast = gloss('#eef1f1', .3, .35, {}, .7), Y = h => .13 - (h - .2) * .004; add(new THREE.CylinderGeometry(.0068, .0105, 1.36, 14).scale(1.25, 1, .85), mast, .13, .865, 0, hull); add(rbox(.034, .012, .026, .004, 2), mast, .13, .192, 0, hull); add(rbox(.05, .006, .012, .002, 1), mast, .134, 1.545, 0, hull); add(cyl(.0012, .0012, .05, 5), black, .112, 1.57, 0, hull); add(new THREE.SphereGeometry(.0062, 12, 8), glow('#ffffff', '#f4f7f7'), .15, 1.556, 0, hull);
  for (const q of [-1, 1]) { add(rod([.13, .66, 0], [.117, .672, q * .092], .0036, 8), mast, 0, 0, 0, hull); add(rod([.13, 1.08, 0], [.119, 1.09, q * .066], .0031, 8), mast, 0, 0, 0, hull); for (const [a, b] of [[[.128, 1.5, 0], [.119, 1.09, q * .066]], [[.119, 1.09, q * .066], [.117, .672, q * .092]], [[.117, .672, q * .092], [.098, .13, q * .146]], [[.128, 1.08, 0], [.117, .672, q * .092]], [[.128, .66, 0], [.075, .13, q * .146]], [[.128, .66, 0], [.125, .13, q * .147]]]) add(rod(a, b, .0011, 4), steel, 0, 0, 0, hull); for (const a of [.075, .098, .125]) add(cyl(.0024, .0024, .026, 7), chrome, a, .134, q * .146, hull) }
  add(rod([.135, 1.53, 0], [.553, .2, 0], .0013, 5), steel, 0, 0, 0, hull); add(rod([.123, 1.54, 0], [-.496, .12, 0], .0012, 5), steel, 0, 0, 0, hull); add(cyl(.0105, .0105, .013, 18), black, .549, .213, 0, hull); add(cyl(.013, .013, .002, 18), chrome, .549, .2065, 0, hull);
  const B0 = [.118, .268, 0], B1 = [-.462, .276, .102]; add(new THREE.TubeGeometry(new THREE.LineCurve3(V(...B0), V(...B1)), 1, .0088, 14), mast, 0, 0, 0, hull); add(new THREE.SphereGeometry(.0092, 12, 10), black, ...B1, hull); add(rbox(.018, .02, .014, .004, 2), chrome, .115, .268, 0, hull); add(rod([.12, .205, 0], [.02, .262, .0165], .0042, 9), steel, 0, 0, 0, hull);
  for (const [a, b] of [[[-.31, .266, .075], [-.292, .102, .012]], [[-.322, .266, .077], [-.3, .102, .004]], [[-.316, .266, .076], [-.284, .102, .02]]]) add(rod(a, b, .0013, 4), rope, 0, 0, 0, hull); for (const q of [[-.316, .258, .0755], [-.292, .108, .012]]) add(cyl(.0066, .0066, .006, 14).rotateX(Math.PI / 2), black, ...q, hull);
  add(wire([[.158, .25, .082], [.06, .19, .115], [-.08, .155, .121], [-.2, .157, .106]], .0017, 24, 5), rope2, 0, 0, 0, hull); add(wire([[.158, .25, .082], [.17, .215, 0], [.06, .19, -.112], [-.08, .155, -.121], [-.2, .157, -.106]], .0017, 34, 5), rope2, 0, 0, 0, hull); for (const q of [-1, 1]) add(rod([.122, .3, q * .0095], [.124, 1.44, q * .0065], .0009, 4), q > 0 ? rope2 : rope, 0, 0, 0, hull); for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(.0105, .0016, 6, 18).scale(.7, 1.5, 1), [rope, rope2, rope][i], .118 - i * .001, .225 + i * .02, -.013, hull);
  // Sails with a full, twisted shape and a curved trailing edge
  const sail = (tack, clew, head, draft, twist, roach, mat) => { const p = [], id = [], uv = [], N = 30, ax = V(0, 0, 0), bx = V(0, 0, 0), out = clew.clone().sub(tack).normalize(); for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const u = i / N, v = j / N; ax.copy(tack).lerp(head, v); bx.copy(clew).lerp(head, v).addScaledVector(out, roach * Math.sin(Math.PI * Math.pow(v, .8))); ax.lerp(bx, u); ax.z += draft * Math.sin(Math.PI * Math.pow(u, .72)) * Math.pow(1 - v, .55) * ease(-.16, .3, v) + twist * v * (1 - v) * 4 * u * u; p.push(ax.x, ax.y - (1 - v) ** 12 * Math.sin(Math.PI * u) * .012, ax.z); uv.push(u, v) }
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; id.push(a, b, a + 1, b, b + 1, a + 1) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); g.computeVertexNormals(); return add(g, mat, 0, 0, 0, hull) };
  const sewn = (m, seams, battens, trim) => { const t = canvasTx(SMALL ? 512 : 1024, SMALL ? 512 : 1024, k => { if (SMALL) k.scale(.5, .5); k.fillStyle = '#fff'; k.fillRect(0, 0, 1024, 1024); for (let i = 0; i < seams; i++) { k.fillStyle = i % 2 ? '#0b2a3a08' : '#0b2a3a00'; k.fillRect(0, i * 1024 / seams, 1024, 1024 / seams) } for (let i = 1; i < seams; i++) { const y = 1024 - i * 1024 / seams; for (const [o, w, c] of [[0, 2.5, '#0b2a3a30'], [7, 1.2, '#0b2a3a22']]) { k.strokeStyle = c; k.lineWidth = w; k.beginPath(); k.moveTo(0, y - 16 + o); k.quadraticCurveTo(512, y + 22 + o, 1024, y - 16 + o); k.stroke() } }
      for (let i = 1; i <= battens; i++) { const y = 1024 - i * 1024 / (battens + 1.25); k.fillStyle = '#0b2a3a12'; k.fillRect(430, y - 8, 594, 16); k.strokeStyle = '#0b2a3a2c'; k.lineWidth = 1.5; k.strokeRect(430, y - 8, 594, 16) } for (const [cx, cy] of [[0, 1024], [1024, 1024], [0, 0]]) for (let i = 1; i < 5; i++) { k.strokeStyle = '#0b2a3a1c'; k.lineWidth = 2; k.beginPath(); k.arc(cx, cy, i * 38, 0, 7); k.stroke() } // stitched patches at the corners
      if (battens) for (const y of [830, 640]) for (let i = 0; i < 9; i++) { k.fillStyle = '#e4574a99'; k.fillRect(90 + i * 105, y, 7, 16) } k.fillStyle = trim; k.fillRect(988, 0, 36, 1024); k.fillRect(0, 988, 1024, 36) }); m.map = m.emissiveMap = t; return m };
  main = sail(V(.12, .286, 0), V(-.452, .29, .1), V(.122, 1.5, 0), .115, .055, .052, sewn(cloth('#fffdf8'), 12, 4, '#0b2a3a14')); jib = sail(V(.545, .222, 0), V(.16, .25, .082), V(.142, 1.4, 0), .105, .05, -.012, sewn(cloth('#ff7f6b'), 10, 0, '#8a201838'));
  pennant = live(add(new THREE.PlaneGeometry(.13, .035, 8, 1).translate(-.065, 0, 0), std({ color: '#ff6f5e', emissive: '#ff6f5e', emissiveIntensity: .3, side: THREE.DoubleSide }), .112, 1.592, 0, hull));
  // A small wind generator on the stern
  add(rod([-.47, .1, .104], [-.47, .42, .104], .0036, 9), chrome, 0, 0, 0, hull); add(rod([-.47, .3, .104], [-.42, .14, .118], .002, 6), chrome, 0, 0, 0, hull); add(loft([[-.05, .001, .001, .001, 0], [-.035, .0105, .0105, .0105, 0], [0, .0125, .0125, .0125, 0], [.02, .0095, .0095, .0095, 0]], { pow: 2, n: 16, m: 16 }), white, -.465, .43, .104, hull); add(rbox(.024, .03, .002, .0008, 1), coral, -.522, .438, .104, hull); add(rod([-.515, .432, .104], [-.5, .431, .104], .002, 5), white, 0, 0, 0, hull); fan = live(new THREE.Group()); fan.position.set(-.443, .43, .104); hull.add(fan); add(new THREE.SphereGeometry(.0088, 14, 10).scale(1.2, 1, 1), black, 0, 0, 0, fan); for (let i = 0; i < 3; i++) add(new THREE.ConeGeometry(.0068, .062, 4).scale(.25, 1, 1).translate(0, .034, 0).rotateY(.5).rotateX(i * 2.094), black, 0, 0, 0, fan); bake(fan);
  live(main); live(jib); bake(hull); sailor(); live(skipper); boat.scale.setScalar(1.05);
}
let fan;

let armL, armR; const skipper = new THREE.Group();
function sailor() { // stands at the stern, facing the side the camera sees
  const smooth = o => std({ flatShading: false, ...o }), shirt = smooth({ color: '#ff6f5e' }), navy = smooth({ color: '#17324d' }), ink = new THREE.MeshBasicMaterial({ color: '#2a1a16' }), white = smooth({ color: '#fff' });
  const g = skipper; g.position.set(-.345, .057, -.028); g.scale.setScalar(1.75); hull.add(g);
  for (const q of [-1, 1]) add(new THREE.CylinderGeometry(.0085, .008, .046, 10), navy, q * .0095, .023, 0, g);
  add(new THREE.CapsuleGeometry(.0185, .03, 4, 14).scale(1, 1, .8), shirt, 0, .069, 0, g); add(new THREE.SphereGeometry(.0165, 20, 16), skin, 0, .119, 0, g);
  add(new THREE.SphereGeometry(.0172, 20, 10, 0, 7, 0, 1.45), white, 0, .1215, 0, g); add(new THREE.CylinderGeometry(.013, .013, .003, 16).scale(1, 1, 1.1), white, 0, .124, -.012, g);
  for (const q of [-1, 1]) add(new THREE.SphereGeometry(.0021, 8, 8), ink, q * .006, .1185, -.0155, g);
  add(new THREE.TorusGeometry(.0055, .0011, 6, 12, Math.PI).rotateZ(Math.PI), ink, 0, .1135, -.0155, g);
  const arm = q => { const a = new THREE.Group(); a.position.set(q * .0185, .088, 0); g.add(a); add(new THREE.CapsuleGeometry(.0062, .022, 3, 8), shirt, 0, -.012, 0, a); add(new THREE.CapsuleGeometry(.0052, .016, 3, 8), skin, 0, -.034, 0, a); add(new THREE.SphereGeometry(.0078, 10, 8), skin, 0, -.049, 0, a); return a };
  armL = arm(1); armR = arm(-1);
}

// ---------- the way around ----------
function course() {
  const L = -1.75, p = [-3, 8.4], out = [], e = .02; let prev = null;
  const grad = (x, z) => { const a = (sd(x + e, z) - sd(x - e, z)) / (2 * e), b = (sd(x, z + e) - sd(x, z - e)) / (2 * e), l = Math.hypot(a, b) || 1; return [a / l, b / l] };
  for (let i = 0; i < 900; i++) {
    for (let k = 0; k < 4; k++) { const g = grad(...p), d = L - sd(...p); p[0] += g[0] * d * .7; p[1] += g[1] * d * .7 }
    out.push(V(p[0], 0, p[1])); if (i > 60 && Math.hypot(p[0] - out[0].x, p[1] - out[0].z) < .22) break;
    let g = grad(...p), t = [g[1], -g[0]]; if (i === 0 && t[0] > 0) dir = -1; t = [t[0] * dir, t[1] * dir]; if (prev) { t = [t[0] * .6 + prev[0] * .4, t[1] * .6 + prev[1] * .4] } prev = t; p[0] += t[0] * .2; p[1] += t[1] * .2;
  }
  let s = out; for (let k = 0; k < 40; k++) s = s.map((v, i) => v.clone().multiplyScalar(2).add(s[(i + 1) % s.length]).add(s[(i - 1 + s.length) % s.length]).multiplyScalar(.25));
  return new THREE.CatmullRomCurve3(s.filter((_, i) => i % 5 === 0), true, 'centripetal');
}
let dir = 1, curve, stopsU;

// ---------- light through the day ----------
const DAY = [ // sky top, horizon, deep water, shallow water, sun, sun strength, sky light, sun direction, night
  ['#58b7d8', '#d9f1ee', '#0b6a80', '#4fd0c4', '#fff1dc', 2.9, 1.5, [-.6, .8, .55], 0],
  ['#3ea3d6', '#c9ecf0', '#08627c', '#3fcabf', '#fff6e6', 3.1, 1.5, [-.5, 1, .35], 0],
  ['#6fb4d4', '#ffe3c4', '#0d5f78', '#5accc0', '#ffe2b8', 3.0, 1.35, [-.9, .62, .3], 0],
  ['#86a3d2', '#ffc7a8', '#14506f', '#63bfc2', '#ffd3a6', 2.9, 1.35, [-1, .5, -.3], .1],
  ['#0d1536', '#3c3b72', '#0c1f45', '#2b6a8f', '#9db7ff', 1.25, .62, [.7, .75, -.6], 1],
  ['#6f9fd0', '#ffd0bd', '#0f5570', '#66c9c4', '#ffd2a8', 2.7, 1.3, [.9, .42, .5], .05]
].map(([a, b, c, d, e, ...r]) => [C(a), C(b), C(c), C(d), C(e), r[0], r[1], V(...r[2]).normalize(), r[3]]);
const now = [C(), C(), C(), C(), C(), 0, 0, V(0, 1, 0), 0];
const sun = new THREE.DirectionalLight(), sky = new THREE.HemisphereLight('#fff', '#7f9a8a', 1); scene.add(sun, sun.target, sky);

const MOON = V(-.31, .165, .94).normalize(); // over the water, left of the castle
const NOISE = `const vec3 MOON=vec3(${MOON.toArray().map(v => v.toFixed(4)).join(',')});float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
float fb(vec2 p){return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15;}`;
const U = { t: { value: 0 }, map: { value: null }, deep: { value: now[2] }, shoal: { value: now[3] }, hor: { value: now[1] }, top: { value: now[0] }, sun: { value: now[7] }, sunC: { value: now[4] }, night: { value: 0 }, boat: { value: new THREE.Vector4() }, wake: { value: new THREE.Vector4() }, eye: { value: V(0, 0, 0) } };
function sea() {
  const w = GW, h = GH, px = new Uint8Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px[j * w + i] = clamp((GRID[j * w + i] + 3) / 3.5) * 255;
  const tx = new THREE.DataTexture(px, w, h, THREE.RedFormat); tx.magFilter = tx.minFilter = THREE.LinearFilter; tx.unpackAlignment = 1; tx.needsUpdate = true; U.map.value = tx;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(300, 300).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: U, vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `uniform float t,night;uniform sampler2D map;uniform vec3 deep,shoal,hor,top,sun,sunC,eye;uniform vec4 boat,wake;varying vec3 w;${NOISE}
void main(){vec2 p=w.xz;float far=length(eye-w);float near=smoothstep(9.,2.,far);
 float d=-(texture2D(map,(p-vec2(${B.x0.toFixed(1)},${B.z0.toFixed(1)}))/vec2(${B.w.toFixed(1)},${B.h.toFixed(1)})).r*3.5-3.);
 float edge=max(max(abs(p.x)-15.,p.y-13.),-p.y-11.);d=mix(d,3.,smoothstep(0.,2.,edge));
 float detail=1./(1.+far*far*.012);
 // Wind waves: a sum of sharp crests that drag each other along. Each one fades out before it gets too small to draw.
 vec2 sl=vec2(0.),wp=p+vec2(vn(p*.35),vn(p*.35+9.))*.9;float hs=0.,ws=0.,fq=2.3,wt=1.,sp=.9,an=0.;
 for(int i=0;i<13;i++){float ang=.55+sin(an)*1.15;vec2 dr=vec2(cos(ang),sin(ang));float x=dot(dr,wp)*fq+t*sp+an,a=wt*exp(-far*far*fq*fq*.000021-far*fq*.004),e=exp(sin(x)-1.);float dx=e*cos(x);sl+=dr*dx*a*fq;hs+=e*a;ws+=wt;wp-=dr*dx*wt*.16/fq*2.3;wt*=.79;fq*=1.27;sp*=1.13;an+=1232.399;}
 float calmer=mix(.45,1.,smoothstep(.05,1.2,d));sl*=mix(.021,.046,near)*calmer;hs/=ws;float q=fb(p*2.6+vec2(t*.16,t*.1));vec3 n0=normalize(vec3(-sl.x,1.,-sl.y));
 vec2 b=p-boat.xy,f=boat.zw;float al=-dot(b,f),lat0=dot(b,vec2(-f.y,f.x)),lat=lat0-wake.z*max(al,0.)*max(al,0.),ac=abs(lat);
 float wakeFade=smoothstep(22.,5.,far),surge=wake.y,arm=.10+max(al+.38,0.)*mix(.17,.24,surge);
 float wakeEnv=smoothstep(-.46,.14,al)*exp(-max(al-.05,0.)*mix(1.45,.68,surge));
 float kw=wakeEnv*exp(-max(al,0.)*.35)*smoothstep(.20+max(al,0.)*.07,0.,abs(ac-arm))*wakeFade;
 float kWave=(cos((ac-arm)*24.-wake.x*5.5)*.65+cos((al-ac*1.35)*15.-wake.x*11.)*.55)*kw*mix(.018,.085,surge);
 vec2 kDir=vec2(-f.y,f.x)*(lat/(ac+.04));vec3 n=normalize(n0+vec3(kDir.x*kWave,0.,kDir.y*kWave));
 float reef=fb(p*1.3+4.);float bed=smoothstep(.56,.7,fb(p*2.3+11.));
 vec3 c=mix(shoal,deep,smoothstep(.0,1.7,d+(reef-.5)*.9));c=mix(c,mix(deep,shoal,.28),bed*smoothstep(.12,.5,d)*smoothstep(1.7,.7,d)*.6);float net=1.-abs(vn(p*5.+vec2(t*.35,-t*.2)+q)*2.-1.),nt2=1.-abs(vn(p*6.3-vec2(t*.3,t*.25)-q)*2.-1.);c+=sunC*pow(net*nt2,7.)*.42*smoothstep(1.1,.05,d)*(1.-night*.8)*smoothstep(16.,4.,far);c*=mix(1.,.84+hs*.62,detail)*(1.+clamp(dot(n.xz,normalize(sun.xz))*1.5,-.24,.34)*mix(.5,1.,near)*(1.-night*.5));c=mix(c,shoal,smoothstep(.36,.75,hs)*.2*detail*smoothstep(.2,1.,d));
 vec3 v=normalize(eye-w);float fr=.02+.98*pow(1.-max(dot(n,v),0.),5.);vec3 sk=reflect(-v,n);c=mix(c,mix(hor,top,clamp(.3+sk.y*1.9,0.,1.)),fr*.62);
 vec3 r=reflect(-sun,n);float gl=max(dot(r,v),0.);c+=sunC*(pow(gl,90.)*.5+pow(gl,500.)*1.6*detail);
 vec3 mr=reflect(-MOON,normalize(vec3(n.x*1.6,n.y,n.z*1.6)));float mg=max(dot(mr,v),0.);c+=vec3(.86,.9,1.)*night*(pow(mg,130.)*.17+pow(mg,900.)*.75);
 float ring=sin(d*15.-t*1.1+q*5.);float foam=smoothstep(.72,.95,ring)*smoothstep(.55,.05,d)*.52*smoothstep(26.,7.,far)+smoothstep(.09,.02,d+(q-.5)*.08);
 // The boat mirrored in the water: follow the reflected view to the upright plane through its keel
 {vec3 m=reflect(-v,normalize(mix(vec3(0.,1.,0.),n0,.65))),sd=vec3(-f.y,0.,f.x);float dn=dot(m,sd),k=-dot(vec3(b.x,0.,b.y),sd)/(abs(dn)<.001?.001:dn);if(k>0.&&k<3.){vec3 g=vec3(b.x,0.,b.y)+m*k;float X=dot(g.xz,f),Y=g.y;float w1=.012+k*.03;float mainS=smoothstep(-w1,w1,Y-.3)*smoothstep(-w1,w1,.12-X)*smoothstep(-w1,w1,X+.46-.58*(Y-.3)/1.27),jibS=smoothstep(-w1,w1,Y-.21)*smoothstep(-w1,w1,.565-.41*(Y-.21)/1.17-X)*smoothstep(-w1,w1,X-.15),hl=smoothstep(-w1,w1,.17-Y)*smoothstep(-w1,w1,.5+Y*.35-abs(X-.02));float a=max(max(mainS,jibS)*exp(-Y*.9),hl*.9);vec3 bc=mix(mix(vec3(.93,.95,.94),vec3(.95,.38,.3),jibS*(1.-mainS)),vec3(.8,.87,.89),hl);bc*=mix(1.,.3,night);c=mix(c,bc,a*(.13+fr*.5));}}
 // Reactive boat-local wake foam: streams aft while cruising and surges smoothly as the boat sails between stops
 vec2 wu1=vec2((al-wake.x*.95)*2.6,lat*5.4),wu2=vec2((al-wake.x*1.28)*4.1,lat*7.6+sin(al*3.2-wake.x*2.4)*.28);
 float wn1=fb(wu1),wn2=fb(wu2+vec2(2.3,5.1)),lace=vn(wu2*1.45+vec2(-wake.x*.4,1.7));
 float chevron=.5+.5*sin((al-ac*1.35)*14.-wake.x*11.+wn1*2.2),wtex=wn1*.46+wn2*.34+lace*.20;
 float hx=al/.58,hd=length(vec2(hx,abs(lat0)/.168));c*=mix(.68,1.,smoothstep(.85,1.8,hd));
 float hullF=smoothstep(.12,.0,abs(hd-1.01-(wn1-.5)*.10))*(mix(.18,.28,surge)+mix(.26,.58,surge)*wtex)*smoothstep(.72,-.48,al*1.1);
 float bowF=smoothstep(.10+surge*.05,.012,length(vec2((al+.47)*1.35,max(abs(lat0)-.032,0.)*2.1)))*smoothstep(.18,.0,abs(lat0))*mix(.16,.72,surge)*(.55+.45*wn2);
 float armF=smoothstep(.095+max(al,0.)*.042,0.,abs(ac-arm))*mix(.12,1.,smoothstep(.26,.72,wtex*.72+chevron*.28))*mix(.22,.92,surge);
 float midF=smoothstep(arm*.84,0.,ac)*smoothstep(.14,.52,al)*smoothstep(.34,.76,wn2*.62+lace*.38)*mix(.10,.58,surge);
 float wakeFoam=(hullF+bowF+wakeEnv*(armF+midF))*wakeFade;
 c=mix(c,mix(shoal,vec3(1.),.48)*mix(1.,.38,night),clamp(wakeFoam*.48,0.,.5));foam+=wakeFoam*.84;
 c=mix(c,mix(vec3(1.),hor,.12)*mix(1.,.42,night),clamp(foam,0.,.92));
 c=mix(c,mix(c,mix(hor,top,.55),.55),smoothstep(9.,34.,far)*(1.-night*.5));c=mix(c,hor,smoothstep(26.,96.,far));gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` })); scene.add(m);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(300, 300).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .26, color: '#04303f', depthWrite: false })); sh.position.y = .004; sh.receiveShadow = true; scene.add(sh); shade = sh.material;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(110, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform vec3 hor,top,sun,sunC;uniform float night,t;varying vec3 d;${NOISE}
void main(){vec3 n=normalize(d);vec3 c=mix(hor,top,pow(clamp(n.y*2.3,0.,1.),.7));float s=dot(n,sun);c+=sunC*(smoothstep(.9985,.9990,s)*.9+pow(max(s,0.),24.)*.22*(1.-night*.6));
vec2 g=vec2(atan(n.z,n.x)*46.,n.y*70.);vec2 i=floor(g);float k=h2(i),big=h2(i+21.);vec2 o=(fract(g)-.5-(vec2(h2(i+3.),h2(i+8.))-.5)*.6)*vec2(1.52,1.);float md=dot(n,MOON);c+=night*step(.8,k)*smoothstep(.035+big*big*.075,.0,length(o))*(.7+.5*sin(t*1.3+k*90.))*smoothstep(.02,.2,n.y)*(1.-smoothstep(.985,.999,md));
float disc=smoothstep(.99935,.99945,md);vec3 mu=(n-MOON)*42.;float sea=smoothstep(.45,.75,fb(mu.xy*1.7+4.));c+=night*(vec3(.55,.62,.9)*(pow(max(md,0.),900.)*.35+pow(max(md,0.),70.)*.13));c=mix(c,mix(vec3(1.,.97,.88),vec3(.78,.78,.8),sea*.6),disc*night);gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` })); dome.renderOrder = -1; scene.add(dome); dome.onBeforeRender = () => { }; domeRef = dome;
}
let domeRef, shade; const clouds = [], cloudMat = std({ color: '#fff', emissive: '#fff', emissiveIntensity: .18, roughness: 1, flatShading: false, vertexColors: true });
function sky3() {
  for (const [x, y, z, s] of [[-13, 3.7, -9, 1.5], [-3, 4.6, -15, 2.3], [7, 4.1, -13, 1.8], [15, 4.8, -4, 1.7], [-18, 4.4, 1, 1.9], [3, 5.6, -24, 3], [16, 5.2, -22, 3], [-15, 5.8, -24, 3], [-5.5, 2.9, 1.2, .62], [4.6, 2.7, -1.2, .7], [22, 5, 10, 2.4], [-20, 5, 14, 2.2], [2, 5, 26, 2.6]]) {
    const puffs = [], cu = SMALL ? 44 : 72, cv = SMALL ? 24 : 40; for (let i = 0; i < 17; i++) { const u = (i + .5) / 17 * 2 - 1, w = Math.sqrt(1 - u * u * .8), up = i % 3; puffs.push([u * 1.15 + (rnd() - .5) * .2, (.06 + up * .13 * rnd()) * w, (rnd() - .5) * .5 * w, (.19 + rnd() * .2 + (up ? 0 : .1)) * (.45 + .55 * w)]) }
    const g = new THREE.SphereGeometry(1, cu, cv).rotateZ(Math.PI / 2), a = g.attributes.position, c = new Float32Array(a.count * 3);
    for (let j = 0; j < a.count; j++) { const l = Math.hypot(a.getX(j) * 1.9, a.getY(j), a.getZ(j)), dx = a.getX(j) * 1.9 / l, dy = a.getY(j) / l, dz = a.getZ(j) / l; let sum = 0; for (const [x, y, z, q] of puffs) { const b = dx * x + dy * y + dz * z, h = b * b - (x * x + y * y + z * z - q * q); if (h > 0) { const e = b + Math.sqrt(h); if (e > 0) sum += e ** 14 } } const e = Math.max(.12, sum ** (1 / 14)); a.setXYZ(j, dx * e, dy * e * (dy < 0 ? .3 : 1.05), dz * e); const k = ease(-.1, .4, dy * e); c[j * 3] = mix(.8, 1, k); c[j * 3 + 1] = mix(.86, 1, k); c[j * 3 + 2] = mix(.93, 1, k) }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); const nn = g.attributes.normal; for (let j = 0; j <= cv; j++) { const q = j * (cu + 1), w = q + cu; tmp2.fromBufferAttribute(nn, q).add(tmp3.fromBufferAttribute(nn, w)).normalize(); nn.setXYZ(q, tmp2.x, tmp2.y, tmp2.z); nn.setXYZ(w, tmp2.x, tmp2.y, tmp2.z) }
    const m = add(g, cloudMat, x, y, z, scene); m.receiveShadow = false; m.castShadow = y < 3; m.scale.setScalar(s); clouds.push([m, x]);
  }
}

// ---------- camera stops: position, target ----------
const wide = [[V(-1.6, 2.5, 14.2), V(-1.9, .55, 6)], [V(-5.3, .95, 12.9), V(-7.05, .72, 9)], [V(-13.4, 1.75, 8.2), V(-10.62, .82, 5.95)], [V(-1.5, 2.25, -1.55), V(.45, .1, 1.75)], [V(11.6, 1.35, -8.7), V(8.65, 1.0, -5.55)], [V(0, 0, 0), V(0, 0, 0)]]; // the last one is set from where the boat ends up

const tag = document.getElementById('tag');
let renderer, W = 0, H = 0, ratio, p = 0, want = 0, last = 0, slow = 0, alive = true, raf = 0;
const stops = [...document.querySelectorAll('[data-stop]')], views = stops.map(s => +s.dataset.stop); // data-stop is the camera view, 0 to 5
const career = document.getElementById('career'); let atCareer = false;
function size() {
  W = canvas.clientWidth; H = canvas.clientHeight; const tall = W / H < .9; ratio = Math.min(devicePixelRatio || 1, tall ? 1.6 : 1.75) * (size.k || 1);
  renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); PX.value = H * ratio * 1.4; cam.aspect = W / H; cam.fov = tall ? 52 : clamp(38 * 1.6 / (W / H), 34, 46);
  aim(); place();
}
function aim() { // the subject sits right of the words, or above them on a phone, and in the middle at the end
  const e = ease(4.15, 4.85, p); W / H < .9 ? cam.setViewOffset(W, H, 0, H * (mix(.17, .1, e) + .1 * ease(1.3, 1.9, p) * (1 - ease(2.1, 2.7, p))), W, H) : cam.setViewOffset(W, H, -W * .17 * (1 - e), H * .05 * e, W, H); cam.updateProjectionMatrix();
}
function place() { // where the page is, measured in stops
  const y = scrollY, mid = stops.map(s => s.offsetTop + s.offsetHeight / 2 - innerHeight / 2); mid[0] = 0; mid[mid.length - 1] = Math.min(mid[mid.length - 1], document.documentElement.scrollHeight - innerHeight);
  let i = 0; while (i < mid.length - 2 && y > mid[i + 1]) i++; const f = clamp((y - mid[i]) / (mid[i + 1] - mid[i] || 1)), a = views[i], b = views[i + 1]; want = b < a ? (f < .5 ? a : b) : a + (b - a) * f; // a step back to an earlier view happens out of sight, behind the projects
  { const r = career.getBoundingClientRect(); atCareer = r.bottom > 0 && r.top < innerHeight }
  const shown = stops.some(s => { const r = s.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight }); if (shown !== alive) { alive = shown; if (alive) { p = want; moved = -1; wakeT = -1; prevBoat.set(0, 0, 0) } else { if (raf) { cancelAnimationFrame(raf); raf = 0 } if (tag) { tag.style.opacity = 0; tag.style.visibility = 'hidden' } } } if (alive && !raf) raf = requestAnimationFrame(frame);
}
let wakeT = -1, wakeP = 0, wakeV = 0, wakeB = 0; const prevBoat = V(0, 0, 0);
const P = V(0, 0, 0), T = V(0, 0, 0), tmp = V(0, 0, 0);
function draw(ms) {
  const t = calm.matches ? 4 : ms / 1000, i = Math.min(Math.floor(p), wide.length - 2), f = p - i, k = calm.matches ? Math.round(f) : ease(.14, .86, f);
  const a = DAY[i], b = DAY[i + 1]; for (let n = 0; n < 5; n++) now[n].copy(a[n]).lerp(b[n], k); now[5] = mix(a[5], b[5], k); now[6] = mix(a[6], b[6], k); now[7].copy(a[7]).lerp(b[7], k).normalize(); now[8] = mix(a[8], b[8], k);
  aim(); const night = now[8]; U.night.value = night; U.t.value = t;
  P.copy(wide[i][0]).lerp(wide[i + 1][0], k); T.copy(wide[i][1]).lerp(wide[i + 1][1], k); P.y += Math.sin(Math.PI * k) * [.2, .9, 2.4, 1.6, 3][i];
  if (W / H < .9) { tmp.copy(P).sub(T).multiplyScalar([.12, .16, .3, .36, .26, .12][Math.round(p)] * 1); P.add(tmp) }
  if (!calm.matches) { P.x += Math.sin(t * .23) * .06 + ptr.x * .16; P.y += Math.sin(t * .31) * .04 - ptr.y * .08 }
  if (close) { const o = { drone, boat, castle: keepAt }[close[0]].position; T.set(o.x + close[4], o.y + close[5], o.z + close[6]); P.set(T.x + close[1], T.y + close[2], T.z + close[3]); cam.clearViewOffset() }
  cam.position.copy(P); cam.lookAt(T); U.eye.value.copy(P); domeRef.position.set(P.x, 0, P.z);
  const u = mix(stopsU[i], stopsU[i + 1], calm.matches ? k : mix(f, k, .5)) % 1, at = curve.getPointAt(u), tan = curve.getTangentAt(u);
  boat.position.set(at.x, Math.sin(t * 1.4) * .015, at.z); boat.rotation.y = Math.atan2(-tan.z, tan.x); hull.rotation.set(-.13 + Math.sin(t * .9) * .035, 0, Math.sin(t * 1.25) * .028); U.boat.value.set(at.x, at.z, tan.x, tan.z);
  { const wdt = wakeT < 0 ? .016 : Math.min(Math.max(t - wakeT, 0), .05); wakeT = t;
    const fwd = prevBoat.lengthSq() ? (at.x - prevBoat.x) * tan.x + (at.z - prevBoat.z) * tan.z : 0; prevBoat.copy(at);
    const spd = Math.abs(fwd) / Math.max(wdt, .008), goalV = clamp(spd / 2, 0, 1);
    wakeV += (goalV - wakeV) * (1 - Math.exp(-wdt / (goalV > wakeV ? .14 : .55)));
    wakeP += wdt * (.12 + wakeV * .85) + clamp(fwd, 0, .24) * .7;
    const tb = curve.getTangentAt((u - .015 + 1) % 1), bGoal = clamp(((tan.x - tb.x) * -tan.z + (tan.z - tb.z) * tan.x) * .75, -.24, .24);
    wakeB += (bGoal - wakeB) * (1 - Math.exp(-wdt / .25)); U.wake.value.set(wakeP, wakeV, wakeB, 0); }
  const hi = ease(4.45, 4.85, p); armL.rotation.z = .16; armR.rotation.z = mix(-.16, -2.62 + (calm.matches ? 0 : Math.sin(t * 7.5) * .42), hi); skipper.rotation.y = mix(0, -.12, hi);
  fan.rotation.x = t * 11; for (const [m, k] of shiny) m.envMapIntensity = k * mix(1, .2, night);
  sun.color.copy(now[4]); sun.intensity = now[5]; sun.target.position.copy(T); sun.position.copy(T).addScaledVector(now[7], 16); sky.intensity = now[6]; sky.color.copy(now[1]); scene.fog.color.copy(now[1]); shade.opacity = mix(.3, .14, night); crowns.emissiveIntensity = mix(.22, .62, night); move(t, night); lamp.intensity = night * .9; painter.rotation.set(1.98 + Math.sin(t * 2.1) * .16, 0, Math.sin(t * 1.3) * .22);
  const wave = (m, o) => { const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(Math.abs(a.getX(i)) * 38 - t * 7 + o) * .22 * Math.abs(a.getX(i))); a.needsUpdate = true }; wave(pennant, 0); flags.forEach(wave);
  nozzle.position.x = .03 + Math.sin(t * 2.3) * .028; nozzle.position.y = .115 + (t * .004 % .04);
  { const k = t / 1.5, i = Math.floor(k), f = ease(0, .62, k - i), a = ours[PASS[i % PASS.length]].position, b = ours[PASS[(i + 1) % PASS.length]].position; ball.position.set(mix(a.x, b.x, f) + .018, .022 + Math.sin(Math.PI * f) * .03, mix(a.z, b.z, f)); }
  
  cloudMat.color.setRGB(1, 1, 1).lerp(now[0], night * .8); cloudMat.emissive.copy(now[1]); cloudMat.emissiveIntensity = mix(.3, .08, night);
  for (const [m, d, n] of lit) m.color.copy(d).lerp(n, ease(.1, .7, night)); beam.material.uniforms.a.value = night; beam.rotation.y = t * .5;
  for (const m of cloths) m.emissiveIntensity = mix(.45, .1, night);
  for (const [m, x] of clouds) m.position.x = x + Math.sin(t * .03 + x) * .9;
  const q2 = Math.abs(p - 2), ex = calm.matches ? 0 : ease(.08, .5, q2) * (1 - ease(.62, .92, q2)); for (const [m, h, o] of parts) { m.position.copy(h).addScaledVector(o, ex); if (m.userData.spin) m.rotation.y = t * m.userData.spin * mix(26, 1.5, ease(0, .4, ex)) } for (const b of blurs) b.material.opacity = .13 * (1 - ease(0, .3, ex));
  { const up = ease(1.3, 1.78, p); drone.position.y = PADS.drone[3] + mix(.262, .78 + Math.sin(t * 1.3) * .035, up) } // it lifts off its pad on the way to the career card
  drone.rotation.y = .4 + Math.sin(t * .4) * .25 + (p - 2) * 1.1;
  players.forEach(([f, x, z, o, k]) => { const q = f.position, a = Math.sin(t * .8 + o) * .055 * k, b = Math.cos(t * .62 + o * 2) * .05 * k; q.x = x + a; q.z = z + b; GM.compose(tmp2.set(q.x, .01 + Math.abs(Math.sin(t * 6.5 + f.slot * 2.1)) * .003, q.z), GQ.setFromEuler(GE.set(0, Math.atan2(ball.position.x - q.x, ball.position.z - q.z), 0)), tmp3.setScalar(.98)); f.mesh.setMatrixAt(f.slot, GM); f.mesh.instanceMatrix.needsUpdate = true });
  if (tag) { // the drone's label hangs above it while the career card is on screen
    const a = alive && atCareer && W > 860 ? ease(.2, .08, Math.abs(p - 2)) : 0; tag.style.opacity = a; tag.style.visibility = a ? 'visible' : 'hidden';
    if (a) { tmp.copy(drone.position); tmp.y += .13; tmp.project(cam); const x = (tmp.x + 1) / 2 * W, y = (1 - tmp.y) / 2 * H, w = tag.offsetWidth, h = tag.offsetHeight, l = clamp(x - w / 2, 16, W - w - 16), gap = Math.max(14, Math.min(H * .07, y - h - 12)); tag.style.transform = `translate(${l}px,${y - gap - h}px)`; tag.style.setProperty('--x', x - l + 'px'); tag.style.setProperty('--l', gap + 'px'); if (W / H < .9 && (y - gap - h < 4 || tag.previousElementSibling.querySelector('.note').getBoundingClientRect().top < y - gap + 8)) tag.style.visibility = 'hidden' } // no room on a small phone
  }
  renderer.render(scene, cam);
}
let close = null; const keepAt = { position: V(PADS.castle[0], PADS.castle[3], PADS.castle[1]) }; // test view: a model, then where to look from and at
const ptr = { x: 0, y: 0, a: 0, b: 0 };
function frame(ms) {
  raf = 0; const dt = Math.min(ms - last, 100); last = ms;
  p = calm.matches ? want : p + (want - p) * (1 - Math.exp(-dt / 170)); ptr.x += (ptr.a - ptr.x) * .04; ptr.y += (ptr.b - ptr.y) * .04;
  draw(ms); if (dt > 30) slow++; else slow = Math.max(0, slow - .5); if (slow > 40 && (size.k || 1) > .55) { size.k = (size.k || 1) * .8; slow = 0; size() }
  if (alive && !document.hidden && !calm.matches) raf = requestAnimationFrame(frame);
}
const breathe = () => new Promise(r => setTimeout(r));
(async () => { try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  sun.castShadow = true; sun.shadow.mapSize.setScalar(innerWidth < 700 ? 1024 : 2048); const sc = sun.shadow.camera; sc.left = sc.bottom = -7; sc.right = sc.top = 7; sc.near = 1; sc.far = 34; sun.shadow.normalBias = .025; sun.shadow.bias = -.0006;
  await breathe(); survey(); for (const step of [mirror, island, lane, scatter, animals, whale, lighthouse, pitch, workshop, castle, studio, sloop, sky3, () => { curve = course() }, sea]) { await breathe(); step() }
  const near = (x, z) => { let b = 0, m = 1e9; for (let i = 0; i < 600; i++) { const q = curve.getPointAt(i / 600), d = Math.hypot(q.x - x, q.z - z); if (d < m) { m = d; b = i / 600 } } return b };
  stopsU = [near(-1.5, 8.6), near(-7.2, 10), near(-12.6, 3.4), near(2.6, -1.9), near(12.3, -4.4)]; for (let i = 1; i < 5; i++) while (stopsU[i] < stopsU[i - 1]) stopsU[i]++; stopsU.push(stopsU[0] + 1);
  const end = curve.getPointAt(stopsU[5] % 1); stopsAt.copy(end); wide[5][0].set(end.x + .75, 1.02, end.z + 4.1); wide[5][1].set(end.x + .02, .62, end.z);
  size(); p = want; raf = 1; await renderer.compileAsync(scene, cam); raf = 0; addEventListener('resize', size); addEventListener('scroll', place, { passive: true }); document.addEventListener('visibilitychange', place); calm.addEventListener('change', place);
  if (matchMedia('(hover:hover)').matches) addEventListener('pointermove', e => { ptr.a = e.clientX / innerWidth * 2 - 1; ptr.b = e.clientY / innerHeight * 2 - 1 }, { passive: true });
  if (document.fonts) document.fonts.ready.then(place); addEventListener('load', size);
  draw(performance.now()); canvas.classList.add('on'); window.__sea = { life: () => [humpback, ...pod.map(q => q[0])].map(m => { tmp.copy(m.position).project(cam); return [m.visible, m.position.x, m.position.y, m.position.z, m.rotation.z, Math.abs(tmp.x) < 1.1 && Math.abs(tmp.y) < 1.1 && tmp.z < 1, m === humpback ? .2 * m.scale.x : .06] }), look: a => { close = a }, whale: s => { dive = begin(nearby(), s) }, stopsU, at: () => p, k: () => size.k || 1, info: () => ({ draws: renderer.info.render.calls, tris: renderer.info.render.triangles }) };
  place();
} catch (e) { console.warn('3D view unavailable:', e.message) } })();
