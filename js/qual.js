// Shared quality state. game.js sets qual.low from the Quality option (applyQuality);
// the effect modules read it where they draw, so a switch applies without a reload.
export const qual = { low: false };
