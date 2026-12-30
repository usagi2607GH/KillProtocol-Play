// Perks and the implant stations that hand them out. No level has a station yet.
export const PERKS = {
  fall: ['Free runner', 'Wall running restores charge. A kill in mid-air refills the magazine.'],
  read: ['Cold read', 'Headshots deal 40% more and return double charge.'],
  scar: ['Scar tissue', '40 more health. Below a third, you slowly recover.'],
  hands: ['Quick hands', 'Reload twice as fast.'],
  debt: ['Debt collector', 'Each kill restores 12 health.'],
  drive: ['Overdrive', 'While time is slowed, your shots deal 35% more.'],
};
export const STATIONS = [
  { perks: ['fall', 'read', 'scar'], skill: 'chain', skillText: 'New skill: Killchain. Ready it and up to three enemies near the crosshair are marked. Cast it and time stops while you shoot each one.' },
  { perks: ['hands', 'debt', 'drive'], skill: 'pulse', skillText: 'New skill: Pulse. Ready it, aim at the ground, and cast a shock that stuns everyone in the circle and shorts out shields.' },
];
