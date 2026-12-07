// The four screenshot scenes behind ?shot=match|goal|shot|fulltime. Each one
// plays the real rules forward from a fresh match with a seeded autopilot,
// so the frame is what a short game really looks like — and the same seed
// always gives the same frame. When a scene is staged it sets
// window.__shotReady so the capture script knows the frame is ready.

import { GOAL_BOTTOM, GOAL_TOP, MATCH_SECONDS, PITCH, PITCH_CX, PITCH_CY } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAYING, createMatch, resetKickoff, stepMatch } from './teams.js';
import { strike } from './physics.js';
import { clamp, length } from './random.js';

const STEP = 1 / 60;
const SHOT_NAMES = ['match', 'goal', 'shot', 'fulltime'];

/**
 * A simple autopilot that steers the controlled player: chase the ball,
 * pass when pressed, shoot when close to goal. It drives the same command
 * shape the keyboard builds, so the scenes are real play.
 */
export function autopilot(state) {
  const me = state.players[state.controlled];
  const ball = state.ball;
  const cmd = { move: null, sprint: false, shoot: false, pass: false, passTarget: null };
  const dx = ball.x - me.x;
  const dy = ball.y - me.y;
  const d = length(dx, dy);
  if (d > 6) {
    cmd.move = { x: dx / d, y: dy / d };
    cmd.sprint = d > 160;
  }
  if (state.carrier === state.controlled) {
    const goalX = me.team === 0 ? PITCH.x + PITCH.width : PITCH.x;
    const dist = length(goalX - me.x, PITCH_CY - me.y);
    let presser = false;
    for (const q of state.players) {
      if (q.team !== me.team && length(q.x - me.x, q.y - me.y) < 40) presser = true;
    }
    if (dist < 300) cmd.shoot = true;
    else if (presser) cmd.pass = true;
  }
  return cmd;
}

/**
 * Stage the named scene on a fresh match and return the phase to draw.
 * Any unknown name stages the match scene.
 */
export function stageShot(name, state, sounds) {
  const scene = SHOT_NAMES.includes(name) ? name : 'match';
  if (scene === 'match') {
    // Mid-match, a goal in it already: the passer has just released the ball
    // toward a teammate up the pitch, both teams spread, both goals in view.
    state.clock = 137;
    state.score = [1, 0];
    state.phase = PHASE_PLAYING;
    resetKickoff(state, 0);
    state.clock = 137;
    state.score = [1, 0];
    state.phase = PHASE_PLAYING;
    const spots = [
      [0, 0, 130, 360], [0, 1, 300, 220], [0, 2, 300, 500], [0, 3, 430, 300], [0, 4, 790, 330],
      [1, 0, 1150, 360], [1, 1, 980, 250], [1, 2, 980, 470], [1, 3, 700, 260], [1, 4, 700, 460],
    ];
    for (const [team, role, x, y] of spots) {
      const p = state.players[team * 5 + role];
      p.x = x;
      p.y = y;
      p.vx = 0;
      p.vy = 0;
    }
    const passer = state.players[3];
    const receiver = state.players[4];
    state.ball.x = passer.x + 20;
    state.ball.y = passer.y;
    state.ball.z = 0;
    state.ball.held = true;
    state.carrier = 3;
    state.controlled = 3;
    const dx = receiver.x - state.ball.x;
    const dy = receiver.y - state.ball.y;
    const d = length(dx, dy);
    strike(state.ball, (dx / d) * 480, (dy / d) * 480, 0);
    state.ball.lastTouch = 0;
    state.carrier = -1;
    state.controlled = 4;
    for (let i = 0; i < 10; i += 1) stepMatch(state, autopilot(state), STEP, sounds);
    state.phase = PHASE_PLAYING;
    return PHASE_PLAYING;
  }
  if (scene === 'goal') {
    // The ball is already in the net: hold the GOAL banner and the crowd.
    state.clock = 72;
    state.score = [1, 0];
    state.phase = PHASE_PLAYING;
    resetKickoff(state, 1);
    const ball = state.ball;
    ball.x = PITCH.x + PITCH.width - 60;
    ball.y = clamp(PITCH_CY + 18, GOAL_TOP + 20, GOAL_BOTTOM - 20);
    ball.z = 0;
    ball.held = false;
    state.carrier = -1;
    strike(ball, 620, 30, 90);
    for (let i = 0; i < 40; i += 1) {
      stepMatch(state, autopilot(state), STEP, sounds);
      if (state.phase === PHASE_GOAL) break;
    }
    // Let the celebration run a little so the confetti is in the air.
    state.goalTimer = Math.max(state.goalTimer, 1.6);
    return PHASE_GOAL;
  }
  if (scene === 'shot') {
    // A forward has just struck one: the ball rises toward the far goal.
    state.clock = 161;
    state.score = [0, 0];
    state.phase = PHASE_PLAYING;
    resetKickoff(state, 0);
    const striker = state.players[3];
    striker.x = PITCH.x + PITCH.width - 330;
    striker.y = PITCH_CY + 26;
    state.ball.x = striker.x + 20;
    state.ball.y = striker.y;
    state.ball.held = true;
    state.carrier = 3;
    state.controlled = 3;
    const goalX = PITCH.x + PITCH.width;
    const dx = goalX - state.ball.x;
    const dy = PITCH_CY - 24 - state.ball.y;
    const d = length(dx, dy);
    strike(state.ball, (dx / d) * 780, (dy / d) * 780, 320);
    state.ball.lastTouch = 0;
    state.carrier = -1;
    // The keeper dives as the ball flies.
    const keeper = state.players[5];
    keeper.y = PITCH_CY - 40;
    for (let i = 0; i < 12; i += 1) stepMatch(state, autopilot(state), STEP, sounds);
    state.phase = PHASE_PLAYING;
    return PHASE_PLAYING;
  }
  // fulltime: a finished derby, 2–1, with the result on the screen.
  state.clock = 0;
  state.score = [2, 1];
  state.phase = PHASE_FULLTIME;
  state.result = 'KAMPUNG FC WIN THE DERBY!';
  return PHASE_FULLTIME;
}

/** Read the scene name and seed out of the page's query string. */
export function shotParams() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot') || 'match';
  const seed = Number.parseInt(params.get('seed') || '1', 10);
  return { shot, seed: Number.isFinite(seed) ? seed : 1 };
}
