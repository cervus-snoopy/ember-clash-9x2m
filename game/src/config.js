// EMBER CLASH — Lantern Bridge Duel. Every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size. A fixed 1/60 s step drives the simulation.

export const FIELD = { width: 1280, height: 720, groundY: 618 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const MATCH = {
  /** Hit points each fighter starts a round with. */
  hp: 100,
  /** Seconds on the round clock. */
  roundSeconds: 60,
  /** Rounds a fighter must win to take the match. */
  roundsToWin: 2,
  /** Meter a fighter starts a round with. */
  meterStart: 0,
  /** Meter the special costs. */
  specialCost: 50,
  /** Meter cap. */
  meterMax: 100,
  /** Frames the round intro ("ROUND 1") holds. */
  introFrames: 55,
  /** Frames the "FIGHT!" banner holds. */
  fightFrames: 28,
  /** Frames the round-end banner ("K.O.!") holds before the next round. */
  endFrames: 110,
  /** Frames the match-end screen holds before it accepts a restart. */
  matchEndDelay: 40,
};

export const PHYSICS = {
  walkSpeed: 265,
  jumpVelocity: -820,
  gravity: 2300,
  /** How far apart the fighters stand when a round starts. */
  startGap: 340,
  /** Closest the fighters may stand (their bodies never overlap). */
  minGap: 58,
  /** Stage edges the fighters cannot pass. */
  leftEdge: 60,
  rightEdge: FIELD.width - 60,
};

/**
 * One move. startup = frames before the hitbox appears, active = frames the hitbox
 * lives, recovery = frames before the fighter can act again. range = reach in px
 * from the fighter's front. damage, hitstop (frozen frames on a hit) and
 * knockback (px/s pushed into the victim) give each move its own feel.
 */
export const MOVES = {
  jab:   { damage: 6,  range: 82,  startup: 4,  active: 3,  recovery: 8,  hitstop: 3, knockback: 70,  height: 'mid' },
  heavy: { damage: 14, range: 104, startup: 12, active: 4,  recovery: 18, hitstop: 6, knockback: 240, height: 'mid' },
  kick:  { damage: 9,  range: 90,  startup: 8,  active: 4,  recovery: 12, hitstop: 4, knockback: 150, height: 'low' },
  air:   { damage: 8,  range: 84,  startup: 6,  active: 6,  recovery: 10, hitstop: 4, knockback: 130, height: 'mid' },
};

/** Ember's fireball: a projectile that crosses the stage. */
export const FIREBALL = {
  damage: 12, speed: 540, radius: 16, hitstop: 5, knockback: 160, chip: 2,
};

/** The fireball special's own timing: wind up, release, recover. */
export const SPECIAL_TIMING = { startup: 14, active: 4, recovery: 18 };

/** Heron's dash-slash: a forward lunge with a blade arc. */
export const DASH = {
  damage: 16, distance: 290, durationFrames: 11, startup: 10, active: 6,
  recovery: 14, hitstop: 5, knockback: 260, range: 96,
};

/** Meter gained when a hit lands, when a hit is taken, and when one is blocked. */
export const METER = { onHit: 10, onHurt: 6, onBlock: 4 };

/** Block: chip damage, blockstun, and how much knockback a block still takes. */
export const BLOCK = { chip: 1, stunFrames: 9, knockbackScale: 0.25 };

/** A hit landed while the victim was starting or throwing a move: +50% damage. */
export const COUNTER = { damageScale: 1.5 };

export const FIGHTERS = {
  ember: {
    id: 'ember',
    name: 'EMBER',
    title: 'the Cinder Brawler',
    height: 148,
    width: 58,
    body: '#e8542f',
    dark: '#8f2a12',
    accent: '#ffb347',
    trim: '#ffd9a0',
    specialName: 'Cinderbolt',
  },
  heron: {
    id: 'heron',
    name: 'HERON',
    title: 'the Tide Crane',
    height: 168,
    width: 52,
    body: '#2fb3a3',
    dark: '#14655c',
    accent: '#bfe8ff',
    trim: '#e8f7ff',
    specialName: 'Tide Lunge',
  },
};

/** P1 left side (WASD + F/G/H/J), P2 right side (arrows + K/L/;/'). */
export const CONTROLS = {
  p1: {
    left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
    jab: 'KeyF', heavy: 'KeyG', kick: 'KeyH', special: 'KeyJ',
  },
  p2: {
    left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
    jab: 'KeyK', heavy: 'KeyL', kick: 'Semicolon', special: 'Quote',
  },
};

export const PALETTE = {
  skyTop: '#0e1424',
  skyMid: '#1a2340',
  skyLow: '#2c2a4a',
  moon: '#f5e9c8',
  mountainFar: '#232c4a',
  mountainNear: '#1a2138',
  bridge: '#3a3f52',
  bridgeDark: '#2b3040',
  bridgeEdge: '#4a5068',
  water: '#16263e',
  waterShine: '#2a4a6e',
  lantern: '#ffb347',
  lanternGlow: 'rgba(255,179,71,0.35)',
  ground: '#232838',
  text: '#f5efdf',
  muted: '#9aa3b8',
  gold: '#f2c94c',
  red: '#e5534b',
  p1: '#e8542f',
  p2: '#2fb3a3',
  meter: '#7ee081',
  meterReady: '#ffd23d',
  banner: '#f5efdf',
  shadow: 'rgba(0,0,0,0.45)',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const FONT_DISPLAY = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'ember-clash.best';
