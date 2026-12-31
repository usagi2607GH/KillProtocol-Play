// Sound. The effects are layered recordings (game/audio, built by audio/effects.py) and the music is in score.js. sfx.js holds synthesised versions that stand in until the recordings are loaded.
import { SFX, SR, take } from './sfx.js';
import { PLACE } from './marks.js';
import { clips, loadClips, decoded } from './bank.js';
import { connectScore, stepScore } from './score.js'; import { MORE } from './vespermarks.js';
let ac, out, lp, near, room, noise, muted = false, music;
const VOLUME = 0.8, MUSIC = 0.6;
export const sound = { heat: 0, scene: 'menu', edge: 0, wall: 0 }; // scene: which music. heat: how close the fight is. edge: how far the last fight has come.
loadClips(); decoded('menu-all');

// Takes are drawn a few at a time while the menu is up, so nothing hitches in a fight.
const takes = {}, last = {}, todo = Object.keys(SFX).flatMap(k => Array.from({ length: SFX[k][1] }, (_, i) => [k, i]));
const draw = (k, i) => (takes[k] ||= [])[i] ||= take(k, i);
(function ahead() { const t = performance.now();
  for (const k in clips) { if (takes[k]) delete takes[k]; for (let i = todo.length - 1; i >= 0; i--) if (todo[i][0] === k) todo.splice(i, 1); } // recordings arrived: drop the synthesised stand-ins, sample() never uses them once clips[k] exists
  while (todo.length && performance.now() - t < 5) draw(...todo.shift()); if (todo.length) setTimeout(ahead, 12); })();

export function startAudio() {
  if (ac) { ac.resume?.(); return; }
  const A = window.AudioContext || window.webkitAudioContext;
  if (!A) return;
  ac = new A(); connectScore(ac, music = ac.createGain());
  out = ac.createGain(); out.gain.value = muted ? 0 : VOLUME;
  const filter = f => { const b = ac.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; b.connect(out); return b; };
  lp = filter(18000); near = filter(18000); // near: what Ivaan does. It stays clearer than the world in slow motion.
  const c = ac.createDynamicsCompressor(), soft = ac.createWaveShaper(), curve = new Float32Array(2049);
  c.threshold.value = -9; c.knee.value = 6; c.ratio.value = 4; c.attack.value = 0.004; c.release.value = 0.12; // slow enough to let the front of a shot through
  for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.38 * Math.tanh((a - 0.6) / 0.38)); }
  soft.curve = curve; out.connect(c); c.connect(soft); soft.connect(ac.destination);
  music.gain.value = MUSIC; music.connect(lp);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // The room: a few hard early reflections, then a short concrete tail.
  const len = Math.floor(ac.sampleRate * 0.9), ir = ac.createBuffer(2, len, ac.sampleRate); room = ac.createConvolver();
  for (let ch = 0; ch < 2; ch++) { const r = ir.getChannelData(ch); let y = 0; for (let i = 0; i < len; i++) { const t = i / ac.sampleRate; y += (Math.random() * 2 - 1 - y) * (0.12 + 0.5 * Math.exp(-t * 9)); r[i] = t < 0.012 ? 0 : y * Math.exp(-t * 8.5); } for (const t of [0.013, 0.021, 0.034, 0.047]) r[Math.floor((t + ch * 0.003) * ac.sampleRate)] += 1.6 * (1 - t * 12); }
  room.buffer = ir; room.connect(lp);
}
export function setMuted(m) { muted = m; if (out) out.gain.value = m ? 0 : VOLUME; }
let slow = 1;
export function setSlow(ts) { slow = 0.55 + 0.45 * ts; if (ac) { lp.frequency.setTargetAtTime(ts < 0.6 ? 1500 : 18000, ac.currentTime, 0.06); near.frequency.setTargetAtTime(ts < 0.6 ? 5200 : 18000, ac.currentTime, 0.06); } }
function hiss(t, dur, freq, q, vol, type = 'bandpass', dest = lp) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; s.loop = true; s.playbackRate.value = slow; f.type = type; f.frequency.value = freq * slow; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur / slow);
  s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random()); s.stop(t + dur / slow + 0.02);
}
function tone(t, dur, a, b, vol, type = 'sine', dest = lp) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(a * slow, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, b * slow), t + dur / slow);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur / slow);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur / slow + 0.02);
}

