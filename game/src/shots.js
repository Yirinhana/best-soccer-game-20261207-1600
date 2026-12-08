// Screenshot staging for Moonkick. The game reads ?shot=<name>&seed=<n>
// and poses itself for a still: the world is seeded, an autopilot plays
// the real rules forward for a fixed number of steps, and one frame
// renders — so every screenshot is a real render of the game's own code,
// reproducible from its seed.
//
//   ?shot=kickoff   the title screen over the lined-up pitch
//   ?shot=play      mid-match: the ball in a long low-gravity arc
//   ?shot=goal      the GOAL banner, ball in the net, 1-0
//   ?shot=fulltime  the full-time screen with the trophy and stats
//
// With no ?shot parameter the game plays normally and none of this runs.
import { PITCH, PITCH_CX, PITCH_CY } from './config.js';

const STEP = 1 / 60;

// Drive the human's player for one step: chase the ball, dribble toward
// their goal, and shoot at the far corner when in range. Writes straight
// into game.input, the same path a real player's keys take.
function autopilotStep(game) {
  const ctrl = game.controlled;
  const ball = game.ball;
  const input = game.input;
  input.keys.clear();
  input.pressed.clear();
  if (!ctrl || game.phase !== 'playing') return;
  const goal = ctrl.attackGoal;
  const dGoal = Math.hypot(goal.x - ctrl.x, goal.y - ctrl.y);
  const nearBall = ctrl.nearBall(ball);
  // Aim: at the far corner when shooting, at the ball otherwise.
  let tx = ball.x;
  let ty = ball.y;
  let sprint = false;
  if (nearBall && dGoal < 430) {
    const cornerY = ctrl.y < PITCH_CY
      ? PITCH_CY + PITCH.goalMouth / 2 - 22
      : PITCH_CY - PITCH.goalMouth / 2 + 22;
    input.mouse.inWorld = { x: goal.x, y: cornerY };
    input.keys.add(' ');
    input.pressed.add(' ');
    return; // stand and shoot
  }
  if (nearBall) {
    // Dribble up the pitch toward their goal.
    tx = goal.x;
    ty = PITCH_CY + (ctrl.y - PITCH_CY) * 0.5;
    sprint = dGoal > 300 && ctrl.o2 > 50;
  } else {
    const distBall = Math.hypot(ball.x - ctrl.x, ball.y - ctrl.y);
    sprint = distBall > 350 && ctrl.o2 > 50;
  }
  const dx = tx - ctrl.x;
  const dy = ty - ctrl.y;
  if (dx > 12) input.keys.add('d');
  if (dx < -12) input.keys.add('a');
  if (dy > 12) input.keys.add('s');
  if (dy < -12) input.keys.add('w');
  if (sprint) input.keys.add('Shift');
}

// Run the autopilot for `seconds` of game time.
function playFor(game, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    autopilotStep(game);
    game.step(STEP);
    if (game.phase === 'fulltime') break;
  }
}

// Pose the game for the requested shot. Returns the shot name, or null.
export function stageShot(game) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return null;
  const seed = Number(params.get('seed') || '1') || 1;
  game.reseed(seed);

  if (shot === 'kickoff') {
    // Title screen: both teams lined up, Earth overhead, clock 01:30.
    game.phase = 'title';
    game.render();
    return 'kickoff';
  }

  game.phase = 'playing';
  if (shot === 'play') {
    // A real shot, frozen mid-arc: the LUNA striker volleys toward the
    // far corner through the actual kick physics, and the frame is taken
    // half a second later — ball high, trail behind it, dust in the air,
    // the keeper a step away from the line.
    game.matchTime = 13.1; // clock reads 01:17
    const striker = game.players.find((p) => p.team === 'luna' && p.role === 'striker');
    const keeper = game.players.find((p) => p.team === 'ember' && p.role === 'keeper');
    const emberMid = game.players.find((p) => p.team === 'ember' && p.role === 'mid');
    const lunaMid = game.players.find((p) => p.team === 'luna' && p.role === 'mid');
    striker.x = 860;
    striker.y = 300;
    game.ball.x = 880;
    game.ball.y = 310;
    game.ball.z = 0;
    keeper.x = PITCH.x + PITCH.w - 34;
    keeper.y = PITCH_CY - 55;
    emberMid.x = 1000;
    emberMid.y = 250;
    lunaMid.x = 700;
    lunaMid.y = 480;
    game.doKick(striker, PITCH.x + PITCH.w - 40, PITCH_CY + 85, 560, 150);
    // Half a second of flight: the ball is high with a full trail, and
    // has not reached the keeper or the line yet.
    for (let i = 0; i < 30; i++) {
      game.input.keys.clear();
      game.input.pressed.clear();
      game.step(STEP);
      if (game.phase !== 'playing') break;
    }
    game.render();
    return 'play';
  }
  if (shot === 'goal') {
    // Scripted finish, played through the real physics: the LUNA striker
    // volleys from 140 out, the keeper is a step too slow, the net takes it.
    game.matchTime = 47.3; // clock reads 00:43
    game.ball.x = 1080;
    game.ball.y = PITCH_CY;
    game.ball.z = 0;
    game.ball.vx = 620;
    game.ball.vy = 0;
    game.ball.vz = 90;
    const striker = game.players.find((p) => p.team === 'luna' && p.role === 'striker');
    striker.x = 1030;
    striker.y = PITCH_CY + 35;
    const keeper = game.players.find((p) => p.team === 'ember' && p.role === 'keeper');
    keeper.x = PITCH.x + PITCH.w - 70;
    keeper.y = PITCH_CY - 105;
    const mid = game.players.find((p) => p.team === 'ember' && p.role === 'mid');
    mid.x = 1050;
    mid.y = PITCH_CY + 235;
    game.lastKicker = striker;
    let guard = 0;
    while (game.phase === 'playing' && guard < 120) {
      game.input.keys.clear();
      game.input.pressed.clear();
      game.step(STEP);
      guard += 1;
    }
    // Freeze mid-celebration, banner up, ball in the net.
    for (let i = 0; i < 60; i++) {
      game.input.keys.clear();
      game.input.pressed.clear();
      game.step(STEP);
      if (game.phase !== 'goal') break;
    }
    game.render();
    return 'goal';
  }
  if (shot === 'fulltime') {
    // A whole 90-second half, autopilot on both sides, then the whistle.
    // Goal celebrations eat wall-clock, so run until the whistle, not for
    // a fixed number of seconds.
    let steps = 0;
    while (game.phase !== 'fulltime' && steps < 24000) {
      autopilotStep(game);
      game.step(STEP);
      steps += 1;
    }
    game.render();
    return 'fulltime';
  }
  return null;
}
