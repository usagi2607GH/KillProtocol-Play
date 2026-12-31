// Level 3, Monsoon: Villa Solis — a secluded modernist-colonial mansion and glass conservatory buried in a tropical jungle.
//   0 Ravine & Creek (y 0, z 2..24) + Cenote Sub-Lab (y 0, z -84..-54)
//   1 Terraced Gardens & Pool (y 5, z -32..2) + Mansion Ground Floor (y 5) + Glass Conservatory (y 5..14.6)
//   2 Mansion Upper Wing, War Room, Conservatory Catwalks & Watchtower (y 10) + Stone Viaduct (y 10..15)
//   3 Cliffside Helipad (y 15, z -104..-70.4)
// dressjungle.js fills in foliage, orchids, interiors and props. What happens in it is in monsoon.js.
import { furnish } from './furnish.js';
import { dressJungle, FOLIAGE, PUDDLES, SKYLIGHTS, UV_SWITCHES, FLOODLIGHTS } from './dressjungle.js';

export const id = 'estate';
export const F = [0, 5, 10, 15], ROOF = 20, X = 26, H = 4.6;
export const silenced = true;
export const rain = null; // dusk starts dry; storm.js activates heavy monsoon rain in Act 2
export const shut = ['consFront', 'consBack', 'consTop', 'lab', 'viaduct', 'helipad'];
export const rooms = [{ id: 'estate', z0: 25, z1: -105, x: X, enemies: [] }];
export const cp = [{ room: 0, x: 0, z: 21, y: 0, yaw: 0, stay: true }];
export const world = { layers: F, over: -0.05, ground: () => 0, grid: [-30, -106, 120, 272] };
export const site = { x0: -28, z0: -105, w: 224, d: 300, n: 4, range: [-27, 27, -104, -31.5] };
export const bounds = { x: [-25.2, 25.2], z: [-103.2, 23.2] };

export { FOLIAGE, PUDDLES, SKYLIGHTS, UV_SWITCHES, FLOODLIGHTS };
export const CONSERVATORY = { x0: -25.4, x1: -2.6, z0: -32.6, z1: -61.4, y: 5, catwalk: 10 };
export const HELIPAD = { x0: -9.5, x1: 23.5, z0: -71.5, z1: -103.5, y: 15, cx: 7, cz: -88 };
export const outside = p => p.z > -31.6 || p.y > 14.2 || (p.z < -60.2 && p.x > 3 && p.y > 9.2);

// ---- Golden Dusk (Act 1) vs Tropical Monsoon (Act 2) lighting ----
const DUSK_DIR = [16, 11, 14], STORM_DIR = [-10, 22, 8];
const ENV_DUSK = {
  jungle: { fog: '#273a31', near: 22, far: 108, sky: '#f6c384', gnd: '#38523d', hemi: 2.05, sun: 1.55, sunC: '#ffb96b', dir: DUSK_DIR },
  mansion: { fog: '#1c1816', near: 14, far: 68, sky: '#f0cfa6', gnd: '#594235', hemi: 1.7, sun: 0.75, sunC: '#ffd098', dir: DUSK_DIR },
  conservatory: { fog: '#122624', near: 10, far: 54, sky: '#9cd6cf', gnd: '#4d2b3b', hemi: 1.65, sun: 0.55, sunC: '#d6b4ff', dir: DUSK_DIR },
  cenote: { fog: '#09181b', near: 7, far: 40, sky: '#9ce6e0', gnd: '#254246', hemi: 1.55, sun: 0.35, sunC: '#a8f0ec', dir: STORM_DIR },
  helipad: { fog: '#243536', near: 24, far: 112, sky: '#f2b878', gnd: '#3b4a42', hemi: 1.95, sun: 1.4, sunC: '#ffb96b', dir: DUSK_DIR },
};
const ENV_STORM = {
  jungle: { fog: '#0b1622', near: 11, far: 62, sky: '#58789e', gnd: '#182b2e', hemi: 1.45, sun: 0.5, sunC: '#a8ccf0', dir: STORM_DIR },
  mansion: { fog: '#0d131a', near: 10, far: 54, sky: '#728aa8', gnd: '#2c2624', hemi: 1.45, sun: 0.45, sunC: '#b8d4f4', dir: STORM_DIR },
  conservatory: { fog: '#0a181e', near: 9, far: 48, sky: '#6f92a8', gnd: '#331d2a', hemi: 1.5, sun: 0.45, sunC: '#b8d8ff', dir: STORM_DIR },
  cenote: { fog: '#081519', near: 7, far: 38, sky: '#8cd6d4', gnd: '#203b40', hemi: 1.5, sun: 0.3, sunC: '#9ae6e4', dir: STORM_DIR },
  helipad: { fog: '#09131e', near: 12, far: 64, sky: '#6082ab', gnd: '#1b2630', hemi: 1.55, sun: 0.55, sunC: '#b4d4ff', dir: STORM_DIR },
};

