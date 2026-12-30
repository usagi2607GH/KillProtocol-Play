// The people on the dance floor of Vesper: up to 64 of them in six draw calls. Five low bodies, each drawn once for everyone who has it.
// The poses are worked out here, twelve body parts a dancer, and go to the graphics card in one small picture that the bodies are bent by.
//   const crowd = makeCrowd(scene); crowd.exits = [[0, 10, -8], ...]; crowd.place([[x, y, z, yaw, mood], ...]);
//   every frame: crowd.step(dt, M.beat)      beat runs from 0 to 1 within each beat of the music
//   crowd.panic(from)      they duck, scream and run for the exits. from is where the horror is: { x, y, z }
//   crowd.list()           who is still here: { i, x, y, z, yaw, look, mood, state }. state is 'dance', 'fear', 'run', 'reel' or 'down'
//   crowd.hitBy(a, b)     the first guest on the line from a to b: { i, s, head, p }, or null. s runs from 0 at a to 1 at b
//   crowd.hurt(i, dmg, dir)   wounds one: they reel, then run bleeding, or fall. Returns 'hurt', 'dead' or null. Everyone who sees it runs
//   crowd.within(p, r)     who stands near p, nearest first
//   crowd.take(i)          takes one away and returns the same, so that a turned person can stand in the same spot
// Moods: 'dance' (or nothing: one of the four dances), 'pump', 'groove', 'up', 'roll', 'bar' (with a glass), 'watch' (facing the stage).
import * as THREE from 'three';
import { lambert } from './mood.js';
import { qual } from './qual.js';
import { findPath, makeHash } from './physics.js';
export const CROWD = {
  max: 64, blend: 5, // dancers, and how fast one pose turns into another
  spread: 13, late: 0.5, duck: [0.25, 1.1], // fear travels outward at so many metres a second. How long they duck before they run
  hp: 60, reel: 0.42, limp: 0.68, witness: 9, // health, seconds a wounded one staggers, how fast they still are after that, and how near the others see it at once
  speed: [4.1, 5.6], turn: 9, apart: 0.55, paths: 2, stuck: 6, // running, room between two people, routes looked for in one frame, seconds before one who is stuck slips away
};
const SKIN = ['#f0c8ac', '#e2b394', '#c98f6c', '#a9714f', '#7b4e36', '#5d3a29'], HAIR = ['#1b1519', '#2a1d17', '#5a3524', '#c9a566', '#d8488f', '#2fc9c2', '#e6e0ea', '#8a2be2'];
const TOP = ['#e8475f', '#f2b632', '#2fc9c2', '#7a5cff', '#f0ece4', '#26202a', '#ff5ad0', '#3d6fd9', '#9ad94a', '#e0662c'], LEG = ['#26202a', '#46587a', '#2c2f3a', '#5b4433', '#c9b698', '#4a2350', '#1f4a4a'], GLOW = ['#38f0e0', '#ff5ad0', '#ffd23a', '#7dff5a'];

