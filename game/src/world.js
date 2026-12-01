// Glowtide world: the run state, the rain of wisps and gloom, the skiff,
// waves, combo, near-miss nerve, flare, and the win/lose conditions.
// Pure logic: no drawing and no sound calls here, only events returned.

import {
  VIEW_W, VIEW_H, SKIFF_Y, SKIFF_HALF_W, SKIFF_SPEED, MOUSE_SPEED,
  MAX_LIVES, WIN_WAVE, FLARE_COOLDOWN, WISP_COLORS,
  SCORE, waveSpec, waveClearBonus,
} from "./config.js";

let nextId = 1;

export function newRun() {
  return {
    phase: "title", // title | play | clear | over | win
    paused: false,
    score: 0,
    best: 0,
    lives: MAX_LIVES,
    wave: 1,
    skiffX: VIEW_W / 2,
    skiffTilt: 0,
    wisps: [],
    gloom: [],
    parts: [],
    texts: [],
    comboColor: null,
    comboStreak: 0,
    comboMult: 1,
    nerve: 0, // 0..1; full means the next catch pays double (BRAVE)
    brave: false,
    flareCd: 0,
    flareFlash: 0,
    spawnT: 0,
    spawned: 0,
    resolved: 0,
    surgeT: 0,
    clearT: 0,
    clearBonus: 0,
    shake: 0,
    time: 0,
    stats: { caught: 0, missed: 0, nearMiss: 0, flares: 0 },
    finalScore: 0,
    finalWave: 0,
  };
}

export function startRun(s) {
  const fresh = newRun();
  fresh.best = s.best;
  Object.assign(s, fresh);
  s.phase = "play";
  beginWave(s, 1);
}

export function beginWave(s, n) {
  s.wave = n;
  s.spawnT = 0.4;
  s.spawned = 0;
  s.resolved = 0;
  s.surgeT = waveSpec(n).surge ? waveSpec(n).surgeSeconds : 0;
}

function rand(a, b) {
  return a + Math.random() * (b - a);
}

function pickColor() {
  return WISP_COLORS[(Math.random() * WISP_COLORS.length) | 0];
}

function spawnOne(s, spec) {
  const x = rand(30, VIEW_W - 30);
  const gold = Math.random() < spec.goldShare;
  const hostile = !gold && Math.random() < spec.gloomShare;
  const fall = spec.fallBase + rand(-spec.fallSpread, spec.fallSpread);
  if (hostile) {
    s.gloom.push({
      id: nextId++, x, y: -24, vy: fall * rand(0.9, 1.15), vx: rand(-spec.wind, spec.wind),
      r: 15, nearMissed: false, spin: rand(0, Math.PI * 2), spinV: rand(-1.6, 1.6),
    });
  } else {
    s.wisps.push({
      id: nextId++, x, y: -20, vy: fall * rand(0.85, 1.1), vx: rand(-spec.wind * 0.6, spec.wind * 0.6),
      r: gold ? 15 : 12, color: gold ? "gold" : pickColor(), gold,
      bob: rand(0, Math.PI * 2), bobV: rand(1.5, 3),
    });
  }
  s.spawned++;
}

function burst(s, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = rand(speed * 0.3, speed);
    s.parts.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30,
      life: rand(0.35, 0.7), max: 0.7, color, size: rand(2, 4.5),
    });
  }
}

function addText(s, x, y, txt, color, size = 16) {
  s.texts.push({ x, y, txt, color, size, life: 1.1, max: 1.1 });
}

function catchWisp(s, w) {
  const events = [];
  let base = w.gold ? SCORE.gold : SCORE.wisp;
  let mult = 1;
  if (w.gold) {
    mult = s.comboMult;
  } else if (s.comboColor === w.color) {
    s.comboStreak++;
    mult = Math.min(8, s.comboStreak);
  } else {
    s.comboColor = w.color;
    s.comboStreak = 1;
    mult = 1;
  }
  s.comboMult = mult;
  let pts = base * mult;
  if (s.brave) {
    pts *= 2;
    s.brave = false;
    s.nerve = 0;
    addText(s, w.x, w.y - 18, "BRAVE x2!", "#ffe066", 20);
  }
  s.score += pts;
  s.stats.caught++;
  burst(s, w.x, w.y, w.color, w.gold ? 16 : 9, 150);
  addText(s, w.x, w.y - 8, `+${pts}`, w.gold ? "#ffe066" : "#ffffff", w.gold ? 19 : 15);
  if (mult >= 3 && !w.gold) {
    addText(s, s.skiffX, SKIFF_Y - 52, `COMBO x${mult}`, "#ffc44d", 17);
  }
  events.push(w.gold ? "gold" : "catch");
  return events;
}

