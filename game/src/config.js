// Derby Kampung — every tuning number, colour and team fact in one place.
// The game simulates on a fixed 1280x720 logical pitch; the renderer scales
// that area to the browser window, so no rule below depends on screen size.

export const VIEW = { width: 1280, height: 720 };

// The pitch sits inside the stands: a border of crowd all round, the
// scoreboard panel lives in the top band above the pitch.
export const PITCH = { x: 80, y: 100, width: 1120, height: 520 };
export const PITCH_CX = PITCH.x + PITCH.width / 2;
export const PITCH_CY = PITCH.y + PITCH.height / 2;

// Goals open on the left and right touchlines. The mouth is the gap in the
// line; the net is drawn outside the pitch, `depth` deep.
export const GOAL = { mouth: 150, depth: 26, post: 5, crossbar: 46 };
export const GOAL_TOP = PITCH_CY - GOAL.mouth / 2;
export const GOAL_BOTTOM = PITCH_CY + GOAL.mouth / 2;

/** Fixed simulation step: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** A full match, in seconds, on the visible countdown clock. */
export const MATCH_SECONDS = 180;

/** Seconds the GOAL banner holds the game before the restart kick-off. */
export const GOAL_HOLD = 2.4;
/** Seconds the ball sits dead after a throw-in or goal kick before play resumes. */
export const RESTART_HOLD = 0.7;

export const PLAYER = {
  radius: 13,
  walk: 215,
  sprint: 315,
  accel: 2600,
  staminaMax: 100,
  sprintDrain: 34,
  staminaRegen: 22,
  tackleReach: 17,
  tackleHold: 0.38,
};

export const BALL = {
  radius: 7,
  friction: 1.55,
  airFriction: 0.12,
  gravity: 980,
  dribbleGap: 20,
  passSpeed: 540,
  shotMin: 560,
  shotMax: 820,
  shotRise: 300,
  maxSpeed: 950,
};

// Kampung FC attack the right-hand goal; Pantai FC attack the left.
export const TEAMS = [
  {
    key: 'home',
    name: 'KAMPUNG FC',
    short: 'KAMPUNG',
    shirt: '#d92626',
    shorts: '#f4f1e8',
    socks: '#d92626',
    trim: '#ffffff',
    attack: 1,
  },
  {
    key: 'away',
    name: 'PANTAI FC',
    short: 'PANTAI',
    shirt: '#2456d8',
    shorts: '#1c2340',
    socks: '#2456d8',
    trim: '#9fc2ff',
    attack: -1,
  },
];

// Shirt numbers, in squad order: keeper, two defenders, two forwards.
export const NUMBERS = [1, 4, 5, 9, 10];

// Formation spots, as fractions of the pitch, for the team attacking right.
// The other team mirrors them. Index 0 is the keeper.
export const FORMATION = [
  { x: 0.045, y: 0.5 },
  { x: 0.24, y: 0.28 },
  { x: 0.24, y: 0.72 },
  { x: 0.45, y: 0.34 },
  { x: 0.45, y: 0.66 },
];

export const PALETTE = {
  night: '#141a33',
  nightDeep: '#0d1122',
  stand: '#232a4a',
  standDark: '#1a2040',
  grassA: '#2e8b3a',
  grassB: '#2a7f36',
  line: '#f2f6ee',
  hud: '#10142a',
  hudEdge: '#3a4470',
  text: '#f4f1e8',
  muted: '#aab3d6',
  gold: '#f2c94c',
  banner: '#f2c94c',
  ball: '#ffffff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'derby-kampung.best';
