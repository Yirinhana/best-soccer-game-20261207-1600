// Moonkick — all canvas drawing: black sky with Earth, the cratered
// lunar pitch with glowing lines, the astronauts, the ball's long arc,
// and the HUD (scoreboard, clock, oxygen, shots).
import { VIEW, WORLD, PITCH, PITCH_CX, PITCH_CY, MATCH_SECONDS } from './config.js';
import { clamp } from './rng.js';

const SKY = '#04060c';
const REGOLITH = '#8b8e96';
const REGOLITH_DARK = '#7a7d85';
const LINE = '#eaf6ff';
const GOLD = '#ffd27a';
const CREAM = '#f2ead8';

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export class Renderer {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.game = game;
    this.cssW = VIEW.width;
    this.cssH = VIEW.height;
    this.dpr = 1;
    this.cam = { x: 0, y: 0, scale: 1, ox: 0, oy: 0 };
  }

  resize(w, h, dpr) {
    this.cssW = w;
    this.cssH = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
  }

  // The whole pitch fits on screen: a fixed camera, centred.
  computeCamera() {
    const scale = Math.min(this.cssW / VIEW.width, this.cssH / VIEW.height);
    const viewW = this.cssW / scale;
    const viewH = this.cssH / scale;
    const shakeX = this.game.shake > 0 ? (Math.random() - 0.5) * this.game.shake * 8 : 0;
    const shakeY = this.game.shake > 0 ? (Math.random() - 0.5) * this.game.shake * 8 : 0;
    this.cam = { x: (WORLD.width - viewW) / 2 + shakeX, y: (WORLD.height - viewH) / 2 + shakeY, scale, ox: 0, oy: 0 };
    this.game.input.setCamera(this.cam);
    return this.cam;
  }

  render() {
    const ctx = this.ctx;
    const g = this.game;
    const cam = this.computeCamera();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = SKY;
    ctx.fillRect(0, 0, this.cssW, this.cssH);
    ctx.save();
    ctx.scale(cam.scale, cam.scale);
    ctx.translate(-cam.x, -cam.y);
    this.drawSky(ctx, g, cam);
    this.drawPitch(ctx, g);
    this.drawDust(ctx, g);
    this.drawBall(ctx, g);
    for (const p of g.players) this.drawPlayer(ctx, g, p);
    ctx.restore();
    this.drawHud(ctx, g);
    if (g.phase === 'title') this.drawTitle(ctx, g);
    if (g.phase === 'paused') this.drawPaused(ctx, g);
    if (g.phase === 'goal') this.drawGoalBanner(ctx, g);
    if (g.phase === 'fulltime') this.drawFulltime(ctx, g);
  }

  drawSky(ctx, g, cam) {
    const t = g.time;
    for (const st of g.world.stars) {
      const a = 0.3 + 0.6 * (0.5 + 0.5 * Math.sin(t * 1.2 + st.tw));
      ctx.fillStyle = `rgba(220,232,255,${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Earth hangs over the top-right corner: blue marble, white swirls,
    // a thin atmosphere rim.
    const ex = 1178;
    const ey = 46;
    const er = 30;
    const grad = ctx.createRadialGradient(ex - 10, ey - 12, 4, ex, ey, er);
    grad.addColorStop(0, '#9fd4ff');
    grad.addColorStop(0.45, '#3f8fd4');
    grad.addColorStop(1, '#1c4f8f');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(ex, ey, er, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(240,248,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(ex - 8, ey - 6, 12, 5, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(ex + 9, ey + 8, 10, 4, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(90,180,90,0.55)';
    ctx.beginPath();
    ctx.ellipse(ex + 4, ey - 12, 9, 6, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,210,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ex, ey, er + 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(220,232,255,0.8)';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EARTH', ex, ey + er + 14);
  }

  drawPitch(ctx, g) {
    const w = g.world;
    // Regolith base with soft darker patches.
    ctx.fillStyle = REGOLITH;
    ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    ctx.fillStyle = REGOLITH_DARK;
    for (let i = 0; i < 12; i++) {
      const px = PITCH.x + ((i * 173) % PITCH.w);
      const py = PITCH.y + ((i * 97) % PITCH.h);
      ctx.globalAlpha = 0.16;
      ctx.beginPath();
      ctx.ellipse(px, py, 90 + (i % 4) * 30, 46 + (i % 3) * 22, i * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Craters: a dark ring with a lit rim, like a real lunar hollow.
    for (const c of w.craters) {
      ctx.strokeStyle = `rgba(40,42,50,${(0.35 * c.shade).toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(240,244,250,${(0.35 * c.shade).toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r - 3, Math.PI * 0.9, Math.PI * 1.7);
      ctx.stroke();
      ctx.fillStyle = `rgba(52,54,62,${(0.25 * c.shade).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r - 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Glowing chalk lines.
    ctx.save();
    ctx.strokeStyle = LINE;
    ctx.fillStyle = LINE;
    ctx.shadowColor = 'rgba(180,230,255,0.9)';
    ctx.shadowBlur = 10;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    // Halfway line + centre circle + spot.
    ctx.beginPath();
    ctx.moveTo(PITCH_CX, PITCH.y);
    ctx.lineTo(PITCH_CX, PITCH.y + PITCH.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH_CX, PITCH_CY, 70, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH_CX, PITCH_CY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes.
    ctx.strokeRect(PITCH.x, PITCH_CY - 130, 150, 260);
    ctx.strokeRect(PITCH.x + PITCH.w - 150, PITCH_CY - 130, 150, 260);
    // Corner arcs.
    for (const [cx, cy, a0] of [
      [PITCH.x, PITCH.y, 0], [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2],
      [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI], [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 22, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
    ctx.restore();
    // Goals: white posts and a net that bulges back off the pitch.
    this.drawGoal(ctx, PITCH.x, -1);
    this.drawGoal(ctx, PITCH.x + PITCH.w, 1);
    // "MOON CUP" painted on the dust, faint, near the bottom edge.
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('· MOON CUP ·', PITCH_CX, PITCH.y + PITCH.h - 18);
    ctx.restore();
  }

  drawGoal(ctx, lineX, dir) {
    // dir -1: goal on the left line, net extends left; +1: right line.
    const top = PITCH_CY - PITCH.goalMouth / 2;
    const depth = PITCH.goalDepth;
    const nx0 = dir < 0 ? lineX - depth : lineX;
    ctx.save();
    // Net: faint grid.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(nx0, top, depth, PITCH.goalMouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(nx0 + (depth / 4) * i, top);
      ctx.lineTo(nx0 + (depth / 4) * i, top + PITCH.goalMouth);
      ctx.stroke();
    }
    for (let i = 1; i < 7; i++) {
      ctx.beginPath();
      ctx.moveTo(nx0, top + (PITCH.goalMouth / 7) * i);
      ctx.lineTo(nx0 + depth, top + (PITCH.goalMouth / 7) * i);
      ctx.stroke();
    }
    // Posts: bright white, glowing.
    ctx.shadowColor = 'rgba(255,255,255,0.9)';
    ctx.shadowBlur = 8;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(lineX, top);
    ctx.lineTo(lineX, top + PITCH.goalMouth);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(lineX, top, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(lineX, top + PITCH.goalMouth, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawDust(ctx, g) {
    for (const d of g.world.dust) {
      const a = Math.max(0, 1 - d.t / d.life) * 0.5;
      ctx.fillStyle = d.col.replace(/[\d.]+\)$/, `${a.toFixed(2)})`);
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r * (1 + d.t * 1.6), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawBall(ctx, g) {
    const b = g.ball;
    // The arc streak: fading dots along the recent path.
    for (let i = b.trail.length - 1; i >= 0; i--) {
      const p = b.trail[i];
      const a = Math.max(0, 0.42 - i * 0.025);
      ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y - p.z, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Shadow stays on the dust; the ball floats above it.
    const shR = 9 * (1 - Math.min(0.5, b.z / 300));
    ctx.fillStyle = `rgba(0,0,0,${(0.35 * (1 - Math.min(0.6, b.z / 260))).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + 4, shR, shR * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = b.y - b.z;
    const br = 9 + b.z * 0.015;
    ctx.fillStyle = '#f8f8f2';
    ctx.beginPath();
    ctx.arc(b.x, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,30,40,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Classic patches, spinning with the ball.
    ctx.fillStyle = '#22242e';
    for (let i = 0; i < 5; i++) {
      const a = b.spin + (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * br * 0.55, by + Math.sin(a) * br * 0.55, br * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawPlayer(ctx, g, p) {
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 10, 13, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Suit: a round astronaut with a gold visor facing the run.
    ctx.fillStyle = p.teamDef.suit;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p.teamDef.trim;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Backpack hint on the far side.
    ctx.fillStyle = 'rgba(60,64,74,0.85)';
    ctx.beginPath();
    ctx.arc(p.x - Math.cos(p.face) * 10, p.y - Math.sin(p.face) * 10, 6, 0, Math.PI * 2);
    ctx.fill();
    // Gold visor.
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(p.face) * 6, p.y + Math.sin(p.face) * 6, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(20,24,34,0.55)';
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(p.face) * 6, p.y + Math.sin(p.face) * 6, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Sprinters kick dust.
    if (p.sprinting) {
      ctx.fillStyle = 'rgba(200,200,210,0.4)';
      ctx.beginPath();
      ctx.arc(p.x - Math.cos(p.face) * 16, p.y - Math.sin(p.face) * 16, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (p.controlled) {
      // The human's player: a gold ring and a YOU tag.
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 21, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = GOLD;
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('YOU', p.x, p.y - 26);
    }
    // Role tag under keepers, so the line is readable at a glance.
    if (p.role === 'keeper') {
      ctx.fillStyle = 'rgba(240,244,250,0.85)';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('GK', p.x, p.y + 28);
    }
  }

  panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(8,12,24,0.72)';
    ctx.strokeStyle = 'rgba(140,160,200,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();
  }

  bar(ctx, x, y, w, h, frac, col) {
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  }

  drawHud(ctx, g) {
    // The scoreboard and clock stay up on every screen except full time
    // (which prints its own final score): the screenshots must show them.
    if (g.phase === 'fulltime') return;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const ctrl = g.controlled;
    // Top-left: oxygen + shots.
    this.panel(ctx, 14, 12, 250, 76);
    ctx.fillStyle = CREAM;
    ctx.font = 'bold 13px sans-serif';
    const o2 = ctrl ? ctrl.o2 : 100;
    const o2Col = o2 < 25 ? '#ff7a6e' : '#9fd8ff';
    ctx.fillStyle = o2Col;
    ctx.fillText(`OXYGEN  ${Math.ceil(o2)}`, 26, 34);
    this.bar(ctx, 26, 42, 226, 9, o2 / 100, o2Col);
    ctx.fillStyle = 'rgba(230,235,245,0.92)';
    ctx.fillText(`SHOTS  LUN ${g.shots.luna} · EMB ${g.shots.ember}`, 26, 68);
    // Top-centre: the scoreboard — the one panel the screenshots need.
    const sbW = 380;
    this.panel(ctx, (this.cssW - sbW) / 2, 12, sbW, 64);
    ctx.textAlign = 'center';
    ctx.fillStyle = CREAM;
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(`LUNA ${g.score.luna} — ${g.score.ember} EMBER`, this.cssW / 2, 42);
    ctx.font = 'bold 13px sans-serif';
    ctx.fillStyle = GOLD;
    ctx.fillText(`◷ ${fmtClock(g.clockLeft)}   ·   MOON CUP · 3v3`, this.cssW / 2, 64);
    // Bottom-left: controls. Bottom-centre: the next job.
    ctx.fillStyle = 'rgba(220,228,245,0.75)';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('WASD / arrows move · Shift sprint (uses O2) · Space / click shoot at mouse · P pause · M mute · R restart', 16, this.cssH - 14);
    ctx.textAlign = 'center';
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 13px sans-serif';
    const hint = g.phase === 'goal'
      ? 'GOAL — kick-off resets in a moment'
      : (ctrl && ctrl.o2 < 25 ? 'OXYGEN LOW — ease off the sprint' : 'NEXT: win the ball, shoot toward their goal');
    ctx.fillText(hint, this.cssW / 2, this.cssH - 38);
    // Centre toast.
    if (g.messageT > 0 && g.message) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillStyle = 'rgba(8,12,24,0.72)';
      const tw = ctx.measureText(g.message).width + 28;
      ctx.fillRect((this.cssW - tw) / 2, this.cssH - 92, tw, 30);
      ctx.fillStyle = CREAM;
      ctx.fillText(g.message, this.cssW / 2, this.cssH - 71);
    }
  }

  drawGoalBanner(ctx, g) {
    // The GOAL banner sits over the frozen celebration frame.
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(4,8,18,0.35)';
    ctx.fillRect(0, 0, this.cssW, this.cssH);
    ctx.save();
    ctx.shadowColor = GOLD;
    ctx.shadowBlur = 30;
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 84px Georgia, serif';
    ctx.fillText('GOAL!', this.cssW / 2, this.cssH / 2 - 10);
    ctx.restore();
    ctx.fillStyle = CREAM;
    ctx.font = 'bold 22px sans-serif';
    const scorer = g.lastScorer === 'luna' ? 'LUNA' : 'EMBER';
    ctx.fillText(`${scorer} ${g.score.luna} — ${g.score.ember} · the net ripples in low gravity`, this.cssW / 2, this.cssH / 2 + 34);
  }

  drawTitle(ctx, g) {
    ctx.fillStyle = 'rgba(4,8,18,0.55)';
    ctx.fillRect(0, 0, this.cssW, this.cssH);
    ctx.textAlign = 'center';
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 72px Georgia, serif';
    ctx.fillText('MOONKICK', this.cssW / 2, 250);
    ctx.fillStyle = CREAM;
    ctx.font = '22px Georgia, serif';
    ctx.fillText('the Lunar Cup — football in one-sixth gravity', this.cssW / 2, 292);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = 'rgba(230,235,245,0.92)';
    const lines = [
      'No grass up here: a crater pitch, black sky, and Earth watching from above.',
      'The ball hangs in long slow arcs and kicks up moon dust. Sprinting burns oxygen.',
      '3v3, one 90-second half. You play the moonwhite astronaut nearest the ball.',
    ];
    lines.forEach((ln, i) => ctx.fillText(ln, this.cssW / 2, 340 + i * 24));
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 18px sans-serif';
    if (Math.floor(g.time * 1.6) % 2 === 0) {
      ctx.fillText('press ENTER or click to kick off', this.cssW / 2, 460);
    }
    ctx.fillStyle = 'rgba(220,228,245,0.75)';
    ctx.font = '13px sans-serif';
    ctx.fillText('WASD move · Shift sprint · Space / click shoot at mouse · P pause · M mute', this.cssW / 2, 510);
  }

  drawPaused(ctx) {
    ctx.fillStyle = 'rgba(4,8,18,0.6)';
    ctx.fillRect(0, 0, this.cssW, this.cssH);
    ctx.textAlign = 'center';
    ctx.fillStyle = CREAM;
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillText('HALF-TIME PAUSE', this.cssW / 2, this.cssH / 2 - 10);
    ctx.font = '16px sans-serif';
    ctx.fillText('press P to keep playing', this.cssW / 2, this.cssH / 2 + 26);
  }

  drawFulltime(ctx, g) {
    ctx.fillStyle = 'rgba(4,8,18,0.68)';
    ctx.fillRect(0, 0, this.cssW, this.cssH);
    ctx.textAlign = 'center';
    const won = g.score.luna > g.score.ember;
    const draw = g.score.luna === g.score.ember;
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 56px Georgia, serif';
    ctx.fillText('FULL TIME', this.cssW / 2, 170);
    // The trophy: a simple gold cup above the score.
    ctx.save();
    ctx.translate(this.cssW / 2, 225);
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(-34, -18);
    ctx.lineTo(34, -18);
    ctx.lineTo(26, 12);
    ctx.quadraticCurveTo(0, 26, -26, 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(-36, -8, 12, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(36, -8, 12, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
    ctx.fillRect(-4, 24, 8, 14);
    ctx.fillRect(-16, 38, 32, 6);
    ctx.restore();
    ctx.fillStyle = CREAM;
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(`LUNA ${g.score.luna} — ${g.score.ember} EMBER`, this.cssW / 2, 320);
    ctx.font = '18px Georgia, serif';
    ctx.fillText(
      draw ? 'Dead level on the Moon — a replay is owed.'
        : won ? 'LUNA lift the Lunar Cup under the Earthlight.'
        : 'EMBER take the Lunar Cup. LUNA will want a rematch.',
      this.cssW / 2, 358,
    );
    ctx.font = '15px sans-serif';
    ctx.fillStyle = 'rgba(230,235,245,0.92)';
    ctx.fillText(`Shots — LUNA ${g.shots.luna} · EMBER ${g.shots.ember}`, this.cssW / 2, 398);
    const best = g.bestPlayer();
    if (best) {
      ctx.fillStyle = GOLD;
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(`Best player: ${best.team.toUpperCase()} ${best.role} — ${best.goals} goal${best.goals === 1 ? '' : 's'}`, this.cssW / 2, 428);
    }
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 17px sans-serif';
    if (Math.floor(g.time * 1.6) % 2 === 0) {
      ctx.fillText('press R for a rematch', this.cssW / 2, 480);
    }
  }
}