// ---- bodies: rings joined into tubes, standing straight with the arms down ----
const PEL = 0, CHEST = 1, HEAD = 2, UA = 3, FA = 5, TH = 7, SH = 9, PARTS = 11, TEX = PARTS * 3; // the left part comes first, the right one after it
const HIP = [0.09, 0.93], KNEE = 0.5, ANKLE = 0.075, WAIST = 1.06, NECK = 1.47, SHOULDER = [0.178, 1.405], ELBOW = 1.125, WRIST = 0.865, L1 = 0.43, L2 = 0.425, A1 = 0.28, A2 = 0.26;
const S = { skin: 0, top: 1, leg: 2, hair: 3, dark: 4, glow: 5, white: 6, lip: 7 };
function sculpt(b) {
  const P = [], C = [], R = [], I = [];
  // rings: [x, y, z, rx, rz, shade?]. w(y, x, z) says how much of a point follows part b instead of a.
  // arc: [a0, a1] builds an open curved shell (e.g. an open jacket) instead of a closed tube.
  const tube = (rings, n, a, slot, b2 = a, w = () => 0, shade = 1, { open = false, openTop = false, arc = null, sideBone = false } = {}) => {
    const base = P.length / 3, m = rings.length, cols = arc ? n + 1 : n;
    const put = (x, y, z, k) => {
      const bb = sideBone ? (x < 0 ? b2 : b2 + 1) : b2;
      P.push(x, y, z); C.push(k, k, k); R.push(a, bb, w(y, x, z), S[slot]);
    };
    rings.forEach(([x, y, z, rx, rz, sh = shade]) => {
      for (let i = 0; i < cols; i++) {
        const t = arc ? arc[0] + (arc[1] - arc[0]) * (i / n) : (i + 0.5) / n * Math.PI * 2;
        const px = x + Math.sin(t) * rx, pz = z + Math.cos(t) * rz;
        const ao = sh * (0.93 + 0.07 * Math.cos(t * 0.5)); // gentle front-to-back form shading
        put(px, y, pz, ao);
      }
    });
    const segs = arc ? n : n;
    for (let j = 0; j + 1 < m; j++) for (let i = 0; i < segs; i++) {
      const p = base + j * cols + i, q = base + j * cols + (arc ? i + 1 : (i + 1) % n);
      I.push(p, p + cols, q, q, p + cols, q + cols);
    }
    if (!arc) {
      if (!openTop) { const c = P.length / 3, [x, y, z, , , sh = shade] = rings[0]; put(x, y, z, sh); for (let i = 0; i < n; i++) { const p = base + i, q = base + (i + 1) % n; I.push(p, q, c); } }
      if (!open) { const j = m - 1, c = P.length / 3, [x, y, z, , , sh = shade] = rings[j]; put(x, y, z, sh * 0.85); for (let i = 0; i < n; i++) { const p = base + j * n + i, q = base + j * n + (i + 1) % n; I.push(p, c, q); } }
    }
  };
  const pill = (x, y, z, rx, ry, rz, part, slot, n = 6, shade = 1) => tube([[x, y + ry, z, rx * 0.5, rz * 0.5, shade], [x, y + ry * 0.4, z, rx, rz, shade], [x, y - ry * 0.4, z, rx, rz, shade * 0.92], [x, y - ry, z, rx * 0.5, rz * 0.5, shade * 0.85]], n, part, slot);
  const { w, h, bust = 0 } = b, soft = (lo, hi) => y => { const t = Math.min(1, Math.max(0, (y - lo) / (hi - lo))); return t * t * (3 - 2 * t); }, spine = soft(0.99, 1.18);
  const inner = b.jacket ? 0.94 : 1; // slim the shirt slightly under an open jacket so it never clips
  // upper chest skin under a scoop neckline
  if (b.deep) tube([[0, NECK + 0.025, 0.004, 0.06, 0.056, 0.92], [0, 1.445, 0.002, w * 0.72 * inner, 0.072 * inner, 0.96], [0, 1.385, -0.004, w * 0.86 * inner, 0.09 * inner, 0.98], [0, 1.33, -0.008, w * 0.78 * inner, 0.086 * inner, 0.9]], 10, CHEST, 'skin');
  // torso / top
  const topY = b.deep ? 1.365 : NECK + 0.012;
  const torsoRings = b.deep
    ? [[0, topY, -bust * 0.3, w * 0.92 * inner, (0.096 + bust * 0.6) * inner, 0.98], [0, 1.29, -bust * 0.55, w * 0.91 * inner, (0.112 + bust) * inner, 1.0], [0, 1.19, 0, w * 0.79 * inner, 0.1 * inner, 0.96], [0, 1.08, 0, b.waist * inner, 0.091 * inner, 0.92], [0, b.hem ?? 0.96, 0.004, h * (b.hem ? 1.04 : 0.99) * inner, 0.112 * inner, 0.88]]
    : [[0, NECK + 0.015, 0.005, 0.064 * inner, 0.06 * inner, 0.92], [0, 1.445, 0.004, w * 0.76 * inner, 0.078 * inner, 0.98], [0, 1.395, 0, w * inner, 0.098 * inner, 1.0], [0, 1.295, -bust * 0.5, w * 0.92 * inner, (0.112 + bust) * inner, 1.0], [0, 1.195, 0, w * 0.8 * inner, 0.101 * inner, 0.96], [0, 1.08, 0, b.waist * inner, 0.092 * inner, 0.92], [0, b.hem ?? 0.96, 0.004, h * (b.hem ? 1.04 : 0.99) * inner, 0.112 * inner, 0.88]];
  tube(torsoRings, 12, PEL, 'top', CHEST, spine);
  // open-front jacket as a clean wrap-around shell outside the shirt (zero z-fighting)
  if (b.jacket) {
    const jSlot = b.skirt ? 'dark' : 'leg', jSh = b.skirt ? 1.55 : 0.88, o = 0.015;
    const jRings = [[0, 1.455, 0.008, w * 0.78 + o, 0.08 + o, jSh], [0, 1.4, 0.004, w + o, 0.1 + o, jSh], [0, 1.3, 0, w * 0.93 + o, 0.112 + bust + o, jSh], [0, 1.19, 0.002, w * 0.82 + o, 0.104 + o, jSh * 0.96], [0, 1.08, 0.004, b.waist + o + 0.006, 0.096 + o, jSh * 0.92], [0, b.skirt ? 1.01 : 0.93, 0.006, h * 1.04 + o, 0.114 + o, jSh * 0.88]];
    // outer shell from right lapel around the back to left lapel (angle 0 is +Z back, PI is -Z front)
    tube(jRings, 12, PEL, jSlot, CHEST, spine, jSh, { arc: [-Math.PI * 0.78, Math.PI * 0.78] });
    // narrow turned collar at back/sides of neck
    tube([[0, 1.495, 0.012, 0.078, 0.072, jSh], [0, 1.45, 0.008, 0.082, 0.078, jSh * 0.94]], 10, CHEST, jSlot, CHEST, () => 0, jSh, { arc: [-Math.PI * 0.72, Math.PI * 0.72] });
  }
  // pelvis / shorts / waist base
  tube([[0, 0.985, 0.004, h * 0.9, 0.1, 0.9], [0, 0.935, 0.008, h * 0.97, 0.112, 0.92], [0, 0.875, 0.006, h * 0.84, 0.098, 0.82]], 12, PEL, b.skirt ? 'dark' : 'leg');
  // skirt: locked to PEL at the waist, smoothly following left/right thigh toward the open hem without thigh poke-through
  if (b.skirt) {
    const v = b.skirt, mid = (0.95 + v) / 2;
    tube([[0, 1.04, 0.004, h * 0.98, 0.11, 0.96], [0, 0.95, -0.002, h * 1.15, 0.145, 0.98], [0, mid, -0.014, h * 1.35, 0.18, 0.95], [0, v, -0.024, h * 1.54, 0.215, 0.88]], 14, PEL, 'top', TH, y => soft(1.01, v)(y) * 0.85, 0.96, { open: true, openTop: true, sideBone: true });
  }
  // neck, head and refined face
  tube([[0, 1.585, -0.004, 0.042, 0.044, 0.86], [0, 1.52, 0.002, 0.045, 0.046, 0.9], [0, NECK - 0.012, 0.006, 0.052, 0.052, 0.92]], 8, CHEST, 'skin', HEAD, y => soft(1.48, 1.57)(y) * 0.7);
  tube([[0, 1.795, 0.01, 0.032, 0.038, 1.0], [0, 1.775, 0.008, 0.064, 0.076, 1.0], [0, 1.72, 0.002, 0.075, 0.092, 1.0], [0, 1.66, -0.006, 0.07, 0.086, 0.98], [0, 1.612, -0.018, 0.052, 0.066, 0.93], [0, 1.582, -0.032, 0.026, 0.032, 0.86]], 12, HEAD, 'skin');
  // subtle nose, ears, eyes, brows, and natural (non-glowing) lips
  tube([[0, 1.69, -0.088, 0.006, 0.006, 1.0], [0, 1.658, -0.102, 0.011, 0.011, 0.98], [0, 1.65, -0.091, 0.009, 0.009, 0.88]], 5, HEAD, 'skin');
  for (const s of [-1, 1]) {
    pill(s * 0.073, 1.678, 0.008, 0.008, 0.02, 0.013, HEAD, 'skin', 6, 0.92);
    pill(s * 0.029, 1.688, -0.085, 0.011, 0.006, 0.007, HEAD, 'dark', 6, 1);
    pill(s * 0.03, 1.706, -0.086, 0.014, 0.0032, 0.005, HEAD, 'hair', 6, 0.85);
  }
  pill(0, 1.622, -0.084, 0.015, 0.0045, 0.006, HEAD, b.lip ? 'lip' : 'skin', 6, b.lip ? 1 : 0.72);
  // hair & headgear
  const H = (rows, n = 12, sh = 1) => tube(rows.map(([y, z, x, d, k = sh]) => [0, y, z, x, d, k]), n, HEAD, 'hair');
  H([[1.825, 0.014, 0.034, 0.04, 1.0], [1.802, 0.016, 0.072, 0.084, 1.0], [1.748, 0.02, 0.086, 0.098, 0.97], [1.702, 0.044, 0.083, 0.074, 0.92], [1.645, 0.052, 0.068, 0.048, 0.85]]);
  if (b.hair === 'long') {
    // layered curved hair falling behind the shoulders, soft taper instead of a rigid plank
    tube([[0, 1.74, 0.036, 0.09, 0.076, 1.0], [0, 1.65, 0.048, 0.098, 0.068, 0.96], [0, 1.55, 0.078, 0.104, 0.056, 0.92], [0, 1.44, 0.102, 0.096, 0.042, 0.88], [0, 1.33, 0.114, 0.072, 0.026, 0.82]], 12, HEAD, 'hair', CHEST, soft(1.64, 1.38));
    for (const s of [-1, 1]) tube([[s * 0.072, 1.72, 0.01, 0.024, 0.034, 0.96], [s * 0.08, 1.62, 0.006, 0.024, 0.032, 0.9], [s * 0.074, 1.51, 0.014, 0.018, 0.024, 0.84]], 6, HEAD, 'hair', CHEST, soft(1.62, 1.48));
  }
  if (b.hair === 'bob') H([[1.76, 0.022, 0.092, 0.086, 1.0], [1.67, 0.028, 0.102, 0.084, 0.94], [1.59, 0.026, 0.092, 0.074, 0.86]]);
  if (b.hair === 'puff') H([[1.89, 0.022, 0.048, 0.048, 1.0], [1.862, 0.022, 0.1, 0.1, 1.0], [1.795, 0.026, 0.128, 0.128, 0.96], [1.72, 0.04, 0.12, 0.102, 0.9], [1.655, 0.05, 0.086, 0.068, 0.84]]);
  if (b.hair === 'cap') {
    tube([[0, 1.834, 0.01, 0.048, 0.056, 0.84], [0, 1.812, 0.008, 0.084, 0.094, 0.84], [0, 1.752, 0.004, 0.094, 0.108, 0.78]], 12, HEAD, 'top', HEAD, () => 0, 0.8);
    tube([[0, 1.76, -0.095, 0.072, 0.048, 0.9], [0, 1.751, -0.132, 0.064, 0.042, 0.85]], 10, HEAD, 'dark');
  }
  if (b.hair === 'bun') {
    tube([[0, 1.902, 0.048, 0.026, 0.026, 1.0], [0, 1.874, 0.048, 0.048, 0.048, 0.96], [0, 1.832, 0.044, 0.036, 0.036, 0.88]], 10, HEAD, 'hair');
    tube([[0, 1.838, 0.044, 0.039, 0.039, 1], [0, 1.825, 0.044, 0.039, 0.039, 1]], 10, HEAD, 'glow');
  }
  // arms, hands, legs and shoes (smoother rounded joints)
  const armSlot = b.bare ? 'skin' : b.jacket ? (b.skirt ? 'dark' : 'leg') : 'top', armSh = b.jacket && b.skirt ? 1.55 : 1;
  for (const s of [-1, 1]) {
    const o = s < 0 ? 0 : 1, x = s * SHOULDER[0], k = b.arm, q = s * HIP[0], g = b.leg;
    tube([[x - s * 0.028, SHOULDER[1] + 0.042, 0, k * 0.72, k * 0.76, armSh * 0.94], [x - s * 0.006, SHOULDER[1] + 0.012, 0, k * 1.12, k * 1.14, armSh], [x, 1.27, 0, k * 0.98, k * 1.0, armSh * 0.96], [x, ELBOW - 0.02, 0, k * 0.82, k * 0.84, armSh * 0.92]], 8, UA + o, armSlot);
    const faSlot = b.sleeve ? (b.jacket ? (b.skirt ? 'dark' : 'leg') : 'top') : 'skin', faSh = b.sleeve && b.jacket && b.skirt ? 1.55 : 1;
    tube([[x, ELBOW + 0.025, 0, k * 0.82, k * 0.84, faSh * 0.96], [x, 1.045, 0, k * 0.8, k * 0.82, faSh * 0.96], [x, WRIST + 0.008, 0, k * 0.56, k * 0.62, faSh * 0.9]], 8, FA + o, faSlot);
    tube([[x, WRIST + 0.012, 0, 0.019, 0.03, 0.94], [x, WRIST - 0.046, -0.004, 0.021, 0.04, 0.96], [x, WRIST - 0.112, -0.006, 0.013, 0.028, 0.88]], 8, FA + o, 'skin');
    if (b.band === s || b.band === 2) tube([[x, WRIST + 0.046, 0, k * 0.74, k * 0.8], [x, WRIST + 0.028, 0, k * 0.74, k * 0.8]], 8, FA + o, 'glow');
    const lSlot = b.skirt ? 'skin' : 'leg';
    tube([[q, HIP[1] + 0.035, 0.004, g * 0.98, g * 1.04, 0.92], [q, 0.8, 0.002, g, g * 1.06, 0.96], [q, 0.64, 0, g * 0.84, g * 0.9, 0.94], [q, KNEE - 0.025, 0, g * 0.7, g * 0.75, 0.9]], 10, TH + o, lSlot);
    tube([[q, KNEE + 0.03, -0.002, g * 0.7, g * 0.75, 0.94], [q, 0.38, 0.012, g * 0.71, g * 0.78, 0.96], [q, 0.12, 0.006, g * (b.flare || 0.52), g * (b.flare || 0.56), 0.88]], 10, SH + o, lSlot);
    const shoeSlot = b.white ? 'white' : 'dark';
    tube([[q, b.boot || 0.145, 0.008, 0.045, 0.05, 0.96], [q, 0.085, -0.004, 0.046, 0.066, 0.98], [q * 1.04, 0.048, -0.052, 0.049, 0.122, 0.96], [q * 1.04, 0.022, -0.054, 0.051, 0.126, 0.92]], 10, SH + o, shoeSlot);
    tube([[q * 1.04, 0.024, -0.054, 0.052, 0.128, 0.9], [q * 1.04, 0.0, -0.054, 0.053, 0.13, 0.82]], 10, SH + o, b.white ? 'dark' : 'dark');
  }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aRig', new THREE.Float32BufferAttribute(R, 4)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const BODIES = [
  { look: 'clubm', w: 0.168, h: 0.142, waist: 0.128, arm: 0.05, leg: 0.082, hair: 'short', band: 1, white: true, hem: 0.93 },
  { look: 'clubf', w: 0.142, h: 0.146, waist: 0.1, arm: 0.036, leg: 0.074, hair: 'long', bust: 0.022, skirt: 0.62, bare: true, deep: true, lip: true, band: -1, boot: 0.28 },
  { look: 'clubm', w: 0.178, h: 0.15, waist: 0.142, arm: 0.055, leg: 0.086, hair: 'cap', jacket: true, sleeve: true, white: true, hem: 0.93, flare: 0.68 },
  { look: 'clubf', w: 0.14, h: 0.146, waist: 0.102, arm: 0.036, leg: 0.076, hair: 'bun', bust: 0.02, bare: true, band: 2, lip: true, flare: 0.82, hem: 0.99 },
  { look: 'clubf', w: 0.148, h: 0.144, waist: 0.112, arm: 0.041, leg: 0.078, hair: 'puff', bust: 0.014, jacket: true, sleeve: true, deep: true, band: 1, white: true, skirt: 0.68 },
];

