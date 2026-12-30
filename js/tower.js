// Level 1, Before Sunrise: the building. Three storeys, 64 to 66, round one tall hall, the Well, under a roof that steel keeps shut.
// Rooms lie west (z -5 to -25) and east (z -47 to -67) of the Well. What happens in them is in mission.js.
import * as THREE from 'three';
export const id = 'tower';
export const F = [0, 5, 10], ROOF = 15; // the floor of each storey, and the roof
export const WEST = -5, WELL0 = -25, WELL1 = -47, EAST = -67, X = 14; // the building's edges
export const VOID = { x: 11, z0: -28, z1: -44 }; // the hole the galleries run round
export const silenced = true; // the pistol has a silencer
export const rain = [[-16, 16, -4.7, 12, -3]]; // x from, x to, z from, z to, lowest point
export const shut = ['O']; // his office. The guard captain has the key
export const rooms = [{ id: 'tower', z0: 3, z1: -70, x: X, enemies: [] }]; // the guards are in mission.js: here they walk everywhere
export const cp = [{ room: 0, x: 0, z: -0.6, y: 5 }]; // the other checkpoints remember where the player stood
const inside = (x, z) => Math.abs(x) < 14.3 && z < WEST && z > EAST - 0.3, balcony = (x, z) => Math.abs(x) < 7.1 && z >= WEST && z < 2.05;
export const outside = p => !inside(p.x, p.z);
export const world = { layers: F, over: -0.05, ground: (x, z) => inside(x, z) || balcony(x, z) ? 0 : -60 };
export const ZIP = { a: new THREE.Vector3(3.2, 3.12, 1.6), b: new THREE.Vector3(3.2, -4.4, 45) }; // the cable, from the balcony to the next roof
export const storey = y => y > 9.4 ? 2 : y > 4.4 ? 1 : 0;

// ---- the roof and the sun. The sun stands due east; m.tan is how steep its light is, m.open which thirds of the roof are open, m.jam how far each is still blocked ----
export const LANE = 28 / 3, laneOf = x => Math.max(0, Math.min(2, Math.floor((x + X) / LANE)));
const hole = (x, z) => Math.abs(x) < VOID.x && z < VOID.z0 && z > VOID.z1;
export function sunAt(m, p) { // does sunlight reach this point?
  const i = laneOf(p.x); if (!m.open[i] || p.z > WELL0 || p.z < WELL1) return false;
  if (m.full) return true; const y = p.y + 0.15, up = h => p.z - (h - y) / m.tan, z = up(ROOF); if (z < (m.jam ? m.jam[i] : WELL1) || z > WELL0) return false;
  return (y > 9.6 || hole(p.x, up(9.8)) && !(p.x > 8 && up(9.8) < -36)) && (y > 4.6 || hole(p.x, up(4.8)));
}

// ---- where he can leap from and to: along the galleries, and on the floor of the Well ----
export const PERCH = [];
for (const y of [5, 10]) { for (const x of [-9, -3.5, 3.5, 7]) { PERCH.push({ x, y, z: -26.5 }); PERCH.push({ x, y, z: -45.6 }); } for (const z of [-31, -36, -41]) { PERCH.push({ x: -12.5, y, z }); PERCH.push({ x: 12.5, y, z }); } }
for (const x of [-6, 0, 6]) for (const z of [-30.5, -36, -41.5]) PERCH.push({ x, y: 0, z });

// ---- the emergency lamps, which come on when the power fails. He breaks them later ----
export const LAMPS = [[-6, 0, -25.15, 0, -1], [6, 0, -25.15, 0, -1], [-4, 0, -46.85, 0, 1], [4.4, 0, -46.85, 0, 1], [0, 0, -6.6, 0, 0], [-10.9, 0, -12, 1, 0], [0, 5, -25.15, 0, -1], [-3.4, 5, -46.85, 0, 1], [13.85, 5, -38.5, -1, 0], [-13.85, 5, -38.5, 1, 0], [-6, 5, -14.6, 0, 0], [0, 5, -66.85, 0, 1], [-6, 10, -25.15, 0, -1], [6, 10, -46.85, 0, 1], [13.85, 10, -33.5, -1, 0], [-13.85, 10, -33.5, 1, 0], [0, 0, -66.85, 0, 1], [-8, 10, -5.15, 0, -1], [4.7, 10, -66.85, 0, 1]].map(([x, y, z, nx, nz]) => [x + nx * 0.12, y, z + nz * 0.12, nx, nz]); // on a wall that faces (nx, nz), or hung from the ceiling

// ---- light, by place and by what has happened ----
const DOWN = [1.2, 24, 1.6], NIGHT = '#1b2d40', DAWN = '#a7bccb';
const LIT = [
  { sky: '#fff0dc', gnd: '#a08d78', hemi: 2.0, sun: 1.6, sunC: '#ffe3ba' }, // 64: marble and lamplight
  { sky: '#eef4f6', gnd: '#8f979b', hemi: 2.0, sun: 1.4, sunC: '#eef3f5' }, // 65: kitchen and art gallery
  { sky: '#ffe2c4', gnd: '#6b5548', hemi: 1.65, sun: 1.2, sunC: '#ffd2a0' }, // 66: his own floor
];
const cA = new THREE.Color(), cB = new THREE.Color();
export function env(_, m, p) {
  const out = p.z > WEST + 0.2 || p.x > 14.2, up = p.z < WELL0 && p.z > WELL1;
  if (m.phase === 'dawn') return { fog: DAWN, far: 175, sky: '#f3f1ea', gnd: '#a2988c', hemi: out ? 2.9 : up ? 3.1 : 2.6, sun: out ? 1.4 : 5.5, sunC: out ? '#ffe9cc' : '#ffdca6', dir: out ? DOWN : [0, 26, -13] };
  const fog = m.lit > 0 ? '#' + cA.set(NIGHT).lerp(cB.set('#7d8fa3'), Math.min(1, m.lit * 0.28)).getHexString() : NIGHT;
  if (out) return m.lit > 0 ? { fog, far: 175, sky: '#c9d5e6', gnd: '#5a6472', hemi: 1.9 + 0.3 * m.lit, sun: 1, sunC: '#ffd2a0', dir: DOWN } : { fog, far: 175, sky: '#9cc0dc', gnd: '#33495c', hemi: 2.3, sun: 1.5, sunC: '#9fc4e4', dir: DOWN };
  if (m.power) { const e = LIT[storey(p.y - 1)]; return { fog, far: 175, dir: DOWN, ...e, hemi: e.hemi + (m.alarm ? 0.45 : 0), sky: m.alarm && Math.sin(m.clock * 5) > 0 ? '#ffd9cc' : e.sky }; }
  let near = 0; for (const l of m.lamps || []) if (l.on) { const dy = l.y - p.y, d2 = (l.x - p.x) ** 2 + (l.z - p.z) ** 2 + dy * dy * 4; near += Math.exp(-d2 / 70); } near = Math.min(1, near); // blackout: a little moon-blue, warmer by the emergency lamps
  const sky = '#' + cA.set('#8ea6d8').lerp(cB.set('#ffb48c'), near * 0.6).getHexString(), day = up ? m.lit * 0.42 : m.lit * 0.1;
  return m.lit > 0 ? { fog, far: 175, sky: '#' + cA.lerp(cB.set('#ffe9cf'), up ? m.lit * 0.25 : 0.05).getHexString(), gnd: '#4a4654', hemi: 0.82 + near * 0.75 + day, sun: 4.6, sunC: '#ffc988', dir: [0, 30 * m.tan / Math.hypot(1, m.tan), -30 / Math.hypot(1, m.tan)], slide: true }
    : { fog, far: 175, sky, gnd: '#3d3a4a', hemi: 0.95 + near * 0.35, sun: 0.05, sunC: '#a9b9e4', dir: DOWN };
}
// ---- how mood.js spreads the light: which lamps are lit, how dark it is between them, how much the lamps give, and whether sunlight is dimmed too ----
const RING = { x: 0, z: -11, w: 1.9, d: 1.9, c: '#ffe3b0', n: 0, p: 1.2 }, DESK = { x: -0.4, z: -60.7, w: 0.2, d: 0.2, c: '#ffb870', n: 2, p: 2.4 }, BEDSIDE = [-4.2, 4.2].map(x => ({ x, z: -17.4, w: 0.2, d: 0.2, c: '#ffc080', n: 2, p: 1.3 }));
export const lit = m => m.power ? [...glows, RING, DESK, ...BEDSIDE] : m.lamps.filter(l => l.on).map(l => ({ x: l.x, z: l.z, w: l.nx ? 0.1 : 0.28, d: l.nx ? 0.28 : 0.1, c: '#ff8a4c', n: storey(l.y + 0.1), p: 4.6, key: l }));
export function mood(m) {
  if (m.phase === 'dawn') return { amb: 0.92, gain: 0, dim: 0 };
  if (m.power) return { amb: 0.34, gain: 1.05, dim: 1 };
  return { amb: [0.055, 0.14, 0.26, 0.44][m.lit], gain: [1.5, 1.3, 1.05, 0.85][m.lit], dim: 0 };
}
export const sunFrom = (m, p) => m.lit > 0 && m.phase !== 'dawn' || m.phase === 'dawn' && p.z < WEST ? [0, 5, -38] : null; // the sun lights the whole Well at once, not just the player's surroundings

