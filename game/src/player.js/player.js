// The astronauts: one controlled by the player, five by simple AI.
// Each has a home spot; field players chase the ball when they are their
// team's closest to it, keepers guard the line and rush a close ball.
import { PLAYER, PITCH, PITCH_CX, PITCH_CY, TEAMS, HOMES } from './config.js';
import { clamp, dist2 } from './rng.js';

export class Player {
  constructor(team, role, index) {
    this.team = team; // 'luna' | 'ember'
    this.role = role; // 'striker' | 'mid' | 'keeper'
    this.index = index;
    this.reset();
  }

  get teamDef() {
    return TEAMS[this.team];
  }

  // Home spot, mirrored for the team attacking left.
  home() {
    const h = HOMES[this.index];
    if (this.teamDef.attacksRight) return { x: h.x, y: h.y };
    return { x: PITCH.x + PITCH.w - (h.x - PITCH.x), y: h.y };
  }

  get attackGoal() {
    // The goal this team shoots at: {x, y} of its centre.
    return this.teamDef.attacksRight
      ? { x: PITCH.x + PITCH.w, y: PITCH_CY }
      : { x: PITCH.x, y: PITCH_CY };
  }

  get ownGoal() {
    return this.teamDef.attacksRight
      ? { x: PITCH.x, y: PITCH_CY }
      : { x: PITCH.x + PITCH.w, y: PITCH_CY };
  }

  reset() {
    const h = this.home();
    this.x = h.x;
    this.y = h.y;
    this.vx = 0;
    this.vy = 0;
    this.face = this.teamDef.attacksRight ? 0 : Math.PI; // facing the attack
    this.o2 = 100;
    this.sprinting = false;
    this.kickCooldown = 0;
    this.controlled = false; // the human's player
    this.hasBall = false;
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  // Move toward (tx, ty) at up to maxSpeed, with acceleration. Sprint
  // burns O2; without it the player is simply quick.
  moveToward(tx, ty, dt, sprintWanted) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const d = Math.hypot(dx, dy);
    const wantSprint = sprintWanted && this.o2 > 2 && d > 40;
    this.sprinting = wantSprint;
    if (wantSprint) this.o2 = Math.max(0, this.o2 - PLAYER.o2Drain * dt);
    else this.o2 = Math.min(100, this.o2 + PLAYER.o2Regen * dt);
    const max = PLAYER.maxSpeed * (wantSprint ? PLAYER.sprintMult : 1);
    if (d > 4) {
      this.vx += (dx / d) * PLAYER.accel * dt;
      this.vy += (dy / d) * PLAYER.accel * dt;
    }
    const drag = Math.exp(-3.2 * dt);
    this.vx *= drag;
    this.vy *= drag;
    const sp = this.speed;
    if (sp > max) {
      this.vx = (this.vx / sp) * max;
      this.vy = (this.vy / sp) * max;
    }
    if (sp > 12) this.face = Math.atan2(this.vy, this.vx);
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Stay on the pitch (keepers may step a little into their own goal).
    const m = PLAYER.radius;
    const goalAllowance = this.role === 'keeper' ? 26 : 0;
    const minX = this.teamDef.attacksRight ? PITCH.x - goalAllowance : PITCH.x + m;
    const maxX = this.teamDef.attacksRight ? PITCH.x + PITCH.w - m : PITCH.x + PITCH.w + goalAllowance;
    this.x = clamp(this.x, Math.min(minX, PITCH.x + m), Math.max(maxX, PITCH.x + PITCH.w - m));
    this.y = clamp(this.y, PITCH.y + m, PITCH.y + PITCH.h - m);
    if (this.kickCooldown > 0) this.kickCooldown -= dt;
  }

  // Is the ball close enough to kick or dribble?
  nearBall(ball) {
    return ball.z < 26 && dist2(this.x, this.y, ball.x, ball.y) < (PLAYER.dribbleRange + 6) ** 2;
  }

  // AI: pick a target point for this step. `mates` are the team's other
  // players; `foes` the opponents. Returns {x, y, sprint}.
  aiTarget(ball, mates, foes) {
    const goal = this.attackGoal;
    const own = this.ownGoal;
    if (this.role === 'keeper') {
      const dx = ball.x - own.x;
      const dy = ball.y - own.y;
      const distBall = Math.hypot(dx, dy);
      // Rush out only on a slow ball right on the doorstep — a dribble,
      // not a shot. Rushing at a shot just vacates the goal.
      const ballComing = this.teamDef.attacksRight ? ball.vx < -220 : ball.vx > 220;
      const ballSpeed = Math.hypot(ball.vx, ball.vy);
      if (distBall < 90 && ballSpeed < 300) {
        return { x: ball.x, y: ball.y, sprint: true };
      }
      const gx = own.x + (this.teamDef.attacksRight ? 34 : -34);
      // A threatening ball — close and fast — gets tracked tightly and the
      // keeper sprints across; a loose ball gets lazy tracking, so a
      // well-placed corner from close range still beats the line.
      const threatening = distBall < 350 && ballComing;
      const track = threatening ? 0.7 : 0.35;
      const gy = clamp(
        PITCH_CY + (ball.y - PITCH_CY) * track,
        PITCH_CY - PITCH.goalMouth / 2 + 10,
        PITCH_CY + PITCH.goalMouth / 2 - 10,
      );
      return { x: gx, y: gy, sprint: threatening && distBall < 220 };
    }
    // Field players: chase only when closest on the team to the ball.
    let closest = this;
    let best = dist2(this.x, this.y, ball.x, ball.y);
    for (const m of mates) {
      if (m.role === 'keeper') continue;
      const d = dist2(m.x, m.y, ball.x, ball.y);
      if (d < best) { best = d; closest = m; }
    }
    if (closest === this) {
      return { x: ball.x, y: ball.y, sprint: dist2(this.x, this.y, ball.x, ball.y) > 120 * 120 };
    }
    // Support: hold a spot between the ball and our goal, ready for a pass.
    const home = this.home();
    const sx = home.x * 0.55 + ball.x * 0.25 + goal.x * 0.2;
    const sy = clamp(ball.y * 0.6 + home.y * 0.4, PITCH.y + 40, PITCH.y + PITCH.h - 40);
    return { x: sx, y: sy, sprint: false };
  }

  // AI shooting: when the ball is at my feet and the goal is in range,
  // aim at a corner. Returns the aim point, or null.
  aiShoot(ball) {
    if (!this.nearBall(ball)) return null;
    const goal = this.attackGoal;
    const d = Math.hypot(goal.x - this.x, goal.y - this.y);
    if (d > 430) return null;
    // Aim at the far corner, away from the keeper.
    const cornerY = this.y < PITCH_CY
      ? PITCH_CY + PITCH.goalMouth / 2 - 22
      : PITCH_CY - PITCH.goalMouth / 2 + 22;
    return { x: goal.x, y: cornerY, power: 560, lift: 150 };
  }
}

// Push two overlapping players apart so they never stand in one spot.
export function separate(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = PLAYER.radius * 2 - 2;
  if (d >= min || d === 0) return;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
}
