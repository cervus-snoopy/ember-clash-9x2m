// Staged screenshots for the dossier: each shot is a scripted scene the
// game plays by itself, so the four screenshots are reproducible from a
// seed. The page reads ?shot=<name>&seed=<n>; main.js runs the driver for
// `frames` steps, renders once, and sets window.__shotReady. The shots:
//   title   — the title screen over the idle bridge (no steps)
//   fight   — both CPU brains brawl for four seconds
//   special — Ember walks in and throws her fireball while Heron jumps
//   ko      — Heron starts at 8 HP; Ember finishes him, captured at K.O.!
//
// Every shot is deterministic: same seed, same frame.

import { createCpu, cpuDecide } from './cpu.js';
import { IDLE_ACTIONS, PHASE_ROUND_END } from './world.js';

function idle() {
  return { ...IDLE_ACTIONS };
}

function toward(me, foe) {
  return me.x < foe.x ? { ...IDLE_ACTIONS, forward: true } : { ...IDLE_ACTIONS, forward: true };
}

/** The title shot needs no steps and no fighters acting. */
export function shotTitle() {
  return { seed: 7, frames: 0, setup() {}, drive() { return [idle(), idle()]; } };
}

/** Two CPU brains fight for 110 frames: captured just after Ember's jab
 *  lands on Heron, while the hit sparks are still in the air. */
export function shotFight() {
  let cpu1 = null;
  let cpu2 = null;
  return {
    seed: 42,
    frames: 110,
    setup(world) {
      cpu1 = createCpu(world.p1, 0.85);
      cpu2 = createCpu(world.p2, 0.8);
      // Skip the intro so the capture is mid-fight, not the ROUND 1 banner.
      world.phase = 'fight';
      world.phaseFrame = 0;
      world.banner = null;
    },
    drive(world) {
      return [cpuDecide(cpu1, world.p1, world.p2, world.random), cpuDecide(cpu2, world.p2, world.p1, world.random)];
    },
  };
}

/** Ember walks into range and throws her fireball; Heron jumps over it.
 *  Captured at frame 63: the fireball is mid-flight, a step from Heron's
 *  ankles, while he is still rising from his jump. */
export function shotSpecial() {
  return {
    seed: 11,
    frames: 63,
    setup(world) {
      world.p1.meter = 100;
      world.phase = 'fight';
      world.phaseFrame = 0;
      world.banner = null;
    },
    drive(world, frame) {
      const a1 = idle();
      const a2 = idle();
      if (frame < 42) a1.forward = true;
      if (frame === 44) a1.special = true;
      if (frame === 56) a2.jump = true;
      if (frame > 56) a2.forward = true;
      return [a1, a2];
    },
  };
}

/** Heron starts at 8 HP; Ember walks in and finishes him. Captured at K.O.! */
export function shotKo() {
  let koAt = -1;
  return {
    seed: 23,
    frames: 400,
    setup(world) {
      world.p2.hp = 8;
      world.phase = 'fight';
      world.phaseFrame = 0;
      world.banner = null;
    },
    drive(world, frame) {
      const a1 = idle();
      const a2 = idle();
      if (world.phase !== PHASE_ROUND_END) {
        // Walk into jab range, then jab until the round ends.
        if (Math.abs(world.p1.x - world.p2.x) > 130) a1.forward = true;
        else if (frame % 22 === 0) a1.jab = true;
        if (frame % 90 === 45) a2.jump = true;
      }
      if (world.phase === PHASE_ROUND_END && koAt < 0) koAt = frame;
      return [a1, a2];
    },
    /** Stop 20 frames after the knockout banner appears. */
    stopAt(world, frame) {
      return koAt >= 0 && frame >= koAt + 20;
    },
  };
}

/** Look a shot up by name; returns null for an unknown name. */
export function getShot(name) {
  switch (name) {
    case 'title': return shotTitle();
    case 'fight': return shotFight();
    case 'special': return shotSpecial();
    case 'ko': return shotKo();
    default: return null;
  }
}

export { toward };
