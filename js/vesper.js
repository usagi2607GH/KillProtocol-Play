// Level 2, Last Call: the building. Vesper is a nightclub built on top of the old city baths, five storeys of it, and each is about twice the size of a floor of the tower.
//   0 the cistern, y 0: the drained basin, the tunnels round it and the storm drain out      1 the baths, y 5: lift, receiving hall, lab, cells and the deck round the basin
//   2 the club, y 10: street, foyer, dance hall, stage, backstage, loading bay with the lift   3 the gallery, y 15: VIP lounge, booths, gantry, the packing room   4 the top, y 20: catwalks, Saint's office and rooms
// The shell is here, with everything that decides where people can walk. dressclub.js and dressbaths.js fill it in. What happens in it is in lastcall.js.
import * as THREE from 'three';
import { furnish } from './furnish.js';
import { dressClub } from './dressclub.js';
import { dressBaths } from './dressbaths.js';
export const id = 'vesper';
export const F = [0, 5, 10, 15, 20], ROOF = 25, X = 22, H = 4.6, FRONT = -6, BACK = -86;
export const silenced = true;
export const rain = null; // a dry night
// Steel that comes down round the dance hall when Saint shuts it: id, from, to, z, storey
export const HATCHES = [['h0', -20, -18, -18, 2], ['h1', -3, 3, -18, 2], ['h2', 18, 20, -18, 2], ['h3', -19, -17, -58, 2], ['h4', -11.6, -9.8, -58, 2], ['h5', 9.8, 11.6, -58, 2], ['h6', 14, 16, -58, 2], ['h7', -16, -13, -18, 3], ['h8', -3, 3, -18, 3], ['h9', 13, 16, -18, 3], ['h10', -18, -16, -58, 3], ['h11', 16, 18, -58, 3]];
export const shut = ['front', 'office', 'lift2', 'lift1', 'bath', 'drain', ...HATCHES.map(h => h[0])];
export const rooms = [{ id: 'vesper', z0: 12, z1: -86, x: X, enemies: [] }];
export const cp = [{ room: 0, x: 25.4, z: 7.4, y: 10, yaw: 1.35, stay: true }]; // at the end of the street, behind the parked cars
export const world = { layers: F, over: -0.05, ground: () => 0, grid: [-30, -88, 120, 200] };
export const site = { x0: -23, z0: -87, w: 184, d: 328, n: 5, range: [-22.05, 22.05, -86.1, -5.98] }; // the map of lamplight, for mood.js
export const bounds = { x: [-21.4, 21.4], z: [-85.4, -6.6] };
export const outside = p => p.z > FRONT;
// ---- the two places made for a boss ----
export const HALL = { x: 12, z0: -22, z1: -58, y: 10, top: 25, stage: { x: 9, z0: -51, z1: -57.7, y: 11 }, floor: { x: 9, z0: -25, z1: -49 }, gallery: 15 }; // the void over the dance floor
export const TRUSSES = [[-5.5, -31], [5.5, -31], [-5.5, -42], [5.5, -42]]; // lighting rigs that hang over the dance floor, at y 18
export const BASIN = { x: 11, z0: -26, z1: -56, y: 0, deck: 5, top: 9.6 };
export const SUNLAMPS = [[-6.5, -31], [6.5, -31], [-6.5, -41], [6.5, -41], [-6.5, -51], [6.5, -51]]; // the old ultraviolet lamps that stood round the bathers

// ---- light by place: the street is lit as it stands, everything indoors goes by its lamps ----
const DOWN = [2.4, 24, 3.4];
const ENV = {
  street: { fog: '#141526', near: 12, far: 74, sky: '#a5b0ec', gnd: '#7a4668', hemi: 1.9, sun: 0.55, sunC: '#b7c4ff' },
  club: { fog: '#130a1c', near: 14, far: 74, sky: '#e6c9ee', gnd: '#6d4a70', hemi: 1.8, sun: 0.6, sunC: '#ffd0ea' },
  top: { fog: '#120d18', near: 12, far: 60, sky: '#ffe0c0', gnd: '#6b4e58', hemi: 1.75, sun: 0.6, sunC: '#ffd9b4' },
  baths: { fog: '#081413', near: 7, far: 44, sky: '#cfe8df', gnd: '#4f6660', hemi: 1.6, sun: 0.45, sunC: '#d9fff0' },
  cistern: { fog: '#0c0707', near: 6, far: 40, sky: '#dfc9c4', gnd: '#5f3c3a', hemi: 1.5, sun: 0.4, sunC: '#ffd9cf' },
};
export const placeOf = p => p.z > FRONT + 0.2 && p.y > 8 ? 'street' : p.y > 19.4 ? 'top' : p.y > 9.4 ? 'club' : p.y > 4.4 ? 'baths' : 'cistern';
export function env(_, m, p) { return { dir: DOWN, ...ENV[p ? placeOf(p) : 'street'], ...m?.view }; }
export const glows = [];
export const lit = () => glows;
export const mood = m => { const c = m.deep; return { amb: m.amb ?? (c ? 0.27 : 0.42), gain: m.gain ?? (c ? 1.75 : 1.7), dim: 1 }; }; // m.deep: Ivaan is under the club
export const sunFrom = () => null;

