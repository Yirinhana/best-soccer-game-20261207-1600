// Synthesised WebAudio effects — no audio files, no network. Everything
// is an oscillator through a gain envelope; mute with M.
export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  tone(freq, dur, type = 'sine', vol = 0.12, when = 0, slideTo = null) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  kick() {
    // A boot on the ball: low thump with a short pop.
    this.tone(140, 0.12, 'sine', 0.16, 0, 60);
    this.tone(900, 0.05, 'square', 0.04);
  }

  bounce() {
    this.tone(180, 0.08, 'sine', 0.05, 0, 90);
  }

  goal() {
    // Crowd-ish cheer: a rising whistle plus a little fanfare.
    this.tone(880, 0.5, 'sine', 0.08, 0, 1320);
    [523.25, 659.25, 783.99].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.09, 0.08 + i * 0.1));
  }

  whistle(long = false) {
    // The referee's pea whistle: two short blasts, or one long one.
    if (long) {
      this.tone(2200, 0.7, 'square', 0.05);
      this.tone(2200, 0.7, 'square', 0.05, 0.8);
    } else {
      this.tone(2200, 0.16, 'square', 0.05);
      this.tone(2200, 0.16, 'square', 0.05, 0.2);
    }
  }

  win() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.4, 'sine', 0.1, i * 0.12));
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
