// The ball: a top-down disc with a real height. Low lunar gravity keeps
// it hanging in long arcs; the shadow stays on the dust and the ball draws
// above it, so the arc reads at a glance.
import { BALL, PITCH, PITCH_CX, PITCH_CY } from './config.js';
import { clamp, dist2 } from './rng.js';

export class Ball {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = PITCH_CX;
    this.y = PITCH_CY;
    this.z = 0; // height above the dust
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.spin = 0;
    this.lastTouch = null; // team key of the last kicker
    this.trail = []; // recent ground positions, for the arc streak
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  step(dt, onBounce) {
    // Ground friction when rolling, light drag while airborne.
    const drag = this.z > 1 ? Math.exp(-BALL.airDrag * dt) : Math.exp(-BALL.groundFriction * dt);
    this.vx *= drag;
    this.vy *= drag;
    const sp = this.speed;
    if (sp > BALL.maxSpeed) {
      this.vx = (this.vx / sp) * BALL.maxSpeed;
      this.vy = (this.vy / sp) * BALL.maxSpeed;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Height: lunar gravity, slow fall, a soft bounce.
    if (this.z > 0 || this.vz !== 0) {
      this.vz -= BALL.gravity * dt;
      this.z += this.vz * dt;
      if (this.z <= 0) {
        this.z = 0;
        if (this.vz < -50) {
          if (onBounce) onBounce(this);
          this.vz = -this.vz * BALL.bounce;
        } else {
          this.vz = 0;
        }
      }
    }
    this.spin += sp * dt * 0.02;
    // Trail only while the ball is really moving, so the arc streak means
    // something.
    if (sp > 120) {
      this.trail.unshift({ x: this.x, y: this.y, z: this.z, t: 0 });
      if (this.trail.length > 14) this.trail.pop();
    } else if (this.trail.length > 0) {
      this.trail.pop();
    }
    for (const p of this.trail) p.t += dt;
  }

  // Kick toward (tx, ty) with the given power and lift. Returns nothing;
  // the caller records the shot.
  kick(tx, ty, power, lift) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const d = Math.hypot(dx, dy) || 1;
    this.vx = (dx / d) * power;
    this.vy = (dy / d) * power;
    this.vz = lift;
  }

  // Keep the ball inside the pitch. Returns 'luna' when LUNA scores
  // (ball crossed the right line), 'ember' when EMBER scores, else null.
  // The goal mouth is open; the rest of the line is a wall.
  collideWalls() {
    const r = BALL.radius;
    const top = PITCH.y + r;
    const bottom = PITCH.y + PITCH.h - r;
    if (this.y < top) { this.y = top; this.vy = Math.abs(this.vy) * 0.6; }
    if (this.y > bottom) { this.y = bottom; this.vy = -Math.abs(this.vy) * 0.6; }
    const mouthTop = PITCH_CY - PITCH.goalMouth / 2;
    const mouthBottom = PITCH_CY + PITCH.goalMouth / 2;
    const inMouth = this.y > mouthTop && this.y < mouthBottom;
    const left = PITCH.x + r;
    const right = PITCH.x + PITCH.w - r;
    if (this.x < left) {
      if (inMouth && this.z < 26) return 'ember';
      this.x = left;
      this.vx = Math.abs(this.vx) * 0.6;
    }
    if (this.x > right) {
      if (inMouth && this.z < 26) return 'luna';
      this.x = right;
      this.vx = -Math.abs(this.vx) * 0.6;
    }
    return null;
  }

  // A player standing on the ball dribbles it: the ball rests just
  // outside the player and takes a share of their motion, so it can be
  // carried up the pitch. A fast ball does not get absorbed — it bounces
  // off the player, so a keeper can save a shot instead of swallowing it.
  // `reach` is extra arm's length: keepers dive, so theirs is longer.
  dribble(px, py, pvx, pvy, reach = 0) {
    const d2 = dist2(this.x, this.y, px, py);
    const minD = BALL.radius + 15 + reach;
    if (this.z > 26 || d2 > minD * minD) return;
    const d = Math.sqrt(d2) || 1;
    const nx = (this.x - px) / d;
    const ny = (this.y - py) / d;
    // Positional correction: rest the ball exactly at the player's edge.
    this.x = px + nx * minD;
    this.y = py + ny * minD;
    if (this.speed > 260) {
      // Reflect the part of the velocity heading into the player.
      const vn = this.vx * nx + this.vy * ny;
      if (vn < 0) {
        this.vx -= 1.5 * vn * nx;
        this.vy -= 1.5 * vn * ny;
      }
      this.vx += pvx * 0.3;
      this.vy += pvy * 0.3;
    } else {
      this.vx = this.vx * 0.6 + pvx * 0.6;
      this.vy = this.vy * 0.6 + pvy * 0.6;
    }
    this.x = clamp(this.x, PITCH.x + BALL.radius, PITCH.x + PITCH.w - BALL.radius);
    this.y = clamp(this.y, PITCH.y + BALL.radius, PITCH.y + PITCH.h - BALL.radius);
  }
}
