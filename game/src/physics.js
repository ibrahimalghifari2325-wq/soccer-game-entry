// The ball: how it rolls, flies, bounces off the posts and leaves the
// pitch. This module owns the ball's motion and reports what happened so
// the match module can answer with a goal, a throw-in or a goal kick.

import { BALL, GOAL, GOAL_BOTTOM, GOAL_TOP, PITCH } from './config.js';
import { clamp, length } from './random.js';

export function makeBall() {
  return {
    x: PITCH.x + PITCH.width / 2,
    y: PITCH.y + PITCH.height / 2,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    // Which team last touched it (0 home, 1 away, -1 nobody): decides restarts.
    lastTouch: -1,
    // True while the ball is glued to a dribbling carrier's feet.
    held: false,
  };
}

/** Launch the ball with a ground velocity and an optional rise. */
export function strike(ball, vx, vy, vz = 0) {
  const speed = length(vx, vy);
  const cap = BALL.maxSpeed;
  if (speed > cap) {
    vx = (vx / speed) * cap;
    vy = (vy / speed) * cap;
  }
  ball.vx = vx;
  ball.vy = vy;
  ball.vz = vz;
  ball.held = false;
}

/**
 * Step the ball one tick. Returns one of: null (still in play), or an event
 * { kind: 'goal', team } / { kind: 'throw', team } / { kind: 'goalkick', team }
 * where `team` is the team the restart belongs to.
 */
export function stepBall(ball, dt) {
  if (ball.held) return null;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // Gravity while the ball is up or rising; landing clamps it to the grass
  // even when a step overshoots below zero, so it can never fall through.
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= BALL.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  // Rolling friction on the ground; a ball in the air barely slows.
  const drag = ball.z > 0 ? BALL.airFriction : BALL.friction;
  const slow = Math.max(0, 1 - drag * dt);
  ball.vx *= slow;
  ball.vy *= slow;
  if (Math.abs(ball.vx) < 2) ball.vx = 0;
  if (Math.abs(ball.vy) < 2) ball.vy = 0;

  // The posts are solid while the ball is below the crossbar.
  if (ball.z < GOAL.crossbar) {
    for (const px of [PITCH.x, PITCH.x + PITCH.width]) {
      for (const py of [GOAL_TOP, GOAL_BOTTOM]) {
        const dx = ball.x - px;
        const dy = ball.y - py;
        const d = length(dx, dy);
        const min = BALL.radius + GOAL.post;
        if (d > 0 && d < min) {
          const nx = dx / d;
          const ny = dy / d;
          ball.x = px + nx * min;
          ball.y = py + ny * min;
          const into = ball.vx * nx + ball.vy * ny;
          if (into < 0) {
            ball.vx -= 2 * into * nx;
            ball.vy -= 2 * into * ny;
            ball.vx *= 0.7;
            ball.vy *= 0.7;
          }
        }
      }
    }
  }

  // A goal only counts low, inside the mouth, past the back of the net.
  // The ball may travel inside the netting (up to `depth` past the line)
  // before the goal is given; the netting kills its pace.
  const pastLeft = ball.x < PITCH.x;
  const pastRight = ball.x > PITCH.x + PITCH.width;
  const inMouth = ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM;
  if (ball.z < GOAL.crossbar && inMouth) {
    if (ball.x < PITCH.x - GOAL.depth) {
      return { kind: 'goal', team: 1 };
    }
    if (ball.x > PITCH.x + PITCH.width + GOAL.depth) {
      return { kind: 'goal', team: 0 };
    }
    if (pastLeft || pastRight) {
      ball.vx *= 0.86;
      ball.vy *= 0.86;
    }
  } else if (pastLeft || pastRight) {
    // Over a goal line outside the mouth, or over the bar: a goal kick
    // to the team defending that goal.
    const defending = ball.x < PITCH.x ? 0 : 1;
    return { kind: 'goalkick', team: defending };
  }
  // Out over a touchline: a throw-in for the team that did not touch it last.
  if (ball.y < PITCH.y || ball.y > PITCH.y + PITCH.height) {
    const taker = ball.lastTouch === 0 ? 1 : 0;
    return { kind: 'throw', team: taker };
  }
  return null;
}

/** Where a restart puts the ball back in play. */
export function restartSpot(kind, team, ball) {
  const cx = PITCH.x + PITCH.width / 2;
  const cy = PITCH.y + PITCH.height / 2;
  if (kind === 'goalkick') {
    // The keeper's box, in front of the goal the kick defends.
    const gx = team === 0 ? PITCH.x + 130 : PITCH.x + PITCH.width - 130;
    return { x: gx, y: cy };
  }
  // A throw-in from the touchline it crossed, a step inside the pitch.
  const y = ball.y < cy ? PITCH.y + 16 : PITCH.y + PITCH.height - 16;
  return { x: clamp(ball.x, PITCH.x + 40, PITCH.x + PITCH.width - 40), y };
}
