// The prologue: a block of flats earlier on the same night as Mission 1. Three storeys of homes along one corridor, back stairs from the ground floor to the first,
// front stairs from there to the top. It is played twice: whole, and then on fire. What happens in it is in prologue.js.
import * as THREE from 'three';
export const id = 'flats';
export const F = [0, 5, 10], FRONT = -5, BACK = -43, X = 11, HALL = 1.8, H = 3.4; // the floors, the outer walls, half the corridor's width, and the ceilings
export const silenced = false, cast = 'gunman'; // what everyone who is spawned here looks like
export const rain = [[-15, 15, -4.7, 16, 0]];
export const shut = [];
export const rooms = [{ id: 'flats', z0: 3, z1: -44, x: X, enemies: [] }];
export const cp = [{ room: 0, x: 0, z: 0.4, y: 0 }];
export const world = { layers: F, over: -0.05, ground: () => 0 };
export const outside = p => p.z > FRONT + 0.1 || p.z < BACK - 1;
export const START = { x: 0, z: 0.4 }, TRUCK = { x: -6.6, z: 5.4 };
// Where the three people are, and where they wait
export const HOMES = [{ x: 6.4, y: 0, z: -21.6, door: -23.75 }, { x: -7.2, y: 5, z: -10.4, door: -13.65 }, { x: -7.4, y: 10, z: -21.8, door: -24.25 }];
export const HOLE = { x0: 5, x1: 10, z0: -33, z1: -41 }; // where the charge takes the top floor out

const NIGHT = '#16242f', DOWN = [3, 24, 5];
export function env(_, m, p) {
  if (m.view) return { dir: DOWN, near: 14, ...m.view };
  if (outside(p)) return m.power ? { fog: NIGHT, near: 14, far: 90, sky: '#9db9cf', gnd: '#33424e', hemi: 1.9, sun: 1.3, sunC: '#a9c6df', dir: DOWN } : { fog: '#2a2320', near: 12, far: 80, sky: '#d0a58a', gnd: '#4a3a34', hemi: 1.9, sun: 1.2, sunC: '#ffb27a', dir: DOWN };
  if (m.power) return { fog: NIGHT, near: 14, far: 90, sky: '#f5e4c8', gnd: '#7d7364', hemi: 1.75, sun: 1.1, sunC: '#ffe2ba', dir: DOWN };
  return { fog: '#2b1810', near: 7, far: 34, sky: '#ffb487', gnd: '#5a3324', hemi: 1.5, sun: 0.5, sunC: '#ff9a55', dir: DOWN };
}
export const glows = [];
export const lit = m => m.power ? glows : m.lamps.filter(l => l.on).map(l => ({ x: l.x, z: l.z, w: 0.3, d: 0.3, c: l.c || '#ff7a30', n: l.n, p: l.p || 5, key: l }));
export const mood = m => m.power ? { amb: 0.3, gain: 1, dim: 1 } : { amb: 0.2, gain: 1.35 + 0.16 * Math.sin(m.clock * 9) + 0.1 * Math.sin(m.clock * 23.7), dim: 0 };
export const sunFrom = () => null;