// ---- poses: hips, chest, head, hands and feet. Hands are measured from between the shoulders, feet from the floor under the dancer ----
const N = 25, HY = 1, TW = 3, RO = 4, CP = 5, CY = 6, CR = 7, NP = 8, NY = 9, NR = 10, LH = 11, RH = 14, LF = 17, RF = 20, LP = 23, RP = 24, sin = Math.sin, cos = Math.cos, PI = Math.PI;
const set3 = (o, i, x, y, z) => { o[i] = x; o[i + 1] = y; o[i + 2] = z; }, up01 = v => 0.5 + 0.5 * v;
function stand(o, wide = 0.12) { o.fill(0); set3(o, LH, -0.24, -0.46, -0.06); set3(o, RH, 0.24, -0.46, -0.06); set3(o, LF, -wide, 0, 0.01); set3(o, RF, wide, 0, -0.03); o[HY] = -0.02; }
const DANCE = {
  pump(o, b, e) { // knees give on the beat, one fist in the air
    stand(o, 0.15); const d = up01(cos(2 * PI * b)), q = sin(PI * b), bar = up01(sin(PI * b / 4)); o[HY] = -0.05 - 0.08 * d * e; o[0] = 0.03 * q; o[CP] = 0.1 + 0.16 * d * e; o[CY] = 0.16 * q; o[NP] = 0.24 * d; o[RO] = 0.06 * q;
    set3(o, RH, 0.2 + 0.05 * q, 0.34 + 0.2 * (1 - d) + 0.06 * bar, -0.2 - 0.05 * d); set3(o, LH, -0.24, -0.22 + 0.08 * d, -0.24); o[LP] = 0.22 * (1 - d); o[RP] = 0.22 * (1 - d); },
  groove(o, b, e) { // side to side over two beats, a step and a touch
    stand(o, 0.15); const q = sin(PI * b), d = up01(cos(2 * PI * b)), l = Math.max(0, -q), r = Math.max(0, q); o[0] = 0.085 * q * e; o[HY] = -0.05 - 0.035 * d; o[RO] = 0.13 * q; o[TW] = 0.24 * q; o[CR] = -0.1 * q; o[CY] = -0.3 * q; o[CP] = 0.08; o[NR] = 0.1 * q; o[NP] = 0.12 * d; o[NY] = 0.14 * q;
    set3(o, LH, -0.3 - 0.05 * l, -0.18 + 0.12 * q, -0.24 - 0.08 * q); set3(o, RH, 0.3 + 0.05 * r, -0.18 - 0.12 * q, -0.24 + 0.08 * q); set3(o, LF, -0.16 + 0.12 * r, 0.05 * r * d, 0.0); set3(o, RF, 0.16 - 0.12 * l, 0.05 * l * d, -0.02); o[LP] = 0.5 * r; o[RP] = 0.5 * l; },
  up(o, b, e) { // both hands over the head, on the toes
    stand(o, 0.12); const q = sin(PI * b / 2), d = Math.abs(sin(PI * b)); o[HY] = -0.07 + 0.09 * d * e; o[0] = 0.05 * q; o[CP] = -0.08; o[CR] = 0.12 * q; o[NP] = -0.2 + 0.12 * d; o[NR] = -0.12 * q; o[TW] = 0.12 * q;
    set3(o, LH, -0.15 + 0.14 * q, 0.46 + 0.05 * d, -0.06); set3(o, RH, 0.15 + 0.14 * q, 0.46 + 0.05 * d, -0.06); o[LF + 1] = o[RF + 1] = Math.max(0, d - 0.55) * 0.12 * e; o[LP] = o[RP] = 0.55 * d; },
  roll(o, b, e) { // forearms roll round each other, the hips turn under them
    stand(o, 0.16); const q = sin(PI * b), a = PI * b, d = up01(cos(2 * PI * b)), hi = 0.12 * sin(PI * b / 4); o[TW] = 0.38 * q * e; o[CY] = -0.24 * q; o[HY] = -0.09 - 0.05 * d; o[0] = 0.04 * sin(a / 2); o[CP] = 0.14; o[NP] = 0.08 * d; o[NY] = 0.25 * sin(PI * b / 4);
    set3(o, LH, -0.05, -0.08 + hi + 0.1 * sin(2 * a), -0.32 - 0.08 * cos(2 * a)); set3(o, RH, 0.05, -0.08 + hi - 0.1 * sin(2 * a), -0.32 + 0.08 * cos(2 * a)); o[LP] = 0.4 * Math.max(0, q); o[RP] = 0.4 * Math.max(0, -q); },
  bar(o, b) { // leaning, a glass in the hand, nodding along
    stand(o, 0.11); const q = sin(PI * b / 4), sip = Math.max(0, sin(PI * b / 16) - 0.86) * 7; o[0] = 0.04 + 0.02 * q; o[RO] = 0.09; o[CR] = -0.07 + 0.02 * q; o[HY] = -0.03; o[CP] = 0.05; o[NY] = 0.45 * sin(PI * b / 11); o[NP] = 0.07 * up01(cos(2 * PI * b)) - 0.18 * sip; o[LP] = 0.12;
    set3(o, RH, 0.12 - 0.06 * sip, -0.16 + 0.29 * sip, -0.3 + 0.1 * sip); set3(o, LH, -0.25, -0.36, -0.14); set3(o, LF, -0.13, 0, -0.09); },
  watch(o, b) { // facing the stage, clapping on the second and fourth
    stand(o, 0.13); const q = sin(PI * b / 2), c = Math.abs(cos(PI * b / 2)); o[0] = 0.05 * q; o[RO] = 0.07 * q; o[CR] = -0.06 * q; o[HY] = -0.03 - 0.02 * up01(cos(2 * PI * b)); o[NP] = -0.06; o[NR] = 0.08 * q; const g = 0.025 + 0.17 * c; set3(o, LH, -g, 0.1, -0.3); set3(o, RH, g, 0.1, -0.3); },
};
const DANCES = ['pump', 'groove', 'up', 'roll'];
function duck(o, t, k) { stand(o, 0.17); o[HY] = -0.3 - 0.03 * sin(t * 31 + k); o[2] = 0.05; o[CP] = 0.62; o[NP] = 0.1; o[NY] = 0.5 * sin(t * 6 + k); o[CR] = 0.05 * sin(t * 27 + k); set3(o, LH, -0.13, 0.2, -0.12); set3(o, RH, 0.13, 0.2, -0.12); o[LP] = 0.3; o[RP] = 0.5; }
function run(o, g, v, wild) { // g: steps taken, two to a stride
  stand(o, 0.07); const a = PI * g, s = sin(a), r = 0.13 * v; o[HY] = -0.07 + 0.045 * Math.abs(cos(a)); o[CP] = 0.26 + 0.12 * wild; o[TW] = 0.2 * s; o[CY] = -0.34 * s; o[NP] = -0.2; o[RO] = 0.05 * s; o[NY] = wild > 0.6 ? 0.7 * sin(a / 5) : 0;
  for (const [i, j, p] of [[LF, LP, a], [RF, RP, a + PI]]) { const f = sin(p), lift = Math.max(0, cos(p)); o[i + 2] = -f * r * 0.8 + 0.06; o[i + 1] = lift * 0.3 + Math.max(0, -f) * 0.08; o[j] = lift * 0.9 + Math.max(0, -f) * 0.5; }
  if (wild > 0.7) { set3(o, LH, -0.15, 0.22, -0.08); set3(o, RH, 0.15, 0.22, -0.08); } else if (wild > 0.4) { set3(o, LH, -0.26, 0.12 + 0.26 * s, -0.24 - 0.12 * s); set3(o, RH, 0.26, 0.12 - 0.26 * s, -0.24 + 0.12 * s); } else { set3(o, LH, -0.2, -0.2 + 0.1 * s, -0.12 - 0.26 * s); set3(o, RH, 0.2, -0.2 - 0.1 * s, -0.12 + 0.26 * s); } }

