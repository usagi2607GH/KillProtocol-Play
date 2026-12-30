// The music. Every scene is one or more stems of the same length that loop together, and only their loudness changes, so a fight can start or end on any beat.
import { SCORE } from './marks.js'; import { MORE } from './vespermarks.js';
import { decoded, forget } from './bank.js';
const EDGE = 0.15; // the files carry a little of the loop's own end in front of it, and its start behind
const MIX = { // how loud each stem is, by how hot things are (h) and how far the last fight has come (e)
  mission: { bed: h => 1 - 0.55 * h, pulse: h => 0.75 - 0.35 * h, fight: h => h ** 1.4 }, dread: { bed: () => 1.5 }, chase: { run: () => 1 }, boss: { low: () => 1, high: (h, e) => Math.min(1, 0.12 + 1.1 * e) }, menu: { all: () => 1 }, dawn: { all: () => 1 } };
const IN = { chase: 0.12, boss: 0.25, dawn: 0.6 }, OUT = { chase: 1.3, mission: 0.7 }; // time constants of the fades, in seconds
const NEXT = { menu: ['mission'], mission: ['dread'], dread: ['chase'], chase: ['boss'], boss: ['dawn'], dawn: ['menu'] };
Object.assign(SCORE, MORE.SCORE); Object.assign(MIX, MORE.MIX); Object.assign(IN, MORE.IN); Object.assign(OUT, MORE.OUT); Object.assign(NEXT, MORE.NEXT);
let ac, bus, last = 0, now = null, wanted = null; const on = {}, used = [];
export const playing = () => ({ now, on: Object.fromEntries(Object.entries(on).map(([k, s]) => [k, Object.fromEntries(Object.entries(s.gain).map(([n, g]) => [n, g.gain.value * s.out.gain.value]))])) }); // for tests
export function connectScore(context, to) { ac = context; bus = to; }
const files = s => SCORE[s].stems.map(k => `${s}-${k}`), fetchScene = s => Promise.all(files(s).map(decoded));
async function start(s) {
  const bufs = await fetchScene(s); if (wanted !== s || on[s] || bufs.some(b => !b)) return;
  const t = ac.currentTime + 0.04, o = ac.createGain(); o.gain.value = 0; o.connect(bus); const it = on[s] = { out: o, gain: {}, src: [], idle: 0, pos: -0.04, rate: 1 };
  bufs.forEach((b, i) => { const n = ac.createBufferSource(), g = ac.createGain(); n.buffer = b; n.loop = true; n.loopStart = EDGE; n.loopEnd = EDGE + SCORE[s].len; g.gain.value = 0; n.connect(g); g.connect(o); n.start(t, EDGE); it.src.push(n); it.gain[SCORE[s].stems[i]] = g; it[SCORE[s].stems[i]] = -1; });
  used.splice(0, used.length, ...used.filter(k => k !== s), s); while (used.length > 3) files(used.shift()).forEach(forget); // decoded music is large, so only the last few scenes stay
  for (const n of NEXT[s] || []) fetchScene(n);
}
// Call every frame. scene: a name from MIX, or null for silence. heat, edge: 0 to 1. ts: how fast the world runs.
export function stepScore(dt, scene, heat, edge, ts, wall = 0) {
  if (!ac) return; wanted = scene; const t = ac.currentTime, real = t - last; last = t;
  if (scene && !on[scene]) start(scene);
  for (const s in on) {
    const it = on[s], live = s === scene; it.rate += ((it.slow ? 0.8 : 1) - it.rate) * (1 - Math.exp(-real / 0.12)); it.pos += real * it.rate; if (it.live !== live) { it.live = live; it.idle = 0; const g = it.out.gain; g.cancelScheduledValues(t); g.setTargetAtTime(live ? 1 : 0, t, live ? IN[s] ?? 0.8 : OUT[s] ?? 0.9); }
    if (!live && (it.idle += dt) > 9) { for (const n of it.src) n.stop(); it.out.disconnect(); delete on[s]; continue; }
    for (const k in it.gain) { const v = MIX[s][k](heat, edge, wall, MORE.BEAT[s] ? it.pos * MORE.BEAT[s].bpm / 60 / MORE.BEAT[s].bar : 0); if (Math.abs(v - it[k]) > 0.015) { it.gain[k].gain.setTargetAtTime(v, t, it[k] < 0 ? 0.01 : v > it[k] ? 0.15 : 0.5); it[k] = v; } }
    const slow = ts < 0.6; if (it.slow !== slow) { it.slow = slow; for (const n of it.src) n.playbackRate.setTargetAtTime(slow ? 0.8 : 1, t, 0.12); } // the tape drags in slow motion
  }
  now = scene;
}
// Where the music is as Ivaan hears it: beat from 0 to 1 within the beat, n the beat of the bar, bar the bar of the loop. Null while nothing with a beat is playing.
const pulse = { beat: 0, n: 0, bar: 0 };
export function beatNow() {
  const it = on[now], b = MORE.BEAT[now]; if (!it || !b) return null; const len = SCORE[now].len, p = (it.pos - (ac.outputLatency || 0) + len) % len * b.bpm / 60;
  pulse.beat = p % 1; pulse.n = Math.floor(p) % b.bar; pulse.bar = Math.floor(p / b.bar); return pulse;
}
