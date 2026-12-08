// Moonkick — the match: phases, control, kicks, goals, the clock, and
// the full-time whistle. 3v3, one 90-second half, low gravity, oxygen
// for sprints. The human plays the LUNA outfield player nearest the ball;
// the other five astronauts are AI.
import { VIEW, WORLD, PITCH, PITCH_CX, PITCH_CY, MATCH_SECONDS, BALL, PLAYER, GOAL_CELEBRATION } from './config.js';
import { World } from './world.js';
import { Ball } from './ball.js';
import { Player, separate } from './player.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { Renderer } from './render.js';
import { clamp, dist2 } from './rng.js';

export class Game {
  constructor(canvas, seed) {
    this.canvas = canvas;
    this.seed = seed ?? Math.floor(Math.random() * 1e9);
    this.input = new Input(canvas);
    this.sound = new Sound();
    this.renderer = new Renderer(canvas, this);
    this.time = 0;
    this.phase = 'title'; // title | playing | goal | fulltime | paused
    this.message = '';
    this.messageT = 0;
    this.shake = 0;
    this.goalT = 0;
    this.lastScorer = null; // 'luna' | 'ember' | null
    this.startMatch();
  }

  reseed(seed) {
    this.seed = seed;
    this.startMatch();
  }

  startMatch() {
    this.world = new World(this.seed);
    this.ball = new Ball();
    this.players = [];
    for (const team of ['luna', 'ember']) {
      const roles = ['striker', 'mid', 'keeper'];
      roles.forEach((role, i) => this.players.push(new Player(team, role, i)));
    }
    this.score = { luna: 0, ember: 0 };
    this.shots = { luna: 0, ember: 0 };
    this.goalsBy = {}; // player key -> goals, for the best-player line
    this.matchTime = 0;
    this.phase = 'title';
    this.time = 0;
    this.message = '';
    this.messageT = 0;
    this.shake = 0;
    this.goalT = 0;
    this.lastScorer = null;
    this.lastKicker = null;
    this.kickoff('luna');
  }

  get clockLeft() {
    return Math.max(0, MATCH_SECONDS - this.matchTime);
  }

  get controlled() {
    return this.players.find((p) => p.controlled) || null;
  }

  // Put everyone on their home spots; the conceding team kicks off.
  kickoff(team) {
    for (const p of this.players) p.reset();
    this.ball.reset();
    if (team === 'ember') {
      // EMBER kicks off: their striker starts behind the ball.
      const s = this.players.find((p) => p.team === 'ember' && p.role === 'striker');
      s.x = PITCH_CX - 40;
      s.y = PITCH_CY;
    } else {
      const s = this.players.find((p) => p.team === 'luna' && p.role === 'striker');
      s.x = PITCH_CX - 40;
      s.y = PITCH_CY;
    }
    this.pickControlled();
  }

