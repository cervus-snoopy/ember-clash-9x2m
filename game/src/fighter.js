// One fighter: a state machine over idle, walk, jump, attack, block, hit and
// down, with a body box and a per-move attack box. The world steps two of
// these and asks combat.js to resolve their hits. Every number lives in
// config.js; this file only moves the numbers.

import { BLOCK, DASH, FIELD, FIREBALL, METER, MOVES, PHYSICS, SPECIAL_TIMING } from './config.js';

/** States a fighter can be in. */
export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_ATTACK = 'attack';
export const STATE_BLOCK = 'block';
export const STATE_HIT = 'hit';
export const STATE_DOWN = 'down';
export const STATE_WIN = 'win';

/** Create a fighter from its config.js definition at `x`, facing `facing` (+1 right, -1 left). */
export function createFighter(def, x, facing) {
  return {
    def,
    name: def.name,
    x,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing,
    hp: 100,
    meter: 0,
    state: STATE_IDLE,
    stateFrame: 0,
    move: null,
    moveKind: null,
    attackHasHit: false,
    onGround: true,
    stun: 0,
    roundsWon: 0,
    /** Holding away from the opponent (or down) while grounded and free: a guard. */
    guard: false,
    /** Frames of armour on the dash special (Heron's lunge passes through hits). */
    dashing: false,
    /** The fireball this fighter threw, if it is still flying (owned by the world). */
    projectile: null,
  };
}

/** The fighter's body box in world coordinates (from its feet up). */
export function bodyBox(fighter) {
  const crouching = fighter.state === STATE_BLOCK;
  const height = crouching ? fighter.def.height * 0.78 : fighter.def.height;
  return {
    x: fighter.x - fighter.def.width / 2,
    y: fighter.y - height,
    w: fighter.def.width,
    h: height,
  };
}

/** The attack box while a move is in its active frames, else null. The
 *  fireball special has no melee box: its damage flies as a projectile. */
export function attackBox(fighter) {
  if (fighter.state !== STATE_ATTACK || fighter.move === null) return null;
  if (fighter.moveKind === 'special-fireball') return null;
  const def = fighter.moveKind === 'special-dash' ? DASH : MOVES[fighter.move];
  const f = fighter.stateFrame;
  if (f < def.startup || f >= def.startup + def.active) return null;
  const reach = def.range;
  const front = fighter.x + fighter.facing * (fighter.def.width / 2);
  const boxX = fighter.facing === 1 ? front : front - reach;
  const mid = fighter.move === 'kick' || fighter.move === 'air' ? fighter.y - 52 : fighter.y - fighter.def.height * 0.62;
  return {
    x: boxX,
    y: mid - 26,
    w: reach,
    h: 52,
    move: fighter.move,
    moveKind: fighter.moveKind,
    def,
  };
}

/** Is this fighter guarding right now (holding away, on the ground, free to act)? */
export function isBlocking(fighter) {
  return fighter.guard === true;
}

/** Is this fighter in a move's startup or active frames (a counter-hit window)? */
export function isVulnerable(fighter) {
  if (fighter.state !== STATE_ATTACK || fighter.move === null) return false;
  const def = fighter.moveKind === 'special-dash' ? DASH : fighter.moveKind === 'special-fireball' ? SPECIAL_TIMING : MOVES[fighter.move];
  return fighter.stateFrame < def.startup + def.active;
}

function setState(fighter, state) {
  fighter.state = state;
  fighter.stateFrame = 0;
}

function startMove(fighter, move, moveKind) {
  fighter.move = move;
  fighter.moveKind = moveKind;
  fighter.attackHasHit = false;
  setState(fighter, STATE_ATTACK);
}