export function build(k) {
  const { push, S, solid, deco, glow, floor, wx, wz, base, section, door, rail, stairs, stairRail } = k, refs = {}; let n = 0;
  const at = i => { n = i; base(F[i]); section('f' + i); }, f = furnish(k, () => n === 4 ? 5 : H, glows, () => n);
  const plate = (x0, z0, x1, z1, y, c, under = c) => { push('slab', x0, y - 0.4, z0, x1, y === 0 ? -0.012 : y, z1, c, true); push('nocast', x0, y - 0.42, z0, x1, y - 0.4, z1, under, true); solid(x0, y - 0.4 - F[n], z0, x1, y - F[n], z1, { walk: true, slab: true, ceil: true }); };
  const flight = (x0, x1, z0, dir, c, both) => { stairs(x0, x1, z0, dir, 20, c); for (let i = 3; i < 20; i++) { const a = z0 + dir * 0.42 * i, b = a + dir * 0.42; S(x0 + 0.02, 0, Math.min(a, b), x1 - 0.02, 0.25 * i - 0.02, Math.max(a, b), c); } // closed underneath, so nobody stands or gets stuck there
    if (both !== 1) stairRail(x0 + 0.05, z0, dir, 20); if (both !== -1) stairRail(x1 - 0.05, z0, dir, 20); };
  const gate = (id, a, b, z, c, h = 2.6) => door(id, a, b, z, h, c);

  // ================ the floors, with their holes ================
  at(0); plate(-X, BACK, X, FRONT, 0, '#2b2422'); push('cast', -30, -1, -87, 30, -0.4, -6, '#100c0c', true);
  at(1); for (const r of [[-X, -26, X, FRONT], [-X, -56, -11, -26], [11, -56, X, -26], [-X, BACK, X, -56]]) plate(...r, 5, '#5d716c', '#3b3331');
  at(2); plate(-X, BACK, X, FRONT, 10, '#241c2a', '#4a5b57'); plate(-30, FRONT, 30, 12, 10, '#23242c', '#15161c');
  at(3); for (const r of [[-X, -22, X, FRONT], [-X, -58, -12, -22], [12, -58, X, -22], [-X, BACK, 17, -58], [17, BACK, 19.4, -73.4], [17, -65, 19.4, -58], [19.4, BACK, X, -58]]) plate(...r, 15, '#2c2030', '#1b1420');
  at(4); for (const r of [[-X, -22, X, FRONT], [-X, -58, -12, -22], [12, -58, X, -22], [-X, BACK, 19.5, -58], [19.5, BACK, X, -73.4], [19.5, -65, X, -58]]) plate(...r, 20, '#3a2f38', '#1b1420');
  section('roof'); plate(-X - 0.3, BACK - 0.3, X + 0.3, FRONT + 0.3, ROOF + 0.4, '#23232b', '#0f0b14');

  // ================ the outer walls ================
  const SKIN = ['#4a3a36', '#7f9a92', '#432f54', '#4a3558', '#54404e'];
  for (let i = 0; i < 5; i++) { at(i); const h = i === 4 ? 5 : H, c = SKIN[i]; wz(BACK, FRONT, -X, h, c); wz(BACK, FRONT, X, h, c); wx(-X, X, BACK, h, c, i === 0 ? [[-2, 2]] : []); wx(-X, X, FRONT, h, c, i === 2 ? [[-13.6, -12.4], [-2, 2], [16, 18]] : i === 3 ? [[-7, 7]] : []); }

  // ================ 0: the cistern ================
  at(0); const ROCK = '#4b3c38', ARCH = '#5a4a44';
  wx(-X, X, -18, H, ROCK, [[-15, -12.6], [12.6, 15]]); wx(-X, X, -62, H, ROCK, [[-2, 2]]); gate('drain', -2, 2, -62, '#5b4636');
  solid(-2.1, 0, -86.2, 2.1, 2.8, -85.85, { wall: true }); // seals the storm drain exit so nobody runs out of the map
  wz(-86, -62, -3.4, H, ROCK, [[-76, -73.6]]); wz(-86, -62, 3.4, H, ROCK, [[-71, -68.6]]); // the storm drain, with a chamber on each side
  for (const s of [-1, 1]) { for (const z of [-26, -36, -46, -56]) f.pillar(s * 11.6, z, ARCH, '#3b2f2c', 0.6); wz(-56, -26, s * 16.4, H, ROCK, s < 0 ? [[-53, -50], [-41, -38.4], [-31, -28]] : [[-53, -50], [-43.6, -41], [-31, -28]]); }
  for (const x of [-4, 4]) for (const z of [-26, -56]) f.pillar(x, z, ARCH, '#3b2f2c', 0.6);
  flight(-11, -8.6, -30, -1, '#6f7f7a', 1); flight(8.6, 11, -52, 1, '#6f7f7a', -1);

  // ================ 1: the baths ================
  at(1); const TILE = '#86a29a', TILE2 = '#6f8c85';
  plate(-11, -40.6, -8.6, -38.4, 5, '#6f7f7a'); plate(8.6, -43.6, 11, -41.4, 5, '#6f7f7a');
  wx(-X, X, -18, H, TILE, [[-16, -13.6], [-1.2, 1.2], [13.6, 16]]); wx(-X, X, -62, H, TILE, [[-19, -16.6], [-2, 2]]); gate('bath', -2, 2, -62, '#4d6b66');
  wz(-18, -6, 0, H, TILE2, [[-13, -10.6]]);
  for (const s of [-1, 1]) wz(-56, -26, s * 16.4, H, TILE, s < 0 ? [[-53.4, -51.8], [-46.4, -44.8], [-39.4, -37.8], [-31.8, -30.2]] : [[-52, -49.4], [-34, -31.4]]);
  wz(-80, -62, -8, H, TILE2, [[-78, -75.6], [-68, -65.6]]); wz(-80, -62, 8, H, TILE2, [[-75, -72.6]]); wx(-X, X, -80, H, TILE2, [[-2.4, 2.4]]); gate('lift1', -2.4, 2.4, -80, '#59676a'); wz(-86, -80, -3, H, '#4d5a5c'); wz(-86, -80, 3, H, '#4d5a5c');
  S(16.8, 0, -80, 22, H, -62, '#3d4644', { wall: true }); // the old stairs down are full of rubble
  rail(-11, -38.4, -11, -26); rail(-11, -56, -11, -40.6); rail(-8.6, -40.6, -8.6, -38.4); rail(-11, -40.6, -8.6, -40.6); rail(11, -41.4, 11, -26); rail(11, -56, 11, -43.6); rail(8.6, -43.6, 8.6, -41.4); rail(8.6, -41.4, 11, -41.4); rail(-11, -26, 11, -26); rail(-11, -56, 11, -56);

  // ================ 2: the club ================
  at(2); const PLUM = '#54396a', INKY = '#33243f';
  gate('front', -2, 2, FRONT, '#17121c', 2.7);
  wz(-18, -6, -12, H, PLUM, [[-16.4, -14.8]]); wz(-18, -6, 12, H, PLUM, [[-16.6, -14.6]]); wx(-X, X, -18, H, PLUM, [[-20, -18], [-3, 3], [18, 20]]);
  wx(-X, X, -58, H, INKY, [[-19, -17], [-11.6, -9.8], [9.8, 11.6], [14, 16]]);
  wx(-X, X, -62, H, PLUM, [[-17, -15.4], [-6.4, -4.8], [-1.2, 1.2], [6, 7.6], [13, 14.6], [17.2, 19.2]]); wz(-74, -62, -10, H, PLUM); wz(-74, -62, -1.5, H, PLUM, [[-72, -70.4]]); wz(-74, -62, 1.5, H, PLUM); wz(-74, -62, 10.4, H, PLUM); wz(-86, -62, 16.6, H, INKY, [[-80, -77.6]]);
  wx(-X, 16.6, -74, H, INKY, [[-20, -18.2], [-1.2, 1.2], [12, 14.4]]);
  wx(-3, 3, -80, H, '#39434b', [[-2.4, 2.4]]); wz(-86, -80, -3, H, '#39434b'); wz(-86, -80, 3, H, '#39434b'); gate('lift2', -2.4, 2.4, -80, '#59676a');
  S(-9, 0, -57.7, 9, 1, -51, '#17121c', { walk: true }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) S(s < 0 ? -10.68 + i * 0.42 : 9 + (3 - i) * 0.42, 0, -56.4, s < 0 ? -10.26 + i * 0.42 : 9.42 + (3 - i) * 0.42, 0.25 * (i + 1), -53.8, '#2b2233', { walk: true, step: true }); // the stage
  flight(-12, -9.6, -24, -1, '#3a2c44', 0); flight(9.6, 12, -48, 1, '#3a2c44', 0); flight(17, 19.4, -65, -1, '#3b3540', 1);
  for (const s of [-1, 1]) for (const z of [-25, -35.8, -46.6]) f.pillar(s * 13.3, z, '#251a2e', '#c8a05a', 0.42);

  // ================ 3: the gallery ================
  at(3); plate(-12, -34.6, -9.6, -32.4, 15, '#3a2c44'); plate(9.6, -39.6, 12, -37.4, 15, '#3a2c44'); plate(-12, -46.8, 12, -45.2, 15, '#23232b'); // two landings and the gantry
  wx(-X, X, -18, H, PLUM, [[-16, -13], [-3, 3], [13, 16]]);
  wx(-X, X, -58, H, INKY, [[-18, -16], [16, 18]]); wx(-X, X, -62, H, PLUM, [[-17, -15.4], [-1.2, 1.2], [13, 14.6], [17.4, 21.4]]); wz(-86, -62, -11, H, PLUM, [[-76, -74]]); wz(-86, -62, 11, H, PLUM, [[-76, -74]]); wz(-86, -62, 16.6, H, INKY, [[-80, -77.6]]);
  flight(19.7, 21.85, -73.4, 1, '#3b3540', -1); rail(19.5, -73.4, 19.5, -65); rail(17, -65, 19.4, -65);
  rail(-12, -32.4, -12, -22); rail(-12, -45.2, -12, -34.6); rail(-12, -58, -12, -46.8); rail(12, -37.4, 12, -22); rail(12, -45.2, 12, -39.6); rail(12, -58, 12, -46.8); rail(-12, -22, 12, -22); rail(-9.6, -34.6, -9.6, -32.4); rail(9.6, -39.6, 9.6, -37.4); rail(-12, -34.6, -9.6, -34.6); rail(9.6, -37.4, 12, -37.4); rail(-12, -46.8, 12, -46.8); rail(-12, -45.2, 12, -45.2);

  // ================ 4: the top ================
  at(4); const VELVET = '#6b3f52';
  wx(-12, 12, -58, 1, VELVET); f.window(false, -58, 1, -12, 12, 1, 4.4, '#c8a05a'); wx(-12, 12, -58, 5, VELVET, [[-12, 12]], 4.5); wx(-X, -12, -58, 5, INKY, [[-18, -16]]); wx(12, X, -58, 5, INKY, [[15, 17]]);
  wz(-86, -58, -12, 5, VELVET, [[-78, -76]]); wz(-72, -58, 12, 5, VELVET); wx(-12, 12, -72, 5, VELVET, [[-1, 1]]); gate('office', -1, 1, -72, '#5e3d28', 2.5); wx(-X, X, -18, 5, INKY, [[-17, -14.6], [14.6, 17]]);
  rail(-12, -58, -12, -22); rail(12, -58, 12, -22); rail(-12, -22, 12, -22); rail(19.5, -73.4, 19.5, -65); rail(19.5, -73.4, 21.85, -73.4);

  for (const [id, a, b, z, n] of HATCHES) { at(n); gate(id, a, b, z, '#39323f', 2.8); }
  dressClub(k, f, refs, { at, glows, X, H, F }); dressBaths(k, f, refs, { at, glows, X, H, F });
  return refs;
}
