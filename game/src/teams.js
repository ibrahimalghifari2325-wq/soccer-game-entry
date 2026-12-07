// The match itself: ten players, who has the ball, who you control, the
// AI that presses and supports, stamina, and the score and clock. The ball's
// own motion lives in physics.js; this module decides what the players do.

import {
  BALL, FORMATION, GOAL_BOTTOM, GOAL_TOP, MATCH_SECONDS, GOAL_HOLD,
  NUMBERS, PITCH, PITCH_CX, PITCH_CY, PLAYER, RESTART_HOLD, TEAMS,
} from './config.js';
import { makeBall, restartSpot, stepBall, strike } from './physics.js';
import { clamp, length, makeRng, range } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAYING = 'playing';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

function spotFor(team, role) {
  const f = FORMATION[role];
  const fx = team === 0 ? f.x : 1 - f.x;
  return { x: PITCH.x + fx * PITCH.width, y: PITCH.y + f.y * PITCH.height };
}

function makePlayer(team, role) {
  const spot = spotFor(team, role);
  return {
    team, role, number: NUMBERS[role],
    x: spot.x, y: spot.y, homeX: spot.x, homeY: spot.y,
    vx: 0, vy: 0, faceX: TEAMS[team].attack, faceY: 0,
    stamina: PLAYER.staminaMax,
    tackle: 0,
    shootCooldown: 0,
    passCooldown: 0,
  };
}

/** The crowd in the stands: seeded dots in the bands around the pitch. */
function makeCrowdDots(rng) {
  const colors = ['#e8e4d8', '#c9d4f2', '#f2c94c', '#e88a8a', '#8ae8a0', '#d8b8f2'];
  const dots = [];
  const bands = [
    { x0: 8, x1: 1272, y0: 6, y1: 84 },
    { x0: 8, x1: 1272, y0: 640, y1: 714 },
    { x0: 8, x1: 66, y0: 96, y1: 624 },
    { x0: 1214, x1: 1272, y0: 96, y1: 624 },
  ];
  for (const band of bands) {
    const count = Math.floor(((band.x1 - band.x0) * (band.y1 - band.y0)) / 260);
    for (let i = 0; i < count; i += 1) {
      dots.push({
        x: range(rng, band.x0, band.x1),
        y: range(rng, band.y0, band.y1),
        color: colors[Math.floor(rng() * colors.length)],
        speed: range(rng, 0, 3),
        phase: range(rng, 0, Math.PI * 2),
      });
    }
  }
  return dots;
}

export function createMatch(seed = 1) {
  const rng = makeRng(seed);
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let role = 0; role < 5; role += 1) players.push(makePlayer(team, role));
  }
  const state = {
    seed, rng,
    players,
    ball: makeBall(),
    score: [0, 0],
    clock: MATCH_SECONDS,
    phase: PHASE_TITLE,
    controlled: 3,
    carrier: -1,
    goalTimer: 0,
    restartTimer: 0,
    lastGoal: -1,
    result: '',
    best: 0,
    time: 0,
    crowd: 0.2,
    particles: [],
    paused: false,
    crowdDots: makeCrowdDots(rng),
  };
  resetKickoff(state, 0);
  return state;
}

/** Put everyone on their formation spots and give `team` the kick-off. */
export function resetKickoff(state, team) {
  for (const p of state.players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.faceX = TEAMS[p.team].attack;
    p.faceY = 0;
    p.tackle = 0;
    p.stamina = Math.max(p.stamina, 60);
  }
  const ball = state.ball;
  ball.x = PITCH_CX;
  ball.y = PITCH_CY;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.lastTouch = team;
  const kicker = state.players[team * 5 + 3];
  kicker.x = PITCH_CX - TEAMS[team].attack * 26;
  kicker.y = PITCH_CY + 12;
  ball.held = true;
  state.carrier = team * 5 + 3;
  state.controlled = state.carrier;
  state.goalTimer = 0;
  state.restartTimer = 0;
}

/** The goal the given team is attacking, as a point on the goal line. */
export function attackGoal(team) {
  return TEAMS[team].attack === 1
    ? { x: PITCH.x + PITCH.width, y: PITCH_CY }
    : { x: PITCH.x, y: PITCH_CY };
}

