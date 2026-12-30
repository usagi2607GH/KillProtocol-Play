// The combat sounds, built sample by sample. Nothing here touches the browser's audio: audio.js plays the takes this makes.
export const SR = 44100;
let s0 = 1;
const rnd = () => { s0 = s0 + 0x6d2b79f5 | 0; let t = Math.imul(s0 ^ s0 >>> 15, 1 | s0); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const between = (a, b) => a + (b - a) * rnd(), n = s => Math.max(0, Math.round(s * SR));

// Filtered noise. lo slides to lo2 with time constant fall; decay is the time to fade by 60 dB; bell swells and fades instead.
function hiss(d, { at = 0, v = 1, decay = 0.1, attack = 0.0004, lo = 16000, lo2 = lo, fall = 0.03, hi = 30, q = 0.7, bell = 0 }) {
  const i0 = n(at), len = Math.min(d.length - i0, n(bell || decay * 1.15)); let a = 0, b = 0, ha = 0, hb = 0, g = 0, k = 1 / q, even = 1;
  const hg = Math.tan(Math.PI * Math.min(hi, SR * 0.45) / SR), hc = 1 / (1 + hg * (hg + 1.41));
  for (let i = 0; i < len; i++) {
    const t = i / SR; if (!(i & 15)) { const f = bell ? lo + (lo2 - lo) * Math.sin(Math.PI * Math.min(1, t / bell)) ** 2 : lo2 + (lo - lo2) * Math.exp(-t / fall); g = Math.tan(Math.PI * Math.min(f, SR * 0.45) / SR); even = Math.min(6, Math.sqrt(9000 / f)); }
    const x = rnd() * 2 - 1, c = 1 / (1 + g * (g + k)), v3 = x - b, v1 = c * (a + g * v3), v2 = b + g * v1; a = 2 * v1 - a; b = 2 * v2 - b;
    const w3 = v2 - hb, w1 = hc * (ha + hg * w3), w2 = hb + hg * w1; ha = 2 * w1 - ha; hb = 2 * w2 - hb;
    const e = bell ? Math.sin(Math.PI * t / bell) ** 2 : Math.min(1, t / attack) * Math.exp(-6.9 * t / decay);
    d[i0 + i] += (v2 - 1.41 * w1 - w2) * e * v * even; // even: a darker noise is as loud as a bright one
  }
}
// A thump: a sine that drops from f to f2.
function thump(d, { at = 0, v = 1, f, f2, fall = 0.03, decay = 0.15, attack = 0.0006 }) {
  const i0 = n(at), len = Math.min(d.length - i0, n(decay * 1.15)); let p = 0;
  for (let i = 0; i < len; i++) { const t = i / SR; p += 6.2832 * (f2 + (f - f2) * Math.exp(-t / fall)) / SR; d[i0 + i] += Math.sin(p) * Math.min(1, t / attack) * Math.exp(-6.9 * t / decay) * v; }
}
// Struck metal or plastic: a handful of ringing pitches, the high ones dying first.
function ring(d, { at = 0, v = 1, f, decay = 0.05, attack = 0.0002, wander = 0.025 }) {
  const i0 = n(at);
  f.forEach((f0, j) => { const w = 6.2832 * f0 * between(1 - wander, 1 + wander) / SR, dc = decay * (f[0] / f0) ** 0.6, len = Math.min(d.length - i0, n(dc * 1.15)), a = v * between(0.6, 1) / Math.sqrt(f.length) / (1 + j * 0.15); for (let i = 0; i < len; i++) { const t = i / SR; d[i0 + i] += Math.sin(w * i) * Math.min(1, t / attack) * Math.exp(-6.9 * t / dc) * a; } });
}
// Many tiny bursts: bone, cloth, gristle, falling glass. early > 1 packs them toward the start.
function grit(d, { at = 0, span, count, v = 1, lo = 6000, hi = 800, grain = 0.006, early = 1.6 }) {
  for (let i = 0; i < count; i++) { const u = rnd() ** early; hiss(d, { at: at + u * span, v: v * between(0.25, 1) * (1 - u * 0.7), decay: grain * between(0.6, 1.8), lo: lo * between(0.7, 1.2), hi: hi * between(0.8, 1.3) }); }
}
const snap = (d, at, v) => { const i = n(at); for (let j = 0; j < 14; j++) d[i + j] += v * (j < 4 ? 1 : -0.4 * (1 - (j - 4) / 10)); }; // the pressure step at the very front
const drive = (d, k) => { let m = 0; for (const x of d) m = Math.max(m, Math.abs(x)); const g = k / (m || 1), o = Math.tanh(k); for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * g) / o; };
const clack = (d, at, v, f, decay = 0.045) => { ring(d, { at, v, f, decay }); hiss(d, { at, v: v * 0.9, decay: decay * 0.5, lo: 7000, hi: 900 }); }; // two machined parts meeting