export function placeOf(p) {
  if (p.y < 3.6 && p.z < -50) return 'cenote';
  if (p.y > 14.2) return 'helipad';
  if (p.z <= -31.8 && p.x < -1.8) return 'conservatory';
  if (p.z <= -31.8) return 'mansion';
  return 'jungle';
}

export function env(_, m, p) {
  const storm = !!m?.storm, map = storm ? ENV_STORM : ENV_DUSK;
  const base = { ...map[p ? placeOf(p) : 'jungle'], ...m?.view };
  if (storm && m?.flash > 0.02) {
    const k = m.flash;
    base.hemi += 2.2 * k;
    base.sun += 2.6 * k;
    base.sunC = '#eef6ff';
    base.sky = '#dcecff';
    base.fog = '#3c5674';
  }
  return base;
}

export const glows = [];
export const lit = () => glows;
export const mood = m => ({ amb: m.amb ?? (m.storm ? 0.36 : 0.48), gain: m.gain ?? (m.storm ? 1.5 : 1.7), dim: 1 });
export const sunFrom = () => null;

export function build(k) {
  const { push, S, solid, wx, wz, base, section, door, rail, stairs, stairRail } = k, refs = {};
  let n = 0;
  const at = i => { n = i; base(F[i]); section('f' + i); };
  const f = furnish(k, () => H, glows, () => n);
  const plate = (x0, z0, x1, z1, y, c, under = c) => {
    push('slab', x0, y - 0.4, z0, x1, y === 0 ? -0.012 : y, z1, c, true);
    push('nocast', x0, y - 0.42, z0, x1, y - 0.4, z1, under, true);
    solid(x0, y - 0.4 - F[n], z0, x1, y - F[n], z1, { walk: true, slab: true, ceil: true });
  };
  const flight = (x0, x1, z0, dir, c, both = 0) => {
    stairs(x0, x1, z0, dir, 20, c);
    for (let i = 3; i < 20; i++) {
      const a = z0 + dir * 0.42 * i, b = a + dir * 0.42;
      S(x0 + 0.02, 0, Math.min(a, b), x1 - 0.02, 0.25 * i - 0.02, Math.max(a, b), c);
    }
    if (both !== 1) stairRail(x0 + 0.05, z0, dir, 20);
    if (both !== -1) stairRail(x1 - 0.05, z0, dir, 20);
  };
  const gate = (id, a, b, z, c, h = 2.8) => door(id, a, b, z, h, c);

  const CLIFF = '#3c4a38', WALL = '#d2c7b0', WALL_IN = '#755945', IRON = '#293534', ROCK = '#3c4948', PAD = '#465056';

  // ================ 0: Ravine & Creek + Cenote Sub-Lab (y = 0) ================
  at(0);
  plate(-X, 2, X, 24, 0, '#2e3a28'); // Ravine floor
  plate(-X, -84, 0, -54, 0, '#2a3433'); // Cenote Sub-Lab floor
  // Ravine outer jungle cliffs (height 10 m to frame the canyon cleanly and keep player inside)
  wz(2, 24, -X, 10, CLIFF); wz(2, 24, X, 10, CLIFF); wx(-X, X, 24, 8, CLIFF);
  // Retaining wall at z = 2 supporting the y = 5 Terraced Gardens, with 3 stair openings
  wx(-X, X, 2, 5, '#6a6558', [[-22, -19], [-3, 3], [19, 22]], 5);
  // Three ways up from Ravine (y = 0) to Terraced Gardens (y = 5): 20 steps = 8.4 m (z = 10.4 -> 2.0)
  flight(-3, 3, 10.4, -1, '#8c8473', 0);
  flight(-22, -19, 10.4, -1, '#6f7363', 0);
  flight(19, 22, 10.4, -1, '#6f7363', 0);

  // Cenote Sub-Lab outer rock walls & entrance tunnel (z = -62..-54)
  wz(-84, -54, -X, H, ROCK); wz(-84, -54, 0, H, ROCK); wx(-X, 0, -84, H, ROCK); wx(-X, 0, -54, H, ROCK);
  wx(-X, 0, -62, H, ROCK, [[-16, -12]]);
  gate('lab', -16, -12, -62, '#3a5458', 2.7);
  // Stone stair from Cenote (y = 0) up into the Glass Conservatory (y = 5): z = -61.4 -> -53.0
  flight(-16, -13.6, -61.4, 1, '#5d6b64', 0);

  // ================ 1: Terraced Gardens, Mansion Ground, Glass Conservatory (y = 5) ================
  at(1);
  // Gardens plate (z = -32..2) + Mansion Ground plate (x = -2..26, z = -60..-32) + Rear Hall (x = -12..6, z = -64..-60)
  plate(-X, -32, X, 2, 5, '#cbc1ab', '#464d42');
  plate(-2, -60, X, -32, 5, '#5a3a26', '#28231f');
  plate(-12, -64, 6, -60, 5, '#47362b', '#222828'); // rear passage linking Mansion Dining Hall <-> Conservatory back gate
  // Conservatory plate with exact cutout for the Cenote stair [-16..-13.6, -61.4..-53.0]
  plate(-X, -53, -2, -32, 5, '#2d3f38', '#202b28');
  plate(-X, -62, -16, -53, 5, '#2d3f38', '#202b28');
  plate(-13.6, -62, -2, -53, 5, '#2d3f38', '#202b28');
  plate(-16, -62, -13.6, -61.4, 5, '#2d3f38', '#202b28');
  // Safety railings around the Cenote stairwell opening on y = 5
  rail(-16, -61.4, -16, -53); rail(-13.6, -61.4, -13.6, -53); rail(-16, -61.4, -13.6, -61.4);

  // Garden perimeter stone walls & south terrace railings
  wz(-32, 2, -X, 5, CLIFF); wz(-32, 2, X, 5, CLIFF);
  rail(-X, 2, -22, 2); rail(-19, 2, -3, 2); rail(3, 2, 19, 2); rail(22, 2, X, 2);
  // East Watchtower stair rising y = 5 -> y = 10: z = -6 -> -14.4
  flight(22.6, 24.8, -6, -1, '#6d523a', 1);

  // Mansion Ground Floor walls (x = -2..26, z = -60..-32)
  wx(-2, X, -32, H, WALL, [[6, 10], [20, 22.4]]);
  wz(-60, -32, X, H, WALL);
  wz(-62, -32, -2, H, WALL_IN); // clean divider between Mansion and Conservatory; passages are via front terrace, rear hall, and upper balcony
  wx(-2, X, -60, H, WALL, [[-2, 2]]); // rear exit into rear passage (-12..6, -64..-60)
  // Rear passage enclosure connecting Mansion (-2..2) to Conservatory back gate (-8..-4)
  wx(-12, 6, -64, H, WALL_IN); wz(-64, -60, -12, H, WALL_IN); wz(-64, -60, 6, H, WALL_IN);
  // Interior Mansion partitions: Library (x = 16..26, z = -48..-32), Pantry (x = 16..26, z = -60..-48), Dining (x = -2..16, z = -60..-46)
  wz(-60, -32, 16, H, WALL_IN, [[-55, -52.6], [-42, -39.6]]);
  wx(-2, 16, -46, H, WALL_IN, [[2, 5], [12, 14.6]]);
  wx(16, X, -48, H, WALL_IN, [[18.5, 21]]);
  // Grand Foyer staircase rising y = 5 -> y = 10: z = -35.6 -> -44.0
  flight(11.4, 14, -35.6, -1, '#6d4730', 0);

  // Glass Conservatory walls (x = -26..-2, z = -62..-32, open up to y = 14.6)
  wx(-X, -2, -32, H, IRON, [[-16, -12]]);
  gate('consFront', -16, -12, -32, '#284038', 2.8);
  wx(-X, -2, -62, H, IRON, [[-8, -4]]);
  gate('consBack', -8, -4, -62, '#284038', 2.8);
  wz(-62, -32, -X, H, IRON);
  // Interior steel stair inside Conservatory rising y = 5 -> y = 10 catwalk: z = -41 -> -49.4
  flight(-25.2, -23.0, -41, -1, '#394c4a', -1);

  // ================ 2: Mansion Upper Wing, War Room, Conservatory Catwalks, Viaduct (y = 10) ================
  at(2);
  // Mansion Upper Wing plate with exact cutout for Grand Foyer stair [11.4..14, -44..-35.6]
  plate(-2, -35.6, X, -28, 10, '#4e3322', '#382418'); // includes front balcony z = -32..-28
  plate(-2, -44, 11.4, -35.6, 10, '#4e3322', '#382418');
  plate(14, -44, X, -35.6, 10, '#4e3322', '#382418');
  plate(-2, -60, X, -44, 10, '#4e3322', '#382418');
  // Safety rails around Foyer stairwell on y = 10
  rail(11.4, -44, 11.4, -35.6); rail(14, -44, 14, -35.6); rail(11.4, -35.6, 14, -35.6);
  // Front balcony rail + pergola bridge connecting from East Watchtower (y = 10)
  plate(19, -20, X, -14.4, 10, '#5e4630', '#3d2d20'); // Watchtower platform
  plate(22.2, -28, 25.4, -20, 10, '#6a4d34', '#3d2d20'); // Pergola walkway to mansion balcony
  rail(19, -20, 22.2, -20); rail(19, -20, 19, -14.4); rail(19, -14.4, 22.6, -14.4); rail(24.8, -14.4, X, -14.4);
  rail(22.2, -28, 22.2, -20); rail(25.4, -28, 25.4, -20);
  rail(-2, -28, 22.2, -28); rail(25.4, -28, X, -28); rail(-2, -32, -2, -28); rail(X, -32, X, -28);

  // Mansion Upper Wing walls + Vance's War Room (x = 16..26, z = -60..-48)
  wx(-2, X, -32, H, WALL, [[6, 10], [18, 21]]);
  wz(-60, -32, X, H, WALL);
  wz(-60, -32, -2, H, WALL_IN);
  wx(-2, X, -60, H, WALL, [[7, 11]]); // exit onto Stone Viaduct!
  gate('viaduct', 7, 11, -60, '#2c3538', 2.8);
  wz(-60, -32, 16, H, WALL_IN, [[-55, -52.6], [-41, -38.6]]);
  wx(16, X, -48, H, WALL_IN);
  // Roof slab over Mansion Upper Wing (y = 14.6)
  section('roof');
  plate(-2.3, -60.3, X + 0.3, -31.7, 15, '#7c3c27', '#2c1e16');
  at(2);

  // Conservatory Upper Catwalks (y = 10, open center void [-22.4..-5.6, -58..-36], cutout for west stair [-25.2..-23.0, -49.4..-41])
  plate(-X, -36, -2, -28, 10, '#2f3a3b', '#1c2627'); // south catwalk + upper conservatory terrace
  plate(-X, -62, -2, -58, 10, '#2f3a3b', '#1c2627'); // north catwalk
  plate(-X, -41, -22.4, -36, 10, '#2f3a3b', '#1c2627'); // west catwalk south of stair
  plate(-X, -58, -22.4, -49.4, 10, '#2f3a3b', '#1c2627'); // west catwalk north of stair (stair lands at z = -49.4)
  plate(-5.6, -58, -2, -36, 10, '#2f3a3b', '#1c2627'); // east catwalk
  // Catwalk railings & outer conservatory upper glass walls
  rail(-22.4, -58, -22.4, -49.4); rail(-22.4, -41, -22.4, -36); rail(-X, -41, -22.4, -41);
  rail(-5.6, -58, -5.6, -36); rail(-22.4, -36, -5.6, -36); rail(-22.4, -58, -5.6, -58);
  rail(-X, -28, -2, -28); rail(-X, -32, -X, -28);
  wx(-X, -2, -32, H, IRON, [[-10, -6]]);
  gate('consTop', -10, -6, -32, '#284038', 2.8);
  wx(-X, -2, -62, H, IRON); wz(-62, -32, -X, H, IRON);
  // Conservatory Glass Roof Framing (y = 14.4) leaving skylight cutouts open for breakable panes
  section('roof');
  plate(-X - 0.2, -38, -2, -31.8, 14.7, IRON, IRON);
  plate(-X - 0.2, -62.2, -2, -56, 14.7, IRON, IRON);
  plate(-X - 0.2, -56, -21, -38, 14.7, IRON, IRON);
  plate(-7, -56, -2, -38, 14.7, IRON, IRON);
  plate(-15, -56, -13, -38, 14.7, IRON, IRON);
  plate(-21, -45, -7, -43, 14.7, IRON, IRON);
  plate(-21, -52, -7, -50, 14.7, IRON, IRON);
  at(2);

  // Stone Viaduct (y = 10 -> y = 15, x = 5..13, z = -70.4..-60)
  plate(5, -70.4, 13, -60, 10, '#5a605d', '#2b302e');
  rail(5, -70.4, 5, -60); rail(13, -70.4, 13, -60);
  flight(7, 11, -62, -1, '#686e6a', 0); // 20 steps: z = -62 -> -70.4, rises 10 -> 15!

  // ================ 3: Cliffside Helipad (y = 15, x = -10..24, z = -104..-70.4) ================
  at(3);
  plate(-10, -104, 24, -70.4, 15, PAD, '#1d2226');
  // Security wall & gate at z = -72 separating Viaduct landing from main Helipad arena
  wx(-10, 24, -72, 3.6, '#343c42', [[7, 11]]);
  gate('helipad', 7, 11, -72, '#343d42', 2.8);
  // Perimeter cliff safety rails on all sides of the Helipad
  rail(-10, -104, -10, -70.4); rail(24, -104, 24, -70.4); rail(-10, -104, 24, -104);
  rail(-10, -70.4, 7, -70.4); rail(11, -70.4, 24, -70.4);

  dressJungle(k, f, refs, { at, glows });
  return refs;
}