function nearestPlayer(state, team, x, y) {
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < state.players.length; i += 1) {
    const p = state.players[i];
    if (p.team !== team) continue;
    const d = length(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

function movePlayer(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = length(dx, dy);
  if (d < 4) {
    p.vx *= Math.max(0, 1 - 8 * dt);
    p.vy *= Math.max(0, 1 - 8 * dt);
  } else {
    const wantX = (dx / d) * speed;
    const wantY = (dy / d) * speed;
    p.vx += clamp(wantX - p.vx, -PLAYER.accel * dt, PLAYER.accel * dt);
    p.vy += clamp(wantY - p.vy, -PLAYER.accel * dt, PLAYER.accel * dt);
  }
  p.x = clamp(p.x + p.vx * dt, PITCH.x + 8, PITCH.x + PITCH.width - 8);
  p.y = clamp(p.y + p.vy * dt, PITCH.y + 8, PITCH.y + PITCH.height - 8);
  if (length(p.vx, p.vy) > 20) {
    const l = length(p.vx, p.vy);
    p.faceX = p.vx / l;
    p.faceY = p.vy / l;
  }
}

/** Where a supporting player should stand: home spot, pulled toward the ball. */
function supportSpot(p, ball, carrierTeam) {
  const pull = 0.32;
  const x = p.homeX + (ball.x - PITCH_CX) * pull;
  const y = p.homeY + (ball.y - PITCH_CY) * pull * 0.7;
  // Forwards push up when their team has the ball.
  const push = p.team === 0 ? 60 : -60;
  const forward = carrierTeam === p.team && p.role >= 3 ? push : 0;
  return { x: clamp(x + forward, PITCH.x + 30, PITCH.x + PITCH.width - 30), y: clamp(y, PITCH.y + 30, PITCH.y + PITCH.height - 30) };
}

function keeperSpot(p, ball) {
  const ownGoalX = p.team === 0 ? PITCH.x + 42 : PITCH.x + PITCH.width - 42;
  const y = clamp(ball.y, GOAL_TOP - 30, GOAL_BOTTOM + 30);
  return { x: ownGoalX, y: PITCH_CY + (y - PITCH_CY) * 0.55 };
}

function tryPass(state, carrier, sounds) {
  const p = state.players[carrier];
  const goal = attackGoal(p.team);
  let best = -1;
  let bestScore = -Infinity;
  for (let i = 0; i < state.players.length; i += 1) {
    const mate = state.players[i];
    if (mate.team !== p.team || i === carrier) continue;
    const dx = mate.x - p.x;
    const dy = mate.y - p.y;
    const d = length(dx, dy);
    if (d < 30) continue;
    const align = (dx * p.faceX + dy * p.faceY) / d;
    const forward = (dx * TEAMS[p.team].attack) / d;
    const score = align * 1.4 + forward * 0.9 - d / 900;
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  if (best === -1) return;
  const mate = state.players[best];
  const lead = 0.35;
  const tx = mate.x + mate.vx * lead;
  const ty = mate.y + mate.vy * lead;
  const dx = tx - state.ball.x;
  const dy = ty - state.ball.y;
  const d = length(dx, dy);
  const speed = Math.min(BALL.passSpeed, 380 + d * 0.55);
  strike(state.ball, (dx / d) * speed, (dy / d) * speed, 0);
  state.ball.lastTouch = p.team;
  state.carrier = -1;
  state.controlled = best;
  p.passCooldown = 0.5;
  if (sounds) sounds.kick(0.45);
}

function tryShoot(state, carrier, sounds) {
  const p = state.players[carrier];
  const goal = attackGoal(p.team);
  const dx = goal.x - state.ball.x;
  const dy = goal.y - state.ball.y;
  const dist = length(dx, dy);
  if (dist < 40) return;
  // Shots from distance are weaker: power fades past 350 pixels.
  const fade = clamp(1 - Math.max(0, dist - 350) / 700, 0.55, 1);
  const power = clamp((BALL.shotMin + dist * 0.45) * fade, BALL.shotMin, BALL.shotMax);
  const aim = range(state.rng, -52, 52);
  const ax = goal.x;
  const ay = clamp(goal.y + aim, GOAL_TOP + 12, GOAL_BOTTOM - 12);
  const adx = ax - state.ball.x;
  const ady = ay - state.ball.y;
  const ad = length(adx, ady);
  strike(state.ball, (adx / ad) * power, (ady / ad) * power, BALL.shotRise * (0.7 + 0.6 * state.rng()));
  state.ball.lastTouch = p.team;
  state.carrier = -1;
  p.shootCooldown = 0.8;
  if (sounds) sounds.kick(1);
}

function spawnGoalBurst(state) {
  const goal = attackGoal(state.lastGoal);
  for (let i = 0; i < 70; i += 1) {
    state.particles.push({
      x: goal.x + range(state.rng, -30, 30),
      y: goal.y + range(state.rng, -70, 70),
      vx: range(state.rng, -160, 160),
      vy: range(state.rng, -260, -40),
      life: range(state.rng, 0.7, 1.5),
      max: 1.5,
      color: ['#f2c94c', '#ffffff', '#ff5a5a', '#7fb2ff'][Math.floor(state.rng() * 4)],
      size: range(state.rng, 2.5, 5),
    });
  }
  state.crowd = 1;
}

function onGoal(state, team, sounds) {
  state.score[team] += 1;
  state.lastGoal = team;
  state.phase = PHASE_GOAL;
  state.goalTimer = GOAL_HOLD;
  spawnGoalBurst(state);
  if (sounds) {
    sounds.cheer();
    sounds.whistle(false);
  }
}

function onRestart(state, event, sounds) {
  const spot = restartSpot(event.kind, event.team, state.ball);
  const taker = nearestPlayer(state, event.team, spot.x, spot.y);
  const p = state.players[taker];
  p.x = spot.x;
  p.y = spot.y;
  p.vx = 0;
  p.vy = 0;
  state.ball.x = spot.x;
  state.ball.y = spot.y;
  state.ball.z = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.held = true;
  state.ball.lastTouch = event.team;
  state.carrier = taker;
  if (event.team === 0) state.controlled = taker;
  state.restartTimer = RESTART_HOLD;
  if (sounds) sounds.whistle(false);
}

function endMatch(state, sounds) {
  state.phase = PHASE_FULLTIME;
  const [home, away] = state.score;
  state.result = home > away
    ? 'KAMPUNG FC WIN THE DERBY!'
    : away > home ? 'PANTAI FC WIN THE DERBY!' : 'A DERBY DRAW — HONOURS EVEN';
  if (sounds) sounds.whistle(true);
}

/**
 * One fixed step of the match. `cmd` is the human's command (or the
 * autopilot's, same shape) or null when nobody is steering. Sounds are
 * played through `sounds` when given.
 */
export function stepMatch(state, cmd, dt, sounds) {
  state.time += dt;
  state.crowd += (0.18 - state.crowd) * 0.12 * dt;
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const pt = state.particles[i];
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 420 * dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }
  if (state.phase === PHASE_TITLE || state.phase === PHASE_FULLTIME) return;
  if (state.phase === PHASE_GOAL) {
    state.goalTimer -= dt;
    if (state.goalTimer <= 0) {
      resetKickoff(state, 1 - state.lastGoal);
      state.phase = PHASE_PLAYING;
    }
    return;
  }
  if (state.restartTimer > 0) {
    state.restartTimer -= dt;
    return;
  }

  // The clock only runs while the ball is live.
  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    endMatch(state, sounds);
    return;
  }

  const ball = state.ball;
  const carrier = state.carrier;
  const carrierTeam = carrier === -1 ? -1 : state.players[carrier].team;

  // --- the player you control ---
  const me = state.players[state.controlled];
  const wantSprint = !!(cmd && cmd.sprint && me.stamina > 5);
  const speed = wantSprint ? PLAYER.sprint : PLAYER.walk;
  if (wantSprint) me.stamina = Math.max(0, me.stamina - PLAYER.sprintDrain * dt);
  else me.stamina = Math.min(PLAYER.staminaMax, me.stamina + PLAYER.staminaRegen * dt);
  if (cmd && cmd.move) {
    const tx = me.x + cmd.move.x * 60;
    const ty = me.y + cmd.move.y * 60;
    movePlayer(me, tx, ty, speed, dt);
  } else {
    movePlayer(me, me.x, me.y, speed, dt);
  }

  // --- everyone else: AI ---
  for (let i = 0; i < state.players.length; i += 1) {
    if (i === state.controlled) continue;
    const p = state.players[i];
    p.shootCooldown = Math.max(0, p.shootCooldown - dt);
    p.passCooldown = Math.max(0, p.passCooldown - dt);
    p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt * 0.6);
    if (i === carrier) {
      // The carrier dribbles at the goal; shoots when close, passes when pressed.
      const goal = attackGoal(p.team);
      const dist = length(goal.x - p.x, goal.y - p.y);
      let presserNear = false;
      for (const q of state.players) {
        if (q.team !== p.team && length(q.x - p.x, q.y - p.y) < 34) presserNear = true;
      }
      if (dist < 280 && p.shootCooldown <= 0) tryShoot(state, i, sounds);
      else if (presserNear && p.passCooldown <= 0 && state.rng() < 0.5) tryPass(state, i, sounds);
      else movePlayer(p, goal.x, goal.y, PLAYER.walk * 0.92, dt);
      continue;
    }
    if (p.role === 0) {
      const spot = keeperSpot(p, ball);
      // The keeper rushes a loose ball rolling at his goal.
      if (carrier === -1 && ball.z === 0 && length(ball.x - p.x, ball.y - p.y) < 190) {
        movePlayer(p, ball.x, ball.y, PLAYER.sprint * 0.9, dt);
      } else {
        movePlayer(p, spot.x, spot.y, PLAYER.walk, dt);
      }
      continue;
    }
    if (carrier !== -1 && state.players[carrier].team === p.team) {
      const spot = supportSpot(p, ball, carrierTeam);
      movePlayer(p, spot.x, spot.y, PLAYER.walk * 0.95, dt);
    } else if (carrier !== -1) {
      // Defending: the two nearest press, the rest drop goal-side.
      const d = length(p.x - ball.x, p.y - ball.y);
      const mates = state.players.filter((q) => q.team === p.team && q.role !== 0);
      mates.sort((a, b) => length(a.x - ball.x, a.y - ball.y) - length(b.x - ball.x, b.y - ball.y));
      if (mates[0] === p || mates[1] === p) {
        movePlayer(p, ball.x, ball.y, PLAYER.sprint * 0.94, dt);
      } else {
        const ownGoal = attackGoal(1 - p.team);
        const gx = ownGoal.x + (p.x - ownGoal.x) * 0.35;
        const gy = ownGoal.y + (p.y - ownGoal.y) * 0.35;
        movePlayer(p, clamp(gx, PITCH.x + 40, PITCH.x + PITCH.width - 40), clamp(gy, PITCH.y + 40, PITCH.y + PITCH.height - 40), PLAYER.walk, dt);
      }
    } else {
      // Loose ball: the nearest chases, the rest hold shape.
      const nearest = nearestPlayer(state, p.team, ball.x, ball.y);
      if (nearest === i) movePlayer(p, ball.x, ball.y, PLAYER.sprint * 0.92, dt);
      else {
        const spot = supportSpot(p, ball, carrierTeam);
        movePlayer(p, spot.x, spot.y, PLAYER.walk * 0.9, dt);
      }
    }
  }

  // --- the carrier's commands: pass, shoot, or a mouse pass ---
  if (carrier !== -1 && state.players[carrier].team === 0 && carrier === state.controlled && cmd) {
    if (cmd.shoot) tryShoot(state, carrier, sounds);
    else if (cmd.pass) tryPass(state, carrier, sounds);
    else if (cmd.passTarget) {
      const p = state.players[carrier];
      const dx = cmd.passTarget.x - ball.x;
      const dy = cmd.passTarget.y - ball.y;
      const d = length(dx, dy);
      if (d > 40) {
        const speed = Math.min(BALL.passSpeed, 380 + d * 0.55);
        strike(ball, (dx / d) * speed, (dy / d) * speed, 0);
        ball.lastTouch = 0;
        state.carrier = -1;
        if (sounds) sounds.kick(0.45);
      }
    }
  }

  // --- the ball follows its carrier, or rolls free ---
  if (state.carrier !== -1) {
    const p = state.players[state.carrier];
    const gx = attackGoal(p.team).x;
    p.faceX = gx > p.x ? 1 : -1;
    p.faceY = 0;
    ball.x = p.x + p.faceX * BALL.dribbleGap;
    ball.y = p.y + p.faceY * BALL.dribbleGap;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.held = true;
  } else {
    ball.held = false;
    const event = stepBall(ball, dt);
    if (event) {
      if (event.kind === 'goal') onGoal(state, event.team, sounds);
      else onRestart(state, event, sounds);
      return;
    }
    // A loose ball is won by whoever gets there first, while it is slow and low.
    if (ball.z < 14 && length(ball.vx, ball.vy) < 430) {
      for (let i = 0; i < state.players.length; i += 1) {
        const p = state.players[i];
        if (length(p.x - ball.x, p.y - ball.y) < PLAYER.radius + BALL.radius + 3) {
          state.carrier = i;
          ball.lastTouch = p.team;
          ball.held = true;
          if (p.team === 0) state.controlled = i;
          if (sounds) sounds.kick(0.25);
          break;
        }
      }
    }
  }

  // --- tackling: press the carrier long enough and the ball comes loose ---
  if (state.carrier !== -1) {
    const p = state.players[state.carrier];
    for (let i = 0; i < state.players.length; i += 1) {
      const q = state.players[i];
      if (q.team === p.team) continue;
      if (length(q.x - p.x, q.y - p.y) < PLAYER.tackleReach) {
        q.tackle += dt;
        if (q.tackle >= PLAYER.tackleHold) {
          q.tackle = 0;
          ball.held = false;
          state.carrier = -1;
          strike(ball, range(state.rng, -1, 1) * 130, range(state.rng, -1, 1) * 130, 0);
          ball.lastTouch = q.team;
          if (sounds) sounds.kick(0.35);
          break;
        }
      } else {
        q.tackle = Math.max(0, q.tackle - dt * 2);
      }
    }
  }

  // --- control follows the ball: nearest home player when it changes hands ---
  if (state.carrier !== -1 && state.players[state.carrier].team === 0) {
    state.controlled = state.carrier;
  } else if (state.carrier === -1 || state.players[state.carrier].team === 1) {
    const near = nearestPlayer(state, 0, ball.x, ball.y);
    if (near !== -1 && near !== state.controlled) state.controlled = near;
  }
}