const GUNS = { pistol: ['brass', 0.42], smg: ['brass', 0.4], silenced: ['brass', 0.42], shotgun: ['hull', 0.5], magnum: ['brass', 0.6], drum: ['brass', 0.4], dmr: ['brass', 0.45] };
export const STANDIN = { magnum: 'shotgun', drum: 'smg', flare: 'silenced', marksman: 'pistol', dmr: 'silenced' }; // what plays while a newer sound has no recording // what each gun throws out, and when it reaches the floor
const WET = { pistol: 0.3, smg: 0.2, shotgun: 0.42, boom: 0.5, glass: 0.3, silenced: 0.3, clang: 0.35, shutter: 0.4, slam2: 0.5, crash: 0.3, growl: 0.4, shriek: 0.5, plink: 0.5, creak: 0.4, scream: 0.5, powerdown: 0.4, ratchet: 0.25, chain: 0.4, thud: 0.4, alarm: 0.3, brass: 0.3, punch: 0.1, elbow: 0.1, kick: 0.16, slash: 0.18, stab: 0.12, block: 0.25, slam: 0.14, pump: 0.14, magdrop: 0.2, land: 0.12 };
Object.assign(WET, { door: 0.35, foedie: 0.35, gasp: 0.2, beep: 0.25, thunder: 0.3 });
const DUCK = { pistol: 0.45, smg: 0.5, shotgun: 0.25, boom: 0.15, punch: 0.45, elbow: 0.45, kick: 0.3, slash: 0.25, stab: 0.2, kill: 0.4, shutter: 0.4, slam2: 0.3, crash: 0.4, growl: 0.5, shriek: 0.4, scream: 0.4, powerdown: 0.2, chain: 0.4 }; Object.assign(WET, MORE.WET); Object.assign(DUCK, MORE.DUCK); // how far the music steps back
function sample(k, vol, { rate = 1, pan = 0, wait = 0, far = false } = {}) {
  const clip = clips[k], count = clip ? clip.at.length : SFX[k][1]; let i = Math.floor(Math.random() * count); if (i === last[k]) i = (i + 1) % count; last[k] = i; // never the same take twice running
  let b = clip?.b || draw(k, i), from = 0, len = 9, g0 = 1; if (clip) [from, len, g0] = clip.at[i]; else if (!(b instanceof AudioBuffer)) { const a = ac.createBuffer(1, b.length, SR); a.copyToChannel(b, 0); b = takes[k][i] = a; }
  const t = ac.currentTime + wait / slow, s = ac.createBufferSource(), g = ac.createGain(), chain = [s, g]; s.buffer = b; s.playbackRate.value = rate * slow * (0.97 + Math.random() * 0.06); g.gain.value = g0 * vol * (0.92 + Math.random() * 0.16);
  let end = s; if (far) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900 + 9000 * vol * vol; end.connect(f); chain.push(f); end = f; } // distance takes the crack off a shot first
  end.connect(g); end = g; if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-0.8, Math.min(0.8, pan)); end.connect(p); chain.push(p); end = p; }
  end.connect(far ? lp : near); if (WET[k]) { const w = ac.createGain(); w.gain.value = WET[k] * (far ? 0.6 : 0.35); end.connect(w); chain.push(w); w.connect(room); }
  s.start(t, from, len); s.onended = () => { for (const n of chain) { try { n.disconnect(); } catch {} } }; const out = g;
  if (DUCK[k] && !far) { const m = music.gain; m.cancelScheduledValues(t); m.setTargetAtTime(MUSIC * DUCK[k], t, 0.008); m.setTargetAtTime(MUSIC, t + 0.09, 0.16); }
  return out;
}
export const hush = g => g?.gain.setTargetAtTime(0, g.context.currentTime, 0.05); // cuts a long sound short: give it what play() returned
const heard = {};
// far: someone else's gun. pan: -1 left to 1 right. last: that was the final round, so the action stays open.
export function play(n, vol = 1, o = {}) {
  if (!ac || muted || vol < 0.02) return;
  if (n === 'mag') n = 'rack'; if (!clips[n] && !SFX[n] && STANDIN[n]) n = STANDIN[n];
  if (n === 'hit' || n === 'head' || n === 'block') { if (ac.currentTime - (heard[n] ?? -1) < 0.03) return; heard[n] = ac.currentTime; } // nine pellets are one hit
  if (clips[n] || SFX[n]) {
    const far = o.far ?? (n in GUNS && vol < 1), it = sample(n, vol, { ...o, far });
    if (n in GUNS && !far) { const [c, w] = GUNS[n]; if (n !== 'smg' || Math.random() < 0.4) sample(c, 1, { wait: w + Math.random() * 0.12, pan: 0.3 }); if (o.last) sample('lock', 1, { wait: 0.06, rate: SIZE[n] }); }
    return it;
  }
  const t = ac.currentTime;
  switch (n) {
    case 'tick': hiss(t, 0.05, 3200, 3, 0.25 * vol); break;
    case 'on': tone(t, 0.5, 900, 110, 0.35 * vol); break;
    case 'off': tone(t, 0.3, 140, 600, 0.22 * vol); break;
    case 'pulse': tone(t, 0.7, 70, 900, 0.5 * vol, 'sawtooth'); hiss(t, 0.5, 3000, 1, 0.5 * vol); break;
    case 'heal': tone(t, 0.25, 330, 660, 0.25 * vol); hiss(t, 0.12, 5000, 3, 0.2 * vol); break;
    case 'pick': tone(t, 0.08, 620, 930, 0.2 * vol, 'triangle'); break;
    case 'door': hiss(t, 0.8, 260, 1.2, 0.6 * vol); tone(t, 0.7, 60, 85, 0.3 * vol, 'sawtooth'); break;
    case 'beep': tone(t, 0.09, 1250, 1250, 0.2 * vol, 'square'); setTimeout(() => ac && !muted && tone(ac.currentTime, 0.14, 1680, 1680, 0.2 * vol, 'square'), 110); break;
    case 'ui': tone(t, 0.06, 740, 740, 0.15 * vol, 'triangle'); break;
  }
}
// Reload: each part sounds as the hands reach it (the beats are those of reload() in motion.js). Call every frame with c.rel; an interrupted reload simply stops.
const SIZE = { pistol: 1, silenced: 1, smg: 0.88, shotgun: 0.76 };
const RELOAD = [[0.01, 'grip'], [0.14, 'magout'], [0.37, 'magdrop'], [0.43, 'pouch'], [0.55, 'scrape'], [0.605, 'magin'], [0.8, 'rack'], [0.9, 'slam']];
let rel = 0;
export function reloadSound(now, gun) {
  if (now < rel) rel = 0;
  for (const [at, k] of RELOAD) if (at > rel && at <= now) play(k, 1, { rate: SIZE[gun] || 1 });
  rel = now;
}
// What a place sounds like. Each one is always running and only its loudness changes: { rain, hum, siren, wind, city }, 0 to 1. Call every frame.
let bed = null, wet = 1, storm = 0;
export function ambient(want) {
  if (!ac) return; if (!bed) bed = { rain: placeBed('rain', 0.5), hum: placeBed('hum', 0.6), wind: placeBed('wind', 0.6), city: placeBed('city', 0.6), club: placeBed('club', 0.7), under: placeBed('under', 0.7), siren: sirenBed(), fire: fireBed() };
  want.wind ??= want.rain * 0.7; want.city ??= 0; want.fire ??= 0; want.club ??= 0; want.under ??= 0; if (want.wall !== undefined && bed.club.w !== want.wall) { bed.club.w = want.wall; bed.club.f.frequency.setTargetAtTime(500 + 15000 * (1 - want.wall) ** 3, ac.currentTime, 0.2); } if (want.rain > 0.02 && Math.abs(want.rain - wet) > 0.02) { wet = want.rain; bed.rain.f.frequency.setTargetAtTime(700 + 15000 * wet * wet, ac.currentTime, 0.2); } // through a wall, rain is only a murmur
  if (want.rain > 0.02 && ac.currentTime > storm) { if (storm) play('thunder', 0.35 + 0.5 * want.rain, { pan: Math.random() * 1.4 - 0.7 }); storm = ac.currentTime + 25 + Math.random() * 45; }
  for (const k in bed) if (Math.abs(bed[k].v - want[k]) > 0.004) { bed[k].v = want[k]; bed[k].g.gain.setTargetAtTime(want[k] * bed[k].full, ac.currentTime, 0.25); }
}
const channel = full => { const g = ac.createGain(); g.gain.value = 0; g.connect(lp); return { g, full, v: 0 }; };
function placeBed(name, full) { const c = channel(full); c.f = ac.createBiquadFilter(); c.f.type = 'lowpass'; c.f.frequency.value = 16000; c.f.connect(c.g); decoded('place-' + name).then(b => { if (!b) return; const s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = 0.15; s.loopEnd = 0.15 + PLACE; s.connect(c.f); s.start(0, 0.15); }); return c; }
function sirenBed() { // two cars, wailing at different speeds
  const c = channel(0.13), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1700; f.connect(c.g); c.g.connect(room);
  for (const [base, deep, rate, v] of [[880, 330, 0.31, 1], [760, 260, 0.44, 0.6]]) { const o = ac.createOscillator(), l = ac.createOscillator(), d = ac.createGain(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = base; l.frequency.value = rate; d.gain.value = deep; g.gain.value = v; l.connect(d); d.connect(o.frequency); o.connect(g); g.connect(f); o.start(); l.start(); }
  return c;
}
function fireBed() { // a low roar, with crackles that never repeat quite the same way
  const c = channel(0.5), n = ac.sampleRate * 7, b = ac.createBuffer(2, n, ac.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let y = 0, z = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; y += (w - y) * 0.018; z += (y - z) * 0.2; d[i] = z * (1.9 + 0.7 * Math.sin(i / n * 6.283 * 5)); } for (let k = 0; k < 95; k++) { const at = Math.floor(Math.random() * (n - 900)), v = 0.05 + 0.4 * Math.random() ** 4, l = 40 + Math.random() * 700; for (let i = 0; i < l; i++) d[at + i] += (Math.random() * 2 - 1) * v * Math.exp(-5 * i / l); } }
  const s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.connect(c.g); s.start(); return c;
}
// A short piece of music that marks a moment: spotted, shown, won, lost, step or wave. rest: seconds before the same one may play again.
const stung = {};
export function sting(n, rest = 0, vol = 1) {
  const c = clips['m-' + n]; if (!ac || muted || !c || ac.currentTime - (stung[n] ?? -99) < rest) return; stung[n] = ac.currentTime;
  const [from, len, g0] = c.at[0], s = ac.createBufferSource(), g = ac.createGain(); s.buffer = c.b; g.gain.value = g0 * vol; s.connect(g); g.connect(lp); s.start(0, from, len); s.onended = () => { try { s.disconnect(); g.disconnect(); } catch {} };
}
let beat = 0;
// Call every frame with the time since the last one, the speed of the world, and Ivaan's health from 0 to 1 while she plays.
export function tickMusic(dt, ts, life = 1) {
  if (!ac) return; stepScore(dt, sound.scene, sound.heat, sound.edge, ts, sound.wall);
  if (life > 0 && life < 0.3 && (beat -= dt) <= 0) { beat = 0.7 + life; play('heart', 1.1 - life * 2); } // her own heart, faster as she fades
}
