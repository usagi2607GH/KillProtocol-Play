// The two difficulty tiers. Everything that differs between them is here; the rest of the game reads `rule`, which is the tier being played.
export const TIERS = {
  normal: {
    id: 'normal', name: 'Normal', text: 'Room for mistakes.',
    dmg: { grunt: 1, smg: 1, shot: 1, boss: 1 }, blast: 1, doc: 1, guard: 0.45, // how much harder guns, blasts and Dr. Lindqvist hit, and the share of damage taken while striking
    meds: 4, inject: 0, sparse: [], // injectors carried, seconds with both hands busy to use one, and which injectors of level 1 are left out
    sight: 1, alarm: 8, wary: false, flank: false, slips: false, // how far guards see, seconds of fighting before the alarm, whether they stay on edge after it and work together, and whether one who lost the player can be taken from behind
    refill: 100, kill: 16, skilled: 16, silent: 16, silentCd: 0, medEvery: 0, chainCd: 22, // charge comes back by itself up to this much; charge for a kill, for a headshot or execution, and for one nobody noticed; what a silent kill takes off Killchain; how many silent kills for an injector
    dodge: 0, knee: 0, armor: 1, exec: 900, // Dr. Lindqvist: charge for dodging his charge and for dropping him to a knee, damage that gets through in the dark, and what an execution takes
    keepHealth: false, clean: false, rated: false,
    touch: { range: 34, track: 13, lead: 0.9, settle: 0.12, lose: 1.4, next: true, head: true, cover: 3.4 }, // help on a touch screen, for lockon.js: how far a lock reaches, how fast the view follows and how much of their running it makes up for, seconds on target before it fires by itself, seconds out of sight before it lets go, whether it moves on after a kill and stays on the head, and how far Ivaan runs to cover
  },
  hard: {
    id: 'hard', name: 'Challenging', text: 'A few hits kill you. Silent kills, headshots and executions earn your charge.',
    dmg: { grunt: 2.5, smg: 2, shot: 13 / 6, boss: 12 / 7 }, blast: 1.5, doc: 1.6, guard: 1,
    meds: 2, inject: 1.5, sparse: [2, 4, 5],
    sight: 1.25, alarm: 5, wary: true, flank: true, slips: true,
    refill: 30, kill: 10, skilled: 25, silent: 35, silentCd: 8, medEvery: 4, chainCd: 30,
    dodge: 20, knee: 40, armor: 0.7, exec: 1100,
    keepHealth: true, clean: true, rated: true,
    touch: { range: 24, track: 9, lead: 0.5, settle: 0.35, lose: 0.7, next: false, head: false, cover: 2.2 },
  },
};
export let rule = TIERS.normal;
export const setTier = id => { rule = TIERS[id] || TIERS.normal; };
export const LEAST = 50; // health a checkpoint gives back at the very least on Challenging

// The rating at the end of a run on Challenging.
export const RANKS = ['Survivor', 'Operative', 'Professional', 'Ghost'];
export function rate({ silent, alarms, taken, deaths }) {
  const n = 60 + 3 * Math.min(10, silent) - 15 * deaths - 10 * alarms - taken / 20;
  return n >= 80 && !deaths && !alarms ? 3 : n >= 60 ? 2 : n >= 35 ? 1 : 0;
}