function reel(o, t, k, side) { // struck: bent round the wound, one foot thrown out to stay up
  stand(o, 0.19); const e = Math.exp(-t * 3); o[HY] = -0.12 - 0.1 * e; o[0] = 0.07 * side * e; o[2] = 0.05; o[CP] = 0.35 + 0.35 * (1 - e); o[CR] = 0.4 * side * e; o[CY] = 0.7 * side * e; o[NP] = -0.35 * e + 0.2; o[NR] = 0.3 * side; o[RO] = 0.12 * side; clutch(o, side); o[side > 0 ? RF : LF] += 0.16 * side; o[LP] = 0.3; o[RP] = 0.4; }
function clutch(o, side) { set3(o, side > 0 ? LH : RH, 0.1 * side, -0.33, -0.17); set3(o, side > 0 ? RH : LH, 0.2 * side, -0.36, -0.1); } // both hands on the wound
function limp(o, g, v, side) { // running with a hole in the side: one leg takes the weight, the other is dragged after it
  run(o, g, v, 0); const a = Math.max(0, sin(PI * g) * side); o[HY] -= 0.05 + 0.05 * a; o[CP] += 0.24; o[CR] = 0.16 * side; o[RO] += 0.1 * side * a; o[NP] = -0.1; const f = side > 0 ? RF : LF; o[f + 1] *= 0.35; o[f + 2] *= 0.7; clutch(o, side); }
