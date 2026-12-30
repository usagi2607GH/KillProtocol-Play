// Fetches and decodes the recordings in game/audio. Everything here is optional: until a file is in, or if it never comes, audio.js falls back to the synthesised sounds.
import { EFFECTS, STINGS } from './marks.js'; import { MORE } from './vespermarks.js';
const RATE = 44100, OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, CLICK = 2000 / RATE;
let tool = null; const files = new Map();
export function decoded(name) { // a promise of the file's samples, or of null
  if (!files.has(name)) files.set(name, (async () => { try {
    const r = await fetch(new URL(`../audio/${name}.mp3`, import.meta.url)); if (!r.ok) throw 0; const bytes = await r.arrayBuffer(); tool ||= new OC(1, 1, RATE);
    return await new Promise((ok, no) => tool.decodeAudioData(bytes, ok, no)?.catch?.(no)); // the callback form, for older Safari
  } catch { files.delete(name); return null; } })());
  return files.get(name);
}
export const forget = name => files.delete(name);
// Each sprite opens with a click at a known place, which shows how much silence this browser's decoder put in front.
const late = b => { const d = b.getChannelData(0), n = Math.min(d.length, Math.floor(b.sampleRate / 2)); for (let i = 0; i < n; i++) if (Math.abs(d[i]) > 0.4) return i / b.sampleRate - CLICK; return 0; };
export const clips = {}; // name: { b, at: [[start, seconds, loudness], ...] }
const LISTS = { tower: [['effects', EFFECTS], ['stings', STINGS]], vesper: [['vesper-effects', MORE.EFFECTS], ['vesper-stings', MORE.STINGS]] };
export function loadClips(list = 'tower') { for (const [file, map] of LISTS[list]) decoded(file).then(b => { if (!b) return; const o = late(b); for (const k in map) clips[k] = { b, at: map[k].map(([t, d, g]) => [t + o, d, g]) }; }); }