/** The fighter takes a hit: damage, knockback away from `fromX`, and stun frames. */
export function takeHit(fighter, damage, knockback, fromX, stunFrames) {
  fighter.hp = Math.max(0, fighter.hp - damage);
  fighter.vx = (fighter.x < fromX ? -1 : 1) * knockback;
  fighter.stun = stunFrames;
  if (fighter.hp <= 0) {
    fighter.vx = (fighter.x < fromX ? -1 : 1) * knockback * 1.6;
    fighter.vy = -260;
    fighter.onGround = false;
    setState(fighter, STATE_DOWN);
  } else {
    setState(fighter, STATE_HIT);
  }
}

/** The fighter blocks a hit: chip damage and blockstun, no knockback worth naming. */
export function takeBlock(fighter, chip, fromX) {
  fighter.hp = Math.max(0, fighter.hp - chip);
  fighter.vx = (fighter.x < fromX ? -1 : 1) * 40;
  fighter.stun = BLOCK.stunFrames;
  fighter.meter = Math.min(100, fighter.meter + METER.onBlock);
  setState(fighter, STATE_BLOCK);
  if (fighter.hp <= 0) {
    fighter.vy = -260;
    fighter.onGround = false;
    setState(fighter, STATE_DOWN);
  }
}

function gainMeter(fighter, amount) {
  fighter.meter = Math.min(100, fighter.meter + amount);
}

/**
 * Step one fighter for one frame. `actions` is readPlayer()'s output (or the
 * CPU's), `opponent` is the other fighter, and `world` carries the shared
 * state (hitstop is handled there). Returns an event string for sounds:
 * 'jump' | 'whiff' | 'fireball' | 'dash' | null.
 */
export function stepFighter(fighter, actions, opponent, world) {
  fighter.stateFrame += 1;
  const facing = fighter.x < opponent.x ? 1 : -1;
  if (fighter.state !== STATE_DOWN && fighter.state !== STATE_WIN) fighter.facing = facing;

  // Hitstun and blockstun freeze the fighter in place (knockback still slides).
  if (fighter.state === STATE_HIT || fighter.state === STATE_BLOCK) {
    fighter.stun -= 1;
    fighter.x += fighter.vx / 60;
    fighter.vx *= 0.86;
    if (fighter.stun <= 0) setState(fighter, STATE_IDLE);
    clampPosition(fighter, opponent);
    return null;
  }

  // An attack runs its course: startup, active, recovery, then idle.
  if (fighter.state === STATE_ATTACK) {
    const def = fighter.moveKind === 'special-dash' ? DASH : fighter.moveKind === 'special-fireball' ? SPECIAL_TIMING : MOVES[fighter.move];
    const total = def.startup + def.active + def.recovery;
    if (fighter.moveKind === 'special-dash' && fighter.stateFrame <= def.startup + def.active) {
      fighter.x += fighter.facing * (DASH.distance / DASH.durationFrames);
      fighter.dashing = true;
    } else {
      fighter.dashing = false;
    }
    if (fighter.stateFrame >= total) {
      fighter.move = null;
      fighter.moveKind = null;
      setState(fighter, STATE_IDLE);
    }
    applyGravity(fighter);
    clampPosition(fighter, opponent);
    return null;
  }

  if (fighter.state === STATE_DOWN || fighter.state === STATE_WIN) {
    applyGravity(fighter);
    clampPosition(fighter, opponent);
    return null;
  }

  // Guard: holding away from the opponent (or down) while grounded and free.
  // Holding back also walks backward; the guard only matters when a hit lands.
  fighter.guard =
    fighter.onGround &&
    (actions.back || actions.down) &&
    fighter.state !== STATE_ATTACK &&
    fighter.state !== STATE_HIT &&
    fighter.state !== STATE_DOWN &&
    fighter.state !== STATE_WIN;

  // Jump.
  if (actions.jump && fighter.onGround) {
    fighter.vy = PHYSICS.jumpVelocity;
    fighter.onGround = false;
    setState(fighter, STATE_JUMP);
    return 'jump';
  }

  // Attacks (grounded, or the air kick while jumping).
  if (actions.special && fighter.meter >= 50 && fighter.onGround) {
    fighter.meter -= 50;
    if (fighter.def.name === 'EMBER') {
      startMove(fighter, 'special', 'special-fireball');
      return 'fireball';
    }
    startMove(fighter, 'special', 'special-dash');
    return 'dash';
  }
  if (actions.jab && fighter.onGround) {
    startMove(fighter, 'jab', 'jab');
    return 'whiff';
  }
  if (actions.heavy && fighter.onGround) {
    startMove(fighter, 'heavy', 'heavy');
    return 'whiff';
  }
  if (actions.kick) {
    startMove(fighter, fighter.onGround ? 'kick' : 'air', fighter.onGround ? 'kick' : 'air');
    return 'whiff';
  }

  // Walk toward or away. `move` is already facing-relative: +1 walks toward
  // the opponent, -1 walks away (readPlayer maps the keys that way).
  let move = 0;
  if (actions.forward) move += 1;
  if (actions.back) move -= 1;
  if (fighter.onGround) {
    fighter.vx = move * fighter.facing * PHYSICS.walkSpeed;
    fighter.x += fighter.vx / 60;
    if (move !== 0) {
      if (fighter.state !== STATE_WALK) setState(fighter, STATE_WALK);
    } else if (fighter.state === STATE_WALK) {
      setState(fighter, STATE_IDLE);
    }
  }
  applyGravity(fighter);
  clampPosition(fighter, opponent);
  return null;
}