// A throat: buzzing cords that wobble (rough, in Hz), a mouth that opens and closes (open, in Hz) and breath over the top.
function voice(d, { f, f2, rough, open, breath }) {
  const L = d.length / SR; let p = 0, y = 0, z = 0; const w0 = between(0.92, 1.08);
  for (let i = 0; i < d.length; i++) {
    const t = i / SR, u = t / L, e = Math.sin(Math.PI * Math.min(1, u * 1.02) ** 0.7), q = f + (f2 - f) * u; p += q * w0 * (1 + 0.05 * Math.sin(6.2832 * rough * t) + 0.03 * (rnd() - 0.5)) / SR;
    const x = ((p % 1) * 2 - 1) * (0.65 + 0.35 * Math.sin(6.2832 * rough * 0.5 * t)) + (rnd() * 2 - 1) * breath * 0.5, c = 2 * Math.sin(Math.PI * open * (0.5 + 0.9 * e) / SR); z += c * (x - y - 0.35 * z); y += c * z; d[i] += y * e; // a resonance that follows the mouth
  }
  drive(d, 2.2);
}

const BREECH = [1720, 2810, 4260, 6030], CATCH = [2250, 3480, 5150], WELL = [540, 1190, 1980, 3150], EDGE = [2630, 3910, 5480, 7720];
// name: [seconds, takes, loudness, recipe]
export const SFX = {
  pistol: [0.62, 5, 0.95, d => {
    snap(d, 0, 1.4); hiss(d, { v: 1.5, decay: 0.035, hi: 1800 }); hiss(d, { v: 2.6, decay: 0.15, lo: 7500, lo2: 650, fall: 0.022, hi: 110 });
    thump(d, { v: 1.5, f: 210, f2: 54, fall: 0.032, decay: 0.24 }); thump(d, { v: 0.7, f: 520, f2: 150, fall: 0.012, decay: 0.07 }); drive(d, 2.6);
    hiss(d, { at: 0.012, v: 0.5, attack: 0.01, decay: 0.5, lo: 2200, lo2: 380, fall: 0.09, hi: 90 }); clack(d, 0.03, 0.16, BREECH); clack(d, 0.072, 0.2, [1350, 2290, 3720, 5400]);
  }],
  smg: [0.34, 6, 0.8, d => {
    snap(d, 0, 1.3); hiss(d, { v: 1.4, decay: 0.026, hi: 2200 }); hiss(d, { v: 2.4, decay: 0.095, lo: 8500, lo2: 900, fall: 0.016, hi: 150 });
    thump(d, { v: 1.35, f: 230, f2: 66, fall: 0.022, decay: 0.13 }); thump(d, { v: 0.6, f: 640, f2: 190, fall: 0.009, decay: 0.045 }); drive(d, 2.4);
    hiss(d, { at: 0.01, v: 0.3, attack: 0.008, decay: 0.28, lo: 2400, lo2: 500, fall: 0.06, hi: 140 }); clack(d, 0.034, 0.2, [1980, 3120, 4700], 0.03);
  }],
  shotgun: [1.0, 4, 1.05, d => {
    snap(d, 0, 1.6); hiss(d, { v: 1.4, decay: 0.05, hi: 1400 }); hiss(d, { v: 3.2, decay: 0.3, lo: 6500, lo2: 380, fall: 0.04, hi: 60 }); hiss(d, { at: 0.011, v: 1.6, decay: 0.16, lo: 3200, lo2: 500, fall: 0.03, hi: 80 });
    thump(d, { v: 2.3, f: 150, f2: 37, fall: 0.05, decay: 0.46 }); thump(d, { v: 0.9, f: 380, f2: 95, fall: 0.018, decay: 0.12 }); drive(d, 3.4);
    hiss(d, { at: 0.02, v: 0.7, attack: 0.015, decay: 0.9, lo: 1700, lo2: 260, fall: 0.14, hi: 50 });
  }],
  pump: [0.4, 3, 0.42, d => { // back, then home
    hiss(d, { v: 0.35, bell: 0.07, lo: 1200, lo2: 3200, hi: 700 }); clack(d, 0.055, 0.8, [880, 1640, 2730, 4400], 0.06); thump(d, { at: 0.055, v: 0.4, f: 240, f2: 120, decay: 0.05 });
    hiss(d, { at: 0.13, v: 0.35, bell: 0.06, lo: 1500, lo2: 3800, hi: 800 }); clack(d, 0.182, 1.1, [720, 1410, 2390, 3900, 5600], 0.075); thump(d, { at: 0.182, v: 0.8, f: 210, f2: 85, decay: 0.08 }); drive(d, 1.6);
  }],
  brass: [0.5, 5, 0.09, d => { let t = 0, v = 1, gap = between(0.09, 0.14); while (t < 0.36 && v > 0.08) { ring(d, { at: t, v, f: [3850, 5320, 7280, 9400], decay: 0.11, wander: 0.05 }); t += gap; gap *= between(0.55, 0.75); v *= 0.55; } }],
  hull: [0.4, 3, 0.1, d => { [0, 0.12, 0.19].forEach((t, i) => { ring(d, { at: t, v: 0.6 ** i, f: [840, 1530, 2600], decay: 0.04, wander: 0.06 }); hiss(d, { at: t, v: 0.4 * 0.6 ** i, decay: 0.015, lo: 3500, hi: 500 }); }); }],
  lock: [0.14, 2, 0.4, d => { clack(d, 0, 1, [1240, 2120, 3560, 5200], 0.06); thump(d, { v: 0.4, f: 260, f2: 130, decay: 0.04 }); }], // the slide stays open on an empty magazine
  empty: [0.12, 3, 0.3, d => { clack(d, 0, 0.6, [2900, 4300, 6100], 0.02); clack(d, 0.028, 1, [1500, 2600, 4100], 0.03); }],

  grip: [0.2, 3, 0.1, d => { grit(d, { span: 0.13, count: 16, v: 1, lo: 3200, hi: 500, early: 1 }); hiss(d, { v: 0.4, bell: 0.16, lo: 700, lo2: 1500, hi: 250 }); }],
  magout: [0.26, 3, 0.36, d => { clack(d, 0, 1, CATCH, 0.028); hiss(d, { at: 0.02, v: 0.75, bell: 0.09, lo: 1800, lo2: 4200, hi: 1100, q: 1.6 }); clack(d, 0.095, 0.55, [780, 1690, 2900], 0.04); }],
  magdrop: [0.42, 3, 0.13, d => { [0, 0.11, 0.165, 0.2].forEach((t, i) => { ring(d, { at: t, v: 0.55 ** i, f: [410, 930, 1720, 2850], decay: 0.06, wander: 0.07 }); hiss(d, { at: t, v: 0.7 * 0.55 ** i, decay: 0.03, lo: 2600, hi: 250 }); }); }],
  pouch: [0.24, 3, 0.13, d => { grit(d, { span: 0.17, count: 26, v: 1, lo: 4500, hi: 700, early: 1.1 }); clack(d, 0.14, 0.35, CATCH, 0.015); }],
  scrape: [0.12, 3, 0.16, d => { clack(d, 0, 0.5, [1500, 2700], 0.02); hiss(d, { at: 0.01, v: 1, bell: 0.09, lo: 1600, lo2: 3600, hi: 900, q: 1.8 }); }],
  magin: [0.26, 3, 0.5, d => { // the palm drives it home: a solid low knock with the catch on top
    thump(d, { v: 1.3, f: 230, f2: 82, fall: 0.018, decay: 0.1 }); hiss(d, { v: 1.3, decay: 0.045, lo: 3800, lo2: 700, fall: 0.012, hi: 150 }); ring(d, { v: 0.9, f: WELL, decay: 0.075 }); drive(d, 1.9); clack(d, 0.017, 0.5, CATCH, 0.03);
  }],
  rack: [0.22, 3, 0.42, d => { clack(d, 0, 0.5, CATCH, 0.02); hiss(d, { at: 0.004, v: 0.9, bell: 0.075, lo: 1700, lo2: 4600, hi: 1000, q: 1.5 }); clack(d, 0.066, 1, [1150, 2080, 3390, 5000], 0.05); }],
  slam: [0.32, 3, 0.54, d => { hiss(d, { v: 0.5, decay: 0.03, lo: 5000, hi: 1200 }); thump(d, { at: 0.012, v: 1, f: 260, f2: 105, fall: 0.014, decay: 0.08 }); clack(d, 0.012, 1.4, BREECH, 0.085); ring(d, { at: 0.012, v: 0.6, f: [690, 1240], decay: 0.06 }); drive(d, 1.9); clack(d, 0.036, 0.25, CATCH, 0.03); }],

  swing: [0.4, 4, 0.3, d => { const p = between(0.9, 1.1); hiss(d, { at: 0.04, v: 1.2, bell: 0.31, lo: 260, lo2: 1500 * p, hi: 160, q: 2.2 }); hiss(d, { at: 0.12, v: 0.4, bell: 0.16, lo: 1500, lo2: 4200 * p, hi: 1200 }); }], // fastest just before a punch lands, at 0.2 s,
  blade: [0.62, 3, 0.36, d => { hiss(d, { v: 0.35, bell: 0.09, lo: 3000, lo2: 8000, hi: 2600 }); ring(d, { at: 0.05, v: 0.4, f: EDGE, decay: 0.5, attack: 0.012, wander: 0.01 }); hiss(d, { at: 0.17, v: 1, bell: 0.33, lo: 400, lo2: 3000, hi: 300, q: 2.4 }); hiss(d, { at: 0.25, v: 0.5, bell: 0.17, lo: 4000, lo2: 9000, hi: 3000 }); }], // drawn, then swung,
  punch: [0.36, 5, 0.85, d => {
    snap(d, 0, 0.7); hiss(d, { v: 3.2, decay: 0.028, lo: 6500, hi: 900 }); hiss(d, { v: 5.5, decay: 0.11, lo: 2400, lo2: 320, fall: 0.022, hi: 90 }); thump(d, { v: 1.8, f: 185, f2: 50, fall: 0.03, decay: 0.22 });
    grit(d, { at: 0.004, span: 0.035, count: 6, v: 1, lo: 5000, hi: 1300, grain: 0.004 }); drive(d, 2.8); grit(d, { at: 0.04, span: 0.13, count: 10, v: 0.08, lo: 2500, hi: 400 });
  }],
  elbow: [0.36, 4, 0.88, d => { // bone on bone: more crack, less slap
    snap(d, 0, 0.9); hiss(d, { v: 3.1, decay: 0.022, lo: 8000, hi: 1200 }); hiss(d, { v: 5.2, decay: 0.09, lo: 2000, lo2: 300, fall: 0.02, hi: 90 }); thump(d, { v: 1.7, f: 165, f2: 46, fall: 0.03, decay: 0.24 }); thump(d, { v: 1, f: 460, f2: 170, fall: 0.012, decay: 0.06 });
    grit(d, { at: 0.006, span: 0.055, count: 11, v: 1.5, lo: 5500, hi: 1500, grain: 0.005 }); drive(d, 2.8);
  }],
  kick: [0.55, 4, 1, d => {
    snap(d, 0, 0.8); hiss(d, { v: 3, decay: 0.03, lo: 4500, hi: 600 }); hiss(d, { v: 6.4, decay: 0.17, lo: 1900, lo2: 220, fall: 0.03, hi: 60 }); thump(d, { v: 2.4, f: 150, f2: 36, fall: 0.045, decay: 0.36 }); thump(d, { v: 0.8, f: 340, f2: 110, fall: 0.015, decay: 0.08 });
    grit(d, { at: 0.012, span: 0.06, count: 8, v: 1.2, lo: 4200, hi: 1000, grain: 0.006 }); drive(d, 3.2); hiss(d, { at: 0.05, v: 0.04, bell: 0.3, lo: 300, lo2: 900, hi: 120 });
  }],
  slash: [0.65, 4, 0.95, d => { // edge, cut, body
    hiss(d, { v: 2.7, decay: 0.06, lo: 11000, lo2: 3500, fall: 0.02, hi: 2200 }); hiss(d, { at: 0.008, v: 3.3, decay: 0.16, lo: 4200, lo2: 600, fall: 0.045, hi: 200, q: 1.5 }); thump(d, { at: 0.006, v: 1.9, f: 165, f2: 44, fall: 0.035, decay: 0.3 });
    grit(d, { at: 0.01, span: 0.15, count: 34, v: 1.3, lo: 3600, hi: 700, grain: 0.007 }); drive(d, 2.6); ring(d, { v: 0.32, f: EDGE, decay: 0.55, wander: 0.01 }); grit(d, { at: 0.16, span: 0.25, count: 14, v: 0.12, lo: 2200, hi: 500, grain: 0.009, early: 1.2 });
  }],
  stab: [0.45, 3, 0.95, d => {
    snap(d, 0, 0.8); hiss(d, { v: 4.2, decay: 0.035, lo: 7000, hi: 1400 }); hiss(d, { at: 0.004, v: 6, decay: 0.12, lo: 1900, lo2: 260, fall: 0.03, hi: 80 }); thump(d, { v: 2.1, f: 155, f2: 42, fall: 0.03, decay: 0.28 });
    grit(d, { at: 0.012, span: 0.09, count: 24, v: 1.4, lo: 3000, hi: 600, grain: 0.008 }); drive(d, 3); grit(d, { at: 0.1, span: 0.2, count: 14, v: 0.16, lo: 1700, hi: 350, grain: 0.011 });
  }],
  pull: [0.6, 3, 0.5, d => { grit(d, { span: 0.15, count: 34, v: 1, lo: 2600, hi: 450, grain: 0.009, early: 0.9 }); hiss(d, { v: 1.1, bell: 0.19, lo: 500, lo2: 2400, hi: 250, q: 2 }); hiss(d, { at: 0.12, v: 0.6, bell: 0.1, lo: 4000, lo2: 9000, hi: 3000 }); ring(d, { at: 0.13, v: 0.4, f: EDGE, decay: 0.45, attack: 0.012, wander: 0.01 }); }],
  block: [0.4, 3, 0.55, d => { thump(d, { v: 1, f: 300, f2: 90, fall: 0.02, decay: 0.12 }); ring(d, { v: 1, f: [310, 655, 1015, 1490, 2230], decay: 0.24, wander: 0.05 }); grit(d, { span: 0.22, count: 22, v: 1.2, lo: 9000, hi: 2600, grain: 0.004 }); drive(d, 2.2); }],

  hit: [0.13, 5, 0.34, d => { hiss(d, { v: 1.3, decay: 0.05, lo: 2600, lo2: 500, fall: 0.012, hi: 180 }); thump(d, { v: 0.8, f: 260, f2: 95, fall: 0.012, decay: 0.07 }); grit(d, { span: 0.025, count: 4, v: 0.9, lo: 5000, hi: 1500, grain: 0.004 }); drive(d, 2); }],
  head: [0.3, 4, 0.5, d => { snap(d, 0, 0.5); hiss(d, { v: 1.1, decay: 0.03, lo: 9000, hi: 1500 }); grit(d, { at: 0.003, span: 0.05, count: 12, v: 1.5, lo: 5000, hi: 1200, grain: 0.005 }); thump(d, { v: 1, f: 330, f2: 100, fall: 0.015, decay: 0.09 }); drive(d, 2.4); ring(d, { v: 0.5, f: [2090, 3140, 4710], decay: 0.24, wander: 0.004 }); }],
  kill: [0.5, 3, 0.62, d => { thump(d, { v: 1.8, f: 140, f2: 40, fall: 0.05, decay: 0.4 }); hiss(d, { v: 3.6, decay: 0.12, lo: 1800, lo2: 250, fall: 0.03, hi: 80 }); grit(d, { span: 0.08, count: 14, v: 1, lo: 4000, hi: 900, grain: 0.006 }); drive(d, 2.4); ring(d, { v: 0.22, f: [1046, 1568], decay: 0.3, wander: 0.002 }); }],
  hurt: [0.4, 4, 0.7, d => { hiss(d, { v: 4, decay: 0.1, lo: 1700, lo2: 280, fall: 0.025, hi: 90 }); thump(d, { v: 1.8, f: 135, f2: 44, fall: 0.035, decay: 0.26 }); grit(d, { span: 0.03, count: 5, v: 0.7, lo: 3500, hi: 900 }); drive(d, 2.6); }],
  boom: [1.9, 3, 1.1, d => {
    snap(d, 0, 1.5); hiss(d, { v: 1.2, decay: 0.08, hi: 900 }); hiss(d, { v: 3.4, decay: 0.8, lo: 5200, lo2: 190, fall: 0.09, hi: 35 }); thump(d, { v: 2.6, f: 120, f2: 27, fall: 0.1, decay: 1.1 }); hiss(d, { at: 0.05, v: 1.5, attack: 0.03, decay: 0.6, lo: 1500, lo2: 240, fall: 0.12, hi: 40 }); drive(d, 3.6);
    hiss(d, { at: 0.08, v: 0.6, attack: 0.05, decay: 1.7, lo: 800, lo2: 140, fall: 0.4, hi: 30 }); grit(d, { at: 0.18, span: 1.1, count: 46, v: 0.16, lo: 3800, hi: 500, grain: 0.012 });
  }],
  glass: [0.95, 3, 0.6, d => { snap(d, 0, 0.6); hiss(d, { v: 1.4, decay: 0.09, hi: 2200 }); for (let i = 0; i < 34; i++) { const u = rnd() ** 2; ring(d, { at: u * 0.6, v: between(0.15, 0.7) * (1 - u * 0.75), f: [between(2300, 6200), between(6200, 9800)], decay: between(0.04, 0.16) }); } grit(d, { span: 0.5, count: 40, v: 0.5, lo: 14000, hi: 4000, grain: 0.004, early: 2 }); drive(d, 1.5); }],
  step: [0.16, 6, 0.1, d => { hiss(d, { v: 1.5, decay: 0.05, lo: 900, lo2: 250, fall: 0.012, hi: 70 }); thump(d, { v: 0.8, f: 130, f2: 65, decay: 0.06 }); grit(d, { at: 0.012, span: 0.06, count: 8, v: 0.35, lo: 4000, hi: 900 }); }],
  land: [0.32, 3, 0.55, d => { hiss(d, { v: 3, decay: 0.09, lo: 1100, lo2: 200, fall: 0.02, hi: 50 }); thump(d, { v: 1.6, f: 115, f2: 42, fall: 0.03, decay: 0.2 }); drive(d, 2); grit(d, { at: 0.02, span: 0.14, count: 16, v: 0.14, lo: 3500, hi: 600 }); }],
  dive: [0.45, 3, 0.22, d => { hiss(d, { v: 1, bell: 0.4, lo: 250, lo2: 1200, hi: 150, q: 1.4 }); grit(d, { span: 0.28, count: 30, v: 0.3, lo: 3500, hi: 600, early: 1 }); }],
  cloth: [0.28, 3, 0.14, d => { hiss(d, { v: 0.7, bell: 0.22, lo: 500, lo2: 1500, hi: 250 }); grit(d, { span: 0.2, count: 26, v: 0.6, lo: 3600, hi: 700, early: 1 }); }],
  silenced: [0.34, 5, 0.5, d => { // the crack is gone; what is left is a cough of gas and the slide
    hiss(d, { v: 2.2, attack: 0.002, decay: 0.07, lo: 3600, lo2: 700, fall: 0.018, hi: 240 }); thump(d, { v: 1.1, f: 190, f2: 78, fall: 0.02, decay: 0.09 }); drive(d, 1.8); hiss(d, { at: 0.01, v: 0.35, attack: 0.01, decay: 0.2, lo: 1500, lo2: 400, fall: 0.05, hi: 140 }); clack(d, 0.028, 0.5, BREECH, 0.035); clack(d, 0.066, 0.55, [1350, 2290, 3720, 5400], 0.04);
  }],
  clang: [0.5, 4, 0.6, d => { snap(d, 0, 0.6); ring(d, { v: 1.2, f: [620, 1130, 1870, 2940, 4310], decay: 0.4, wander: 0.05 }); grit(d, { span: 0.06, count: 8, v: 0.8, lo: 9000, hi: 2600, grain: 0.004 }); thump(d, { v: 0.8, f: 240, f2: 90, decay: 0.1 }); drive(d, 2); }], // a bullet on a steel lock
  shutter: [1.5, 2, 0.8, d => { for (let i = 0; i < 15; i++) { const t = 0.05 + i * 0.042 * (1 + i * 0.012); clack(d, t, 0.8, [410, 890, 1520, 2470], 0.07); thump(d, { at: t, v: 0.6, f: 150, f2: 70, decay: 0.06 }); } hiss(d, { v: 0.9, bell: 0.85, lo: 900, lo2: 2400, hi: 150 }); thump(d, { at: 0.78, v: 2.4, f: 120, f2: 40, decay: 0.4 }); ring(d, { at: 0.78, v: 1.2, f: [230, 510, 940, 1620], decay: 0.6 }); drive(d, 2.4); }],
  slam2: [1.1, 2, 0.95, d => { snap(d, 0, 1); thump(d, { v: 2.8, f: 110, f2: 30, fall: 0.05, decay: 0.7 }); ring(d, { v: 1.3, f: [142, 318, 604, 1130, 1920], decay: 0.9, wander: 0.04 }); hiss(d, { v: 2.2, decay: 0.16, lo: 2400, lo2: 300, fall: 0.03, hi: 60 }); drive(d, 2.8); }],
  crash: [0.9, 3, 0.9, d => { snap(d, 0, 0.9); thump(d, { v: 2, f: 150, f2: 42, fall: 0.04, decay: 0.3 }); for (let i = 0; i < 12; i++) { const t = rnd() ** 2 * 0.4; ring(d, { at: t, v: between(0.3, 0.9), f: [between(260, 620), between(700, 1500), between(1600, 2800)], decay: between(0.03, 0.08) }); } grit(d, { span: 0.5, count: 60, v: 1.3, lo: 5200, hi: 600, grain: 0.008 }); drive(d, 2.6); }],
  cutter: [0.2, 3, 0.16, d => { ring(d, { v: 0.8, f: [3150, 4720, 6330], decay: 0.2, attack: 0.03, wander: 0.03 }); grit(d, { span: 0.17, count: 26, v: 0.7, lo: 12000, hi: 4200, grain: 0.004, early: 1 }); }],
  glide: [0.7, 1, 0.24, d => { hiss(d, { v: 1, bell: 0.6, lo: 500, lo2: 1500, hi: 140 }); clack(d, 0.02, 0.5, [1240, 2120, 3560], 0.05); thump(d, { at: 0.56, v: 0.7, f: 160, f2: 70, decay: 0.1 }); }],
  squelch: [0.3, 4, 0.4, d => { hiss(d, { v: 1, bell: 0.16, lo: 300, lo2: 1700, hi: 160, q: 3 }); grit(d, { span: 0.16, count: 26, v: 1.1, lo: 2200, hi: 350, grain: 0.012, early: 1 }); }],
  plink: [0.4, 4, 0.2, d => { ring(d, { v: 1, f: [2950, 4410, 6820], decay: 0.16, wander: 0.05 }); ring(d, { at: 0.11, v: 0.5, f: [2950, 4410, 6820], decay: 0.12, wander: 0.05 }); ring(d, { at: 0.17, v: 0.25, f: [2950, 4410], decay: 0.1, wander: 0.05 }); }],
  creak: [1.3, 1, 0.4, d => { let t = 0.05; while (t < 1.1) { ring(d, { at: t, v: 0.7 * Math.sin(t * 2.6), f: [between(180, 260), between(420, 560), 930], decay: 0.03 }); t += between(0.018, 0.045); } grit(d, { at: 0.1, span: 0.9, count: 22, v: 0.8, lo: 2400, hi: 400, grain: 0.008, early: 1 }); }],
  growl: [1.05, 3, 0.75, d => voice(d, { f: 58, f2: 74, rough: 26, open: 620, breath: 0.5 })],
  hiss2: [0.6, 3, 0.4, d => { hiss(d, { v: 1.4, bell: 0.55, lo: 5200, lo2: 9000, hi: 2400 }); hiss(d, { v: 0.6, bell: 0.45, lo: 900, lo2: 1500, hi: 500, q: 3 }); }],
  shriek: [1.4, 2, 0.75, d => voice(d, { f: 420, f2: 260, rough: 47, open: 2600, breath: 1.1 })],
  sizzle: [1.6, 2, 0.45, d => { hiss(d, { v: 1, attack: 0.03, decay: 1.6, lo: 9000, lo2: 5000, fall: 0.6, hi: 3000 }); grit(d, { span: 1.4, count: 120, v: 0.8, lo: 11000, hi: 2600, grain: 0.004, early: 1.2 }); }],
  zip: [3.7, 1, 0.4, d => { hiss(d, { v: 0.9, bell: 3.6, lo: 900, lo2: 5200, hi: 500, q: 2.5 }); let p = 0; for (let i = 0; i < d.length; i++) { const t = i / SR, e = Math.sin(Math.PI * Math.min(1, t / 3.6)); p += 6.2832 * (170 + 420 * e) / SR; d[i] += (Math.sin(p) + 0.5 * Math.sin(p * 2.02)) * 0.16 * e; } }],
  scream: [1.1, 2, 0.7, d => voice(d, { f: 330, f2: 520, rough: 31, open: 1700, breath: 0.35 })],
  powerdown: [2.2, 1, 0.7, d => { let p = 0; for (let i = 0; i < d.length; i++) { const t = i / SR, k = Math.exp(-t * 1.7); p += 6.2832 * (22 + 190 * k) / SR; d[i] += (Math.sin(p) + 0.4 * Math.sin(p * 3.01)) * 0.8 * Math.min(1, t * 40) * Math.exp(-t * 1.1); } clack(d, 0.01, 1, [410, 890, 1520, 2470], 0.09); thump(d, { v: 1.4, f: 120, f2: 34, fall: 0.05, decay: 0.5 }); drive(d, 1.8); }],
  ratchet: [0.55, 4, 0.7, d => { for (const t of [0, 0.11, 0.21, 0.33]) { clack(d, t + between(0, 0.012), 1, [520, 1180, 1960, 3300], 0.07); thump(d, { at: t, v: 0.8, f: 190, f2: 80, decay: 0.07 }); } hiss(d, { v: 0.5, bell: 0.5, lo: 500, lo2: 1300, hi: 180, q: 3 }); drive(d, 1.8); }],
  chain: [1.3, 2, 0.95, d => { snap(d, 0, 1.4); ring(d, { v: 1.6, f: [480, 1010, 1730, 2820, 4100], decay: 0.7, wander: 0.05 }); thump(d, { v: 2, f: 170, f2: 40, fall: 0.04, decay: 0.4 }); for (let i = 0; i < 26; i++) { const t = 0.05 + i * 0.04 + between(0, 0.02); ring(d, { at: t, v: between(0.3, 0.8) * (1 - i / 34), f: [between(900, 1600), between(2100, 3600)], decay: 0.05 }); } drive(d, 2.2); }],
  thud: [0.6, 3, 0.85, d => { thump(d, { v: 2.4, f: 105, f2: 32, fall: 0.05, decay: 0.45 }); hiss(d, { v: 2.4, decay: 0.12, lo: 1300, lo2: 200, fall: 0.03, hi: 40 }); drive(d, 2.4); }],
  alarm: [2.4, 1, 0.42, d => { let p = 0; for (let i = 0; i < d.length; i++) { const t = i / SR; p += 6.2832 * (t % 0.6 < 0.3 ? 740 : 560) / SR; d[i] += Math.sign(Math.sin(p)) * 0.3 * Math.min(1, t * 30, (2.4 - t) * 4); } }],
  slide: [0.75, 2, 0.3, d => { hiss(d, { v: 1.3, bell: 0.7, lo: 700, lo2: 2100, hi: 220 }); grit(d, { span: 0.6, count: 90, v: 0.45, lo: 4500, hi: 700, early: 1 }); thump(d, { v: 0.7, f: 110, f2: 55, decay: 0.12 }); }],
};
// One take, peaking at the loudness in the table.
export function take(name, i) {
  const [dur, , peak, make] = SFX[name]; s0 = i * 7919 + 1; for (const c of name) s0 = s0 * 31 + c.charCodeAt(0) | 0;
  const d = new Float32Array(n(dur) + 32); make(d); let m = 0; for (const x of d) m = Math.max(m, Math.abs(x)); const g = peak / m, e = n(0.012); for (let j = 0; j < d.length; j++) d[j] *= g * Math.min(1, (d.length - 1 - j) / e); return d;
}