  // Control follows the LUNA outfield player nearest the ball.
  pickControlled() {
    let best = null;
    let bestD = Infinity;
    for (const p of this.players) {
      p.controlled = false;
      if (p.team !== 'luna' || p.role === 'keeper') continue;
      const d = dist2(p.x, p.y, this.ball.x, this.ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    if (best) best.controlled = true;
  }

  // One kick from player p toward (tx, ty). Counts as a shot when it is
  // a real attempt on goal.
  doKick(p, tx, ty, power, lift) {
    if (p.kickCooldown > 0 || !p.nearBall(this.ball)) return false;
    p.kickCooldown = PLAYER.kickCooldown;
    this.ball.kick(tx, ty, power, lift);
    this.ball.lastTouch = p.team;
    this.lastKicker = p;
    this.world.puff(this.ball.x, this.ball.y, 7);
    this.sound.kick();
    const goal = p.attackGoal;
    const dGoal = Math.hypot(goal.x - p.x, goal.y - p.y);
    const towardGoal = (tx - p.x) * (goal.x - p.x) + (ty - p.y) * (goal.y - p.y) > 0;
    if (power >= 480 && dGoal < 520 && towardGoal) {
      this.shots[p.team] += 1;
    }
    return true;
  }

  // One fixed step. Input is read here so the autopilot (shots) can drive
  // the same path by writing into game.input first.
  step(dt) {
    this.time += dt;
    if (this.messageT > 0) this.messageT -= dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.2);
    this.world.step(dt);

    if (this.phase === 'title') {
      if (this.input.wasPressed('Enter') || this.input.wasPressed(' ') || this.input.mouse.down) {
        this.phase = 'playing';
        this.sound.whistle();
        this.toast('Kick-off! Chase the ball — Space shoots toward your mouse.', 3);
      }
      this.input.endFrame();
      return;
    }
    if (this.phase === 'paused') {
      if (this.input.wasPressed('p') || this.input.wasPressed('P')) this.phase = 'playing';
      this.input.endFrame();
      return;
    }
    if (this.phase === 'fulltime') {
      if (this.input.wasPressed('r') || this.input.wasPressed('R') || this.input.wasPressed('Enter')) {
        this.startMatch();
        this.phase = 'playing';
      }
      this.input.endFrame();
      return;
    }
    if (this.phase === 'goal') {
      this.goalT -= dt;
      // The ball rests in the net while the banner is up.
      this.ball.vx = 0;
      this.ball.vy = 0;
      this.ball.vz = 0;
      if (this.goalT <= 0) {
        this.kickoff(this.lastScorer === 'luna' ? 'ember' : 'luna');
        this.phase = 'playing';
      }
      this.input.endFrame();
      return;
    }

    // --- playing ---
    if (this.input.wasPressed('p') || this.input.wasPressed('P')) {
      this.phase = 'paused';
      this.input.endFrame();
      return;
    }
    if (this.input.wasPressed('m') || this.input.wasPressed('M')) {
      this.sound.toggleMute();
    }
    this.matchTime += dt;

    // The human: WASD/arrows move, Shift sprints (burns O2), Space or a
    // click shoots toward the mouse.
    const k = this.input.keys;
    let ax = 0;
    let ay = 0;
    if (k.has('a') || k.has('ArrowLeft')) ax -= 1;
    if (k.has('d') || k.has('ArrowRight')) ax += 1;
    if (k.has('w') || k.has('ArrowUp')) ay -= 1;
    if (k.has('s') || k.has('ArrowDown')) ay += 1;
    const sprint = k.has('Shift');
    const ctrl = this.controlled;
    if (ctrl) {
      ctrl.moveToward(ctrl.x + ax * 100, ctrl.y + ay * 100, dt, sprint);
      if (ctrl.sprinting) this.world.puff(ctrl.x, ctrl.y + 12, 1);
      const shoot = this.input.wasPressed(' ') || this.input.mouse.down;
      if (shoot) {
        const aim = this.input.mouse.inWorld;
        const dx = aim.x - ctrl.x;
        const dy = aim.y - ctrl.y;
        const far = Math.hypot(dx, dy) > 60;
        // A click right on top of the player is a soft pass to a mate.
        if (far) this.doKick(ctrl, aim.x, aim.y, BALL.kickSpeed, BALL.kickLift);
        else this.doKick(ctrl, ctrl.x + ctrl.vx, ctrl.y + ctrl.vy, BALL.passSpeed, 40);
      }
    }

    // The AI five.
    for (const p of this.players) {
      if (p.controlled) continue;
      const mates = this.players.filter((q) => q.team === p.team && q !== p);
      const t = p.aiTarget(this.ball, mates, this.players.filter((q) => q.team !== p.team));
      p.moveToward(t.x, t.y, dt, t.sprint);
      const shot = p.aiShoot(this.ball);
      if (shot && p.kickCooldown <= 0) {
        this.doKick(p, shot.x, shot.y, shot.power, shot.lift);
      }
    }

    // Control follows the play: switch when another LUNA outfielder is
    // clearly closer to the ball.
    this.pickControlled();

    // Players nudge the ball when they run into it; keepers reach further.
    for (const p of this.players) {
      this.ball.dribble(p.x, p.y, p.vx, p.vy, p.role === 'keeper' ? 12 : 0);
    }
    // Players never stand in one spot.
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        separate(this.players[i], this.players[j]);
      }
    }

    // The ball flies, bounces off the dust, and may cross a goal line.
    this.ball.step(dt, (b) => {
      this.world.puff(b.x, b.y, 4);
      this.sound.bounce();
    });
    const scored = this.ball.collideWalls();
    if (scored) this.onGoal(scored);

    // Full time: the whistle blows at 00:00.
    if (this.clockLeft <= 0 && this.phase === 'playing') {
      this.phase = 'fulltime';
      this.sound.whistle(true);
      this.sound.win();
    }
    this.input.endFrame();
  }

  onGoal(team) {
    this.score[team] += 1;
    const scorer = (this.lastKicker && this.lastKicker.team === team)
      ? this.lastKicker
      : this.players.find((p) => p.team === team && p.role === 'striker');
    if (scorer) {
      const key = `${team}-${scorer.role}`;
      this.goalsBy[key] = (this.goalsBy[key] || 0) + 1;
    }
    this.lastScorer = team;
    this.phase = 'goal';
    this.goalT = GOAL_CELEBRATION;
    this.shake = 0.8;
    this.sound.goal();
    this.world.puff(this.ball.x, this.ball.y, 14);
    this.toast(team === 'luna' ? 'GOAL! LUNA scores on the Moon!' : 'GOAL! EMBER scores.', GOAL_CELEBRATION);
  }

  toast(text, seconds = 2.4) {
    this.message = text;
    this.messageT = seconds;
  }

  bestPlayer() {
    let best = null;
    let bestGoals = 0;
    for (const [key, goals] of Object.entries(this.goalsBy)) {
      if (goals > bestGoals) { bestGoals = goals; best = key; }
    }
    if (!best) return null;
    const [team, role] = best.split('-');
    return { team, role, goals: bestGoals };
  }

  render() {
    this.renderer.render();
  }

  snapshot() {
    return {
      phase: this.phase,
      clock: +this.clockLeft.toFixed(1),
      score: { ...this.score },
      shots: { ...this.shots },
      ball: { x: Math.round(this.ball.x), y: Math.round(this.ball.y), z: Math.round(this.ball.z), trail: this.ball.trail.length },
      controlled: this.controlled ? `${this.controlled.team}-${this.controlled.role}` : null,
      o2: this.controlled ? Math.round(this.controlled.o2) : null,
    };
  }
}
