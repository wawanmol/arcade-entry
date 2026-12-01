// Glowtide tuning: every number that shapes difficulty lives here, so a
// wave can be rebalanced by editing this file alone.

export const VIEW_W = 960;
export const VIEW_H = 640;
export const SKIFF_Y = 566;
export const SKIFF_HALF_W = 52;
export const SKIFF_SPEED = 430;
export const MOUSE_SPEED = 980;
export const MAX_LIVES = 3;
export const WIN_WAVE = 10;
export const FLARE_COOLDOWN = 6;
export const FLARE_COST = 100;

export const WISP_COLORS = ["amber", "teal", "violet"];
export const COLOR_HEX = {
  amber: "#ffc44d",
  teal: "#4de3c2",
  violet: "#b78cff",
  gold: "#ffe066",
  gloom: "#8b2f5c",
};
export const COLOR_GLOW = {
  amber: "rgba(255,196,77,0.55)",
  teal: "rgba(77,227,194,0.55)",
  violet: "rgba(183,140,255,0.55)",
  gold: "rgba(255,224,102,0.65)",
  gloom: "rgba(227,77,155,0.5)",
};

export const SCORE = {
  wisp: 10,
  gold: 50,
  nearMiss: 25,
  flareCost: FLARE_COST,
};

// Wave n: how fast things fall, how often they spawn, how much of the
// rain is hostile, and how many wisps must resolve before the wave ends.
// Every 5th wave is a Golden Surge: only gold wisps, no gloom, pure greed.
export function waveSpec(n) {
  const surge = n % 5 === 0;
  return {
    surge,
    interval: surge ? 0.42 : Math.max(0.34, 1.08 - n * 0.07),
    fallBase: surge ? 150 : 92 + n * 13,
    fallSpread: 46,
    gloomShare: surge ? 0 : Math.min(0.46, 0.14 + n * 0.032),
    goldShare: surge ? 1 : 0.05 + n * 0.004,
    quota: surge ? 26 : 13 + n * 4,
    wind: surge ? 0 : Math.min(46, 8 + n * 4),
    surgeSeconds: 18,
  };
}

export function waveClearBonus(n) {
  return 100 + 25 * n;
}
