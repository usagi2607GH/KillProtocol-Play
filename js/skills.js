// The four action skills, in slot order. With keys or touch each is readied first, then cast with the attack button. A controller selects one and casts it with LB. game.js keeps the live fields up to date.
export const SKILLS = [
  { id: 'slow', name: 'Overclock', key: '1', cdMax: 0, cost: 15, cd: 0, have: true, on: false }, // cost: charge per second while it runs
  { id: 'chain', name: 'Killchain', key: '2', cdMax: 22, cost: 0, cd: 0, have: false, on: false },
  { id: 'pulse', name: 'Pulse', key: '3', cdMax: 13, cost: 0, cd: 0, have: false, on: false },
  { id: 'echo', name: 'Echo', key: '4', cdMax: 18, cost: 0, cd: 0, have: true, on: false },
  { id: 'blood', name: 'blood bag', key: 'G', cdMax: 1, cost: 0, cd: 0, have: false, on: false }, // not a skill, but it is aimed and thrown like one. Level 1 only
];
export const SKILL = Object.fromEntries(SKILLS.map(s => [s.id, s]));
export const REACH = { range: 14, pulse: 6.5, chain: 40, chainDark: 14, echo: 7, echoBoss: 3.5 }; // metres (Killchain marks nobody far away in the blackout), then how many seconds the decoy fools people