const CREAM = '#cbbf9f', GREEN = '#4f6b5c', PAPER = ['#b9a98c', '#a8b0a0', '#b59a8e', '#9fa9b5'], WOOD = '#6b4a34', DARK = '#3a2a22', BRICK = '#6a4238', SOOT = '#1d1816', PLASTER = '#8d8478';
export const WHOLE = ['door0', 'door2', 'wall1', 'ceil1', 'floor2']; // the parts that are there before the fire
export function build(k) {
  const { scene, push, S, solid, deco, glow, floor, wx, wz, sign, base, section, stairs, pk, piece, ceil } = k, refs = { sets: {} };
  let Y = 0; const at = n => { Y = F[n]; base(Y); section('f' + n); };
  const plate = (x0, z0, x1, z1, y, c, under) => { push('slab', x0, y - 0.4, z0, x1, y, z1, c, true); push('nocast', x0, y - 0.42, z0, x1, y - 0.4, z1, under, true); solid(x0, y - 0.4 - Y, z0, x1, y - Y, z1, { walk: true, slab: true, ceil: true }); };
  const lamp = (x, z, w = 0.35, c = '#ffe0a8', p) => { glows.push({ x, z, w, d: w, c, n: Math.round(Y / 5), ...(p ? { p } : {}) }); deco(x - w - 0.05, H - 0.09, z - w - 0.05, x + w + 0.05, H, z + w + 0.05, '#8d8571'); push('glowPower', x - w, Y + H - 0.12, z - w, x + w, Y + H - 0.09, z + w, c, true); };
  const boards = g => { g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 2; for (const y of [32, 64, 96]) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); } for (const [x, y] of [[40, 0], [100, 32], [20, 64], [76, 96]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); } };
  const checks = g => { g.fillStyle = 'rgba(30,24,20,.42)'; for (const [x, y] of [[0, 0], [64, 64]]) g.fillRect(x, y, 64, 64); };

  // ================ walls with doors. The corridor side is painted green up to the elbow ================
  const hallWall = (z0, z1, s, gaps, c) => { // z0 is the back end. s: which side of the corridor
    wz(z0, z1, s * HALL, 5, c, gaps, 2.3); const f = s * (HALL - 0.15), g = f - s * 0.02; let a = z0; for (const [p, q] of [...gaps, [z1, z1]]) { if (p > a) { deco(Math.min(f, g), 0, a, Math.max(f, g), 1.25, p, GREEN); deco(Math.min(f, g - s * 0.015), 1.25, a, Math.max(f, g - s * 0.015), 1.31, p, '#31463b'); } if (q > p) for (const e of [p, q]) deco(s * HALL - 0.19, 0, e - 0.06, s * HALL + 0.19, 2.36, e + 0.06, DARK); a = q; }
  };
  const leaf = (z, s, c = WOOD, open = true) => { const x = s * (HALL + 0.15); if (open) S(Math.min(x, x + s * 1.2), 0, z - 0.04, Math.max(x, x + s * 1.2), 2.25, z + 0.04, c); }; // a door that stands open into the flat
  const window_ = (x, z, s, w = 0.8, broken = false) => { // in an outer wall along z
    const f = (d0, d1, y0, y1, a, b, c, g) => (g ? glow : deco)(Math.min(x - s * d0, x - s * d1), y0, a, Math.max(x - s * d0, x - s * d1), y1, b, c); f(0.14, 0.17, 0.95, 2.5, z - w, z + w, '#27414f', true); for (const a of [-w - 0.08, -0.04, w]) f(0.15, 0.22, 0.87, 2.58, z + a, z + a + 0.08, '#d8d0bd'); f(0.15, 0.26, 0.82, 0.92, z - w - 0.12, z + w + 0.12, '#d8d0bd'); f(0.15, 0.22, 2.5, 2.58, z - w - 0.08, z + w + 0.08, '#d8d0bd');
    for (const a of [-w - 0.42, w + 0.06]) f(0.17, 0.24, 0.5, 2.72, z + a, z + a + 0.36, broken ? '#4a3f3a' : ['#8a4a3c', '#5b6f58', '#8a7748'][Math.abs(Math.round(z)) % 3]);
  };
  // ---- furniture ----
  const sofa = (x, z, w, d, c, back) => { S(x - w, 0, z - d, x + w, 0.46, z + d, c); if (back === 'l') deco(x - w, 0.46, z - d, x - w + 0.24, 0.95, z + d, c); if (back === 'r') deco(x + w - 0.24, 0.46, z - d, x + w, 0.95, z + d, c); if (back === 'f') deco(x - w, 0.46, z + d - 0.24, x + w, 0.95, z + d, c); if (back === 'b') deco(x - w, 0.46, z - d, x + w, 0.95, z - d + 0.24, c); };
  const table = (x, z, w = 0.75, d = 0.5, c = WOOD, h = 0.76) => { S(x - w, h - 0.07, z - d, x + w, h, z + d, c); solid(x - w, 0, z - d, x + w, h, z + d); for (const a of [-1, 1]) for (const b of [-1, 1]) deco(x + a * (w - 0.07) - 0.04, 0, z + b * (d - 0.07) - 0.04, x + a * (w - 0.07) + 0.04, h - 0.07, z + b * (d - 0.07) + 0.04, c); };
  const chair = (x, z, s = 1, c = '#8a6242') => { S(x - 0.22, 0.4, z - 0.22, x + 0.22, 0.46, z + 0.22, c); for (const a of [-0.19, 0.19]) for (const b of [-0.19, 0.19]) deco(x + a - 0.025, 0, z + b - 0.025, x + a + 0.025, 0.4, z + b + 0.025, c); deco(x - 0.22, 0.46, z + s * 0.19 - 0.025, x + 0.22, 0.95, z + s * 0.19 + 0.025, c); };
  const bed = (x, z, w, c, s = 1) => { S(x - w, 0, z - 1.05, x + w, 0.5, z + 1.05, DARK); deco(x - w + 0.03, 0.42, z - 1.02, x + w - 0.03, 0.6, z + 1.02, '#d9d3c4'); deco(x - w, 0.44, z - (s > 0 ? 1.04 : 0.45), x + w, 0.64, z + (s > 0 ? 0.45 : 1.04), c); deco(x - w * 0.6, 0.6, z + s * 0.8 - 0.18, x + w * 0.6, 0.72, z + s * 0.8 + 0.18, '#eee9dc'); deco(x - w, 0, z + s * 1.05 - 0.05, x + w, 1.05, z + s * 1.05 + 0.05, DARK); };
  const shelf = (x, z, along, h = 2, n = 0) => { const w = along ? 0.2 : 0.8, d = along ? 0.8 : 0.2; S(x - w, 0, z - d, x + w, h, z + d, DARK); for (let y = 0; y < 4; y++) for (let i = 0; i < 6; i++) { const q = (i * 31 + y * 17 + n * 7) % 7, u = -0.72 + i * 0.24, hh = 0.24 + q * 0.02; if (q === 3) continue; const c = ['#7a3b35', '#3d5a62', '#9a7c46', '#55624a', '#6a5548'][(q + y) % 5]; for (const s of [-1, 1]) if (along) deco(x + s * 0.2 - 0.012, 0.12 + y * 0.46, z + u, x + s * 0.2 + 0.012, 0.12 + y * 0.46 + hh, z + u + 0.2, c); else deco(x + u, 0.12 + y * 0.46, z + s * 0.2 - 0.012, x + u + 0.2, 0.12 + y * 0.46 + hh, z + s * 0.2 + 0.012, c); } };
  const kitchen = (x, z0, z1, s) => { const a = Math.min(x, x + s * 0.62), b = Math.max(x, x + s * 0.62); S(a, 0, z0, b, 0.9, z1, '#a9a48f'); deco(a - 0.02, 0.9, z0, b + 0.02, 0.95, z1, '#5d5348'); deco(Math.min(x, x + s * 0.36), 1.55, z0, Math.max(x, x + s * 0.36), 2.25, z1, '#a9a48f'); const m = (z0 + z1) / 2; deco(a + 0.1, 0.95, m - 0.28, b - 0.1, 0.97, m + 0.28, '#1f1f1f'); deco(a + 0.2, 0.97, m - 0.2, a + 0.42, 1.13, m + 0.02, '#8a8f92'); S(a, 0, z1, b, 1.85, z1 + 0.66, '#d5d2c6'); };
  const rug = (x0, z0, x1, z1, c, e) => { push('nocast', x0, Y + 0.013, z0, x1, Y + 0.02, z1, e, true); push('nocast', x0 + 0.14, Y + 0.02, z0 + 0.14, x1 - 0.14, Y + 0.027, z1 - 0.14, c, true); };
  const picture = (x, z, s, c) => { const q = (d, y0, y1, a, b, col) => deco(Math.min(x, x + s * d), y0, a, Math.max(x, x + s * d), y1, b, col); q(0.04, 1.35, 1.95, z - 0.27, z + 0.27, DARK); q(0.05, 1.41, 1.89, z - 0.21, z + 0.21, c); q(0.055, 1.43, 1.72, z - 0.08, z + 0.08, '#d9b89a'); };
  const shoes = (x, z, c) => { for (const a of [-0.07, 0.07]) deco(x + a - 0.04, 0, z - 0.1, x + a + 0.04, 0.07, z + 0.1, c); }, mat = (z, s) => rug(s > 0 ? HALL - 0.75 : -HALL + 0.18, z - 0.45, s > 0 ? HALL - 0.18 : -HALL + 0.75, z + 0.45, '#6a5a44', '#4a3f30');
  const toys = (x, z) => { deco(x, 0, z, x + 0.16, 0.16, z + 0.16, '#c2482f'); deco(x + 0.2, 0, z + 0.1, x + 0.36, 0.16, z + 0.26, '#3f78a8'); deco(x + 0.06, 0.16, z + 0.04, x + 0.2, 0.3, z + 0.18, '#d7a63a'); deco(x - 0.4, 0, z + 0.3, x - 0.1, 0.1, z + 0.42, '#4f8a57'); };
  const cot = (x, z) => { S(x - 0.36, 0, z - 0.62, x + 0.36, 0.42, z + 0.62, '#d9cdb4'); for (const a of [-0.34, 0.34]) for (let i = 0; i < 8; i++) deco(x + a - 0.015, 0.42, z - 0.6 + i * 0.17, x + a + 0.015, 0.92, z - 0.57 + i * 0.17, '#d9cdb4'); deco(x - 0.37, 0.9, z - 0.63, x - 0.31, 0.95, z + 0.63, '#d9cdb4'); deco(x + 0.31, 0.9, z - 0.63, x + 0.37, 0.95, z + 0.63, '#d9cdb4'); deco(x - 0.3, 0.42, z - 0.55, x + 0.3, 0.5, z + 0.3, '#8fb0c0'); };
  // Something that is there in some phases and not in others: refs.sets[name] = { g, boxes, on }
  const part = (name, boxes, sol = [], o = {}) => { const s = refs.sets[name] ||= { g: [], boxes: [], on: true }; if (boxes.length) s.g.push(piece(boxes, o.glow || 0)); for (const b of sol) s.boxes.push(solid(...b.slice(0, 6), b[6] || {})); };
  const rubble = (x0, z0, x1, z1, h, seed = 3) => { let s = seed * 7919 + 1; const R = () => (s = s * 16807 % 2147483647) / 2147483647, out = [[x0, 0, z0, x1, h * 0.8, z1, SOOT]]; for (let i = 0; i < 14; i++) { const w = 0.15 + R() * 0.4, d = 0.12 + R() * 0.35, x = x0 + w + R() * Math.max(0.01, x1 - x0 - 2 * w), z = z0 + d * 0.5 + R() * Math.max(0.01, z1 - z0 - d), y = R() * h * 0.7; out.push([x - w, y, z - d, x + w, Math.min(h, y + 0.18 + R() * 0.3), z + d, [PLASTER, '#5a4a40', SOOT, BRICK, '#6f665c'][i % 5]]); } return out; };

  // ================ the shell ================
  section('f1'); base(0); for (const r of [[-X, BACK, -5, FRONT], [-HALL, BACK, X, FRONT], [-5, BACK, -HALL, -39.9], [-5, -31, -HALL, FRONT]]) plate(...r, 5, '#5f5348', '#8f8878');
  section('f2'); for (const r of [[-X, BACK, HALL, FRONT], [HALL, -33, X, -18], [HALL, BACK, 5, -33], [10, BACK, X, -33], [5, BACK, 10, -41], [HALL, -9.1, 5, FRONT], [5, -18, X, FRONT]]) plate(...r, 10, '#5f5348', '#8f8878');
  section('roof'); plate(-X - 0.2, BACK - 0.2, X + 0.2, FRONT + 0.2, 15, '#39434b', '#7d7566'); base(0); for (const [a, b, c, d] of [[-X - 0.2, FRONT, X + 0.2, FRONT + 0.2], [-X - 0.2, BACK - 0.2, X + 0.2, BACK]]) push('cast', a, 15, b, c, 15.7, d, '#5a3a32'); for (const s of [-1, 1]) push('cast', s > 0 ? X : -X - 0.2, 15, BACK, s > 0 ? X + 0.2 : -X, 15.7, FRONT, '#5a3a32');
  for (const n of [0, 1, 2]) {
    at(n); wz(BACK, FRONT, -X, 5, PAPER[n]); wz(BACK, FRONT, X, 5, PAPER[n + 1]); wx(-X, X, BACK, 5, PAPER[(n + 2) % 4]); wx(-X, X, FRONT, 5, CREAM, n ? [] : [[-1.1, 1.1]], 2.6);
    const top = (a, b, c, d) => ceil(a, b, c, d, H, '#a79f8b'); // the ceilings leave room for the stairs
    top(-HALL, BACK, HALL, FRONT); if (n === 0) { top(HALL, BACK, X, FRONT); top(-X, BACK, -5, FRONT); top(-5, -31, -HALL, FRONT); } else if (n === 1) { top(-X, BACK, -HALL, FRONT); top(5, -33, X, FRONT); top(HALL, -33, 5, -18); top(HALL, BACK, 5, -33); top(10, BACK, X, -33); top(5, BACK, 10, -41); } else { top(-X, BACK, -HALL, FRONT); top(HALL, BACK, X, FRONT); }
    floor(-HALL + 0.15, BACK + 0.15, HALL - 0.15, FRONT - 0.15, '#8f866f', '#6d6553', 1.4, checks);
  }
  // front, seen from the street
  section('out'); base(0); for (const n of [0, 1, 2]) { const y = n * 5; if (n) deco(-X - 0.25, y - 0.25, FRONT + 0.15, X + 0.25, y + 0.05, FRONT + 0.34, '#84705c'); for (const x of n ? [-8.4, -4.6, 0, 4.6, 8.4] : [-8.4, -4.6, 4.6, 8.4]) { const on = [1, 0, 0, 1, 0, 0, 1, 0, 0, 1][(n * 5 + Math.round(x + 9)) % 10]; push(on ? 'glowPower' : 'glow', x - 0.8, y + 0.95, FRONT + 0.15, x + 0.8, y + 2.6, FRONT + 0.18, on ? '#d9a75e' : '#1c2c38', true); for (const a of [-0.88, -0.04, 0.8]) deco(x + a, y + 0.87, FRONT + 0.15, x + a + 0.08, y + 2.68, FRONT + 0.24, '#b7ab94'); deco(x - 0.95, y + 0.78, FRONT + 0.15, x + 0.95, y + 0.9, FRONT + 0.32, '#b7ab94'); deco(x - 0.95, y + 2.6, FRONT + 0.15, x + 0.95, y + 2.74, FRONT + 0.26, '#b7ab94'); } }
  for (const x of [-X, -6.5, -2.4, 2.4, 6.5, X]) deco(x - 0.3, 0, FRONT + 0.15, x + 0.3, 15, FRONT + 0.27, BRICK); deco(-X, 0, FRONT + 0.15, -1.3, 0.6, FRONT + 0.26, '#4b423b'); deco(1.3, 0, FRONT + 0.15, X, 0.6, FRONT + 0.26, '#4b423b');
  deco(-1.35, 0, FRONT + 0.15, -1.1, 2.75, FRONT + 0.32, '#b7ab94'); deco(1.1, 0, FRONT + 0.15, 1.35, 2.75, FRONT + 0.32, '#b7ab94'); deco(-1.7, 2.7, FRONT + 0.15, 1.7, 2.9, FRONT + 1.3, '#4b423b'); sign('Alma Court', 0, 3.2, FRONT + 0.2, 2.6, 0.42, '#2b2320', '#d8c79d', 0, false); push('glowPower', -0.35, 2.62, FRONT + 0.5, 0.35, 2.69, FRONT + 0.8, '#ffe0a8', true);
  S(-1.06, 0, FRONT + 0.05, -1.0, 2.5, FRONT + 1.05, '#5b2f28'); S(1.0, 0, FRONT + 0.05, 1.06, 2.5, FRONT + 1.05, '#5b2f28'); // the front doors, held open
  // the street
  push('nocast', -40, -0.06, FRONT + 0.16, 40, -0.02, 60, '#2b3338', true); push('nocast', -40, -0.02, FRONT + 0.16, 40, 0.012, 1.8, '#4b5358', true); for (let x = -36; x < 40; x += 4) push('nocast', x, -0.02, 7.9, x + 1.8, -0.01, 8.1, '#8d8f86', true); push('nocast', -40, -0.02, 14.2, 40, 0.012, 60, '#4b5358', true);
  for (const [x, z, w, d, h, c] of [[-30, 24, 9, 8, 14, '#27323a'], [-11, 25, 8, 9, 19, '#2c3238'], [7, 24, 8, 8, 12, '#2a343b'], [26, 25, 9, 9, 17, '#262f37'], [-25, -22, 10, 17, 13, '#2a3138'], [26, -22, 11, 17, 18, '#28313a']]) { push('nocast', x - w, -0.1, z - d, x + w, h, z + d, c, true); const f = z > 0 ? z - d - 0.04 : z + d + 0.04; for (let y = 1.4; y < h - 1.5; y += 3.2) for (let u = x - w + 1.2; u < x + w - 1.4; u += 2.6) push('glow', u, y, Math.min(f, f + 0.03), u + 1.2, y + 1.5, Math.max(f, f + 0.03), (Math.round(u * 7 + y * 13) % 9 + 9) % 9 < 2 ? '#a8874f' : '#18242d', true); }
  for (const x of [-13, 12]) { push('cast', x - 0.07, 0, 2.2, x + 0.07, 5.2, 2.34, '#2c353b', true); push('cast', x - 0.07, 5.1, 2.2, x + 0.07, 5.2, 3.6, '#2c353b', true); push('glow', x - 0.16, 5.02, 3.1, x + 0.16, 5.1, 3.7, '#ffd9a0', true); }
  for (const x of [-9, -7, 7, 9.4]) { deco(x - 0.9, 0.55, 2.3, x + 0.9, 0.95, 2.36, '#d8d0bd'); deco(x - 0.5, 0.56, 2.29, x - 0.1, 0.94, 2.37, '#b5402c'); deco(x + 0.3, 0.56, 2.29, x + 0.7, 0.94, 2.37, '#b5402c'); for (const a of [-0.7, 0.7]) deco(x + a - 0.04, 0, 2.2, x + a + 0.04, 0.95, 2.46, '#59626a'); }
  for (const r of [[-40, 0, 2.3, 40, 6, 2.7], [-X - 1, 0, FRONT, -X - 0.6, 6, 2.7], [X + 0.6, 0, FRONT, X + 1, 6, 2.7]]) solid(...r, { rail: true, wall: true }); // the army has closed the street

  // ================ the stairs ================
  at(0); stairs(-5, -HALL, -31.5, -1, 20, '#7a7468', true); wz(BACK, -28.5, -5, 5, PLASTER, [[-30.9, -29.2]], 2.3); at(1); wz(BACK, -31, -5, 5, PLASTER); wx(-5, -HALL, -31, 5, PLASTER);
  stairs(HALL, 5, -17.5, 1, 20, '#7a7468', true); wz(-20.5, FRONT, 5, 5, PLASTER); wx(HALL, 5, -20.5, 5, PLASTER); at(2); wz(-18.2, FRONT, 5, 5, PLASTER); wx(HALL, 5, -18.2, 5, PLASTER);
  for (const [n, x, z] of [[0, -3.4, -29.7], [1, -3.4, -41.4], [1, 3.4, -19], [2, 3.4, -7]]) { at(n); lamp(x, z, 0.25, '#e9dfb8'); } at(0); sign('Stairs', -HALL + 0.17, 2.05, -31.9, 0.9, 0.24, '#31463b', '#e9dfb8', Math.PI / 2, false); at(1); sign('Stairs up', HALL - 0.17, 2.05, -20.8, 1.1, 0.24, '#31463b', '#e9dfb8', -Math.PI / 2, false); sign('Exit below', -HALL + 0.17, 2.05, -39.4, 1.2, 0.24, '#31463b', '#e9dfb8', Math.PI / 2, false);

  // ================ ground floor ================
  at(0); hallWall(BACK, -31.4, -1, [], CREAM); hallWall(-28.5, FRONT, -1, [[-22.6, -21], [-13.6, -12]], CREAM); hallWall(BACK, FRONT, 1, [[-36, -34.4], [-24.55, -22.95], [-10.4, -8.8]], CREAM);
  wx(-X, -HALL, -17, 5, PAPER[0]); wx(-X, -HALL, -28.5, 5, PAPER[1], []); wx(HALL, X, -17, 5, PAPER[1]); wx(HALL, X, -29, 5, PAPER[2]);
  for (const z of [-9, -18, -27, -37]) lamp(0, z, 0.3); for (const [x, z] of [[-6.4, -11], [-6.4, -23], [6.4, -11.5], [6.4, -36]]) lamp(x, z, 0.32, '#ffd49a');
  for (let i = 0; i < 8; i++) deco(-HALL + 0.17, 1.35 + (i % 2) * 0.32, -7.2 - Math.floor(i / 2) * 0.42, -HALL + 0.28, 1.63 + (i % 2) * 0.32, -6.82 - Math.floor(i / 2) * 0.42, '#7d8a86'); // letter boxes
  deco(HALL - 0.34, 0, -7.6, HALL - 0.2, 0.62, -6.6, '#3b5f86'); deco(HALL - 0.5, 0.5, -7.3, HALL - 0.18, 0.56, -7.2, '#22282c'); rug(-1, -7, 1, -5.4, '#4f463a', '#39332b');
  floor(-X + 0.15, -16.85, -HALL - 0.15, FRONT - 0.15, '#7d6248', '#5a4532', 2, boards); floor(-X + 0.15, -28.35, -HALL - 0.15, -17.15, '#8c7a62', '#66573f', 1.6, checks); floor(HALL + 0.15, -16.85, X - 0.15, FRONT - 0.15, '#7a5c44', '#5a4532', 2, boards); floor(HALL + 0.15, -28.85, X - 0.15, -17.15, '#6f5741', '#4e3c2b', 2, boards); floor(HALL + 0.15, BACK + 0.15, X - 0.15, -29.15, '#8a7f6c', '#625846', 1.6, checks);
  // A0: a family at table. They left in the middle of supper
  leaf(-13.66, -1); table(-6, -9.4, 0.95, 0.55); chair(-6.4, -10.35, -1); chair(-5.6, -8.4, 1); for (const [x, z] of [[-6.45, -9.55], [-5.6, -9.2]]) { deco(x - 0.12, 0.76, z - 0.12, x + 0.12, 0.78, z + 0.12, '#e6e1d2'); deco(x - 0.05, 0.78, z - 0.05, x + 0.05, 0.82, z + 0.05, '#b8703a'); } kitchen(-X + 0.15, -9, -6.4, 1); sofa(-7.6, -15.9, 1.1, 0.45, '#6b5a72', 'b'); rug(-9.4, -15.2, -5, -12.4, '#7a4a3f', '#4c2d27'); shelf(-3.4, -5.5, false, 2, 1); toys(-5.3, -13.6); for (const z of [-11.6, -14.6]) window_(-X, z, -1); picture(-HALL - 0.16, -10, -1, '#7d95a0'); mat(-12.8, -1); shoes(-HALL + 0.4, -11.5, '#7a3b35');
  // B0: two small rooms, a washing line
  leaf(-22.66, -1); wx(-X, -7.2, -22.6, 5, PAPER[1]); bed(-9.3, -26.9, 0.75, '#5b7f86', -1); shelf(-7.4, -19, true, 2, 3); sofa(-4.4, -27.7, 1.1, 0.45, '#7a6a48', 'b'); table(-4.4, -25.4, 0.55, 0.35, WOOD, 0.42); S(-9.8, 0, -18, -8.6, 0.9, -17.3, '#d5d2c6'); window_(-X, -20, -1); window_(-X, -25.5, -1); deco(-9.6, 2.1, -21.2, -4, 2.13, -21.17, '#c9c2b0'); for (const [x, c, h] of [[-8.6, '#c9d4d8', 0.7], [-7.7, '#a35b4d', 0.5], [-6.8, '#d9cfa8', 0.6], [-6, '#5f86a6', 0.55]]) deco(x, 2.1 - h, -21.2, x + 0.62, 2.1, -21.16, c); mat(-21.8, -1);
  // the store behind the stairs
  shelf(-10.2, -36, true, 2, 5); shelf(-10.2, -39, true, 2, 2); for (const [x, z, h] of [[-6, -34, 0.9], [-6.2, -35.4, 0.6], [-7.2, -41.6, 1.1], [-9.6, -31, 0.7]]) S(x - 0.5, 0, z - 0.5, x + 0.5, h, z + 0.5, '#7d6748'); lamp(-8, -36, 0.25, '#cfd6c8'); pk('med', -8, -40.5);
  // C0
  leaf(-10.46, 1); wx(6.2, X, -11.4, 5, PAPER[1]); kitchen(X - 0.15, -9.6, -7, -1); table(6, -7.6, 0.6, 0.6, '#8a6f52'); chair(6, -8.7, -1); chair(5, -7.6, 1); bed(9, -15.2, 0.8, '#87584d', -1); cot(6.6, -15.9); shelf(3.2, -16.6, false, 2, 4); window_(X, -13.6, 1); picture(HALL + 0.16, -13, 1, '#a09068'); mat(-9.6, 1); shoes(HALL - 0.42, -11, '#3f5a78'); shoes(HALL - 0.42, -11.4, '#a35b4d'); pk('ammo', 3.4, -6);
  // D0: where the first of them hides. The door is shut in the clearing and jammed by a wardrobe in the fire
  wx(HALL + 0.15, 4.6, -26.6, 5, PAPER[2]); sofa(9.9, -22, 0.45, 1.1, '#6b7a5a', 'r'); table(7.9, -22.2, 0.45, 0.7, WOOD, 0.42); rug(5.6, -24, 9.2, -19.6, '#54606e', '#39424d'); shelf(5, -17.5, false, 2, 6); bed(8.6, -27.5, 0.85, '#7d6a8a', -1); window_(X, -19.4, 1); window_(X, -25.2, 1); mat(-23.75, 1); shoes(HALL - 0.42, -22.6, '#2f3a40'); toys(6.6, -20.4); picture(HALL + 0.16, -21, 1, '#7d95a0');
  part('door0', [[HALL - 0.05, 0, -24.55, HALL + 0.05, 2.3, -22.95, WOOD], [HALL - 0.08, 0.98, -24.42, HALL + 0.08, 1.06, -24.3, '#b59a55']], [[HALL - 0.1, 0, -24.55, HALL + 0.1, 2.3, -22.95, { wall: true }]]);
  part('jam0', [[HALL - 0.62, 0, -24.5, HALL - 0.12, 0.55, -23, '#5d3f2c'], [HALL - 0.7, 0.5, -24.7, HALL - 0.1, 0.62, -22.8, DARK], [HALL - 0.45, 0.62, -24.2, HALL - 0.1, 1.25, -23.4, '#5d3f2c'], [HALL - 0.95, 0, -23.3, HALL - 0.65, 0.18, -22.7, PLASTER]], [[HALL - 0.7, 0, -24.7, HALL - 0.1, 1.2, -22.8, { wall: true }]]);
  // E0
  leaf(-36.06, 1); sofa(6, -42.2, 1.1, 0.45, '#86604a', 'b'); shelf(10.6, -33, true, 2, 1); table(6.4, -34.2, 0.9, 0.55); chair(6, -33.1, 1); chair(6.8, -35.2, -1); bed(9.2, -41.4, 0.8, '#5f6f8a', -1); window_(X, -37.6, 1); kitchen(HALL + 0.15, -33, -30.6, 1); mat(-35.2, 1); pk('ammo', 9, -31);

  // ================ first floor ================
  at(1); hallWall(BACK, FRONT, -1, [[-42.5, -40.5], [-25, -23.4], [-14.45, -12.85]], CREAM); hallWall(BACK, FRONT, 1, [[-38.6, -37], [-26.6, -25], [-20.2, -18]], CREAM);
  wx(-X, -HALL, -17, 5, PAPER[2]); wx(-X, -5, -31, 5, PAPER[3], [[-9.2, -7.6]], 2.3); wx(5, X, -20.5, 5, PAPER[0], [[7.4, 9]], 2.3); wx(HALL, 6, -32, 5, PAPER[1]); wx(8.4, X, -32, 5, PAPER[1]); S(6, 3, -32.15, 8.4, 5, -31.85, PAPER[1], { wall: true });
  for (const z of [-8, -16, -30, -38]) lamp(0, z, 0.3); for (const [x, z] of [[-6.4, -11], [-6.4, -24], [6.6, -26], [7, -38], [8, -12]]) lamp(x, z, 0.32, '#ffd49a');
  floor(-X + 0.15, -16.85, -HALL - 0.15, FRONT - 0.15, '#80664c', '#5a4532', 2, boards); floor(-X + 0.15, -30.85, -HALL - 0.15, -17.15, '#75604a', '#54422f', 2, boards); floor(HALL + 0.15, -31.85, X - 0.15, -20.65, '#8a7a60', '#62553f', 1.6, checks); floor(HALL + 0.15, BACK + 0.15, X - 0.15, -32.15, '#7a5c44', '#5a4532', 2, boards); floor(5.15, -20.35, X - 0.15, FRONT - 0.15, '#7d6248', '#5a4532', 2, boards);
  // G1: where the second is pinned
  sofa(-9.9, -10.6, 0.45, 1.1, '#5a6a78', 'l'); shelf(-3, -5.5, false, 2, 2); shelf(-6.4, -5.5, false, 2, 6); table(-9.8, -14.8, 0.6, 0.6); chair(-8.8, -14.8, 1); rug(-8.8, -13, -4.6, -8.4, '#7a5a42', '#503a2a'); bed(-4.2, -15.2 + 0.1, 0.75, '#80906a', -1); window_(-X, -7.4, -1); window_(-X, -13.2, -1); mat(-13.65, -1); picture(-HALL - 0.16, -8.4, -1, '#8a7a9a'); shoes(-HALL + 0.4, -12.4, '#4a5a48');
  // H1
  leaf(-25.06, -1); wx(-X, -7.4, -23, 5, PAPER[3]); bed(-9.4, -18.5, 0.8, '#94724e', 1); kitchen(-X + 0.15, -27.4, -24.6, 1); table(-6.4, -27.6, 0.8, 0.55); chair(-6.4, -28.6, -1); chair(-5.3, -27.6, 1); sofa(-4.4, -17.8, 1.1, 0.45, '#7a4a48', 'f'); table(-4.4, -19.8, 0.55, 0.35, WOOD, 0.42); bed(-8.6, -41.5, 0.8, '#5b7f86', -1); shelf(-10.6, -35, true, 2, 3); window_(-X, -20.6, -1); window_(-X, -38, -1); mat(-24.2, -1); pk('med', -8.6, -36);
  // I1 and J1: one flat round the front stairs
  sofa(10, -14, 0.45, 1.1, '#606a80', 'r'); shelf(8, -5.5, false, 2, 5); bed(9.4, -9, 0.8, '#a08a5a', 1); cot(6.2, -12); toys(7.2, -15); window_(X, -11.6, 1); window_(X, -17.4, 1); kitchen(X - 0.15, -28.4, -25.6, -1); table(5.6, -23.4, 0.8, 0.55); chair(5.6, -24.4, -1); chair(4.5, -23.4, 1); shelf(3.2, -31.5, false, 2, 1); mat(-25.8, 1); shoes(HALL - 0.42, -24.6, '#8a4a3c');
  // K1: under the charge. A counter runs across it
  S(4.4, 0, -36.6, X - 0.15, 0.98, -36, '#a9a48f'); deco(4.36, 0.98, -36.64, X - 0.15, 1.03, -35.96, '#5d5348'); sofa(3.2, -42.2, 1.05, 0.45, '#6b5a72', 'b'); shelf(10.6, -40, true, 2, 4); S(HALL + 0.15, 0, -33.6, 2.6, 1.85, -32.9, '#d5d2c6'); window_(X, -34.4, 1); window_(X, -41, 1); mat(-37.8, 1);
  part('wall1', [[6, 0, -32.15, 8.4, 3, -31.85, PAPER[1]]], [[6, 0, -32.15, 8.4, 3, -31.85, { wall: true }]]); // the blast takes this out
  part('rubble1', rubble(6.02, -32.7, 8.38, -31.4, 1.3, 5), [[6.02, 0, -32.7, 8.38, 1.3, -31.4]]);
  part('kdoor', [...rubble(HALL - 0.5, -38.7, HALL + 0.6, -36.9, 2.3, 9)], [[HALL - 0.4, 0, -38.7, HALL + 0.6, 2.4, -36.9, { wall: true }]]);
  part('beam1', [[HALL - 0.35, 1.05, -26.7, HALL + 0.35, 1.45, -24.9, '#2a1f19'], [HALL - 0.2, 1.45, -26.6, HALL + 0.25, 2.3, -25, SOOT], [HALL - 0.6, 1.12, -26.2, HALL + 0.7, 1.3, -25.95, DARK]], [[HALL - 0.35, 1.05, -26.7, HALL + 0.35, 2.4, -24.9]]);
  part('fall1', [...rubble(-HALL + 0.15, -22.6, HALL - 0.15, -21.2, 2.6, 11), [-1.5, 0.4, -22.9, -1.2, 3.3, -22.5, DARK], [0.4, 0.2, -21.3, 0.75, 3.2, -20.9, DARK]], [[-HALL, 0, -22.6, HALL, 3.4, -21.2, { wall: true }]]);
  part('ceil1', [[5, H, -41, 10, H + 0.3, -33, '#a79f8b']], [[5, H, -41, 10, H + 0.3, -33, { ceil: true }]]);

  // ================ top floor ================
  at(2); hallWall(BACK, FRONT, -1, [[-37, -35.4], [-25.05, -23.45], [-13, -11.4]], CREAM); hallWall(BACK, FRONT, 1, [[-38, -36.2], [-23.6, -22], [-8.7, -6.4]], CREAM);
  wx(-X, -HALL, -17, 5, PAPER[0]); wx(-X, -HALL, -30, 5, PAPER[1]); wx(5, X, -18.2, 5, PAPER[2], [[7.4, 9]], 2.3); wx(HALL, X, -31, 5, PAPER[3]);
  for (const z of [-10, -20, -31, -40]) lamp(0, z, 0.3); for (const [x, z] of [[-6.4, -11], [-6.4, -24], [6.6, -25], [7, -36.6], [-6.4, -37]]) lamp(x, z, 0.32, '#ffd49a');
  floor(-X + 0.15, -16.85, -HALL - 0.15, FRONT - 0.15, '#7a5c44', '#5a4532', 2, boards); floor(-X + 0.15, -29.85, -HALL - 0.15, -17.15, '#7d6248', '#5a4532', 2, boards); floor(-X + 0.15, BACK + 0.15, -HALL - 0.15, -30.15, '#75604a', '#54422f', 2, boards); floor(HALL + 0.15, -30.85, X - 0.15, -18.35, '#80664c', '#5a4532', 2, boards); floor(5.15, -18, X - 0.15, FRONT - 0.15, '#8a7a60', '#62553f', 1.6, checks);
  // L2, M2 (where the third lies, behind a locked door), N2
  part('door2', [[-HALL - 0.05, 0, -25.05, -HALL + 0.05, 2.3, -23.45, '#5d4535'], [-HALL - 0.08, 0.98, -23.7, -HALL + 0.08, 1.06, -23.58, '#b59a55']], [[-HALL - 0.1, 0, -25.05, -HALL + 0.1, 2.3, -23.45, { wall: true }]]);
  leaf(-13.06, -1); sofa(-6.4, -5.7, 1.1, 0.45, '#7a6a48', 'f'); table(-6.4, -7.8, 0.55, 0.35, WOOD, 0.42); bed(-9.4, -15.4, 0.8, '#5f6f8a', -1); shelf(-5.6, -16.5, false, 2, 3); window_(-X, -8.6, -1); mat(-12.2, -1); pk('ammo', -9.4, -7);
  bed(-9.3, -20, 0.85, '#a08088', 1); shelf(-10.6, -26, true, 2, 1); table(-7.6, -18, 0.4, 0.4, WOOD, 0.6); sofa(-4.2, -29, 1.1, 0.45, '#7f8a72', 'b'); rug(-8, -24.6, -4, -21, '#8a5f66', '#593c42'); window_(-X, -23, -1); picture(-HALL - 0.16, -20, -1, '#a09068'); picture(-HALL - 0.16, -21, -1, '#7d95a0'); mat(-24.25, -1); shoes(-HALL + 0.4, -22.8, '#8a7a80');
  leaf(-37.06, -1); bed(-9.2, -41.4, 0.8, '#87584d', -1); table(-6, -33, 0.9, 0.55); chair(-6, -34, -1); chair(-6.6, -32, 1); kitchen(-X + 0.15, -35.2, -32.6, 1); shelf(-4.2, -42.6, false, 2, 6); window_(-X, -38.4, -1); pk('med', -9.6, -31.2);
  // O2 and P2
  sofa(10, -9, 0.45, 1.1, '#6b7a5a', 'r'); shelf(8, -5.5, false, 2, 2); cot(6.4, -16.6); toys(7.4, -13.6); bed(9.4, -15.6, 0.8, '#7d6a8a', -1); window_(X, -12.6, 1); leaf(-23.66, 1); table(6.8, -28.4, 0.95, 0.55); chair(6.4, -29.4, -1); chair(7.4, -27.4, 1); kitchen(X - 0.15, -24.6, -22, -1); sofa(3.4, -30.2, 1.05, 0.45, '#86604a', 'b'); window_(X, -28.4, 1); mat(-22.8, 1);
  // Q2: the last gunman and the charge. The floor in the middle goes with it
  shelf(3.2, -31.5, false, 2, 4); S(2.1, 0, -42.8, 4.4, 0.9, -42, '#7d6748'); S(10.2, 0, -36.6, 10.8, 1.1, -34.8, '#7d6748'); window_(X, -38.4, 1);
  part('floor2', [[5, -0.4, -41, 10, 0, -33, '#6b533c'], [5, -0.42, -41, 10, -0.4, -33, '#a79f8b'], [6.2, 0, -37.8, 8.4, 0.5, -36.2, '#4a4038'], [6.5, 0.5, -37.5, 7.1, 0.86, -36.6, '#6b6f4a'], [7.4, 0.5, -37.4, 8.1, 0.8, -36.5, '#6b6f4a'], [6.68, 0.86, -37.2, 6.92, 0.92, -36.96, '#ff4a30']], [[5, -0.4, -41, 10, 0, -33, { walk: true, slab: true, ceil: true }], [6.2, 0, -37.8, 8.4, 0.86, -36.2]], { glow: 1 });
  part('fall2', [...rubble(-HALL + 0.15, -30.4, HALL - 0.15, -28.8, 2.8, 13), [-0.9, 0.3, -30.7, -0.6, 3.3, -30.3, DARK]], [[-HALL, 0, -30.4, HALL, 3.4, -28.8, { wall: true }]]);
  { const e = []; for (const [x, z, w, d] of [[5.3, -37, 0.3, 4], [9.8, -37, 0.2, 4], [7.5, -33.2, 2.5, 0.2], [7.5, -40.8, 2.5, 0.2]]) e.push([x - w, -0.5, z - d, x + w, -0.02, z + d, SOOT]); part('edge2', e); }

  // ================ the beam the second one is under, and the ceiling that comes down at the end ================
  at(1); refs.beam = piece([[-1.5, -0.16, -0.17, 1.5, 0.16, 0.17, '#2a1f19'], [-1.55, -0.12, -0.2, -0.9, 0.2, 0.1, SOOT], [0.5, -0.2, -0.12, 1.3, 0.1, 0.22, '#3a2a22']]); refs.beam.position.set(HOMES[1].x + 0.35, 0.62, HOMES[1].z + 0.25); refs.beam.rotation.set(0, 0.35, 0.13);
  at(0); refs.roof = []; for (let i = 0; i < 22; i++) { const s = 0.25 + (i * 37 % 10) * 0.07, g = piece([[-s, -s * 0.35, -s * 0.8, s, s * 0.35, s * 0.8, [PLASTER, '#5a4a40', BRICK, SOOT, '#6f665c'][i % 5]]]); g.visible = false; refs.roof.push(g); }

  // ================ the army truck. It faces +x, and the bed is open at the back ================
  base(0); section('out'); const G = '#4a5340', G2 = '#3a4234', T = refs.truck = new THREE.Group(), body = piece([[2.1, 0.75, -1.1, 4.1, 1.7, 1.1, G], [2.1, 1.7, -1.05, 3.3, 2.65, 1.05, G], [3.3, 1.8, -0.95, 3.34, 2.5, 0.95, '#1a262e'], [-3.2, 0.75, -1.15, 2, 0.95, 1.15, G2], [-3.2, 0.95, -1.15, 2, 1.45, -1.07, G], [-3.2, 0.95, 1.07, 2, 1.45, 1.15, G], [1.92, 0.95, -1.15, 2, 3, 1.15, G2], [-3.2, 3, -1.18, 2, 3.06, 1.18, G2], [-3.2, 1.45, -1.18, 2, 3, -1.14, '#545c48'], [-3.2, 1.45, 1.14, 2, 3, 1.18, '#545c48'], [-3.3, 0.75, -1.15, -3.2, 1.05, 1.15, G], [-3, 1.32, -1.07, 1.8, 1.4, -0.68, '#5b4c3a'], [-3, 1.32, 0.68, 1.8, 1.4, 1.07, '#5b4c3a'], ...[-2.4, -0.7, 1].map(x => [x - 0.04, 1.45, -1.13, x + 0.04, 3, -1.08, G2]), ...[-2.4, -0.7, 1].map(x => [x - 0.04, 1.45, 1.08, x + 0.04, 3, 1.13, G2]), [4.08, 1.05, -0.95, 4.14, 1.3, -0.6, '#ffe9b8'], [4.08, 1.05, 0.6, 4.14, 1.3, 0.95, '#ffe9b8'], [-3.32, 1.1, -1.1, -3.29, 1.25, -0.9, '#e8472b'], [-3.32, 1.1, 0.9, -3.29, 1.25, 1.1, '#e8472b'], [-0.75, 2.93, -0.1, -0.35, 2.98, 0.1, '#d9c79a']], 5); T.add(body);
  const tyre = new THREE.CylinderGeometry(0.48, 0.48, 0.32, 18).rotateX(Math.PI / 2), tm = new THREE.MeshLambertMaterial({ color: '#15181a' }); refs.wheels = []; for (const x of [-2.2, -1, 3.1]) for (const z of [-0.98, 0.98]) { const w = new THREE.Mesh(tyre, tm); w.position.set(x, 0.48, z); w.castShadow = true; T.add(w); refs.wheels.push(w); } T.position.set(TRUCK.x, 0, TRUCK.z); scene.add(T);
  solid(TRUCK.x - 3.4, 0, TRUCK.z - 1.3, TRUCK.x + 4.3, 3, TRUCK.z + 1.3);

  // ================ rooms far from here, only for the closing scene ================
  refs.away = new THREE.Group(); scene.add(refs.away); const away = (x, z, boxes, n = 0) => { const g = piece(boxes, n); g.position.set(x, 0, z); refs.away.add(g); return g; };
  refs.rubble = away(0, -76, [[-6, -0.3, -4, 6, 0, 4, '#2a2422'], ...rubble(-3.4, -1.6, -0.5, 1.6, 1.2, 21), ...rubble(0.55, -1.8, 3.6, 1.4, 1.5, 22), ...rubble(-2.2, -3.2, 2.4, -1.4, 1.9, 23), [-1.7, 1.02, -0.9, 1.9, 1.22, -0.55, '#2a1f19'], [-1.2, 1.3, -0.4, 2.2, 1.46, -0.15, DARK]]);
  refs.theatre = away(0, -90, [[-5, -0.1, -5, 5, 0, 5, '#5c6d70'], [-5, 0, -5, 5, 4, -4.9, '#4c5c60'], [-0.42, 0.82, -1.05, 0.42, 0.94, 1.05, '#8fa3a6'], [-0.2, 0, -0.4, 0.2, 0.82, 0.4, '#59676b'], [-0.46, 0.7, -1.08, 0.46, 0.86, 0.3, '#6f9a9a'], [1.3, 0, -1.4, 1.9, 1.2, -0.8, '#59676b'], [-2.1, 0, -0.6, -1.5, 0.9, 0.7, '#8fa3a6'], [1.34, 1.2, -1.3, 1.86, 1.75, -1.2, '#1b2a2e'], [-0.6, 2.75, -0.45, 0.6, 2.8, 0.45, '#eaf6f4'], [1.4, 1.35, -1.19, 1.8, 1.38, -1.18, '#5fe0d3']], 2);
  refs.away.visible = false;
  refs.put = (name, on) => { const s = refs.sets[name]; s.on = on; for (const g of s.g) g.visible = on; for (const b of s.boxes) b.off = !on; }; for (const n in refs.sets) refs.put(n, WHOLE.includes(n)); // the light is worked out for the building as it stands at first
  return refs;
}
