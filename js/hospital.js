// Mission 3, Visiting Hours: the city hospital, the same night as Mission 2 ends. Ground floor: the lobby in front, four wards along the
// corridor, the back hall with the stairs up, and a storage room behind. First floor: offices in front, four more wards, the back hall with
// the stairs to the roof, and Pell's laboratory behind a locked door. The roof holds the helipad. What happens in it is in cure.js.
import * as THREE from 'three';
import { furnish } from './furnish.js';
export const id = 'hospital';
export const F = [0, 5, 10], X = 13, FRONT = -5, BACK = -66, H = 3.6, HALL = 2.5; // the floors, the outer walls, the ceilings, half the corridor's width
export const silenced = true; // the pistol has a silencer, as in the other missions
export const rain = [[-15, 15, -4.7, 16, 0]];
export const shut = ['front', 'lab', 'roof'];
export const rooms = [{ id: 'hospital', z0: 3, z1: -67, x: X, enemies: [] }];
export const cp = [{ room: 0, x: 0, z: 2, y: 0 }, { room: 0, x: 0, z: -8, y: 0 }, { room: 0, x: 0, z: -24, y: 0 }, { room: 0, x: 0, y: 5, z: -50 }, { room: 0, x: 0, y: 5, z: -60 }, { room: 0, x: 0, y: 10, z: -60 }];
export const world = { layers: F, over: -0.05, ground: () => 0 };
export const outside = p => p.z > FRONT + 0.1 || p.y > 9.5; // the street, and the roof
export const START = { x: 0, z: 2 };
export const LAB = { z: -57, door: -1.5 }; // the lab wall on the first floor, and the middle of its door
export const ROOFDOOR = { z: -56.7, x0: 9.5, x1: 12.5 }; // the roof door at the top of the second flight
export const HELIPAD = { x: 0, z: -61 }; // where the escape ends on the roof

const DOWN = [3, 24, 5], NIGHT = '#16242f';
export function env(_, m, p) {
  if (m.view) return { dir: DOWN, near: 14, ...m.view };
  if (p.y > 9.5) return { fog: NIGHT, near: 16, far: 90, sky: '#9db9cf', gnd: '#33424e', hemi: 1.9, sun: 1.2, sunC: '#a9c6df', dir: DOWN };
  if (outside(p)) return { fog: NIGHT, near: 14, far: 90, sky: '#9db9cf', gnd: '#33424e', hemi: 1.9, sun: 1.3, sunC: '#a9c6df', dir: DOWN };
  if (m.lockdown) return { fog: '#2b1416', near: 9, far: 40, sky: '#ffb0a8', gnd: '#6a2030', hemi: 1.3, sun: 0.5, sunC: '#ff9a8a', dir: DOWN };
  return { fog: '#1a2a2e', near: 10, far: 46, sky: '#e2f2f1', gnd: '#6d8285', hemi: 1.75, sun: 0.6, sunC: '#dff4f2', dir: DOWN };
}
export const glows = [];
export const lit = () => glows;
export const mood = () => ({ amb: 0.3, gain: 1, dim: 1 });
export const sunFrom = () => null;

const W1 = '#8fa5a6', W2 = '#a9bbba', W3 = '#7d9794', CLEAN = '#c3d0cd', STEEL = '#8d979f', DARK = '#23292d', GOLD = '#c8a05a', DOORC = '#5d7074', LINEC = '#3f8f86', WARN = '#c79a3a';
const planks = g => { g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 2; for (const y of [32, 64, 96]) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); } for (const [x, y] of [[40, 0], [100, 32], [20, 64], [76, 96]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); } };
const checks = g => { g.fillStyle = 'rgba(30,24,20,.42)'; for (const [x, y] of [[0, 0], [64, 64]]) g.fillRect(x, y, 64, 64); };

