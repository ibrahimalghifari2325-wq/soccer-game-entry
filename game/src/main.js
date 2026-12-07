// Derby Kampung — the game loop. Wires input, sound, the match and the
// renderer together, owns the title / playing / goal / full-time flow, and
// stages the deterministic ?shot= scenes for screenshots.

import { STEP, VIEW } from './config.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAYING, PHASE_TITLE, createMatch, resetKickoff, stepMatch } from './teams.js';
import { render } from './render.js';
import { shotParams, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

const input = new Input(canvas);
const sounds = new SoundBank();
const params = shotParams();
const shotMode = new URLSearchParams(window.location.search).has('shot');

const state = createMatch(params.seed);
window.__derby = state; // Test handle: the play-test reads the match state.
try {
  state.best = Number(localStorage.getItem('derby-kampung.best') || 0) || 0;
} catch {
  state.best = 0;
}

if (shotMode) {
  // A screenshot scene: stage it, draw one frame, and tell the capturer.
  stageShot(params.shot, state, sounds);
  fitCanvas();
  render(ctx, state);
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}

function announce(text) {
  if (statusLine) statusLine.textContent = text;
}

let last = performance.now();
let accumulator = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  fitCanvas();

  // Any key or click wakes the sound bank (browsers need a gesture).
  if (input.pressed.size > 0) sounds.unlock();
  if (input.mouse.clicked) sounds.unlock();

  if (state.phase === PHASE_TITLE) {
    if (input.confirmPressed()) {
      state.phase = PHASE_PLAYING;
      sounds.unlock();
      sounds.whistle(false);
      announce('Kick off! Kampung FC against Pantai FC.');
    }
  } else if (state.phase === PHASE_FULLTIME) {
    if (input.confirmPressed()) {
      const fresh = createMatch((state.seed + 1) % 9973);
      Object.assign(state, fresh);
      state.phase = PHASE_PLAYING;
      sounds.whistle(false);
      announce('Kick off! Kampung FC against Pantai FC.');
    }
  } else if (state.phase === PHASE_PLAYING || state.phase === PHASE_GOAL) {
    if (input.pausePressed() && state.phase === PHASE_PLAYING) {
      state.paused = !state.paused;
      sounds.click();
    }
    if (!state.paused) {
      const click = input.takeClick();
      const cmd = {
        move: input.moveVector(),
        sprint: input.sprinting(),
        shoot: input.shootPressed(),
        pass: input.passPressed(),
        passTarget: click,
      };
      accumulator += elapsed;
      while (accumulator >= STEP) {
        stepMatch(state, cmd, STEP, sounds);
        accumulator -= STEP;
        // Edge-triggered presses fire once, on the first step of the frame.
        cmd.shoot = false;
        cmd.pass = false;
        cmd.passTarget = null;
      }
    }
  }

  // Keep the rematch honest: a win over your best is remembered.
  if (state.phase === PHASE_FULLTIME && state.score[0] > state.best) {
    state.best = state.score[0];
    try {
      localStorage.setItem('derby-kampung.best', String(state.best));
    } catch {
      // Private mode: the game still plays, the best is just not kept.
    }
  }

  render(ctx, state);
  input.endFrame();
}