function loseLife(s, g) {
  const events = ["hit"];
  s.lives--;
  s.shake = 14;
  s.comboColor = null;
  s.comboStreak = 0;
  s.comboMult = 1;
  s.nerve = 0;
  s.brave = false;
  burst(s, s.skiffX, SKIFF_Y, "gloom", 22, 220);
  addText(s, s.skiffX, SKIFF_Y - 60, "LANTERN LOST!", "#ff6b81", 22);
  if (s.lives <= 0) {
    s.phase = "over";
    s.finalScore = s.score;
    s.finalWave = s.wave;
    events.push("over");
  }
  return events;
}

// One simulation step while playing. Returns event names for the sound layer.
export function updatePlay(s, dt, ctl) {
  const events = [];
  s.time += dt;
  const spec = waveSpec(s.wave);

  if (s.flareCd > 0) s.flareCd -= dt;
  if (s.flareFlash > 0) s.flareFlash -= dt;
  if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 40);

  // --- steering: keys move at fixed speed, mouse pulls the skiff ---
  const left = ctl.left;
  const right = ctl.right;
  let target = s.skiffX;
  if (left && !right) target = s.skiffX - SKIFF_SPEED * dt;
  else if (right && !left) target = s.skiffX + SKIFF_SPEED * dt;
  else if (ctl.mouse) target = ctl.mouseX;
  const maxStep = (left || right ? SKIFF_SPEED : MOUSE_SPEED) * dt;
  const dx = target - s.skiffX;
  const step = Math.max(-maxStep, Math.min(maxStep, dx));
  s.skiffX += step;
  s.skiffTilt = Math.max(-0.22, Math.min(0.22, step * 0.02));
  s.skiffX = Math.max(SKIFF_HALF_W, Math.min(VIEW_W - SKIFF_HALF_W, s.skiffX));

  // --- flare: pay score, dissolve every gloom on screen ---
  if (ctl.flare && s.flareCd <= 0) {
    s.flareCd = FLARE_COOLDOWN;
    s.flareFlash = 0.45;
    s.score = Math.max(0, s.score - SCORE.flareCost);
    s.comboColor = null;
    s.comboStreak = 0;
    s.comboMult = 1;
    s.stats.flares++;
    for (const g of s.gloom) burst(s, g.x, g.y, "gloom", 6, 130);
    s.gloom = [];
    addText(s, s.skiffX, SKIFF_Y - 64, `FLARE -${SCORE.flareCost}`, "#9fd8ff", 18);
    events.push("flare");
  }

  // --- spawning ---
  const quotaOpen = s.spawned < spec.quota;
  if (quotaOpen) {
    s.spawnT -= dt;
    if (s.spawnT <= 0) {
      spawnOne(s, spec);
      s.spawnT = spec.interval * rand(0.75, 1.25);
    }
  }
  if (spec.surge) {
    s.surgeT -= dt;
    if (s.surgeT <= 0 && s.phase === "play") {
      endWave(s, events);
      return events;
    }
  }

  // --- wisps: fall, bob, catch or miss ---
  for (let i = s.wisps.length - 1; i >= 0; i--) {
    const w = s.wisps[i];
    w.bob += w.bobV * dt;
    w.y += w.vy * dt;
    w.x += w.vx * dt + Math.sin(w.bob) * 14 * dt;
    if (w.x < 14) w.x = 14;
    if (w.x > VIEW_W - 14) w.x = VIEW_W - 14;
    const caught = Math.abs(w.y - SKIFF_Y) < 30 && Math.abs(w.x - s.skiffX) < SKIFF_HALF_W + 6;
    if (caught) {
      events.push(...catchWisp(s, w));
      s.wisps.splice(i, 1);
      s.resolved++;
      continue;
    }
    if (w.y > VIEW_H + 24) {
      s.wisps.splice(i, 1);
      s.resolved++;
      s.stats.missed++;
      if (!w.gold) {
        s.comboColor = null;
        s.comboStreak = 0;
        s.comboMult = 1;
        addText(s, w.x, VIEW_H - 40, "missed", "#8fa3d9", 13);
      }
    }
  }

  // --- gloom: fall, spin, hit or near-miss ---
  for (let i = s.gloom.length - 1; i >= 0; i--) {
    const g = s.gloom[i];
    g.spin += g.spinV * dt;
    g.y += g.vy * dt;
    g.x += g.vx * dt;
    if (g.x < 16) { g.x = 16; g.vx = Math.abs(g.vx); }
    if (g.x > VIEW_W - 16) { g.x = VIEW_W - 16; g.vx = -Math.abs(g.vx); }
    const ddx = g.x - s.skiffX;
    const ddy = g.y - SKIFF_Y;
    const hit = Math.abs(ddy) < 26 && Math.abs(ddx) < SKIFF_HALF_W - 8;
    if (hit) {
      s.gloom.splice(i, 1);
      s.resolved++;
      events.push(...loseLife(s, g));
      if (s.phase !== "play") return events;
      continue;
    }
    // Near-miss: it slips past close beside the skiff, unharmed.
    if (!g.nearMissed && g.y > SKIFF_Y + 34 && Math.abs(ddx) < 120) {
      g.nearMissed = true;
      s.score += SCORE.nearMiss;
      s.stats.nearMiss++;
      s.nerve = Math.min(1, s.nerve + 1 / 3);
      if (s.nerve >= 1) {
        s.brave = true;
        addText(s, g.x, SKIFF_Y - 70, "BRAVE! next catch x2", "#ffe066", 16);
      } else {
        addText(s, g.x, SKIFF_Y - 44, `near miss +${SCORE.nearMiss}`, "#9fd8ff", 14);
      }
      events.push("near");
    }
    if (g.y > VIEW_H + 30) {
      s.gloom.splice(i, 1);
      s.resolved++;
    }
  }

  // --- particles and floating texts ---
  for (let i = s.parts.length - 1; i >= 0; i--) {
    const p = s.parts[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
    if (p.life <= 0) s.parts.splice(i, 1);
  }
  for (let i = s.texts.length - 1; i >= 0; i--) {
    const t = s.texts[i];
    t.life -= dt;
    t.y -= 34 * dt;
    if (t.life <= 0) s.texts.splice(i, 1);
  }

  // --- wave ends when the quota resolved and the sky is empty ---
  if (!spec.surge && s.spawned >= spec.quota && s.wisps.length === 0 && s.gloom.length === 0) {
    endWave(s, events);
  }
  return events;
}

function endWave(s, events) {
  const bonus = waveClearBonus(s.wave);
  s.score += bonus;
  s.clearBonus = bonus;
  s.clearT = 1.9;
  s.phase = "clear";
  events.push(s.wave % 5 === 0 ? "surgeDone" : "clear");
  if (s.wave >= WIN_WAVE) {
    s.phase = "win";
    s.finalScore = s.score;
    s.finalWave = s.wave;
    events.push("win");
  }
}

export function updateClear(s, dt) {
  s.time += dt;
  s.clearT -= dt;
  for (let i = s.parts.length - 1; i >= 0; i--) {
    const p = s.parts[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
    if (p.life <= 0) s.parts.splice(i, 1);
  }
  for (let i = s.texts.length - 1; i >= 0; i--) {
    const t = s.texts[i];
    t.life -= dt;
    t.y -= 34 * dt;
    if (t.life <= 0) s.texts.splice(i, 1);
  }
  if (s.clearT <= 0 && s.phase === "clear") {
    s.phase = "play";
    beginWave(s, s.wave + 1);
  }
}
