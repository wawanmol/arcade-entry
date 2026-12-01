// Glowtide sound: every effect is synthesized with the Web Audio API at
// run time. No audio files are shipped and nothing is fetched.

class Synth {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, dur, type = "sine", vol = 0.16, slideTo = 0, delay = 0) {
    if (this.muted || !this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  // Catch pitch climbs with the combo, so a hot streak sounds hot.
  catchWisp(combo) {
    const base = 520 + Math.min(combo, 8) * 55;
    this.tone(base, 0.14, "sine", 0.16);
    this.tone(base * 1.5, 0.18, "triangle", 0.1, 0, 0.03);
  }

  goldWisp() {
    this.tone(880, 0.12, "sine", 0.16);
    this.tone(1318, 0.2, "sine", 0.12, 0, 0.05);
    this.tone(1760, 0.24, "triangle", 0.08, 0, 0.1);
  }

  nearMiss() {
    this.tone(300, 0.16, "sawtooth", 0.05, 620);
  }

  hit() {
    this.tone(160, 0.3, "sawtooth", 0.2, 55);
    this.tone(90, 0.4, "square", 0.1, 40, 0.02);
  }

  flare() {
    this.tone(220, 0.5, "sine", 0.14, 1180);
    this.tone(440, 0.4, "triangle", 0.07, 1320, 0.04);
  }

  waveClear() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.22, "triangle", 0.12, 0, i * 0.07));
  }

  surgeStart() {
    [392, 523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.16, "sine", 0.1, 0, i * 0.05));
  }

  gameOver() {
    [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.4, "triangle", 0.13, 0, i * 0.18));
  }

  win() {
    [523, 659, 784, 1046, 784, 1046, 1318, 1568].forEach((f, i) =>
      this.tone(f, 0.3, "triangle", 0.12, 0, i * 0.11));
  }

  click() {
    this.tone(700, 0.06, "square", 0.06);
  }
}

export const synth = new Synth();