function fall(o, t, k, side, back) { // the knees go, then all of it. d.lie tips the body over meanwhile
  stand(o, 0.14 + 0.08 * k); const e = Math.min(1, t / 0.55), q = sin(PI * Math.min(1, t / 0.7)); o[HY] = -0.4 * q; o[CP] = 0.5 * q * (back ? 0.4 : 1); o[NP] = back ? 0.25 * e : -0.15; o[NY] = 0.9 * side * e; o[CY] = 0.25 * side * e; o[CR] = 0.12 * side * e; o[LP] = 0.7 * e; o[RP] = 0.7 * e;
  const w = 0.3 + 0.25 * k; set3(o, LH, -w, back ? -0.1 + 0.4 * k : 0.25, back ? 0.05 : -0.1); set3(o, RH, 0.22, -0.4, back ? 0.06 : -0.12); o[LF + 1] = 0.07 * k * e; o[RF + 2] = -0.1 * e; }

// ---- the skeleton of one dancer, written into the picture as rows of 3 x 4 matrices ----
const Hm = new Float32Array(9), Cm = new Float32Array(9), Nm = new Float32Array(9), Lm = new Float32Array(9), mid = new Float32Array(3), a = new Float32Array(3), tip = new Float32Array(3), c0 = new Float32Array(3);
function turn(m, yaw, pitch, roll) { // columns: right, up, back. A positive pitch leans forward, a positive roll to the right
  const y = -yaw, cy = cos(y), sy = sin(y), cp = cos(-pitch), sp = sin(-pitch), cr = cos(-roll), sr = sin(-roll); m[0] = cy * cr + sy * sp * sr; m[1] = cp * sr; m[2] = -sy * cr + cy * sp * sr; m[3] = -cy * sr + sy * sp * cr; m[4] = cp * cr; m[5] = sy * sr + cy * sp * cr; m[6] = sy * cp; m[7] = -sp; m[8] = cy * cp; }
const at = (o, m, p, x, y, z) => { for (let i = 0; i < 3; i++) o[i] = p[i] + m[i] * x + m[3 + i] * y + m[6 + i] * z; };
function bend(p, t, l1, l2, hx, hy, hz) { // the elbow or knee between p and t. t comes back within reach
  let dx = t[0] - p[0], dy = t[1] - p[1], dz = t[2] - p[2], d = Math.hypot(dx, dy, dz) || 1e-5; dx /= d; dy /= d; dz /= d; const far = (l1 + l2) * 0.995; if (d > far) { d = far; t[0] = p[0] + dx * d; t[1] = p[1] + dy * d; t[2] = p[2] + dz * d; }
  const x = (d * d + l1 * l1 - l2 * l2) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), e = hx * dx + hy * dy + hz * dz; hx -= e * dx; hy -= e * dy; hz -= e * dz; const l = Math.hypot(hx, hy, hz) || 1; mid[0] = p[0] + dx * x + hx / l * h; mid[1] = p[1] + dy * x + hy / l * h; mid[2] = p[2] + dz * x + hz / l * h; }
