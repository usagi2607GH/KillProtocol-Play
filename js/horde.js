// Horde mode: endless waves in the sorting hall, to try out combat. Everything worth tuning is here; game.js runs it.
export const HORDE = {
  first: 3, rest: 6, // seconds before the first wave, and between waves
  gap: 0.55, // seconds between two enemies coming in
  alive: 7, // most enemies standing at once. The rest of the wave waits its turn
  bossEvery: 5, // Holt joins every fifth wave
  attackers: 3, attackersMax: 5, // how many may shoot at once. One more joins every four waves
  smg: 60, shotgun: 14, // spare rounds handed out after each wave
};
// Where they come in. game.js picks one the player can't see.
export const ENTRIES = [[0, -52.5], [-9.6, -52.5], [7.5, -52.3], [-9.6, -24], [-4, -23.6], [5, -23.6], [12, -48], [12, -32]];
export const attackers = n => Math.min(HORDE.attackersMax, HORDE.attackers + Math.floor(n / 4));
export function wave(n) { // the enemies of wave n, in the order they come in
  const boss = n % HORDE.bossEvery === 0, count = Math.min(24, 3 + Math.round((n - 1) * 1.4)) - (boss ? 3 : 0), out = [];
  for (let i = 0; i < count; i++) out.push(n >= 3 && i % 4 === 2 ? 'shot' : n >= 2 && i % 2 === 1 ? 'smg' : 'grunt');
  if (boss) out.splice(1, 0, 'boss');
  return out;
}