function applyGravity(fighter) {
  if (!fighter.onGround) {
    fighter.vy += PHYSICS.gravity / 60;
    fighter.y += fighter.vy / 60;
    if (fighter.y >= FIELD.groundY) {
      fighter.y = FIELD.groundY;
      fighter.vy = 0;
      fighter.onGround = true;
      if (fighter.state === STATE_JUMP) setState(fighter, STATE_IDLE);
      if (fighter.state === STATE_DOWN) {
        // A knocked-out fighter stays down on the ground.
        fighter.vx = 0;
      }
    }
  }
}

/** Keep the fighter inside the stage and out of the opponent's body. */
function clampPosition(fighter, opponent) {
  fighter.x = Math.max(PHYSICS.leftEdge, Math.min(PHYSICS.rightEdge, fighter.x));
  const gap = PHYSICS.minGap;
  if (fighter.x < opponent.x && opponent.x - fighter.x < gap) {
    fighter.x = opponent.x - gap;
    if (fighter.x < PHYSICS.leftEdge) {
      fighter.x = PHYSICS.leftEdge;
      opponent.x = fighter.x + gap;
    }
  } else if (fighter.x > opponent.x && fighter.x - opponent.x < gap) {
    fighter.x = opponent.x + gap;
    if (fighter.x > PHYSICS.rightEdge) {
      fighter.x = PHYSICS.rightEdge;
      opponent.x = fighter.x - gap;
    }
  }
}

/** Reset a fighter for a new round (positions, health, meter; wins kept). */
export function resetFighter(fighter, x, facing) {
  fighter.x = x;
  fighter.y = FIELD.groundY;
  fighter.vx = 0;
  fighter.vy = 0;
  fighter.facing = facing;
  fighter.hp = 100;
  fighter.meter = 0;
  fighter.state = STATE_IDLE;
  fighter.stateFrame = 0;
  fighter.move = null;
  fighter.moveKind = null;
  fighter.attackHasHit = false;
  fighter.onGround = true;
  fighter.stun = 0;
  fighter.guard = false;
  fighter.dashing = false;
  fighter.projectile = null;
}

/** Meter gain hooks the world calls when a hit lands or is taken. */
export function awardHit(fighter) {
  gainMeter(fighter, METER.onHit);
}
export function awardHurt(fighter) {
  gainMeter(fighter, METER.onHurt);
}

export { FIREBALL };
