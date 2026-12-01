// Glowtide render: every pixel is drawn on one canvas — lagoon, skiff,
// wisps, gloom, particles, the HUD and the title / clear / over / win
// screens. The HUD is drawn here so screenshots always show it.

import {
  VIEW_W, VIEW_H, SKIFF_Y, SKIFF_HALF_W, MAX_LIVES,
  WIN_WAVE, FLARE_COOLDOWN, COLOR_HEX, COLOR_GLOW, waveSpec,
} from "./config.js";

// A fixed starfield, seeded once so every frame (and every screenshot)
// draws the same sky.
function mulberry(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry(20261201);
const STARS = Array.from({ length: 90 }, () => ({
  x: rng() * VIEW_W, y: rng() * 300, r: rng() * 1.4 + 0.4, tw: rng() * Math.PI * 2,
}));
const REEDS = Array.from({ length: 26 }, (_, i) => ({
  x: 8 + i * 38 + rng() * 14, h: 26 + rng() * 42, lean: (rng() - 0.5) * 18, hue: rng(),
}));

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawLantern(ctx, x, y, scale, lit) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (lit) {
    ctx.fillStyle = "rgba(255,196,77,0.35)";
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = lit ? "#ffc44d" : "#3a4666";
  ctx.beginPath();
  ctx.moveTo(-6, -8);
  ctx.lineTo(6, -8);
  ctx.lineTo(4, 8);
  ctx.lineTo(-4, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#0a1030";
  ctx.fillRect(-7, -11, 14, 3);
  ctx.fillRect(-4, 8, 8, 3);
  ctx.restore();
}

function drawSkiff(ctx, s, t) {
  const x = s.skiffX;
  const bobY = Math.sin(t * 2.2) * 2;
  ctx.save();
  ctx.translate(x, SKIFF_Y + bobY);
  ctx.rotate(s.skiffTilt);
  // Hull: a little wooden lantern-boat.
  ctx.fillStyle = "#7a4a21";
  ctx.beginPath();
  ctx.moveTo(-SKIFF_HALF_W, -6);
  ctx.lineTo(SKIFF_HALF_W, -6);
  ctx.lineTo(SKIFF_HALF_W - 10, 12);
  ctx.lineTo(-SKIFF_HALF_W + 10, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#9c6a33";
  ctx.fillRect(-SKIFF_HALF_W + 4, -8, SKIFF_HALF_W * 2 - 8, 4);
  // Mast + lantern, the thing the wisps home to.
  ctx.fillStyle = "#5d3a1a";
  ctx.fillRect(-2, -46, 4, 40);
  const glow = 0.5 + 0.3 * Math.sin(t * 3);
  ctx.fillStyle = `rgba(255,196,77,${0.25 + glow * 0.25})`;
  ctx.beginPath();
  ctx.arc(0, -56, 26, 0, Math.PI * 2);
  ctx.fill();
  drawLantern(ctx, 0, -56, 1.15, true);
  ctx.restore();
  // Flare flash washes the scene.
  if (s.flareFlash > 0) {
    ctx.fillStyle = `rgba(190,225,255,${Math.min(0.4, s.flareFlash)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function drawWisp(ctx, w, t) {
  const hex = COLOR_HEX[w.color];
  const pulse = 0.75 + 0.25 * Math.sin(t * 5 + w.bob);
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = COLOR_GLOW[w.color];
  ctx.beginPath();
  ctx.arc(w.x, w.y, w.r + 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hex;
  ctx.beginPath();
  ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  ctx.arc(w.x - w.r * 0.3, w.y - w.r * 0.3, w.r * 0.38, 0, Math.PI * 2);
  ctx.fill();
  // Tail: a short comet streak above the orb.
  ctx.strokeStyle = hex;
  ctx.globalAlpha = 0.5 * pulse;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(w.x, w.y - w.r);
  ctx.lineTo(w.x - w.vx * 0.05, w.y - w.r - 22);
  ctx.stroke();
  ctx.restore();
}

function drawGloom(ctx, g, t) {
  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.rotate(g.spin);
  ctx.fillStyle = COLOR_GLOW.gloom;
  ctx.beginPath();
  ctx.arc(0, 0, g.r + 9, 0, Math.PI * 2);
  ctx.fill();
  // Spiky dark mote with a magenta rim: reads as danger at a glance.
  ctx.fillStyle = "#3d1145";
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const a2 = a + Math.PI / 8;
    const r1 = g.r + 6;
    const r2 = g.r - 3;
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.lineTo(Math.cos(a2) * r2, Math.sin(a2) * r2);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#e34d9b";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#ff5c8a";
  ctx.beginPath();
  ctx.arc(-4, -3, 2.5, 0, Math.PI * 2);
  ctx.arc(5, -2, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHud(ctx, s) {
  // Top bar: wave left, score centre, lantern-lives right.
  ctx.save();
  ctx.fillStyle = "rgba(4,8,24,0.55)";
  ctx.fillRect(0, 0, VIEW_W, 56);
  ctx.fillStyle = "#7fd4ff";
  ctx.font = "bold 20px 'Trebuchet MS', Verdana, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const spec = waveSpec(s.wave);
  ctx.fillText(spec.surge ? `WAVE ${s.wave} — GOLDEN SURGE` : `WAVE ${s.wave}`, 16, 29);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 30px 'Trebuchet MS', Verdana, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`SCORE ${String(Math.max(0, s.score)).padStart(5, "0")}`, VIEW_W / 2, 29);
  // Lives: lantern icons in the top-right corner, spent ones dark.
  for (let i = 0; i < MAX_LIVES; i++) {
    drawLantern(ctx, VIEW_W - 24 - i * 30, 29, 0.9, i < s.lives);
  }
  // Combo + nerve under the score.
  if (s.comboMult > 1) {
    ctx.fillStyle = "#ffc44d";
    ctx.font = "bold 16px 'Trebuchet MS', Verdana, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`COMBO x${s.comboMult}  ·  ${s.comboColor ? s.comboColor.toUpperCase() : ""}`, VIEW_W / 2, 66);
  }
  if (s.brave) {
    ctx.fillStyle = "#ffe066";
    ctx.font = "bold 16px 'Trebuchet MS', Verdana, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("BRAVE — next catch pays double!", VIEW_W / 2, 88);
  }
  // Flare cooldown bar, bottom-left; nerve meter, bottom-right.
  ctx.textAlign = "left";
  ctx.font = "bold 13px 'Trebuchet MS', Verdana, sans-serif";
  const cdFrac = s.flareCd > 0 ? 1 - s.flareCd / FLARE_COOLDOWN : 1;
  ctx.fillStyle = "#8fa3d9";
  ctx.fillText(s.flareCd > 0 ? "FLARE …" : "FLARE READY (Space)", 16, VIEW_H - 34);
  ctx.fillStyle = "rgba(143,163,217,0.25)";
  roundRect(ctx, 16, VIEW_H - 26, 120, 8, 4);
  ctx.fill();
  ctx.fillStyle = cdFrac >= 1 ? "#9fd8ff" : "#5a76c9";
  roundRect(ctx, 16, VIEW_H - 26, 120 * cdFrac, 8, 4);
  ctx.fill();
  ctx.textAlign = "right";
  ctx.fillStyle = "#8fa3d9";
  ctx.fillText("NERVE", VIEW_W - 140, VIEW_H - 34);
  ctx.fillStyle = "rgba(143,163,217,0.25)";
  roundRect(ctx, VIEW_W - 136, VIEW_H - 26, 120, 8, 4);
  ctx.fill();
  ctx.fillStyle = s.brave ? "#ffe066" : "#4de3c2";
  roundRect(ctx, VIEW_W - 136, VIEW_H - 26, 120 * s.nerve, 8, 4);
  ctx.fill();
  // Surge countdown.
  if (spec.surge && s.phase === "play") {
    ctx.fillStyle = "#ffe066";
    ctx.font = "bold 18px 'Trebuchet MS', Verdana, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`SURGE ${Math.max(0, Math.ceil(s.surgeT))}s — catch only gold!`, VIEW_W / 2, 108);
  }
  ctx.restore();
}

function panel(ctx, title, lines, accent) {
  ctx.save();
  const w = 560;
  const h = 92 + lines.length * 34;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2 - 10;
  ctx.fillStyle = "rgba(4,8,24,0.82)";
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = accent;
  ctx.font = "bold 34px 'Trebuchet MS', Verdana, sans-serif";
  ctx.fillText(title, VIEW_W / 2, y + 52);
  ctx.font = "20px 'Trebuchet MS', Verdana, sans-serif";
  ctx.fillStyle = "#ffffff";
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, y + 96 + i * 34));
  ctx.restore();
}

export function draw(ctx, s) {
  const t = s.time;
  ctx.save();
  if (s.shake > 0) {
    ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
  }
  // Night lagoon: deep gradient, stars, moon, water shimmer, reeds.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, "#060a1e");
  sky.addColorStop(0.55, "#0a1030");
  sky.addColorStop(0.8, "#12234d");
  sky.addColorStop(1, "#0b1c38");
  ctx.fillStyle = sky;
  ctx.fillRect(-20, -20, VIEW_W + 40, VIEW_H + 40);
  for (const st of STARS) {
    ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(t * 0.8 + st.tw));
    ctx.fillStyle = "#cfe0ff";
    ctx.fillRect(st.x, st.y, st.r, st.r);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#f4ecd0";
  ctx.beginPath();
  ctx.arc(836, 92, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(244,236,208,0.18)";
  ctx.beginPath();
  ctx.arc(836, 92, 52, 0, Math.PI * 2);
  ctx.fill();
  // Water band at the bottom.
  ctx.fillStyle = "#0d2a4d";
  ctx.fillRect(-20, SKIFF_Y + 26, VIEW_W + 40, VIEW_H - SKIFF_Y - 6);
  ctx.strokeStyle = "rgba(127,212,255,0.25)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const yy = SKIFF_Y + 44 + i * 14;
    ctx.beginPath();
    for (let x = 0; x <= VIEW_W; x += 24) {
      const y = yy + Math.sin(x * 0.02 + t * 1.4 + i * 2) * 3;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Reeds on both banks.
  for (const r of REEDS) {
    ctx.strokeStyle = r.hue > 0.5 ? "#1d5c3f" : "#275c46";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(r.x, VIEW_H);
    ctx.quadraticCurveTo(r.x + r.lean, VIEW_H - r.h * 0.6, r.x + r.lean * 1.6, VIEW_H - r.h);
    ctx.stroke();
  }

  if (s.phase === "title") {
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffe066";
    ctx.font = "bold 64px 'Trebuchet MS', Verdana, sans-serif";
    ctx.fillText("GLOWTIDE", VIEW_W / 2, 190);
    ctx.fillStyle = "#9fd8ff";
    ctx.font = "22px 'Trebuchet MS', Verdana, sans-serif";
    ctx.fillText("Keeper of the Last Lantern", VIEW_W / 2, 228);
    drawSkiff(ctx, { ...s, skiffX: VIEW_W / 2, flareFlash: 0 }, t);
    ctx.fillStyle = "#ffffff";
    ctx.font = "19px 'Trebuchet MS', Verdana, sans-serif";
    ctx.fillText("Catch falling wisps in your lantern light. Dodge the gloom.", VIEW_W / 2, 330);
    ctx.fillStyle = "#ffc44d";
    ctx.fillText("Same colour in a row builds your combo — up to x8.", VIEW_W / 2, 360);
    ctx.fillStyle = "#9fd8ff";
    ctx.fillText("Slip past gloom for near-miss nerve. Space flares it away (−100).", VIEW_W / 2, 390);
    ctx.fillStyle = "#8fa3d9";
    ctx.fillText(`Survive to Wave ${WIN_WAVE} and bring the dawn.  3 lanterns.  Good luck, keeper.`, VIEW_W / 2, 420);
    ctx.fillStyle = s.time % 1 < 0.6 ? "#ffffff" : "#8fa3d9";
    ctx.font = "bold 24px 'Trebuchet MS', Verdana, sans-serif";
    ctx.fillText("Press ENTER or click to play", VIEW_W / 2, 480);
    ctx.restore();
    return;
  }

  for (const w of s.wisps) drawWisp(ctx, w, t);
  for (const g of s.gloom) drawGloom(ctx, g, t);
  drawSkiff(ctx, s, t);

  // Particles.
  for (const p of s.parts) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color === "gloom" ? "#e34d9b" : COLOR_HEX[p.color] || "#ffffff";
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Floating score texts.
  ctx.textAlign = "center";
  for (const ft of s.texts) {
    ctx.globalAlpha = Math.max(0, Math.min(1, ft.life / ft.max));
    ctx.fillStyle = ft.color;
    ctx.font = `bold ${ft.size}px 'Trebuchet MS', Verdana, sans-serif`;
    ctx.fillText(ft.txt, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;

  drawHud(ctx, s);

  if (s.phase === "clear") {
    panel(ctx, `WAVE ${s.wave} CLEAR!`, [`Wave bonus  +${s.clearBonus}`, "The tide grows stronger…"], "#4de3c2");
  } else if (s.phase === "over") {
    panel(ctx, "THE LIGHT GOES OUT", [
      `Final score  ${s.finalScore}`,
      `You reached Wave ${s.finalWave} of ${WIN_WAVE}`,
      `Caught ${s.stats.caught} wisps · ${s.stats.nearMiss} near misses`,
      "Press ENTER to play again",
    ], "#ff6b81");
  } else if (s.phase === "win") {
    panel(ctx, "DAWN BREAKS — YOU WIN!", [
      `Final score  ${s.finalScore}`,
      `All ${WIN_WAVE} waves cleared · ${s.stats.caught} wisps caught`,
      "The lantern is lit. The lagoon is safe.",
      "Press ENTER to play again",
    ], "#ffe066");
  } else if (s.paused) {
    panel(ctx, "PAUSED", ["P to resume · R to restart"], "#9fd8ff");
  }
  ctx.restore();
}
