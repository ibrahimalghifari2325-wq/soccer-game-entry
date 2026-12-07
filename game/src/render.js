// Everything the eye sees: the floodlit pitch at dusk, the two goals with
// nets, the players in their kits, the ball with its shadow, the crowd in
// the stands, and the scoreboard, clock and banners on top.

import {
  BALL, FONT, GOAL, GOAL_BOTTOM, GOAL_TOP, PALETTE, PITCH, PITCH_CX, PITCH_CY, TEAMS,
} from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_TITLE } from './teams.js';
import { clamp } from './random.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCrowd(ctx, state) {
  const t = state.time;
  const excite = state.crowd;
  ctx.save();
  for (const dot of state.crowdDots) {
    const bob = Math.sin(t * (2 + dot.speed) + dot.phase) * (1 + excite * 5);
    ctx.fillStyle = dot.color;
    ctx.globalAlpha = 0.55 + excite * 0.45;
    ctx.fillRect(dot.x - 2, dot.y - 2 + bob * 0.4, 4, 4);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawPitch(ctx) {
  // Mowing stripes.
  for (let i = 0; i < 8; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    ctx.fillRect(PITCH.x + (i * PITCH.width) / 8, PITCH.y, PITCH.width / 8, PITCH.height);
  }
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH_CX, PITCH.y);
  ctx.lineTo(PITCH_CX, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes, arcs and spots, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH_CY - 130, 150, 260);
    ctx.strokeRect(Math.min(x0, x0 + dir * 62), PITCH_CY - 78, 62, 156);
    ctx.beginPath();
    ctx.arc(x0 + dir * 150, PITCH_CY, 62, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x0 + dir * 104, PITCH_CY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    const cy = side === 0 ? PITCH.y : PITCH.y + PITCH.height;
    ctx.beginPath();
    ctx.arc(PITCH.x, cy, 16, side === 0 ? 0 : -Math.PI / 2, side === 0 ? Math.PI / 2 : 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width, cy, 16, side === 0 ? Math.PI / 2 : Math.PI, side === 0 ? Math.PI : Math.PI * 3 / 2);
    ctx.stroke();
  }
}

function drawGoal(ctx, side) {
  const x0 = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
  const x1 = side === 0 ? PITCH.x : PITCH.x + PITCH.width + GOAL.depth;
  // Net, drawn as a loose grid so the ball reads inside it.
  ctx.fillStyle = 'rgba(240, 244, 255, 0.13)';
  ctx.fillRect(Math.min(x0, x1), GOAL_TOP, GOAL.depth, GOAL.mouth);
  ctx.strokeStyle = 'rgba(240, 244, 255, 0.4)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx <= GOAL.depth; gx += 8) {
    ctx.beginPath();
    ctx.moveTo(Math.min(x0, x1) + gx, GOAL_TOP);
    ctx.lineTo(Math.min(x0, x1) + gx, GOAL_BOTTOM);
    ctx.stroke();
  }
  for (let gy = GOAL_TOP; gy <= GOAL_BOTTOM; gy += 10) {
    ctx.beginPath();
    ctx.moveTo(Math.min(x0, x1), gy);
    ctx.lineTo(Math.max(x0, x1), gy);
    ctx.stroke();
  }
  // Posts and crossbar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x1, GOAL_TOP);
  ctx.lineTo(x0, GOAL_TOP);
  ctx.lineTo(x0, GOAL_BOTTOM);
  ctx.lineTo(x1, GOAL_BOTTOM);
  ctx.stroke();
}

function drawPlayer(ctx, p, controlled) {
  const team = TEAMS[p.team];
  // Ring and stamina bar under the player you control.
  if (controlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 19, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(p.x - 20, p.y + 20, 40, 6);
    ctx.fillStyle = p.stamina > 30 ? '#7be382' : '#ff9a3d';
    ctx.fillRect(p.x - 19, p.y + 21, 38 * clamp(p.stamina / 100, 0, 1), 4);
  }
  // Shadow, shirt, shorts, head, number.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 13, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.shorts;
  ctx.beginPath();
  ctx.arc(p.x, p.y + 8, 7, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#e8b88a';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 4, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 1);
  // A small tick shows which way the player faces.
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + p.faceX * 17, p.y + p.faceY * 17);
  ctx.stroke();
}