export function build(k) {
  const { push, S, solid, deco, glow, floor, wx, wz, sign, base, section, door, pk, rail, stairs, stairRail, ceil, cylMesh } = k, refs = {};
  let n = 0; const at = i => { n = i; base(F[i]); section('f' + i); }, f = furnish(k, H, glows, () => n);
  // a floor plate: drawn slab, and one solid that walks, ceilings and blocks the storey below. y is absolute
  const plate = (x0, z0, x1, z1, y, c, under) => { push('slab', x0, y - 0.4, z0, x1, y, z1, c, true); push('nocast', x0, y - 0.42, z0, x1, y - 0.4, z1, under, true); solid(x0, y - 0.4 - F[n], z0, x1, y - F[n], z1, { walk: true, slab: true, ceil: true }); };
  const win = (x, z, s, w = 0.9) => { // a window drawn on an outer wall that runs along z. s: which side of the building
    const q = (d0, d1, y0, y1, a, b, c, g) => (g ? glow : deco)(Math.min(x - s * d0, x - s * d1), y0, a, Math.max(x - s * d0, x - s * d1), y1, b, c);
    q(0.14, 0.17, 0.95, 2.6, z - w, z + w, '#27414f', true); for (const a of [-w - 0.08, -0.04, w]) q(0.15, 0.22, 0.87, 2.68, z + a, z + a + 0.08, '#d8d0bd'); q(0.15, 0.26, 0.82, 0.92, z - w - 0.12, z + w + 0.12, '#d8d0bd'); q(0.15, 0.22, 2.6, 2.68, z - w - 0.08, z + w + 0.08, '#d8d0bd');
  };

  // ================ the shell: plates with the two stairwells left out ================
  section('f0'); base(0); n = 0; plate(-X - 0.3, BACK - 0.3, X + 0.3, FRONT + 0.3, 0, '#5f5348', '#8f8878');
  section('f1'); plate(-X - 0.3, -46.3, X + 0.3, FRONT + 0.3, 5, '#4a3a2c', '#8b8a84'); plate(-X - 0.3, BACK - 0.3, X + 0.3, -55.4, 5, '#4a3a2c', '#8b8a84'); plate(-8.8, -55.4, X + 0.3, -46.3, 5, '#4a3a2c', '#8b8a84'); // the hole at the back left is the first flight
  section('roof'); plate(-X - 0.3, -46.3, X + 0.3, FRONT + 0.3, 10, '#39434b', '#7d7566'); plate(-X - 0.3, BACK - 0.3, X + 0.3, -56.4, 10, '#39434b', '#7d7566'); plate(-X - 0.3, -56.4, 8.8, -46.3, 10, '#39434b', '#7d7566'); // the hole at the back right is the second flight

  // ================ ground floor ================
  at(0);
  // outer walls, and the entrance
  wz(BACK, FRONT, -X, H, W1); wz(BACK, FRONT, X, H, W1); wx(-X - 0.15, X + 0.15, BACK, H, W1); wx(-X - 0.15, X + 0.15, FRONT, H, W1, [[-1.5, 1.5]], 2.5); door('front', -1.5, 1.5, FRONT, 2.5, DOORC);
  for (const z of [-9, -14, -26, -40, -52, -62]) { win(-X, z, -1); win(X, z, 1); }
  // the lobby, and the wall between it and the wards
  wx(-X - 0.15, X + 0.15, -20, H, W2, [[-1.5, 1.5]], 2.5);
  floor(-X + 0.15, -19.85, X - 0.15, FRONT - 0.15, '#a9babb', '#8ea2a4', 1.1, checks);
  ceil(-X, -20, X, FRONT, H, '#a79f8b');
  // reception, waiting, and the way in
  S(6.4, 0, -12.6, 12.4, 1.08, -8.4, '#5e3d28'); deco(6.3, 1.08, -12.7, 12.5, 1.15, -8.3, '#efe6d2'); deco(6.4, 0.12, -12.55, 6.47, 0.95, -8.45, '#7d5133'); { const q = f.on(true, 12.85, 1); q(0, 0.16, 1.5, 3.1, -12.4, -8.6, '#5e3d28'); for (let y = 0; y < 4; y++) for (let j = 0; j < 9; j++) q(0.16, 0.18, 1.58 + y * 0.34, 1.8 + y * 0.34, -12.3 + j * 0.42, -11.98 + j * 0.42, '#2f2018'); } // the board behind the desk
  deco(8.2, 1.15, -10.6, 8.8, 1.5, -10.56, DARK); deco(8.3, 1.15, -11.8, 8.7, 1.26, -11.65, GOLD); // the monitor and the phone on it
  for (const [x, z, b] of [[-9.7, -8.6, 1], [-9.7, -12.4, 1], [-9.7, -16.2, 1]]) f.sofa(x, z, 1.3, 0.5, '#3f4f5c', '#34424d', b);
  f.table(-9.7, -10.5, 0.65, 0.4, '#5e3d28', 0.42); f.table(-9.7, -14.3, 0.65, 0.4, '#5e3d28', 0.42);
  f.plant(-12.2, -6.2); f.plant(12.2, -6.2); f.plant(-3.4, -19, '#e4dfd4'); f.plant(3.4, -19, '#e4dfd4');
  f.rug(-2.6, -18.4, 2.6, -6.2, '#2f4650');
  for (const [x, z] of [[-6, -8], [6, -17], [-6, -17], [0, -12]]) f.lamp(x, z, 0.5, 0.5, '#eef8f6');
  sign('EMERGENCY', -6.2, 2.6, -19.82, 2.2, 0.34, '#7a2f2e', '#f3e9e4'); sign('RECEPTION', 9.4, 2.6, -19.82, 2, 0.32, '#31463b', '#e9dfb8');
  f.aid(true, -12.85, -1, -16.4); pk('med', -12.2, -16.4);
  // the corridor walls, with the ward doors
  wz(-46, -20, -HALL, H, W2, [[-31.6, -30], [-44.6, -43]], 2.5); wz(-46, -20, HALL, H, W2, [[-25.6, -24], [-38.6, -37]], 2.5);
  for (const [x, a, b] of [[-HALL, -31.6, -30], [-HALL, -44.6, -43], [HALL, -25.6, -24], [HALL, -38.6, -37]]) f.frame(true, x, a, b, 2.5, DOORC);
  wx(-X - 0.15, -HALL, -33, H, W2); wx(HALL, X + 0.15, -33, H, W2); // between the wards
  wx(-X - 0.15, -HALL, -46, H, W2); wx(HALL, X + 0.15, -46, H, W2); // the backs of the wards
  floor(-HALL + 0.15, -45.85, HALL - 0.15, -20.15, '#8f9a99', '#7b8685', 1.4);
  floor(-X + 0.15, -32.85, -HALL - 0.15, -20.15, '#a5b8b4', '#8ba19d', 1.2); floor(-X + 0.15, -45.85, -HALL - 0.15, -33.15, '#93a8a4', '#7c928e', 1.2);
  floor(HALL + 0.15, -32.85, X - 0.15, -20.15, '#a5b8b4', '#8ba19d', 1.2); floor(HALL + 0.15, -45.85, X - 0.15, -33.15, '#93a8a4', '#7c928e', 1.2);
  ceil(-X, -46, X, -20, H, '#a79f8b');
  // the four wards: beds, drips, monitors, curtains
  const ward = (x0, x1, z0, z1, s, tag) => {
    for (let z = z0 - 2.2; z > z1 + 1.6; z -= 3.4) for (const x of [x0 + 1.6, x1 - 1.6]) { const b = (Math.round(x * 7 + z * 3) % 3) !== 0; f.cot(x, z, s, b ? '#e2e9e7' : '#7fa3a8', b); f.drip(x + 0.75 * -s, z + 0.7); if (b) f.monitor(x - 0.9 * s, z - 0.8, 1, '#ff6a55'); }
    for (let z = z0 - 1; z > z1 + 1; z -= 3.4) { deco(x0 + 0.02, 2.5, z - 0.02, x1 - 0.02, 2.54, z + 0.02, STEEL); for (let i = 0; i < 6; i++) deco(x0 + 0.06 + i * (x1 - x0 - 0.12) / 6, 0.4, z - 0.03, x0 + 0.1 + i * (x1 - x0 - 0.12) / 6, 2.5, z + i % 2 * 0.03, i % 2 ? '#7fa3a8' : '#8fb2b6'); } // the curtains between the beds
    for (const z of [(z0 + z1) / 2]) for (const x of [(x0 + x1) / 2 - 2, (x0 + x1) / 2 + 2]) f.lamp(x, z, 0.1, 0.9, '#d4f2ec');
    sign(tag, (x0 + x1) / 2, 2.9, z0 - 0.18, 1.6, 0.3, '#31463b', '#e9dfb8');
  };
  ward(-X, -HALL, -20, -33, 1, 'WARD A'); ward(-X, -HALL, -33, -46, 1, 'WARD C'); ward(HALL, X, -20, -33, -1, 'WARD B'); ward(HALL, X, -33, -46, -1, 'WARD D');
  f.aid(true, -12.85, -1, -25.4); f.aid(true, 12.85, 1, -41.4); pk('ammo', -11.4, -30.4); pk('ammo', 11.4, -23.4); pk('bag', -6.2, -41.4);
  // the back hall, with the first flight up along the left wall
  floor(-X + 0.15, -55.85, X - 0.15, -46.15, '#8f9a99', '#7b8685', 1.4);
  ceil(-8.8, -56, X, -46, H, '#a79f8b'); // open above the flight
  stairs(-12.5, -9.5, -47, -1, 20, '#7a7468', true); stairRail(-9.5, -47, -1, 20); stairRail(-12.5, -47, -1, 20);
  sign('STAIRS', -8.65, 2.05, -47.6, 1.1, 0.26, '#31463b', '#e9dfb8', -Math.PI / 2, false);
  for (const [x, z] of [[0, -48], [5, -53], [-4, -53]]) f.lamp(x, z, 0.4, 0.4, '#eef8f6');
  f.lockers(true, 12.85, 1, -54.4, 4, '#51606a'); f.crate(6.4, -54.4, 0.6, 1.1); f.crate(7.6, -53.2, 0.55, 1);
  // the storage room behind
  wx(-X - 0.15, X + 0.15, -56, H, W2, [[-1.5, 1.5]], 2.5); f.frame(false, -56, -1.5, 1.5, 2.5, DOORC);
  floor(-X + 0.15, -65.85, X - 0.15, -56.15, '#77807f', '#656e6d', 2);
  ceil(-X, -66, X, -56, H, '#a79f8b');
  let i = 0; for (const [x, z, w] of [[-9.4, -58.4, 2.2], [-3.4, -58.4, 1.7], [4.6, -59.4, 2.3], [10.8, -58.2, 1.6], [-11.4, -63.4, 1.6], [-5.6, -64.4, 2.2], [1.6, -64.2, 1.8], [8.4, -64.6, 2.2]]) f.shelf(x, z, w, 2.35, i++);
  for (const [x, z, w, h] of [[-6.4, -57.4, 0.6, 1.1], [1.4, -57.6, 0.55, 1], [8, -57.2, 0.6, 1.2], [12.8, -61.4, 0.7, 1.3], [-1.8, -60.4, 0.55, 1.05]]) f.crate(x, z, w, h);
  for (const [x, z] of [[-8, -57], [7, -61.6], [-8.6, -62.6]]) f.hang(x, z, '#cfe0ff', 3, 0.3);
  f.aid(true, 12.85, 1, -64); pk('ammo', 0, -62); pk('ammo', 10.9, -60.2); pk('med', -12.2, -59.4);
  sign('STORAGE', 0, 2.9, -56.18, 1.8, 0.3, '#31463b', '#e9dfb8');

  // ================ first floor ================
  at(1);
  wz(BACK, FRONT, -X, H, W1); wz(BACK, FRONT, X, H, W1); wx(-X - 0.15, X + 0.15, BACK, H, W1); wx(-X - 0.15, X + 0.15, FRONT, H, W1);
  for (const z of [-9, -14, -26, -40, -52, -62]) { win(-X, z, -1); win(X, z, 1); }
  wx(-X - 0.15, X + 0.15, -20, H, W2, [[-1.5, 1.5]], 2.5);
  // the offices in front
  floor(-X + 0.15, -19.85, X - 0.15, FRONT - 0.15, '#8a7a60', '#62553f', 1.6, checks);
  ceil(-X, -20, X, FRONT, H, '#a79f8b');
  for (const [x, z, w] of [[-8.6, -8.6, 1.1], [-8.6, -14.6, 1.1], [8.6, -8.6, 1.1], [8.6, -14.6, 1.1]]) { f.desk(x, z, w); f.chair(x, z + 0.9, false, -1); deco(x - 0.3, 0.8, z - 0.2, x + 0.1, 1.06, z + 0.16, DARK); glow(x - 0.26, 0.84, z - 0.16, x + 0.06, 1.02, z + 0.12, '#5fe0d3'); }
  f.shelf(-12.9, -17.6, 0.8, 2, 3, '#6b757d'); f.shelf(12.9, -17.6, 0.8, 2, 5, '#6b757d'); f.plant(-12.2, -6.2); f.plant(12.2, -6.2);
  for (const [x, z] of [[-5, -8], [5, -8], [-5, -16], [5, -16], [0, -12]]) f.lamp(x, z, 0.4, 0.4, '#eef8f6');
  sign('ADMINISTRATION', 0, 2.9, -19.82, 2.6, 0.34, '#31463b', '#e9dfb8');
  f.aid(true, -12.85, -1, -11.4); pk('ammo', -11.4, -17.4);
  // the corridor and the four wards
  wz(-46, -20, -HALL, H, W2, [[-28.6, -27], [-41.6, -40]], 2.5); wz(-46, -20, HALL, H, W2, [[-23.6, -22], [-36.6, -35]], 2.5);
  for (const [x, a, b] of [[-HALL, -28.6, -27], [-HALL, -41.6, -40], [HALL, -23.6, -22], [HALL, -36.6, -35]]) f.frame(true, x, a, b, 2.5, DOORC);
  wx(-X - 0.15, -HALL, -33, H, W2); wx(HALL, X + 0.15, -33, H, W2);
  wx(-X - 0.15, -HALL, -46, H, W2); wx(HALL, 9, -46, H, W2); wx(9, X + 0.15, -46, H, W2);
  floor(-HALL + 0.15, -45.85, HALL - 0.15, -20.15, '#8f9a99', '#7b8685', 1.4);
  floor(-X + 0.15, -32.85, -HALL - 0.15, -20.15, '#a5b8b4', '#8ba19d', 1.2); floor(-X + 0.15, -45.85, -HALL - 0.15, -33.15, '#93a8a4', '#7c928e', 1.2);
  floor(HALL + 0.15, -32.85, X - 0.15, -20.15, '#a5b8b4', '#8ba19d', 1.2); floor(HALL + 0.15, -45.85, X - 0.15, -33.15, '#93a8a4', '#7c928e', 1.2);
  ceil(-X, -46, X, -20, H, '#a79f8b');
  ward(-X, -HALL, -20, -33, 1, 'WARD E'); ward(-X, -HALL, -33, -46, 1, 'WARD F'); ward(HALL, X, -20, -33, -1, 'WARD G'); ward(HALL, 9, -33, -46, -1, 'WARD H');
  f.aid(true, -12.85, -1, -37.4); pk('ammo', -11.4, -42.4); pk('med', 6.2, -30.4); pk('bag', 11.4, -44.4);
  // the back hall: the first flight arrives on the left, the second goes up on the right
  floor(-X + 0.15, -55.85, X - 0.15, -46.15, '#8f9a99', '#7b8685', 1.4);
  ceil(-X, -56, 8.8, -46, H, '#a79f8b'); // open above the second flight
  rail(-8.8, -55.4, -8.8, -46.3); rail(-X - 0.3, -46.3, -8.8, -46.3); rail(-X - 0.3, -55.4, -12.5, -55.4); rail(-9.5, -55.4, -8.8, -55.4); // the well of the first flight
  stairs(9.5, 12.5, -48, -1, 20, '#7a7468', true); stairRail(9.5, -48, -1, 20); stairRail(12.5, -48, -1, 20); // the second flight, open to the hall like the first
  sign('ROOF', 12.85, 2.05, -49.6, 0.9, 0.26, '#31463b', '#e9dfb8', -Math.PI / 2, false);
  for (const [x, z] of [[0, -48], [-5, -53], [4, -53]]) f.lamp(x, z, 0.4, 0.4, '#eef8f6');
  f.lockers(false, -56.85, -1, 2.4, 4, '#51606a'); f.crate(-6.4, -54.4, 0.6, 1.1);
  // the laboratory, behind the locked door
  wx(-X - 0.15, X + 0.15, LAB.z, H, W3, [[-1.5, 1.5]], 2.5); door('lab', -1.5, 1.5, LAB.z, 2.5, DOORC); f.frame(false, LAB.z, -1.5, 1.5, 2.5, W3);
  floor(-X + 0.15, -65.85, X - 0.15, LAB.z - 0.15, '#6e7776', '#5d6665', 2.4);
  ceil(-X, -66, X, LAB.z, H, '#a79f8b');
  for (const s of [-1, 1]) f.dado(true, s * (X - 0.15), s, -65.85, LAB.z - 0.15, '#b9c9c5', LINEC);
  f.dado(false, LAB.z - 0.15, 1, -X + 0.15, -1.65, '#b9c9c5', LINEC); f.dado(false, LAB.z - 0.15, 1, 1.65, X - 0.15, '#b9c9c5', LINEC);
  sign('LABORATORY', 0, 2.9, LAB.z - 0.18, 2.4, 0.34, '#2f5f73', '#e8f4f8');
  // benches along the walls, tanks at the back, and Pell's desk
  for (const s of [-1, 1]) { S(s > 0 ? 6.2 : -12.85, 0, -65.4, s > 0 ? 12.85 : -6.2, 0.92, -58.2, '#a9a48f'); deco(s > 0 ? 6.14 : -12.91, 0.92, -65.46, s > 0 ? 12.91 : -6.14, 0.97, -58.14, '#5d5348'); for (let z = -64.6; z < -58.6; z += 1.5) { deco(s * 9.5 - 0.16, 0.97, z - 0.2, s * 9.5 + 0.16, 1.24, z + 0.2, '#dfe7e8'); glow(s * 9.5 - 0.1, 1.02, z - 0.14, s * 9.5 + 0.1, 1.2, z + 0.14, '#5fe0d3'); } }
  for (const [x, z] of [[-10.6, -64.4], [-7.4, -64.4], [7.4, -64.4], [10.6, -64.4]]) f.tank(x, z);
  for (const [a, b, z] of [[-4.6, -1.4, -60.2], [1.4, 4.6, -60.2]]) f.rack(a, b, z);
  f.desk(0, -63.4, 1.2); f.chair(0, -62.5, false, 1); deco(-0.3, 0.8, -63.6, 0.1, 1.12, -63.54, DARK); glow(-0.26, 0.84, -63.56, 0.06, 1.08, -63.52, '#5fe0d3'); // his monitor
  S(-2.6, 0, -65.7, 2.6, 2.1, -65.1, '#5e3d28'); for (let y = 0; y < 3; y++) for (let j = 0; j < 9; j++) if ((j * 5 + y) % 6) deco(-2.45 + j * 0.31, 0.15 + y * 0.65, -65.1, -2.2 + j * 0.31, 0.6 + y * 0.65 - (j % 3) * 0.05, -65.07, ['#7a4b3c', '#3f5a58', '#9a8a6a', '#4b5563'][(j + y) % 4]); // the bookcase
  for (const [x, z] of [[-3.4, -59], [3.4, -59], [0, -62]]) f.lamp(x, z, 0.9, 0.1, '#bfe9e1', 0.8);
  f.monitor(-4.6, -58.6, 1); f.monitor(4.6, -58.6, 1); f.shelf(-12.9, -59.4, 0.8, 2, 2, '#4f5f5e'); f.shelf(12.9, -59.4, 0.8, 2, 4, '#4f5f5e');
  pk('med', -11.4, -63.4); pk('ammo', 11.4, -63.4); pk('bag', 0, -59.4);

  // ================ the roof ================
  at(2);
  floor(-X + 0.15, -65.85, X - 0.15, FRONT - 0.15, '#4a5257', '#3c4449', 2.4);
  for (const [a, b, c, d] of [[-X - 0.3, BACK - 0.3, X + 0.3, BACK], [-X - 0.3, FRONT, X + 0.3, FRONT + 0.3], [-X - 0.3, BACK, -X, FRONT], [X, BACK, X + 0.3, FRONT]]) S(a, 0, b, c, 1, d, '#5a6468', { wall: true }); // the parapet
  rail(8.8, -56.4, 8.8, -46.3); rail(8.8, -46.3, X + 0.3, -46.3); // the well of the second flight
  wx(8.8, X + 0.3, ROOFDOOR.z, H, W2, [[ROOFDOOR.x0, ROOFDOOR.x1]], 2.5); door('roof', ROOFDOOR.x0, ROOFDOOR.x1, ROOFDOOR.z, 2.5, DOORC); // the roof door, at the top of the second flight
  // the helipad
  push('nocast', HELIPAD.x - 4.6, 10.012, HELIPAD.z - 4.6, HELIPAD.x + 4.6, 10.02, HELIPAD.z + 4.6, '#2b3338', true);
  for (const [a, b, c, d] of [[-4.6, -4.6, 4.6, -4.2], [-4.6, 4.2, 4.6, 4.6], [-4.6, -4.2, -4.2, 4.2], [4.2, -4.2, 4.6, 4.2]]) push('nocast', HELIPAD.x + a, 10.02, HELIPAD.z + b, HELIPAD.x + c, 10.028, HELIPAD.z + d, '#c8a05a', true);
  push('nocast', HELIPAD.x - 0.5, 10.02, HELIPAD.z - 2.4, HELIPAD.x - 0.1, 10.028, HELIPAD.z + 2.4, '#d8c79d', true); push('nocast', HELIPAD.x + 0.1, 10.02, HELIPAD.z - 2.4, HELIPAD.x + 0.5, 10.028, HELIPAD.z + 2.4, '#d8c79d', true); push('nocast', HELIPAD.x - 0.5, 10.02, HELIPAD.z - 0.3, HELIPAD.x + 0.5, 10.028, HELIPAD.z + 0.3, '#d8c79d', true); // the H
  for (const [x, z] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) { const g = cylMesh(0.09, 0.5, '#39474a', HELIPAD.x + x, 0.25, HELIPAD.z + z); glow(HELIPAD.x + x - 0.07, 0.5, HELIPAD.z + z - 0.07, HELIPAD.x + x + 0.07, 0.62, HELIPAD.z + z + 0.07, '#5fe0d3'); glows.push({ x: HELIPAD.x + x, z: HELIPAD.z + z, w: 0.2, d: 0.2, c: '#5fe0d3', n: 2, p: 1.4 }); }
  for (const [x, z, w, h] of [[-9.4, -60.4, 1.1, 1.2], [-9.4, -57.4, 0.9, 1], [9.4, -62.4, 1, 1.1], [5.4, -64.4, 0.8, 0.9]]) f.crate(x, z, w, h, '#6f7a72', '#4c554e'); // the plant
  for (const [x, z] of [[-6, -50], [2, -50], [-2, -64]]) f.hang(x, z, '#ffd9a0', 3.4, 0.16);
  sign('HELIPAD', 0, 1.6, -65.82, 2.2, 0.36, '#31463b', '#e9dfb8');

  // ================ the street ================
  section('out'); base(0); n = 0;
  push('nocast', -40, -0.06, FRONT + 0.16, 40, -0.02, 60, '#2b3338', true); push('nocast', -40, -0.02, FRONT + 0.16, 40, 0.012, 2.2, '#4b5358', true); for (let x = -36; x < 40; x += 4) push('nocast', x, -0.02, 8.9, x + 1.8, -0.01, 9.1, '#8d8f86', true); push('nocast', -40, -0.02, 15.2, 40, 0.012, 60, '#4b5358', true);
  for (const [x, z, w, d, h, c] of [[-30, 24, 9, 8, 14, '#27323a'], [-11, 25, 8, 9, 19, '#2c3238'], [7, 24, 8, 8, 12, '#2a343b'], [26, 25, 9, 9, 17, '#262f37'], [-24, -22, 10, 17, 13, '#2a3138'], [24, -22, 11, 17, 18, '#28313a']]) { push('nocast', x - w, -0.1, z - d, x + w, h, z + d, c, true); const fz = z > 0 ? z - d - 0.04 : z + d + 0.04; for (let y = 1.4; y < h - 1.5; y += 3.2) for (let u = x - w + 1.2; u < x + w - 1.4; u += 2.6) push('glow', u, y, Math.min(fz, fz + 0.03), u + 1.2, y + 1.5, Math.max(fz, fz + 0.03), (Math.round(u * 7 + y * 13) % 9 + 9) % 9 < 2 ? '#a8874f' : '#18242d', true); }
  // the hospital front, seen from the street
  for (const y of [0, 5]) { deco(-X - 0.25, y + 4.4, FRONT + 0.15, X + 0.25, y + 4.75, FRONT + 0.34, '#84705c'); for (const x of [-9.4, -4.6, 4.6, 9.4]) { push('glow', x - 0.8, y + 0.95, FRONT + 0.15, x + 0.8, y + 2.6, FRONT + 0.18, '#d9a75e', true); for (const a of [-0.88, -0.04, 0.8]) deco(x + a, y + 0.87, FRONT + 0.15, x + a + 0.08, y + 2.68, FRONT + 0.24, '#b7ab94'); } }
  deco(-X - 0.3, 9.4, FRONT + 0.15, X + 0.3, 10.4, FRONT + 0.4, '#5a3a32');
  sign('CITY HOSPITAL', 0, 3.4, FRONT + 0.2, 5.4, 0.6, '#2b2320', '#d8c79d', 0, false);
  push('glowPower', -0.5, 2.62, FRONT + 0.5, 0.5, 2.69, FRONT + 0.9, '#ffe0a8', true);
  S(-1.06, 0, FRONT + 0.05, -1.0, 2.5, FRONT + 1.05, '#5b2f28'); S(1.0, 0, FRONT + 0.05, 1.06, 2.5, FRONT + 1.05, '#5b2f28'); // the entrance doors, held open
  for (const x of [-13, 12]) { push('cast', x - 0.07, 0, 2.2, x + 0.07, 5.2, 2.34, '#2c353b', true); push('cast', x - 0.07, 5.1, 2.2, x + 0.07, 5.2, 3.6, '#2c353b', true); push('glow', x - 0.16, 5.02, 3.1, x + 0.16, 5.1, 3.7, '#ffd9a0', true); }
  for (const r of [[-40, 0, 2.3, 40, 6, 2.7], [-X - 1, 0, FRONT, -X - 0.6, 6, 2.7], [X + 0.6, 0, FRONT, X + 1, 6, 2.7], [-11, 0, 12.6, 11, 6, 13]]) solid(...r, { rail: true, wall: true }); // the street is closed off
  return refs;
}