function along(p, q, m) { // a limb that hangs from p to q, its right side close to that of m
  let ux = p[0] - q[0], uy = p[1] - q[1], uz = p[2] - q[2], l = Math.hypot(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l; let e = m[0] * ux + m[1] * uy + m[2] * uz, x = m[0] - ux * e, y = m[1] - uy * e, z = m[2] - uz * e; l = Math.hypot(x, y, z); if (l < 0.05) { x = m[6]; y = m[7]; z = m[8]; e = x * ux + y * uy + z * uz; x -= ux * e; y -= uy * e; z -= uz * e; l = Math.hypot(x, y, z) || 1; } x /= l; y /= l; z /= l;
  Lm[0] = x; Lm[1] = y; Lm[2] = z; Lm[3] = ux; Lm[4] = uy; Lm[5] = uz; Lm[6] = y * uz - z * uy; Lm[7] = z * ux - x * uz; Lm[8] = x * uy - y * ux; }
function write(out, row, part, m, p, rx, ry, d) { // m turns the part about its joint, which is at p now and was at (rx, ry, 0) in the standing body
  const s = d.size, c = cos(d.yaw) * s, n = sin(d.yaw) * s, i = (row * TEX + part * 3) * 4, tx = p[0] - m[0] * rx - m[3] * ry, ty = p[1] - m[1] * rx - m[4] * ry, tz = p[2] - m[2] * rx - m[5] * ry;
  const L = d.lie || 0, u = cos(L), q = sin(L), ly = ty * u - tz * q + Math.abs(q) * 0.13, lz = ty * q + tz * u; // lie: tipped over about the feet
  for (let k = 0; k < 3; k++) { const x = m[k * 3], y0 = m[k * 3 + 1], z0 = m[k * 3 + 2], y = y0 * u - z0 * q, z = y0 * q + z0 * u; out[i + k] = c * x + n * z; out[i + 4 + k] = s * y; out[i + 8 + k] = -n * x + c * z; } out[i + 3] = d.x + c * tx + n * lz; out[i + 7] = d.y + s * ly; out[i + 11] = d.z - n * tx + c * lz; }
function hang(out, row, d) {
  const o = d.pose, m = d.flip; a[0] = o[0] * m; a[1] = WAIST - 0.06 + o[HY]; a[2] = o[2]; // the hips
  turn(Hm, o[TW] * m, o[CP] * 0.25, o[RO] * m); write(out, row, PEL, Hm, a, 0, WAIST - 0.06, d); at(c0, Hm, a, 0, 0.06, 0); const px = a[0], py = a[1], pz = a[2];
  turn(Cm, (o[TW] * 0.4 + o[CY]) * m, o[CP], o[CR] * m); write(out, row, CHEST, Cm, c0, 0, WAIST, d); at(tip, Cm, c0, 0, NECK - WAIST, 0); turn(Nm, (o[TW] * 0.2 + o[CY] * 0.3 + o[NY]) * m, o[CP] * 0.35 + o[NP], (o[CR] * 0.5 + o[NR]) * m); write(out, row, HEAD, Nm, tip, 0, NECK, d);
  for (let s = 0; s < 2; s++) { const e = s ? 1 : -1, k = m > 0 ? s : 1 - s; // a mirrored dancer takes the other side's pose
    at(a, Cm, c0, e * SHOULDER[0], SHOULDER[1] - WAIST, 0); let h = k ? RH : LH; at(tip, Cm, c0, o[h] * m, SHOULDER[1] - WAIST + o[h + 1], o[h + 2]); const high = Math.max(0, Math.min(1, o[h + 1] * 3 + 0.5));
    bend(a, tip, A1, A2, e * (0.6 + 0.6 * high), -0.7 + 0.7 * high, 0.55 - 0.5 * high); along(a, mid, Cm); write(out, row, UA + s, Lm, a, e * SHOULDER[0], SHOULDER[1], d); along(mid, tip, Cm); write(out, row, FA + s, Lm, mid, e * SHOULDER[0], ELBOW, d);
    a[0] = px; a[1] = py; a[2] = pz; at(a, Hm, a, e * HIP[0], HIP[1] - WAIST + 0.06, 0); h = k ? RF : LF; const p = o[k ? RP : LP]; tip[0] = o[h] * m; tip[1] = ANKLE + o[h + 1] + 0.1 * sin(Math.min(1.2, p)); tip[2] = o[h + 2] + 0.05 * p * 0.5;
    bend(a, tip, L1, L2, e * 0.22, 0, -1); along(a, mid, Hm); write(out, row, TH + s, Lm, a, e * HIP[0], HIP[1], d); along(mid, tip, Hm); write(out, row, SH + s, Lm, mid, e * HIP[0], KNEE, d); }
}

const PULL = `attribute vec4 aRig;attribute float aRow;attribute vec3 aSkin,aTop,aLeg,aHair,aGlow;uniform sampler2D tPose;varying float vGlow;
vec4 kpP;vec3 kpN;void kpBend(vec3 p,vec3 n){ivec2 a=ivec2(int(aRig.x+.5)*3,int(aRow+.5)),b=ivec2(int(aRig.y+.5)*3,a.y);float w=aRig.z;
vec4 x=mix(texelFetch(tPose,a,0),texelFetch(tPose,b,0),w),y=mix(texelFetch(tPose,a+ivec2(1,0),0),texelFetch(tPose,b+ivec2(1,0),0),w),z=mix(texelFetch(tPose,a+ivec2(2,0),0),texelFetch(tPose,b+ivec2(2,0),0),w);
kpP=vec4(dot(x,vec4(p,1.)),dot(y,vec4(p,1.)),dot(z,vec4(p,1.)),1.);kpN=vec3(dot(x.xyz,n),dot(y.xyz,n),dot(z.xyz,n));}
`;
export function makeCrowd(scene) {
  const max = CROWD.max, data = new Float32Array(TEX * max * 4), map = new THREE.DataTexture(data, TEX, max, THREE.RGBAFormat, THREE.FloatType); map.needsUpdate = true;
  const mat = lambert({ vertexColors: true, side: THREE.DoubleSide }), light = mat.onBeforeCompile; mat.customProgramCacheKey = () => 'mood-crowd';
  mat.onBeforeCompile = (s, r) => { light(s, r); s.uniforms.tPose = { value: map };
    s.vertexShader = PULL + s.vertexShader.replace('#include <beginnormal_vertex>', 'kpBend(position,normal);vec3 objectNormal=normalize(kpN+1e-6);').replace('#include <begin_vertex>', 'vec3 transformed=kpP.xyz;')
      .replace('#include <color_vertex>', '#include <color_vertex>\n{float q=aRig.w;vGlow=step(4.5,q)*step(q,5.5);vColor.rgb*=q<.5?aSkin:q<1.5?aTop:q<2.5?aLeg:q<3.5?aHair:q<4.5?vec3(.024,.02,.028):q<5.5?aGlow:q<6.5?vec3(.8,.78,.74):vec3(.42,.12,.18);}');
    s.fragmentShader = 'varying float vGlow;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vColor.rgb*vGlow*.7;'); };
  const group = new THREE.Group(), all = [], here = [], col = new THREE.Color(), next = new Float32Array(N), kinds = BODIES.map(b => { const g = sculpt(b), mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.visible = false;
    for (const n of ['aSkin', 'aTop', 'aLeg', 'aHair', 'aGlow']) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3)); g.setAttribute('aRow', new THREE.InstancedBufferAttribute(new Float32Array(max), 1)); g.instanceCount = 0; group.add(mesh); return { ...b, g, mesh, n: 0, here: 0 }; });
  // a soft dark spot under each of them
  const spot = new THREE.InstancedMesh(new THREE.CircleGeometry(0.34, 14).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), max), M4 = new THREE.Matrix4(); spot.count = 0; spot.frustumCulled = false; spot.renderOrder = 1; group.add(spot); scene.add(group);
  const crowdHash = makeHash(1), nearDancers = []; // dancers within a metre, so fleeing separation is not O(n^2)
  let last = 0, count = 0, clock = 0, old = true;
  const rnd = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }; // the same crowd every time
  const drop = d => { if (d.state === 'gone') return; d.state = 'gone'; data.fill(0, d.i * TEX * 4, (d.i + 1) * TEX * 4); map.needsUpdate = true; M4.makeScale(0, 0, 0); spot.setMatrixAt(d.i, M4); spot.instanceMatrix.needsUpdate = true; const k = kinds[d.kind]; if (!--k.here) k.mesh.visible = false; old = true; };
  function route(d) { // the way out: near ones are likelier, and not past the thing they run from
    const E = crowd.exits, f = crowd.from; d.path = null; if (!E.length) return false; const order = E.map((e, i) => { const n = Math.hypot(e[0] - d.x, e[2] - d.z) + Math.abs(e[1] - d.y) * 3; let k = n * (0.7 + 0.6 * rnd(d.i, i + 20)); if (f) { const l = n || 1, p = Math.max(0, Math.min(l, ((f.x - d.x) * (e[0] - d.x) + (f.z - d.z) * (e[2] - d.z)) / l)), q = Math.hypot(d.x + (e[0] - d.x) / l * p - f.x, d.z + (e[2] - d.z) / l * p - f.z); if (q < 4) k += (4 - q) * 8; } return [k, e]; }).sort((x, y) => x[0] - y[0]);
    for (const [, e] of order.slice(0, 3)) { const p = findPath(d.x, d.z, e[0], e[2], undefined, d.y, e[1]); if (p && p.length) { d.path = p; d.at = 0; return true; } } return false; }
  function flee(d, dt) {
    const p = d.path; let q = p[d.at]; while (d.at < p.length - 1 && Math.hypot(q.x - d.x, q.z - d.z) < 0.6) q = p[++d.at]; const g = p[Math.min(p.length - 1, d.at + 1)], n = Math.hypot(g.x - d.x, g.z - d.z), k = Math.abs(g.y - d.y) < 0.6 && n < 1.6 ? 0.5 : 0; let dx = q.x + (g.x - q.x) * k - d.x, dz = q.z + (g.z - q.z) * k - d.z, l = Math.hypot(dx, dz);
    if (d.at >= p.length - 1 && l < 0.5) return drop(d); d.stuck += dt; if (d.at > d.was) { d.was = d.at; d.stuck = 0; } if (d.stuck > CROWD.stuck) return drop(d);
    dx /= l || 1; dz /= l || 1; let sx = 0, sz = 0; for (const e of crowdHash.near(d.x, d.y, d.z, nearDancers)) if (e !== d && e.state !== 'gone' && e.state !== 'down' && Math.abs(e.y - d.y) < 1) { const x = d.x - e.x, z = d.z - e.z, r = x * x + z * z; if (r < CROWD.apart ** 2 && r > 1e-6) { const w = (CROWD.apart / Math.sqrt(r) - 1) * 1.3; sx += x * w; sz += z * w; } }
    const o = Math.hypot(sx, sz), lim = o > 0.45 ? 0.45 / o : 1; d.v += (d.speed - d.v) * Math.min(1, dt * 5); const want = Math.atan2(-dx, -dz); let t = want - d.yaw; t = Math.atan2(sin(t), cos(t)); d.yaw += t * Math.min(1, dt * CROWD.turn);
    d.x += (dx + sx * lim) * d.v * dt; d.z += (dz + sz * lim) * d.v * dt; d.y += (q.y - d.y) * Math.min(1, dt * 10); d.gait += d.v * dt * 0.78; }
  const crowd = {
    exits: [], from: null, group,
    place(list) { crowd.clear(); for (const k of kinds) k.n = k.here = 0; const n = Math.min(qual.low ? 32 : max, list.length);
      for (let i = 0; i < n; i++) { const [x, y, z, yaw = 0, mood = 'dance'] = list[i], kind = Math.floor(i * 1.618 * 5 + rnd(i, 1) * 1.5) % 5, k = kinds[kind], of = (a, s) => a[Math.floor(rnd(i, s) * a.length)], j = k.n++; k.here++;
        const d = { i, kind, x, y, z, yaw, mood, look: k.look, state: 'dance', dance: DANCE[mood] ? mood : DANCES[Math.floor(rnd(i, 2) * 4)], pose: new Float32Array(N), flip: rnd(i, 3) < 0.5 ? 1 : -1, size: 0.94 + 0.1 * rnd(i, 4), late: (rnd(i, 5) - 0.5) * 0.16, zest: 0.7 + 0.5 * rnd(i, 6), change: 16 + Math.floor(rnd(i, 7) * 32), wait: 0, t: 0, wild: rnd(i, 8), speed: CROWD.speed[0] + (CROWD.speed[1] - CROWD.speed[0]) * rnd(i, 9), v: 0, gait: rnd(i, 10), path: null, at: 0, was: 0, stuck: 0, fresh: true, hp: CROWD.hp, wound: 0, lie: 0, tip: 0, drip: 0 }; all.push(d);
        for (const [a, c] of [['aSkin', of(SKIN, 11)], ['aTop', of(TOP, 12)], ['aLeg', of(LEG, 13)], ['aHair', of(HAIR, 14 + (rnd(i, 15) < 0.6 ? 0 : 1)) ], ['aGlow', of(GLOW, 16)]]) { col.set(c); k.g.attributes[a].setXYZ(j, col.r, col.g, col.b); } k.g.attributes.aRow.setX(j, i); }
      for (const k of kinds) { k.g.instanceCount = k.n; k.mesh.visible = k.n > 0; for (const a of ['aSkin', 'aTop', 'aLeg', 'aHair', 'aGlow', 'aRow']) k.g.attributes[a].needsUpdate = true; } spot.count = n; old = true; crowd.step(0, last); },
    step(dt, beat = 0) { if (beat < last - 0.3) count++; last = beat; clock += dt; if (!crowd.list().length) return; const b0 = count + beat; let looks = CROWD.paths, moved = false; crowdHash.clear(); for (const e of all) if (e.state !== 'gone' && e.state !== 'down') crowdHash.add(e, e.x, e.y, e.z);
      for (const d of all) { if (d.state === 'gone') continue; d.t += dt;
        if (d.state === 'dance') { const b = b0 + d.late; if (d.mood === 'dance' && b0 > d.change) { d.change = b0 + 16 + Math.floor(rnd(d.i, b0) * 24); d.dance = DANCES[Math.floor(rnd(d.i, b0 + 3) * 4)]; } DANCE[d.dance](next, b, d.zest); if (d.wait > 0 && (d.wait -= dt) <= 0) { d.state = 'fear'; d.t = 0; } }
        else if (d.state === 'fear') { duck(next, clock, d.i); if (d.t > d.hold && looks > 0) { looks--; if (route(d)) { d.state = 'run'; d.t = d.v = 0; } else d.hold = d.t + 2 + rnd(d.i, clock); } } // nowhere to go: stay down, and look again
        else if (d.state === 'reel') { reel(next, d.t, d.i, d.wound); const k = Math.exp(-dt * 5); d.x += d.px * dt; d.z += d.pz * dt; d.px *= k; d.pz *= k; moved = true; if (d.t > CROWD.reel) { d.state = 'fear'; d.t = 0; d.hold = 0; } }
        else if (d.state === 'down') { if (d.t > 6) continue; const k = Math.min(1, d.t / 0.75); d.lie = d.tip * PI / 2 * k * k * (d.t < 0.95 && k >= 1 ? 1 - 0.05 * sin((d.t - 0.75) / 0.2 * PI) : 1); fall(next, d.t, rnd(d.i, 21), d.wound, d.tip > 0); d.x += d.px * dt; d.z += d.pz * dt; d.px *= 0.9; d.pz *= 0.9; }
        else { flee(d, dt); if (d.state === 'gone') { moved = true; continue; } if (d.wound) { limp(next, d.gait, d.v, d.wound); if ((d.drip -= dt) < 0) { d.drip = 0.22; crowd.onDrip?.(d); } } else run(next, d.gait, d.v, d.wild); }
        const w = d.fresh ? 1 : 1 - Math.exp(-dt * (d.state === 'dance' ? CROWD.blend * 3 : 12)); d.fresh = false; for (let i = 0; i < N; i++) d.pose[i] += (next[i] - d.pose[i]) * w; hang(data, d.i, d); if (d.state === 'down') { const w = 0.6 + 2 * Math.min(1, Math.max(0, d.t - 0.6) / 4), m = -Math.sign(d.tip) * 0.95; M4.makeScale(w, 1, w).setPosition(d.x - sin(d.yaw) * m, d.y + 0.013, d.z - cos(d.yaw) * m); spot.setMatrixAt(d.i, M4); moved = true; } else if (d.state === 'run' || d.state === 'reel' || dt === 0) { M4.makeTranslation(d.x, d.y + 0.012, d.z); spot.setMatrixAt(d.i, M4); moved = true; } }
      map.needsUpdate = true; if (moved) spot.instanceMatrix.needsUpdate = true; },
    panic(from) { crowd.from = from || null; for (const d of all) if (d.state === 'dance' && !(d.wait > 0)) { d.wait = 0.02 + (from ? Math.hypot(from.x - d.x, from.z - d.z) / CROWD.spread : 0) + rnd(d.i, 17) * CROWD.late; d.hold = CROWD.duck[0] + (CROWD.duck[1] - CROWD.duck[0]) * rnd(d.i, 18); } },
    hitBy(a, b) { let best = null; const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l2 = dx * dx + dz * dz; for (const d of crowd.list()) { if (d.state === 'down') continue; const k = l2 > 1e-9 ? Math.max(0, Math.min(1, ((d.x - a.x) * dx + (d.z - a.z) * dz) / l2)) : 0, x = a.x + dx * k - d.x, z = a.z + dz * k - d.z, r = Math.hypot(x, z); if (r > 0.27) continue; const y = a.y + dy * k - d.y, top = (d.state === 'fear' ? 1.4 : 1.84) * d.size; if (y < 0 || y > top) continue; const head = y > top - 0.27; if (head && r > 0.16) continue; const s = Math.max(0, k - 0.2 / Math.max(0.2, Math.sqrt(l2))); if (!best || s < best.s) best = { i: d.i, s, head, p: { x: a.x + dx * s, y: a.y + dy * s, z: a.z + dz * s } }; } return best; },
    within(p, r) { return crowd.list().filter(d => d.state !== 'down' && Math.abs(d.y - p.y) < 1.4 && Math.hypot(d.x - p.x, d.z - p.z) < r).sort((m, n) => Math.hypot(m.x - p.x, m.z - p.z) - Math.hypot(n.x - p.x, n.z - p.z)); },
    hurt(i, dmg, dir) { const d = all[i]; if (!d || d.state === 'gone' || d.state === 'down') return null; const l = Math.hypot(dir.x, dir.z) || 1, x = dir.x / l, z = dir.z / l, push = Math.min(3, dmg / 22); d.hp -= dmg; d.wait = 0; d.t = 0; d.wound = d.wound || (rnd(i, 22) < 0.5 ? -1 : 1); d.px = x * push; d.pz = z * push; d.path = null; d.stuck = d.at = d.was = 0;
      if (d.hp <= 0) { d.state = 'down'; d.tip = -sin(d.yaw) * x - cos(d.yaw) * z > 0 ? -1 : 1; } else { d.state = 'reel'; d.speed = CROWD.speed[0] * CROWD.limp; }
      crowd.from ||= { x: d.x - x * 4, y: d.y, z: d.z - z * 4 }; for (const e of all) if (e !== d && e.state === 'dance' && Math.abs(e.y - d.y) < 2 && Math.hypot(e.x - d.x, e.z - d.z) < CROWD.witness) { e.wait = 0.05 + 0.4 * rnd(e.i, 23); e.hold = 0.15 + 0.5 * rnd(e.i, 24); } return d.hp <= 0 ? 'dead' : 'hurt'; },
    list() { if (old) { old = false; here.length = 0; for (const d of all) if (d.state !== 'gone') here.push(d); } return here; },
    dancing: () => crowd.list().filter(d => d.state === 'dance').length,
    running() { const l = crowd.list().filter(d => d.state === 'run'); return l[Math.floor(Math.random() * l.length)] || null; }, // one of those on the way out
    take(i) { const d = all[i]; if (!d || d.state === 'gone') return null; drop(d); return { i, x: d.x, y: d.y, z: d.z, yaw: d.yaw, look: d.look, mood: d.mood }; },
    clear() { all.length = here.length = 0; crowd.from = null; data.fill(0); map.needsUpdate = true; for (const k of kinds) { k.g.instanceCount = 0; k.mesh.visible = false; } spot.count = 0; old = true; },
    remove() { crowd.clear(); group.removeFromParent(); for (const k of kinds) k.g.dispose(); mat.dispose(); map.dispose(); spot.geometry.dispose(); spot.material.dispose(); spot.dispose(); },
    count: () => kinds.map(k => k.g.index.count / 3),
  };
  return crowd;
}
