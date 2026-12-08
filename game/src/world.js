// The lunar plain: stars, Earth in the sky, craters pocking the pitch,
// and the dust that kicks up behind a sprint or a shot. Everything is
// seeded, so a screenshot seed rebuilds the same plain.
import { WORLD, PITCH } from './config.js';
import { mulberry32, range } from './rng.js';

export class World {
  constructor(seed) {
    this.seed = seed;
    this.rng = mulberry32(seed);
    const rng = this.rng;
    // Stars in the black surround.
    this.stars = [];
    for (let i = 0; i < 260; i++) {
      this.stars.push({
        x: rng() * WORLD.width,
        y: rng() * WORLD.height,
        r: range(rng, 0.5, 1.9),
        tw: rng() * Math.PI * 2,
      });
    }
    // Craters on the pitch: dark rings, kept clear of the centre circle
    // and the penalty boxes so the lines stay readable.
    this.craters = [];
    for (let i = 0; i < 26; i++) {
      const x = PITCH.x + 70 + rng() * (PITCH.w - 140);
      const y = PITCH.y + 50 + rng() * (PITCH.h - 100);
      const nearCentre = Math.hypot(x - (PITCH.x + PITCH.w / 2), y - (PITCH.y + PITCH.h / 2)) < 110;
      const inBox = (x < PITCH.x + 190 || x > PITCH.x + PITCH.w - 190)
        && Math.abs(y - (PITCH.y + PITCH.h / 2)) < 150;
      if (nearCentre || inBox) continue;
      this.craters.push({ x, y, r: range(rng, 9, 30), shade: 0.5 + rng() * 0.4 });
    }
    // Dust puffs: {x, y, r, t, life, col}.
    this.dust = [];
  }

  puff(x, y, n, col = 'rgba(190,190,200,0.5)') {
    for (let i = 0; i < n; i++) {
      if (this.dust.length >= 90) this.dust.shift();
      const a = this.rng() * Math.PI * 2;
      const s = 12 + this.rng() * 34;
      this.dust.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        r: 3 + this.rng() * 5, t: 0, life: 0.5 + this.rng() * 0.4, col,
      });
    }
  }

  step(dt) {
    for (const d of this.dust) {
      d.t += dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= (1 - 2.2 * dt);
      d.vy *= (1 - 2.2 * dt);
    }
    this.dust = this.dust.filter((d) => d.t < d.life);
  }
}
