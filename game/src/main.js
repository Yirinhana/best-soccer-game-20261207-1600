// Moonkick — bootstrap. Fixed-timestep updates (60 Hz) with rendering on
// every animation frame, so the game plays the same on any display. The
// canvas is sized to the window at device pixel ratio; the pitch is always
// 1280x720 and the whole of it fits on screen.
import { Game } from './game.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
// A staged run (?shot=...&seed=N) seeds the game from the URL so the still
// is reproducible; a real game seeds from the clock.
const seedParam = new URLSearchParams(window.location.search).get('seed');
const seed = seedParam ? Number(seedParam) || 1 : null;
const game = new Game(canvas, seed);

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  game.renderer.resize(window.innerWidth, window.innerHeight, dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
}

window.addEventListener('resize', fitCanvas);
fitCanvas();

// A staged screenshot (?shot=...) renders once and stops: the still must not
// keep playing behind the capture.
const staged = stageShot(game);
if (staged) {
  document.title = `Moonkick — ${staged}`;
} else {
  const STEP = 1 / 60;
  let acc = 0;
  let last = performance.now();
  const loop = (now) => {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25; // a tab that slept does not fast-forward the run
    acc += dt;
    while (acc >= STEP) {
      game.step(STEP);
      acc -= STEP;
    }
    game.render();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

// Read-only snapshot for playtesting (phase, clock, score, shots, ball).
// Nothing here changes the game; it only reports it.
window.__moonkick = {
  game,
  snapshot: () => game.snapshot(),
  shot: () => staged,
  // Headless self-test: run N fixed steps with scripted keys and report.
  selftest: (seconds = 10) => {
    const steps = Math.round(seconds * 60);
    game.phase = 'playing';
    for (let i = 0; i < steps; i++) {
      game.input.keys.add('d');
      if (i % 120 === 0) game.input.keys.add('w');
      game.step(1 / 60);
      game.input.endFrame();
      if (game.phase !== 'playing') break;
    }
    game.render();
    return game.snapshot();
  },
};
