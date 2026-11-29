// The CPU brain: a small state machine that plays one fighter like a
// patient human — it walks into range, pokes, blocks sometimes, jumps
// occasionally, and spends its meter. The title screen's VS CPU mode and
// the staged screenshots both drive a fighter with this brain.

import { FIELD } from './config.js';

/**
 * Create a brain for `fighter` (its opponent is passed to `decide` each
 * step). `skill` 0..1 tunes aggression and reaction: 1.0 is sharp, 0.5 is
 * sloppy.
 */
export function createCpu(fighter, skill = 0.75) {
  return {
    fighter,
    skill,
    /** Frames until the brain reconsiders. */
    thinkIn: 0,
    /** The action it is currently holding. */
    plan: null,
    /** Frames the current plan has run. */
    planAge: 0,
    /** The last action edge it produced (cleared after the world reads it). */
    edge: null,
  };
}

function distance(a, b) {
  return Math.abs(a.x - b.x);
}

function pickPlan(brain, me, foe, random) {
  const gap = distance(me, foe);
  const r = random.next();
  const aggression = brain.skill;
  // Too far: walk in, or jump in if feeling bold.
  if (gap > 260) {
    if (r < 0.12 * aggression) return { kind: 'jump-in', frames: 30 };
    return { kind: 'walk', frames: 24 };
  }
  // In range: the meat of the game. Jab often, heavy rarely, kick sometimes,
  // block when the foe is winding up, special when the meter is full.
  if (foe.state === 'attack' && r < 0.35) return { kind: 'block', frames: 14 };
  if (me.meter >= 50 && r < 0.3) return { kind: 'special', frames: 6 };
  if (gap < 120 && r < 0.42 * aggression) return { kind: 'jab', frames: 6 };
  if (gap < 150 && r < 0.22 * aggression) return { kind: 'heavy', frames: 6 };
  if (gap < 170 && r < 0.3) return { kind: 'kick', frames: 6 };
  if (r < 0.1) return { kind: 'jump', frames: 10 };
  if (r < 0.3) return { kind: 'retreat', frames: 18 };
  return { kind: 'walk', frames: 16 };
}

/**
 * Decide this step's actions. Returns a readPlayer-shaped object. `random`
 * is the world's seeded RNG, so a staged screenshot is reproducible.
 */
export function cpuDecide(brain, me, foe, random) {
  const actions = {
    back: false, forward: false, jump: false, down: false,
    jab: false, heavy: false, kick: false, special: false,
  };
  if (me.state === 'hit' || me.state === 'down' || me.state === 'attack' || me.state === 'win') {
    return actions;
  }
  brain.thinkIn -= 1;
  brain.planAge += 1;
  if (brain.plan === null || brain.thinkIn <= 0 || brain.planAge > brain.plan.frames) {
    brain.plan = pickPlan(brain, me, foe, random);
    brain.planAge = 0;
    // Slower brains think less often.
    brain.thinkIn = Math.round(10 + (1 - brain.skill) * 14 + random.next() * 8);
  }
  const toward = me.x < foe.x;
  const forward = toward;
  switch (brain.plan.kind) {
    case 'walk':
      actions.forward = true;
      break;
    case 'retreat':
      actions.back = true;
      break;
    case 'jump-in':
      if (brain.planAge === 1) actions.jump = true;
      actions.forward = true;
      break;
    case 'jump':
      if (brain.planAge === 1) actions.jump = true;
      break;
    case 'block':
      actions.back = true;
      break;
    case 'jab':
      if (brain.planAge === 1) actions.jab = true;
      break;
    case 'heavy':
      if (brain.planAge === 1) actions.heavy = true;
      break;
    case 'kick':
      if (brain.planAge === 1) actions.kick = true;
      break;
    case 'special':
      if (brain.planAge === 1) actions.special = true;
      break;
    default:
      break;
  }
  // The brain never blocks while jumping or mid-air.
  if (!me.onGround) {
    actions.back = false;
    actions.down = false;
  }
  return actions;
}

/** A brain that never acts: the staged screenshots drive its fighter by script. */
export function createIdleCpu(fighter) {
  return createCpu(fighter, 0);
}