function drawBall(ctx, ball) {
  const lift = Math.max(0, ball.z);
  const scale = 1 + lift / 160;
  // The shadow stays on the grass and shrinks as the ball rises.
  const shadow = Math.max(0.4, 1 - lift / 300);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 8, 9 * shadow, 3.5 * shadow, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - lift;
  ctx.fillStyle = PALETTE.ball;
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL.radius * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x, by, 2.4 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x - 4.4 * scale, by - 3 * scale, 1.3 * scale, 0, Math.PI * 2);
  ctx.arc(ball.x + 4.4 * scale, by - 3 * scale, 1.3 * scale, 0, Math.PI * 2);
  ctx.arc(ball.x, by + 5 * scale, 1.3 * scale, 0, Math.PI * 2);
  ctx.fill();
}

function clockText(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function drawScoreboard(ctx, state) {
  const w = 480;
  const h = 52;
  const x = PITCH_CX - w / 2;
  const y = 18;
  ctx.fillStyle = PALETTE.hud;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.fillRect(x + 8, y + 8, 14, 36);
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillRect(x + w - 22, y + 8, 14, 36);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 22px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KAMPUNG', x + 128, y + h / 2);
  ctx.fillText('PANTAI', x + w - 128, y + h / 2);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 28px ${FONT}`;
  ctx.fillText(`${state.score[0]} – ${state.score[1]}`, PITCH_CX, y + h / 2 - 1);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillText(clockText(state.clock), PITCH_CX, y + h + 18);
}

function drawParticles(ctx, state) {
  for (const pt of state.particles) {
    ctx.globalAlpha = clamp(pt.life / pt.max, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

function drawBanner(ctx, text, sub) {
  ctx.fillStyle = 'rgba(10, 12, 26, 0.72)';
  ctx.fillRect(0, 250, 1280, 130);
  ctx.fillStyle = PALETTE.banner;
  ctx.font = `bold 84px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 640, 300);
  if (sub) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText(sub, 640, 352);
  }
}

function drawPanel(ctx, title, lines, hint) {
  ctx.fillStyle = 'rgba(10, 12, 26, 0.82)';
  roundRect(ctx, 340, 150, 600, 400, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, 340, 150, 600, 400, 16);
  ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 44px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(title, 640, 215);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `22px ${FONT}`;
  let y = 285;
  for (const line of lines) {
    ctx.fillText(line, 640, y);
    y += 36;
  }
  if (hint) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText(hint, 640, 505);
  }
}

export function render(ctx, state) {
  // Dusk sky, floodlit.
  const sky = ctx.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, PALETTE.night);
  sky.addColorStop(0.55, '#1d2447');
  sky.addColorStop(1, PALETTE.nightDeep);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 720);
  // Floodlight glow in the corners.
  const glow = ctx.createRadialGradient(80, 40, 10, 80, 40, 260);
  glow.addColorStop(0, 'rgba(255, 240, 190, 0.22)');
  glow.addColorStop(1, 'rgba(255, 240, 190, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 340, 300);
  const glow2 = ctx.createRadialGradient(1200, 40, 10, 1200, 40, 260);
  glow2.addColorStop(0, 'rgba(255, 240, 190, 0.22)');
  glow2.addColorStop(1, 'rgba(255, 240, 190, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(940, 0, 340, 300);

  drawCrowd(ctx, state);
  drawPitch(ctx);
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);

  // Players, sorted so the lower ones draw over the higher ones.
  const order = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of order) {
    drawPlayer(ctx, p, state.players.indexOf(p) === state.controlled && state.phase !== PHASE_TITLE);
  }
  drawBall(ctx, state.ball);
  drawParticles(ctx, state);
  drawScoreboard(ctx, state);

  if (state.phase === PHASE_TITLE) {
    drawPanel(ctx, 'DERBY KAMPUNG', [
      'Kampung FC  vs  Pantai FC  —  5-a-side, 3 minutes',
      '',
      'WASD / Arrows — move     Shift — sprint (stamina)',
      'Space / Z — shoot     X / K — pass     Click — pass there',
      'P — pause',
    ], 'Press Enter to kick off');
  } else if (state.phase === PHASE_GOAL) {
    const scorer = TEAMS[state.lastGoal].name;
    drawBanner(ctx, 'GOAL!', `${scorer} — ${state.score[0]} : ${state.score[1]}`);
  } else if (state.phase === PHASE_FULLTIME) {
    drawPanel(ctx, 'FULL TIME', [
      `Kampung FC  ${state.score[0]}  –  ${state.score[1]}  Pantai FC`,
      '',
      state.result,
    ], 'Press Enter to play again');
  } else if (state.paused) {
    drawBanner(ctx, 'PAUSED', 'Press P to carry on');
  }
}