const MARBLE = '#e9e5dc', WALNUT = '#5a4133', GOLD = '#c8a05a', INK = '#22272f', STEEL = '#8d979f', PANEL = '#cfc7ba', GUNMETAL = '#4d565e', CONCRETE = '#7c848a', TILE = '#d9dee0', PLUM = '#4b4450';
const veins = g => { const R = (() => { let s = 7; return () => (s = s * 16807 % 2147483647) / 2147483647; })(); for (let i = 0; i < 5; i++) { g.strokeStyle = i % 2 ? 'rgba(150,146,140,.30)' : 'rgba(176,160,132,.28)'; g.lineWidth = 0.8 + R() * 1.6; let x = R() * 128, y = 0; g.beginPath(); g.moveTo(x, y); while (y < 128) { x += (R() - 0.35) * 26; y += 8 + R() * 16; g.lineTo(x, y); } g.stroke(); } }; // pale marble, one slab to a tile
const planks = g => { g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 2; for (const y of [32, 64, 96]) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); } for (const [x, y] of [[40, 0], [100, 32], [20, 64], [76, 96]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); } };

export const glows = []; // every ceiling lamp and table lamp, for mood.js
export function build(k) {
  const { scene, push, S, solid, deco, glow, floor, wx, wz, sign, base, section, door, stairs, rail, stairRail, sheet, pk, piece, prop, pane } = k, refs = {};
  const glassM = new THREE.MeshLambertMaterial({ color: '#a9cfe0', transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false });
  const H = 4.6, TOP = 4.99; let Y = 0; const at = n => { Y = F[n]; base(Y); section('f' + n); };
  const lamp = (x, z, w = 1.4, d = 0.1, c = '#ffe7bd', h = Y === 10 ? TOP : H) => glows.push({ x, z, w, d, c, n: Math.round(Y / 5) }) && push('glowPower', x - w, Y + h - 0.06, z - d, x + w, Y + h - 0.01, z + d, c, true); // these go out with the power
  const plate = (x0, z0, x1, z1, y, c, under) => { push('slab', x0, y - 0.4, z0, x1, y, z1, c, true); push('nocast', x0, y - 0.42, z0, x1, y - 0.4, z1, under, true); solid(x0, y - 0.4 - Y, z0, x1, y - Y, z1, { walk: true, slab: true, ceil: true }); };
  const rug = (x0, z0, x1, z1, c, e = GOLD) => { push('nocast', x0, Y + 0.013, z0, x1, Y + 0.02, z1, e, true); push('nocast', x0 + 0.15, Y + 0.02, z0 + 0.15, x1 - 0.15, Y + 0.027, z1 - 0.15, c, true); };
  const shutter = (x, z0, z1, s, y0 = 0.9, y1 = 2.9) => { // heavy corrugated steel over a window in a wall along z
    const f = (d0, d1, a, b, c, e, col) => deco(Math.min(x - s * d0, x - s * d1), a, c, Math.max(x - s * d0, x - s * d1), b, e, col);
    f(0, 0.05, y0, y1, z0, z1, '#39424a'); for (let y = y0 + 0.02; y < y1 - 0.1; y += 0.24) f(0.05, 0.11, y, y + 0.14, z0, z1, GUNMETAL); f(0, 0.16, y0 - 0.12, y0, z0 - 0.12, z1 + 0.12, '#2c343b'); f(0, 0.16, y1, y1 + 0.12, z0 - 0.12, z1 + 0.12, '#2c343b'); f(0, 0.16, y0, y1, z0 - 0.12, z0, '#2c343b'); f(0, 0.16, y0, y1, z1, z1 + 0.12, '#2c343b'); f(0.11, 0.17, (y0 + y1) / 2 - 0.09, (y0 + y1) / 2 + 0.09, z0 - 0.14, z1 + 0.14, '#6b757d');
  };
  const shutterX = (x0, x1, z, s, y0 = 0.9, y1 = 2.9) => { // the same in a wall along x
    const f = (d0, d1, a, b, c, e, col) => deco(c, a, Math.min(z - s * d0, z - s * d1), e, b, Math.max(z - s * d0, z - s * d1), col);
    f(0, 0.05, y0, y1, x0, x1, '#39424a'); for (let y = y0 + 0.02; y < y1 - 0.1; y += 0.24) f(0.05, 0.11, y, y + 0.14, x0, x1, GUNMETAL); f(0, 0.16, y0 - 0.12, y0, x0 - 0.12, x1 + 0.12, '#2c343b'); f(0, 0.16, y1, y1 + 0.12, x0 - 0.12, x1 + 0.12, '#2c343b'); f(0.11, 0.17, (y0 + y1) / 2 - 0.09, (y0 + y1) / 2 + 0.09, x0 - 0.14, x1 + 0.14, '#6b757d');
  };
  const pillar = (x, z, c = '#f4f1ea') => { S(x - 0.6, 0, z - 0.6, x + 0.6, H, z + 0.6, c, { wall: true }); deco(x - 0.68, 0, z - 0.68, x + 0.68, 0.28, z + 0.68, '#cbc3b5'); deco(x - 0.65, 0.28, z - 0.65, x + 0.65, 0.35, z + 0.65, GOLD); deco(x - 0.68, H - 0.3, z - 0.68, x + 0.68, H - 0.01, z + 0.68, '#cbc3b5'); };
  const plant = (x, z) => { S(x - 0.36, 0, z - 0.36, x + 0.36, 0.75, z + 0.36, '#e4dfd4'); deco(x - 0.4, 0.75, z - 0.4, x + 0.4, 1.2, z + 0.4, '#2f5a49'); deco(x - 0.28, 1.2, z - 0.28, x + 0.28, 1.8, z + 0.28, '#3a6d57'); };
  const sofa = (x, z, w, d, c = '#354551', back = 0) => { S(x - w, 0, z - d, x + w, 0.48, z + d, c); const b = '#2b3a45'; if (w < d) deco(back > 0 ? x + w - 0.25 : x - w, 0.48, z - d, back > 0 ? x + w : x - w + 0.25, 0.95, z + d, b); else deco(x - w, 0.48, back > 0 ? z + d - 0.25 : z - d, x + w, 0.95, back > 0 ? z + d : z - d + 0.25, b); };
  const art = (s, x, z, a, b, c, w = 1.35) => { const q = (z0, y0, z1, y1, col, d) => deco(Math.min(x, x - s * d), y0, z0, Math.max(x, x - s * d), y1, z1, col); q(z - w, 1.1, z + w, 3.2, INK, 0.1); q(z - w + 0.1, 1.2, z + w - 0.1, 3.1, a, 0.12); q(z - w * 0.65, 1.2, z - 0.1, 2.6, b, 0.13); q(z + 0.15, 1.9, z + w * 0.75, 3.1, c, 0.13); };
  const aid = (x, z, nx, nz, y = 1.25) => { const w = 0.3, d = 0.14, b = (h0, h1, half, dep, c) => deco(nx ? Math.min(x, x + nx * dep) : x - half, h0, nz ? Math.min(z, z + nz * dep) : z - half, nx ? Math.max(x, x + nx * dep) : x + half, h1, nz ? Math.max(z, z + nz * dep) : z + half, c); b(y, y + 0.5, w, d, '#e9efe9'); b(y + 0.1, y + 0.4, 0.05, d + 0.01, '#2f9a63'); b(y + 0.2, y + 0.3, 0.15, d + 0.012, '#2f9a63'); pk('med', x + nx * 0.62, z + nz * 0.62); }; // a first-aid box on a wall, with a medkit under it
  const skirt = (x0, x1, z, s, c) => deco(x0, 0, Math.min(z, z + s * 0.06), x1, 0.2, Math.max(z, z + s * 0.06), c);

  // ================ the city, far below and all round ================
  section('city');
  const R = (() => { let s = 41; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
  const block = (x, z, w, d, top, c) => {
    push('nocast', x - w, -70, z - d, x + w, top, z + d, c, true); push('nocast', x - w * 0.5, top, z - d * 0.5, x + w * 0.5, top + 1.6, z + d * 0.5, '#142230', true);
    const side = Math.abs(x) > 24 && z < 10; for (let y = top - 2.4; y > top - 40; y -= 2.6) if (side) { const f = x > 0 ? x - w - 0.05 : x + w + 0.05; for (let u = z - d + 1.2; u < z + d - 1.6; u += 2.4) if (R() < 0.3) push('glow', Math.min(f, f + 0.05), y, u, Math.max(f, f + 0.05), y + 1.1, u + 1.3, R() < 0.7 ? '#e8bf7a' : '#8fb9d2', true); }
      else { const f = z - d - 0.05; for (let u = x - w + 1.2; u < x + w - 1.6; u += 2.4) if (R() < 0.3) push('glow', u, y, f, u + 1.3, y + 1.1, f + 0.05, R() < 0.7 ? '#e8bf7a' : '#8fb9d2', true); }
  };
  for (const [x, z, w, d, top] of [[-26, 40, 8, 7, 5], [-46, 62, 10, 9, 22], [-13, 74, 8, 8, 12], [28, 46, 8, 8, -3], [46, 70, 11, 9, 15], [22, 84, 9, 8, 26], [3, 98, 10, 8, 6], [-32, 98, 9, 8, 32], [62, 34, 9, 10, 8], [-66, 30, 10, 11, 12], [-9, 122, 9, 8, 40], [40, 112, 10, 8, 38], [-70, 88, 11, 9, 20], [78, 92, 11, 9, 26], [48, -20, 9, 10, 4], [56, -52, 10, 11, 16], [44, -88, 9, 9, -6], [78, -30, 9, 12, 24]]) block(x, z, w, d, top, ['#22384b', '#1c3042', '#294156'][Math.floor(R() * 3)]);
  push('nocast', -90, -71, -110, 110, -70, 150, '#2a3a44', true); for (let i = 0; i < 9; i++) push('glow', -80, -69.9, 14 + i * 14, 80, -69.8, 14.7 + i * 14, '#c79655', true);
  push('nocast', -14.3, -70, -67.6, 14.3, -0.42, -5.1, '#26394a', true); push('nocast', -7.3, -10, -5.1, 7.3, -0.42, 2.6, '#26394a', true); push('nocast', -14.6, -70, -5.1, 14.6, -10, 2.6, '#26394a', true); // the floors below. Beside the balcony they step back, because that is where a fall ends
  solid(-14.3, -60, -67, 14.3, -0.45, -5.1, { wall: true }); solid(-7.3, -60, -5.1, 7.3, -0.45, 2.3, { wall: true }); // nobody falls in under the building
  for (let y = -4.4; y > -42; y -= 3.4) for (let x = -13.4; x < 12.6; x += 2.2) if (R() < 0.36) { const f = y > -11.5 && (x < -7.3 || x > 5.9) ? -5.1 : 2.6; if (f > 0 || y < -1) push('glow', x, y, f, x + 1.4, y + 1.5, f + 0.05, R() < 0.7 ? '#c99f62' : '#6f93aa', true); } // offices still lit, seen from the zip-line
  push('nocast', -5, -70, 40, 12, -7, 56, '#33495a', true); push('nocast', -5, -7, 40, 12, -6.2, 40.4, '#48606f', true); push('nocast', -5, -7, 40, -4.6, -6.2, 56, '#48606f', true); push('nocast', 11.6, -7, 40, 12, -6.2, 56, '#48606f', true); // the roof the zip-line ends on
  push('nocast', 6.5, -7, 49, 10.5, -4.6, 53, '#5b7280', true); push('nocast', -3.5, -7, 50, 0, -5.6, 53.5, '#3d5463', true); push('glow', 7.6, -6.9, 48.94, 9, -5, 49, '#f2c078', true);
  const skyM = new THREE.ShaderMaterial({ depthWrite: false, side: THREE.DoubleSide, uniforms: { day: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float day;void main(){vec3 a=vec3(1.,.93,.74),b=vec3(1.,.66,.36),c=vec3(.48,.66,.82);float d=distance(u*vec2(2.25,1.),vec2(1.125,.42));gl_FragColor=vec4(mix(mix(b,c,smoothstep(.4,.95,u.y)),a,exp(-d*9.))*day,1.);\n#include <colorspace_fragment>\n}' });
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(260, 110), skyM); m.position.set(0, 22, -120); scene.add(m); refs.sunrise = m; m.visible = false; }
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshBasicMaterial({ color: '#ffd9a4', fog: false })); m.rotation.x = Math.PI / 2; m.position.set(0, 40, -40); scene.add(m); refs.glare = m; m.visible = false; } // the morning sky over the Well

  // ================ the shell: storeys, outer walls and the roof ================
  const hall = [[-X, WELL0, X, WEST]], bridge = [[-X, VOID.z0, X, WELL0], [-X, WELL1, X, VOID.z1], [-X, VOID.z1, -VOID.x, VOID.z0], [VOID.x, VOID.z1, X, VOID.z0]];
  section('f1'); base(0); for (const r of [[-11.2, -16.2, X, WEST], [-X, -11, -11.2, WEST], [-X, WELL0, X, -16.2], ...bridge, [-X, EAST, X, WELL1]]) plate(r[0], r[1], r[2], r[3], 5, '#6e6a66', '#4a4744');
  section('f2'); for (const r of [[-X, -16.2, 11.2, WEST], [11.2, -11, X, WEST], [-X, WELL0, X, -16.2], ...bridge, [8, VOID.z1, VOID.x, -36.1], [-X, EAST, X, WELL1]]) plate(r[0], r[1], r[2], r[3], 10, '#5a4f4a', '#8b9094');
  section('roof'); plate(-14.3, WELL0, 14.3, WEST + 0.1, 15.4, '#39434b', '#3a3430'); plate(-14.3, EAST - 0.3, 14.3, WELL1, 15.4, '#39434b', '#332c33');
  for (const n of [0, 1, 2]) { // north, south and east walls, and the shutters on their windows
    at(n); const c = n === 0 ? PANEL : n === 1 ? '#c4c9ca' : PLUM, west = n === 2 ? '#5b4a44' : c;
    wz(WELL0, WEST, -X, 5, west); wz(WELL1, WELL0, -X, 5, c); wz(EAST, WELL1, -X, 5, n ? c : CONCRETE);
    wz(WELL0, WEST, X, 5, west); if (n < 2) { wz(WELL1, WELL0, X, 5, c); wz(EAST, WELL1, X, 5, n ? c : CONCRETE); }
    else { wz(WELL1, WELL0, X, 5, c, [], 2.5); wz(EAST, WELL1, X, 5, c); }
    wx(-14.15, 14.15, EAST, 5, n ? c : CONCRETE);
    for (const z of [-31, -36, -41]) for (const s of [-1, 1]) shutter(s * 13.85, z - 1, z + 1, s);
  }
  solid(-14.3, 5.4, -4.9, 14.3, 14, -4.8, { wall: true, glass: true }); // nobody climbs onto the roof
  { // the Well's roof: glass, and three steel sections that slide away to the west side when their winch is turned
    section('roof'); base(ROOF); for (const x of [-X, -X + LANE, -X + 2 * LANE, X]) push('slab', x - 0.12, ROOF - 0.1, WELL1, x + 0.12, ROOF + 0.3, WELL0, INK, true); for (let z = WELL1; z <= WELL0; z += 5.5) push('nocast', -X, ROOF + 0.05, z - 0.06, X, ROOF + 0.2, z + 0.06, INK, true);
    solid(-X, 0, WELL1, X, 0.4, WELL0, { ceil: true, glass: true });
    refs.roof = [0, 1, 2].map(i => { const g = new THREE.Group(), x0 = -X + i * LANE + 0.1, x1 = x0 + LANE - 0.2, leaves = []; for (let j = 0; j < 4; j++) { const z1 = WELL0 - j * 5.5, q = [[x0, 0, z1 - 5.5, x1, 0.1, z1, '#39434b']]; for (let z = z1 - 5.3; z < z1 - 0.2; z += 0.6) q.push([x0, -0.1, z, x1, 0, z + 0.3, GUNMETAL]); const m = piece(q); m.position.y = -0.02 - j * 0.02; g.add(m); leaves.push(m); } scene.add(g); return { g, leaves }; });
    refs.jam = piece([[-13.6, -2.1, -40.4, 13.6, -1.2, -39.4, '#4b555c'], [-13.6, -1.2, -40.3, 13.6, -1.1, -39.5, '#6b757d'], ...[-12, -8, -4, 0, 4, 8, 12].map(x => [x - 0.2, -2.15, -40.45, x + 0.2, -1.05, -39.35, '#2c343b'])]); refs.jam.visible = false; // the beam that sticks
    refs.jamLeaf = [0, 1, 2].map(i => { const x0 = -X + i * LANE + 0.1, m = piece([[x0, -0.35, WELL1, x0 + LANE - 0.2, -0.2, -39, '#39434b'], ...[0, 1, 2, 3, 4, 5, 6].map(j => [x0, -0.45, -46.8 + j * 1.1, x0 + LANE - 0.2, -0.35, -46.3 + j * 1.1, GUNMETAL])]); m.visible = false; return m; });
  }
  // shafts of sunlight, one for each third of the roof. mission.js reshapes them as the sun climbs
  refs.shafts = [0, 1, 2].map(i => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(10 * 3), 3)); const n = 5, q = []; for (let j = 0; j < n; j++) { const a = j, b = (j + 1) % n; q.push(a, b, b + n, a, b + n, a + n); } for (let j = 1; j < n - 1; j++) q.push(0, j, j + 1, n, n + j + 1, n + j); g.setIndex(q); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffcf90', transparent: true, opacity: 0.055, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.frustumCulled = false; m.visible = false; m.renderOrder = 3; scene.add(m); return m; });
  section('emerg'); refs.lamps = LAMPS.map(([x, y, z, nx, nz]) => { // a dark case that stays, and the light in it
    base(y); const w = nx ? 0.03 : 0.28, d = nx ? 0.28 : 0.03; if (nx || nz) { const u = x - nx * 0.075, v = z - nz * 0.075, a = nx ? 0.045 : 0.33, b = nz ? 0.045 : 0.33; deco(u - a, 2.89, v - b, u + a, 3.19, v + b, INK); } else { deco(x - 0.33, 3.13, z - 0.08, x + 0.33, 3.2, z + 0.08, INK); for (const q of [-0.2, 0.2]) deco(x + q - 0.012, 3.2, z - 0.012, x + q + 0.012, 4.58, z + 0.012, INK); }
    const m = piece([[x - w, 2.95, z - d, x + w, 3.13, z + d, '#ff9a5c']], 1); m.visible = false; return m;
  }); base(0);

  // ================ outside: the balcony, the zip-line and the climb ================
  section('out'); base(0);
  floor(-7, -5, 7, 2, '#5d7280', '#4d606d', 1.4); push('nocast', -7.3, -0.32, -5, 7.3, -0.01, 2.3, '#3a4d5a', true);
  for (const [x0, z0, x1, z1] of [[-7.15, 1.85, 7.15, 2.05], [-7.15, -5, -6.95, 2.05], [6.95, -5, 7.15, 2.05]]) { S(x0, 0, z0, x1, 1.12, z1, '#33434f', { wall: true, over: 0 }); deco(x0 - 0.05, 1.12, z0 - 0.05, x1 + 0.05, 1.18, z1 + 0.05, STEEL); }
  for (let x = -6; x <= 6; x += 3) glow(x - 0.5, 0.2, 1.83, x + 0.5, 0.24, 1.85, '#f4d49a');
  S(4.9, 0, -4.3, 6.5, 0.8, -3.1, '#3d4d58'); deco(5.05, 0.8, -4.15, 6.35, 1.75, -3.25, '#2f5a49'); deco(5.3, 1.75, -3.95, 6.1, 2.1, -3.45, '#3a6d57'); // planter
  S(-6.9, 0, -4.85, -5.2, 1.25, -3.5, '#8b979d'); for (let i = 0; i < 5; i++) deco(-6.8, 0.2 + i * 0.2, -3.52, -5.3, 0.3 + i * 0.2, -3.48, '#5d6a71'); // the air conditioner, first step of the climb
  S(3.05, 0, 1.45, 3.35, 3.1, 1.75, '#c23a2a', { wall: true, over: 0 }); deco(2.85, 3.05, 1.35, 3.55, 3.2, 1.85, '#e8472b'); glow(3.02, 2.1, 1.42, 3.38, 2.2, 1.45, '#ffb27a');
  { // the cable: two straight lengths that meet at the trolley, so it bends down where the rider hangs from it
    const g = new THREE.CylinderGeometry(0.022, 0.022, 1, 6), mat = new THREE.MeshBasicMaterial({ color: '#0f151a' }), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), two = [ZIP.a, ZIP.b].map(end => { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; scene.add(m); return [m, end]; });
    refs.cable = at => { for (const [m, end] of two) { d.subVectors(end, at); const l = d.length(); m.visible = l > 0.01; if (!m.visible) continue; m.position.copy(at).addScaledVector(d, 0.5); m.scale.y = l; m.quaternion.setFromUnitVectors(up, d.divideScalar(l)); } }; refs.cable(ZIP.a);
  }
  push('nocast', ZIP.b.x - 0.15, -7, ZIP.b.z, ZIP.b.x + 0.15, ZIP.b.y + 0.2, ZIP.b.z + 0.3, '#c23a2a', true);
  refs.trolley = piece([[-0.22, -0.02, -0.03, 0.22, 0.02, 0.03, '#e8472b'], [-0.03, 0, -0.03, 0.03, 0.26, 0.03, '#2a333a'], [-0.07, 0.2, -0.1, 0.07, 0.3, 0.1, '#2a333a']]);
  // the west front: glass on 64, stone with shutters above
  for (const [x0, x1] of [[-14, -10], [-10, -6], [-6, -1.4], [1.4, 6], [6, 10], [10, 14]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, H, 0.1), glassM); m.position.set((x0 + x1) / 2, H / 2, -5); m.renderOrder = 1; scene.add(m); solid(x0, 0, -5.06, x1, H, -4.94, { glass: true, wall: true }); }
  for (const x of [-14, -10, -6, -1.4, 1.4, 6, 10, 14]) S(x - 0.07, 0, -5.12, x + 0.07, H, -4.88, INK, { wall: true });
  deco(-14, 0, -5.12, -1.4, 0.1, -4.88, INK); deco(1.4, 0, -5.12, 14, 0.1, -4.88, INK); S(-1.4, 2.7, -5.1, 1.4, 2.85, -4.9, INK, { wall: true }); solid(-1.4, 2.85, -5.05, 1.4, H, -4.95, { glass: true, wall: true });
  S(-14.3, 4.6, -5.15, 14.3, 5, -4.85, '#2f3d49', { wall: true, over: 0 });
  const STONE = '#4a5a66'; base(5); S(-14.3, 0, -5.15, -2.5, 5, -4.85, STONE, { wall: true }); S(0.5, 0, -5.15, 14.3, 5, -4.85, STONE, { wall: true }); S(-2.5, 0, -5.15, 0.5, 0.95, -4.85, STONE); S(-2.5, 2.9, -5.15, 0.5, 5, -4.85, STONE, { wall: true }); pane(-2.5, -5.05, 0.5, -4.95, 0.95, 2.9); deco(-2.6, 0.9, -4.86, 0.6, 1, -4.72, STEEL);
  base(10); S(-14.3, 0, -5.15, -4.4, 5, -4.85, STONE, { wall: true }); S(-2.2, 0, -5.15, 14.3, 5, -4.85, STONE, { wall: true }); S(-4.4, 2.6, -5.15, -2.2, 5, -4.85, STONE, { wall: true }); // the bedroom's terrace door stands open
  base(0); for (const y of [5, 10]) deco(-14.35, y - 0.12, -4.86, 14.35, y + 0.05, -4.7, '#5f707c');
  for (const [a, b, y, h = 3] of [[-9, -6.6, 5], [6.2, 8.8, 5], [10.4, 12.8, 5, 2], [-12.4, -9.6, 10], [3, 6, 10], [9, 12, 10]]) { deco(a, y + 0.9, -4.86, b, y + h, -4.78, '#39424a'); for (let q = y + 0.95; q < y + h - 0.1; q += 0.25) deco(a, q, -4.79, b, q + 0.14, -4.72, GUNMETAL); }
  const ledge = (x0, x1, y, z1 = -3.9, t = 0.6) => { S(x0, y - t, -4.86, x1, y, z1, '#6c7c87', { walk: false, ledge: true }); deco(x0, y - 0.03, z1 - 0.06, x1, y + 0.012, z1 + 0.02, '#b7c2c9'); };
  ledge(-12.5, -7.4, 2.6); for (const x of [-12.3, -10, -7.6]) deco(x - 0.05, 2.6, -4.88, x + 0.05, 4.62, -4.78, '#33434f'); ledge(-14.2, -10.8, 4.9, -3.8); ledge(-3.5, 1.5, 4.9); ledge(9.6, 13.6, 7.7, -3.9); ledge(0.4, 3, 7.7); ledge(-7, 0, 10, -2.6, 0.8);
  deco(-7, 10, -2.7, -0.02, 10.05, -2.6, STEEL); base(10); rail(-7, -2.65, -0.9, -2.65); rail(-6.95, -4.85, -6.95, -2.65); base(0); // the terrace
  S(4.6, 5.25, -4.75, 8.6, 5.4, -3.2, '#c9a23c', { ledge: true }); S(7.6, 5.4, -4.7, 8.6, 6.6, -3.5, '#8a6d22'); base(5.4); for (const [a, b, c, d] of [[4.6, -3.25, 8.6, -3.25]]) rail(a, b, c, d, 0.9); base(0); for (const x of [4.8, 8.4]) deco(x - 0.02, 5.4, -3.9, x + 0.02, 15.4, -3.86, '#1a2329'); deco(4.4, 15.2, -5, 8.8, 15.5, -3.4, '#c9a23c'); // the window cleaners' platform
  for (const x of [-9.3, 2.2, 8.9]) deco(x - 0.08, 5, -4.86, x + 0.08, 15, -4.68, '#33434f'); // drainpipes
  for (const [x, y] of [[-10, 4.7], [-1, 8.2], [11.6, 9.4], [1.7, 9.7]]) glow(x - 0.25, y, -4.86, x + 0.25, y + 0.08, -4.7, '#ffcf8a');
  { // the sliding door: glass in a frame, with the lock on its edge
    section('f0'); base(0); const g = piece([[-1.38, 0, -5.03, -1.28, 2.7, -4.97, STEEL], [1.28, 0, -5.03, 1.38, 2.7, -4.97, STEEL], [-1.38, 2.6, -5.03, 1.38, 2.7, -4.97, STEEL], [-1.38, 0, -5.03, 1.38, 0.1, -4.97, STEEL]]);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(2.56, 2.5, 0.04), glassM.clone()); glass.material.opacity = 0.32; glass.position.set(0, 1.35, -5); g.add(glass);
    const lock = piece([[0.93, 0.95, -5.1, 1.28, 1.4, -4.9, '#30373d'], [0.99, 1.2, -4.9, 1.22, 1.33, -4.88, '#ff4a30']], 1); g.add(lock); scene.add(g);
    refs.glass = { mesh: g, pane: glass, lock, box: solid(-1.4, 0, -5.08, 1.4, 2.7, -4.92, { glass: true, wall: true, target: 'glass' }), lockBox: solid(0.9, 0.92, -5.14, 1.31, 1.43, -4.86, { glass: true, target: 'lock' }) };
    const slats = []; for (let y = 0.05; y < H - 0.1; y += 0.3) slats.push([-14, y, -5.42, 14, y + 0.22, -5.34, GUNMETAL]); // steel behind all the glass. It falls when the power fails
    refs.steel = { mesh: piece([[-14, 0, -5.34, 14, H, -5.28, '#343c44'], ...slats, [-14, 0, -5.46, 14, 0.12, -5.3, '#c23a2a']]), box: solid(-14, 0, -5.46, 14, H, -5.26, { wall: true }), open: 1, want: 1 };
    refs.steel2 = { mesh: piece([[-4.4, 10, -5.4, -2.2, 12.6, -5.3, '#343c44'], ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => [-4.4, 10.05 + i * 0.32, -5.46, -2.2, 10.27 + i * 0.32, -5.4, GUNMETAL])]), box: solid(-4.4, 10, -5.46, -2.2, 12.6, -5.3, { wall: true }) };
    refs.steel3 = { mesh: piece([[-2.5, 5.95, -5.3, 0.5, 7.9, -5.2, '#343c44'], ...[0, 1, 2, 3, 4, 5].map(i => [-2.5, 6 + i * 0.32, -5.36, 0.5, 6.22 + i * 0.32, -5.3, GUNMETAL])]), box: solid(-2.5, 5.9, -5.36, 0.5, 7.9, -5.16, { wall: true }) };
  }
  refs.sirens = ['#ff2a2a', '#2a5bff'].map((c, i) => { const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }); for (const [x0, x1] of i ? [[1.4, 6], [10, 14], [-10, -6]] : [[-14, -10], [-6, -1.4], [6, 10]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, H), mat); m.position.set((x0 + x1) / 2, H / 2, -4.9); g.add(m); } scene.add(g); g.visible = false; return { g, mat }; });

  // ================ 64 ================
  at(0);
  floor(-14, -47, 14, -5, MARBLE, '#d3ccc0', 2.5, veins); floor(-14, -67, 14, -47, '#6f777c', '#5d656a', 1.6);
  wx(-14.15, 14.15, WELL0, H, WALNUT, [[-4, 4]], 3.4); for (const x of [-4, 4]) deco(x - 0.18, 0, -25.22, x + 0.18, 3.5, -24.78, GOLD); deco(-4.2, 3.38, -25.22, 4.2, 3.62, -24.78, GOLD); sign('64', -5.6, 2.6, -25.17, 0.9, 0.6, WALNUT, GOLD, Math.PI); sign('64', 5.6, 2.6, -24.83, 0.9, 0.6, WALNUT, GOLD);
  wx(-14.15, 14.15, WELL1, H, PANEL, [[-9, -6.4], [6.4, 9]], 2.8); for (const x of [-9.12, -6.28, 6.28, 9.12]) deco(x - 0.14, 0, -47.2, x + 0.14, 2.9, -46.8, GUNMETAL); sign('SECURITY', 3.9, 2.5, -46.83, 1.7, 0.34, INK, '#e8e2d4');
  // entrance hall
  for (const x of [-7.3, 7.3]) for (const z of [-11.4, -18.6]) pillar(x, z);
  S(-3.3, 0, -15.9, 3.3, 1.02, -14.8, WALNUT); deco(-3.4, 1.02, -16, 3.4, 1.1, -14.7, '#f4f1ea'); deco(-3.32, 0.1, -15.92, 3.32, 0.16, -14.78, GOLD); deco(-1.9, 1.14, -15.4, -1.2, 1.5, -15.36, INK); deco(-1.6, 1.1, -15.42, -1.5, 1.16, -15.34, INK); deco(-1.7, 1.1, -15.48, -1.4, 1.115, -15.28, INK); // reception
  sofa(12.8, -10.4, 0.55, 1.6, '#354551', 1); sofa(12.8, -20.4, 0.55, 1.6, '#354551', 1); S(10.7, 0, -11.2, 11.5, 0.4, -9.6, GOLD); plant(13.2, -13.4); plant(-9.8, -23.8); plant(13.2, -23.8); plant(-8.8, -6);
  rug(-3.6, -13.4, 3.6, -6.4, '#29424c'); rug(-3.6, -24, 3.6, -17.4, '#29424c');
  for (const s of [-1, 1]) for (let z = -7; z > -20; z -= 5.6) { const x = s * 13.85; if (s < 0 && z > -18) continue; for (let i = 0; i < 8; i++) deco(Math.min(x, x - s * 0.09), 0.25, z - i * 0.28 - 0.14, Math.max(x, x - s * 0.09), 3.9, z - i * 0.28, WALNUT); }
  art(1, 13.85, -16.45, '#24505a', '#e8e2d4', '#c8a05a'); for (const z of [-9, -15.3, -21.5]) { lamp(0, z, 2.6); lamp(10.7, z); if (z < -18) lamp(-10.7, z); }
  { const m = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.07, 6, 40), new THREE.MeshBasicMaterial({ color: '#ffe3b0' })); m.rotation.x = Math.PI / 2; m.position.set(0, 3.7, -11); scene.add(m); refs.ring = m; for (const [a, b] of [[1.9, 0], [-1.9, 0], [0, 1.9], [0, -1.9]]) deco(a - 0.012, 3.74, b - 11.012, a + 0.012, H - 0.02, b - 10.988, INK); }
  aid(-4.9, -24.85, 0, 1); pk('ammo', -12.6, -41.4); // the entrance hall, and the nook behind the main stairs
  // service stairs, behind a plain wall
  wz(-17.2, WEST - 0.1, -11.05, H, '#b9bfc1', [[-7.7, -6]], 2.5); wx(-14, -11.05, -17.2, H, '#b9bfc1'); stairs(-14, -11.2, -8, -1, 19, CONCRETE, true); sign('STAFF', -10.88, 2.75, -6.85, 1, 0.26, INK, '#e8e2d4', Math.PI / 2); lamp(-12.6, -7, 0.4, 0.06, '#dfe9ee');
  // the Well: the open middle of the building
  stairs(-11, -8, -36, -1, 19, '#dcd6ca', true); stairRail(-7.96, -36, -1, 19); stairRail(-11.04, -36, -1, 19);
  { const x = 0, z = -33.4; S(x - 1.7, 0, z - 1.7, x + 1.7, 0.62, z + 1.7, '#d8d2c4'); deco(x - 1.8, 0.55, z - 1.8, x + 1.8, 0.66, z + 1.8, GOLD); S(x - 0.5, 0.62, z - 0.5, x + 0.5, 1.5, z + 0.5, INK); deco(x - 0.32, 1.5, z - 0.32, x + 0.32, 2.5, z + 0.32, GOLD); deco(x - 0.14, 2.5, z - 0.5, x + 0.14, 3.3, z + 0.5, GOLD); } // a gilded sculpture
  for (const [x, z] of [[-4.6, -28.6], [4.6, -28.6], [4.8, -40.6], [10.4, -40.4]]) { S(x - 0.9, 0, z - 0.45, x + 0.9, 0.85, z + 0.45, '#c9c2b4'); deco(x - 0.85, 0.85, z - 0.4, x + 0.85, 1.3, z + 0.4, '#2f5a49'); } // planters to hide behind
  sofa(12.6, -30, 0.55, 1.5, '#5a2f35', 1); sofa(12.6, -39.5, 0.55, 1.5, '#5a2f35', 1); sofa(-12.9, -31, 0.55, 1.5, '#5a2f35', -1);
  for (const s of [-1, 1]) for (const z of [-28.2, -43.8]) pillar(s * 11.6, z);
  { // the way out of the light: a hatch in the east wall, and the dark behind it
    refs.dark = { mesh: piece([[-1.3, 0, -46.86, 1.3, 2.5, -46.76, '#3a4148'], [-1.2, 0.3, -46.76, 1.2, 0.42, -46.7, '#59636b'], [-1.2, 1.2, -46.76, 1.2, 1.32, -46.7, '#59636b'], [-1.2, 2.1, -46.76, 1.2, 2.22, -46.7, '#59636b']]), open: 0, want: 0 }; push('nocast', -1.3, 0.01, -46.85, 1.3, 2.5, -46.84, '#040406', true);
    deco(-1.45, 0, -46.86, -1.3, 2.65, -46.66, INK); deco(1.3, 0, -46.86, 1.45, 2.65, -46.66, INK); deco(-1.45, 2.5, -46.86, 1.45, 2.65, -46.66, INK);
  }
  // guardroom
  for (let i = 0; i < 9; i++) { S(-13.8 + i * 0.8, 0, -66.8, -13.05 + i * 0.8, 2.1, -66.1, i % 2 ? '#51606a' : '#5b6b75'); deco(-13.2 + i * 0.8, 1, -66.1, -13.14 + i * 0.8, 1.3, -66.07, '#c9d2d6'); }
  S(9.4, 0, -66.7, 13.8, 0.9, -65.7, '#3d474e'); for (let i = 0; i < 4; i++) { deco(9.7 + i * 1.05, 1.1, -66.7, 10.6 + i * 1.05, 1.75, -66.62, INK); deco(10.09 + i * 1.05, 0.9, -66.69, 10.21 + i * 1.05, 1.12, -66.63, INK); deco(9.95 + i * 1.05, 0.9, -66.69, 10.35 + i * 1.05, 0.925, -66.4, INK); push('glowPower', 9.75 + i * 1.05, 1.15, -66.62, 10.55 + i * 1.05, 1.7, -66.6, ['#6fa9bd', '#5f8fa3', '#79b0a8', '#6fa9bd'][i], true); }
  for (const [x, z] of [[-8, -54], [8, -54], [-4.5, -59.5], [5, -60.4]]) prop([[x - 1.2, 0, z - 0.6, x + 1.2, 0.82, z + 0.6, '#59646b'], [x - 1.25, 0.82, z - 0.65, x + 1.25, 0.9, z + 0.65, '#8a949a'], [x - 0.5, 0.9, z - 0.2, x - 0.1, 1.05, z + 0.2, '#c23a2a']]);
  prop([[-12.6, 0, -60.5, -11, 1.4, -56.5, '#4c4438'], [-12.7, 1.4, -60.6, -10.9, 1.5, -56.4, '#3b342a']]); prop([[11.4, 0, -60.5, 12.8, 1.4, -56.5, '#4c4438'], [11.3, 1.4, -60.6, 12.9, 1.5, -56.4, '#3b342a']]); // crates
  for (const [x, z] of [[-6, -52], [6, -52], [0, -58], [-8, -63], [8, -63]]) lamp(x, z, 1, 0.12, '#e3eef2'); aid(-13.85, -51, 1, 0); pk('ammo', -10.4, -65.4); pk('ammo', 10.8, -56);
  S(-2.2, 0, -55.2, 2.2, 2.1, -54.4, '#51606a'); for (let i = 0; i < 5; i++) deco(-1.95 + i * 0.84, 0.15, -55.24, -1.3 + i * 0.84, 1.95, -54.36, i % 2 ? '#5b6b75' : '#66757f'); // lockers across the middle: something to hide behind on both sides
  refs.barricade = [-7.7, 7.7].map(x => { const g = prop([[x - 1.3, 0, -47.75, x + 1.3, 2.75, -47.2, '#5d5344'], [x - 1.35, 0.2, -47.9, x + 0.6, 1.1, -47.7, '#51606a'], [x - 0.4, 1.2, -47.95, x + 1.35, 1.9, -47.7, '#4c4438'], [x - 1.2, 2, -47.85, x + 0.9, 2.3, -47.7, '#6b5b45']]); g.barricade = true; return g; });

  // ================ 65 ================
  at(1);
  floor(-14, -25, 14, -16.2, '#9aa3a8', '#838d93', 1.2); floor(-11.2, -16.2, 14, -5, '#9aa3a8', '#838d93', 1.2); floor(-14, -11, -11.2, -5, '#9aa3a8', '#838d93', 1.2);
  floor(-14, -28, 14, -25, '#8d8b88', '#7b7976', 1.6); floor(-14, -47, 14, -44, '#8d8b88', '#7b7976', 1.6); floor(-14, -44, -11, -28, '#8d8b88', '#7b7976', 1.6); floor(11, -44, 14, -28, '#8d8b88', '#7b7976', 1.6); floor(-14, -67, 14, -47, '#b9b4aa', '#b0ab9f', 3);
  wx(-14.15, 14.15, WELL0, H, '#c4c9ca', [[-9, -6.6], [5, 7.4]], 2.6); wx(-14.15, 14.15, WELL1, H, '#dcd8d0', [[-10, -7], [7, 10]], 3); sign('65', -5.6, 2.6, -25.17, 0.9, 0.6, INK, '#e8e2d4', Math.PI); sign('GALLERY', 5.2, 2.6, -46.83, 1.8, 0.4, '#dcd8d0', INK);
  rail(-11, -44, -11, -28); rail(11, -44, 11, -28); rail(-11, -28, 8, -28); rail(-8, -44, 11, -44); stairs(8, 11, -28, -1, 19, '#dcd6ca'); stairRail(8.04, -28, -1, 19); stairRail(10.96, -28, -1, 19);
  // kitchen
  rail(-11.2, -16.2, -11.2, -11); rail(-14, -11, -11.2, -11);
  S(-5.8, 0, -23, -1, 0.92, -21.8, '#dfe3e4'); deco(-5.85, 0.92, -23.05, -0.95, 0.98, -21.75, '#3b444b'); S(-5.8, 0, -24.85, 1.8, 2.2, -24.2, '#b4bdc2'); // the pass, and tall units behind it
  S(-7.6, 0, -18.4, -2.2, 0.92, -16.8, '#46525b'); deco(-7.7, 0.92, -18.5, -2.1, 1, -16.7, '#eceae4'); deco(-6.4, 1, -17.9, -5.8, 1.05, -17.4, WALNUT); deco(-3.6, 1, -17.8, -3.3, 1.35, -17.5, '#c9d2d6');
  S(-7.6, 0, -13.2, -2.2, 0.92, -11.6, '#46525b'); deco(-7.7, 0.92, -13.3, -2.1, 1, -11.5, STEEL); for (const x of [-7, -6.2, -5.4]) push('glowPower', x - 0.18, Y + 1, -12.6, x + 0.18, Y + 1.006, -12.2, '#8a3a22', true);
  for (const z of [-17.6, -12.4]) { deco(-7.4, 2.45, z - 0.05, -2.4, 2.5, z + 0.05, STEEL); for (const x of [-7.2, -2.6]) deco(x - 0.015, 2.5, z - 0.015, x + 0.015, H - 0.02, z + 0.015, STEEL); for (const x of [-7, -6.1, -5.2, -4, -3]) { deco(x - 0.015, 2.2, z - 0.01, x + 0.015, 2.46, z + 0.01, STEEL); deco(x - 0.13, 1.98, z - 0.05, x + 0.13, 2.2, z + 0.05, '#b77a4c'); } lamp(-5, z, 1.4, 0.08, '#cfe0ea'); }
  S(4, 0, -5.9, 10.6, 0.92, -5.2, '#dfe3e4'); deco(3.95, 0.92, -5.95, 10.65, 0.98, -5.18, '#3b444b'); S(4.2, 0, -10.8, 8.8, 0.78, -9.6, '#7a6a55'); for (const x of [4.8, 6, 7.2, 8.2]) { S(x - 0.25, 0, -9.3, x + 0.25, 0.46, -8.8, '#59646b'); } lamp(6.4, -10.2, 1.2, 0.08, '#cfe0ea'); lamp(-9.5, -8, 0.7, 0.08, '#cfe0ea');
  pk('med', -2.45, -17.2, 1); pk('ammo', 8.5, -10.7, 0.8); S(-4.8, 0, -9, -2.6, 1.15, -8.1, '#b4bdc2'); deco(-4.85, 1.15, -9.05, -2.55, 1.22, -8.05, STEEL); deco(-4.5, 1.22, -8.9, -3.6, 1.6, -8.2, '#c9d2d6'); shutter(-13.85, -23.6, -20, -1);
  // the cold store
  const COLD = '#aeb9be'; wx(1.85, 11.05, -14, H, COLD, [[5, 7.4]], 2.5); wz(WELL0, -14, 1.85, H, COLD); wz(-17.2, -7.9, 11.05, H, '#b9bfc1'); wx(11.05, 14, -17.2, H, COLD); S(10.9, 2.5, -7.9, 11.2, H, -5.1, '#b9bfc1', { wall: true }); sign('COLD STORE', 6.2, 2.78, -13.83, 1.9, 0.36, '#2f5f73', '#e8f4f8');
  floor(2, -24.85, 14, -17.3, '#c3ced2', '#aab6bb', 1); floor(2, -17.3, 11, -14.15, '#c3ced2', '#aab6bb', 1);
  const bags = (x0, x1, z, y, face) => { let n = 0; for (let x = x0; x < x1 - 0.2; x += 0.25) { const c = ['#8f1018', '#a3141d', '#780c14'][n++ % 3], h = 0.34 + (n * 37 % 5) * 0.012; push('nocast', x, Y + y, z - 0.08, x + 0.19, Y + y + h, z + 0.08, c, true); push('nocast', x + 0.04, Y + y + 0.1, face > 0 ? z + 0.08 : z - 0.086, x + 0.15, Y + y + 0.23, face > 0 ? z + 0.086 : z - 0.08, '#f3efe6', true); } };
  for (const [x0, x1, z] of [[2.9, 5.6, -17.2], [2.9, 5.6, -20.2], [7.6, 10.4, -20.2], [9.2, 13.2, -23.2]]) { // racks of blood
    S(x0, 0, z - 0.35, x1, 2.2, z + 0.35, '#8d979f', {}); for (const y of [0.32, 0.9, 1.48]) { deco(x0 - 0.02, y - 0.05, z - 0.42, x1 + 0.02, y, z + 0.42, STEEL); bags(x0 + 0.08, x1, z + 0.33, y, 1); bags(x0 + 0.08, x1, z - 0.33, y, -1); } }
  S(12.9, 0, -22, 13.8, 2.3, -18, '#b4bdc2'); push('glowPower', 12.88, Y + 0.4, -21.8, 12.9, Y + 2.1, -18.2, '#d5ecf5', true); for (const [x, z] of [[4.2, -18.7], [9, -18.7], [6.4, -23]]) lamp(x, z, 0.8, 0.08, '#d5ecf5');
  refs.fridge = new THREE.PointLight('#cfeaf6', 9, 9, 1.5); refs.fridge.position.set(6.6, Y + 2.6, -19); scene.add(refs.fridge); pk('med', 12.4, -23.9); refs.fridgeAt = new THREE.Vector3(7, Y + 1.3, -19.4);
  // the service stairs go on up from the far corner
  stairs(11.2, 14, -8, -1, 19, CONCRETE); lamp(12.6, -7, 0.4, 0.06, '#dfe9ee');
  // the galleries round the Well
  for (const [x, z] of [[-12.9, -30.4], [12.9, -41.6], [0, -25.7], [-3.4, -46.3]]) plant(x, z); for (const z of [-26.5, -45.5]) for (const x of [-9, 0, 9]) lamp(x, z, 1.1, 0.06); for (const s of [-1, 1]) for (const z of [-32, -40]) lamp(s * 12.5, z, 0.1, 1.1);
  S(-13.7, 0, -40.4, -13.1, 0.85, -37.6, WALNUT); S(13.1, 0, -33.4, 13.7, 0.85, -30.6, WALNUT);
  // art gallery
  for (const [x0, z0, x1, z1] of [[-6.4, -57.2, -1.2, -56.8], [1.2, -57.2, 6.4, -56.8], [-0.2, -64, 0.2, -59.5], [-10.4, -62.4, -10, -57.6], [10, -62.4, 10.4, -57.6]]) S(x0, 0, z0, x1, 3.2, z1, '#efece5', { wall: true });
  for (const [x, z, a, b, c] of [[-3.8, -56.8, '#7d2f35', '#e2c49a', '#23303c'], [3.8, -56.8, '#24505a', '#e8e2d4', '#c8a05a']]) { deco(x - 1.6, 0.9, z, x + 1.6, 2.7, z + 0.06, INK); deco(x - 1.5, 1, z + 0.06, x + 1.5, 2.6, z + 0.08, a); deco(x - 1, 1, z + 0.08, x + 0.1, 2.1, z + 0.09, b); deco(x + 0.3, 1.5, z + 0.08, x + 1.2, 2.6, z + 0.09, c); }
  art(-1, -10, -60, '#2b3d52', '#c96a45', '#e8e2d4', 1.8); art(1, 10, -60, '#d9d0c0', '#3a4a45', '#a8443a', 1.8); art(-1, -13.85, -53, '#5b2230', '#c8a05a', '#22272f'); art(1, 13.85, -53, '#31404a', '#d8c3a0', '#8f3a2c'); art(-1, -13.85, -61, '#d9d0c0', '#7d2f35', '#2b3d52'); art(1, 13.85, -61, '#23303c', '#c96a45', '#e8e2d4');
  for (const [x, z, h, c] of [[0, -52, 1.5, GOLD], [-5.4, -52.4, 1, '#d8d2c4'], [5.4, -52.4, 1.1, '#3b4a52'], [-5.2, -61.6, 1.3, '#3b4a52'], [5.2, -61.6, 1.2, GOLD]]) { S(x - 0.6, 0, z - 0.6, x + 0.6, 0.95, z + 0.6, '#f4f1ea'); deco(x - 0.28, 0.95, z - 0.28, x + 0.28, 0.95 + h * 0.6, z + 0.28, c); deco(x - 0.14, 0.95 + h * 0.6, z - 0.42, x + 0.2, 0.95 + h, z + 0.36, c); }
  for (const [x, z] of [[-3.8, -55], [3.8, -55], [0, -50], [-11.8, -56], [11.8, -56], [-5, -64.6], [5, -64.6]]) lamp(x, z, 0.9, 0.08, '#fff4e0'); aid(-13.85, -57, 1, 0); pk('ammo', 11, -60);

  // ================ 66 ================
  at(2);
  floor(-14, -25, 11.2, -5, '#4a3730', '#3f2e2800', 2, planks); floor(11.2, -11, 14, -5, '#4a3730', '#3f2e2800', 2, planks); floor(11.2, -25, 14, -16.2, '#4a3730', '#3f2e2800', 2, planks); for (const r of [...bridge, [8, VOID.z1, VOID.x, -36.1]]) floor(r[0], r[1], r[2], r[3], '#5e4639', '#4d392e00', 2, planks); floor(-14, -67, 14, -47, '#4a3730', '#3f2e2800', 2, planks);
  wx(-14.15, 14.15, WELL0, TOP, PLUM, [[-1.4, 1.4], [11.6, 13.4]], 2.7); wx(-14.15, 14.15, WELL1, TOP, PLUM, [[-1.6, 1.6]], 2.9); sign('66', -3.4, 2.6, -25.17, 0.9, 0.6, PLUM, GOLD, Math.PI); sign('DR. LINDQVIST', 0, 3.4, -46.83, 2, 0.3, INK, GOLD); for (const x of [-1.72, 1.72]) deco(x - 0.14, 0, -47.2, x + 0.14, 3, -46.8, GOLD);
  rail(-11, -44, -11, -28); rail(-11, -28, 11, -28); rail(11, -36.1, 11, -28); rail(-11, -44, 8, -44); rail(8, -44, 8, -36.1);
  // the door of his office, and the reader beside it
  door('O', -1.6, 1.6, -47, 2.9, '#3a4148'); refs.reader = [piece([[1.98, 1.15, -46.85, 2.2, 1.5, -46.78, INK], [2.02, 1.2, -46.8, 2.16, 1.45, -46.76, '#ffffff']], 1)];
  // bedroom
  wz(WELL0, WEST - 0.1, 11.05, TOP, PLUM); wx(11.05, 14, -11, TOP, PLUM); stairHole();
  function stairHole() { rail(11.2, -11, 14, -11); }
  S(-3.2, 0, -21.6, 3.2, 0.62, -17, '#2f2830'); deco(-3.1, 0.62, -21.5, 3.1, 0.82, -17.6, '#6e2c34'); deco(-3.3, 0, -17, 3.3, 1.7, -16.7, '#33261f'); for (const x of [-1.6, 1.6]) deco(x - 1, 0.82, -18, x + 1, 1, -17.2, '#d8d2c4'); // the bed: its head to the windows
  for (const x of [-4.2, 4.2]) { S(x - 0.5, 0, -17.8, x + 0.5, 0.6, -16.9, WALNUT); push('glowPower', x - 0.14, Y + 0.75, -17.5, x + 0.14, Y + 1.05, -17.22, '#ffcf8c', true); deco(x - 0.04, 0.6, -17.4, x + 0.04, 0.76, -17.32, GOLD); }
  rug(-6, -23.6, 6, -14.6, '#4a1f2a'); prop([[-13.4, 0, -22, -12.4, 2.3, -15, '#33241e'], [-12.4, 0.2, -18.55, -12.36, 2.1, -18.45, GOLD]]); prop([[-10, 0, -10.6, -7.6, 0.75, -8.8, '#5a4133'], [-10.1, 0.75, -10.7, -7.5, 0.82, -8.7, '#2a1c17']]); sofa(6.4, -10, 1.7, 0.6, '#5a2f35', 1); prop([[8, 0, -24.8, 10.4, 1.1, -23.9, '#5a4133'], [7.9, 1.1, -24.85, 10.5, 1.18, -23.8, '#e4dfd4']]); plant(-13, -7); plant(10, -6.2);
  for (const [a, b] of [[-12.4, -9.6], [3, 6], [8, 10.4]]) shutterX(a, b, -5.15, 1); lamp(0, -14, 1.4, 0.06, '#e0b98a'); lamp(-9, -20, 0.8, 0.06, '#e0b98a'); lamp(7, -20, 0.8, 0.06, '#e0b98a'); lamp(12.6, -22, 0.4, 0.06, '#e0b98a'); pk('med', 4.75, -17.35, 0.62); pk('ammo', -12.9, -13.8); S(3.6, 0, -14.1, 7.4, 1.1, -13.4, WALNUT); deco(3.5, 1.1, -14.2, 7.5, 1.17, -13.3, '#e4dfd4'); deco(5.1, 1.17, -13.95, 5.6, 1.6, -13.55, GOLD);
  // galleries
  for (const z of [-26.5, -45.5]) for (const x of [-9, 0, 9]) { const a = z > -36 ? -25.15 : -46.77; glows.push({ x, z, w: 0.9, d: 0.05, c: '#e0b98a', n: 2 }); push('glowPower', x - 0.9, Y + 3.95, a - 0.08, x + 0.9, Y + 4.01, a, '#e0b98a', true); deco(x - 0.94, 4.01, a - 0.08, x + 0.94, 4.06, a, INK); } for (const [x, z] of [[-12.9, -42.8], [12.9, -29.6], [-6.8, -46.2], [6.8, -46.2], [-6.4, -25.8]]) plant(x, z); rug(-3.4, -46.4, 3.4, -44.4, '#4a1f2a'); S(-13.7, 0, -36.4, -13.1, 0.85, -33.6, WALNUT); pk('ammo', -13.05, -35, 0.85);
  // office
  prop([[-2.75, 0, -61.65, 2.75, 0.95, -60.35, '#4a2f24'], [-2.85, 0.95, -61.75, 2.85, 1.02, -60.25, '#2a1c17'], [-0.4, 1.02, -61.4, -0.32, 1.45, -61.32, GOLD], [1.1, 1.02, -61.3, 1.75, 1.08, -60.85, '#d8d2c4'], [-0.62, 1.4, -61.5, -0.1, 1.6, -61.22, '#ffcf8c']], undefined, 1);
  refs.lamp = new THREE.PointLight('#ffb870', 24, 15, 1.4); refs.lamp.position.set(-0.36, Y + 1.95, -60.7); scene.add(refs.lamp);
  const shelf = (x, z) => { const books = []; for (let y = 0; y < 4; y++) for (let i = 0; i < 9; i++) { const q = (i * 31 + y * 17) % 7, u = x - 1.62 + i * 0.36, h = 0.3 + q * 0.018; for (const d of [0.44, -0.46]) books.push([u, 0.16 + y * 0.53, z + d, u + 0.31 - (q % 3) * 0.03, 0.16 + y * 0.53 + h, z + d + 0.02, ['#6e2c30', '#2d4a55', '#8a6a3c', '#3b4a3c', '#54433f'][(q + y) % 5]]); } prop([[x - 1.75, 0, z - 0.45, x + 1.75, 2.3, z + 0.45, '#33241e'], ...books]); };
  for (const x of [-9, 9]) { shelf(x, -52.6); shelf(x, -58); shelf(x, -63); } for (const x of [-4.8, 4.8]) prop([[x - 0.6, 0, -57, x + 0.6, 1.2, -54, WALNUT], [x - 0.66, 1.2, -57.06, x + 0.66, 1.27, -53.94, '#e4dfd4'], [x - 0.2, 1.27, -55.7, x + 0.2, 1.72, -55.3, '#7a868e']]);
  rug(-3.4, -60, 3.4, -50, '#4a1f2a'); for (const [x, z] of [[0, -51], [-9, -55.4], [9, -55.4]]) lamp(x, z, 0.8, 0.05, '#c79a74'); for (const [a, b] of [[-11, -6.5], [-3, 3], [6.5, 11]]) shutterX(a, b, EAST + 0.15, -1, 0.6, 3.6); pk('med', 3.4, -63); pk('ammo', 12, -58);

  // ================ the winches ================
  const winch = (x, y, z, yaw) => { // a steel frame with a hand wheel, and chains that run up into the ceiling
    base(0); const g = new THREE.Group(), frame = piece([[-0.7, 0, -0.35, -0.5, 1.5, 0.35, GUNMETAL], [0.5, 0, -0.35, 0.7, 1.5, 0.35, GUNMETAL], [-0.7, 1.4, -0.35, 0.7, 1.55, 0.35, '#c23a2a'], [-0.5, 0.9, -0.24, 0.5, 1.16, 0.02, '#8d979f'], [-0.34, 1.5, -0.12, -0.28, y === 10 ? TOP : H, -0.06, '#6b757d'], [0.28, 1.5, -0.12, 0.34, y === 10 ? TOP : H, -0.06, '#6b757d'], [-0.05, 1, 0, 0.05, 1.1, 0.44, '#8d979f'], [-0.8, 0, -0.45, 0.8, 0.1, 0.45, '#2c343b']]);
    const wheel = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: '#c23a2a' }), rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 8, 28), m); wheel.add(rim); for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.04), m); s.rotation.z = i * Math.PI / 3; wheel.add(s); } wheel.position.set(0, 1.05, 0.42); g.add(frame, wheel);
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.04), new THREE.MeshBasicMaterial({ color: '#ff4a30' })); light.position.set(0, 1.59, 0.3); g.add(light); g.position.set(x, y, z); g.rotation.y = yaw; g.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(g);
    const w = Math.abs(Math.sin(yaw)) > 0.5 ? [0.45, 0.8] : [0.8, 0.45]; solid(x - w[0], y, z - w[1], x + w[0], y + 1.6, z + w[1]); return { x, y, z, yaw, wheel, light, fx: x + Math.sin(yaw) * 1.05, fz: z + Math.cos(yaw) * 1.05 };
  };
  refs.winches = [winch(0, 0, -66, 0), winch(3.2, 5, -24.1, 0), winch(0, 10, -65.9, 0)];

  // ================ the chains that hold the stuck beam, for the last fight ================
  refs.chains = [[-5.6, -37.4], [0, -38.6], [6.6, -37.4]].map(([x, z]) => {
    base(0); const links = []; for (let y = 0.5; y < 13; y += 0.44) links.push(y); const mesh = new THREE.InstancedMesh(new THREE.TorusGeometry(0.16, 0.05, 6, 12).scale(0.75, 1.5, 1), new THREE.MeshLambertMaterial({ color: '#7d868c' }), links.length), q = new THREE.Object3D(); links.forEach((y, i) => { q.position.set(x, y, z); q.rotation.y = i % 2 ? Math.PI / 2 : 0; q.updateMatrix(); mesh.setMatrixAt(i, q.matrix); }); mesh.castShadow = true; mesh.frustumCulled = false; scene.add(mesh);
    const foot = piece([[x - 0.5, 0, z - 0.5, x + 0.5, 0.4, z + 0.5, GUNMETAL], [x - 0.3, 0.4, z - 0.3, x + 0.3, 0.62, z + 0.3, '#c23a2a']]); foot.visible = mesh.visible = false; const box = solid(x - 0.5, 0, z - 0.5, x + 0.5, 2.6, z + 0.5, { chain: true, target: 'chain' }); box.off = true; return { x, z, mesh, foot, box };
  });
  base(0); refs.fallen = solid(-13.6, 0, -40.5, 13.6, 1.9, -39.3, {}); refs.fallen.off = true; // where the beam comes to rest
  return refs;
}
