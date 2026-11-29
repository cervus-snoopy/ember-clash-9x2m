// The match: two fighters, a round clock, hitstop, shake, slow motion, and
// the phases intro → fight → round end → next round or match end. The world
// owns the shared state; fighter.js owns each fighter and combat.js owns
// what a hit does. Sounds are played here, next to the events that cause them.

import { FIELD, MATCH, PHYSICS, STEP } from './config.js';
import { createRandom } from './rng.js';
import { createParticles, burstDust, burstHit, burstKo, burstTrail, clearParticles, stepParticles } from './particles.js';
import { createFighter, resetFighter, stepFighter } from './fighter.js';
import { createProjectile, resolveMelee, stepProjectile } from './combat.js';
import { playBell, playBlock, playDash, playFireball, playJump, playKo, playPunch, playUi, playWhoosh } from './audio.js';

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

/** No input at all: what the world steps a fighter with after the round ends. */
export const IDLE_ACTIONS = {
  back: false, forward: false, jump: false, down: false,
  jab: false, heavy: false, kick: false, special: false,
};

/** Create a match between the two fighter definitions. `seed` fixes the RNG. */
export function createWorld(def1, def2, seed = 1) {
  const random = createRandom(seed);
  const world = {
    random,
    particles: createParticles(),
    p1: createFighter(def1, FIELD.width / 2 - PHYSICS.startGap / 2, 1),
    p2: createFighter(def2, FIELD.width / 2 + PHYSICS.startGap / 2, -1),
    projectiles: [],
    phase: PHASE_INTRO,
    phaseFrame: 0,
    round: 1,
    timerFrames: MATCH.roundSeconds * 60,
    hitstop: 0,
    slowmo: 0,
    shake: 0,
    banner: null,
    bannerFrame: 0,
    winner: null,
    roundWinner: null,
    /** The last hit's counter flag, for the renderer's popup. */
    lastCounter: false,
    /** 'hit' | 'block' | 'ko' | null — what the last resolved hit was. */
    lastResult: null,
    lastHitAt: null,
    /** Frames since the match began (drives idle animation). */
    clock: 0,
    /** Whether the round bell has rung for this round. */
    bellRung: false,
  };
  // The combat handlers live in this module; attach them so combat.js can
  // call world.onHit / world.onBlock / world.onKnockout / world.onProjectileHit.
  world.onHit = (attacker, defender, kind, counter, hitstop) => onHit(world, attacker, defender, kind, counter, hitstop);
  world.onBlock = (defender, kind) => onBlock(world, defender, kind);
  world.onKnockout = (loser) => onKnockout(world, loser);
  world.onProjectileHit = (defender) => onProjectileHit(world, defender);
  return world;
}

/** Reset both fighters and the clock for a fresh round. */
export function startRound(world) {
  resetFighter(world.p1, FIELD.width / 2 - PHYSICS.startGap / 2, 1);
  resetFighter(world.p2, FIELD.width / 2 + PHYSICS.startGap / 2, -1);
  world.projectiles = [];
  clearParticles(world.particles);
  world.phase = PHASE_INTRO;
  world.phaseFrame = 0;
  world.timerFrames = MATCH.roundSeconds * 60;
  world.hitstop = 0;
  world.slowmo = 0;
  world.shake = 0;
  world.banner = null;
  world.bannerFrame = 0;
  world.roundWinner = null;
  world.lastResult = null;
  world.bellRung = false;
}

function setBanner(world, text) {
  world.banner = text;
  world.bannerFrame = 0;
}

/** A hit landed: freeze the action, shake the frame, throw sparks, play it. */
export function onHit(world, attacker, defender, kind, counter, hitstop) {
  world.hitstop = Math.max(world.hitstop, hitstop);
  world.shake = kind === 'heavy' || kind === 'dash' ? 7 : 3;
  world.lastCounter = counter;
  world.lastResult = 'hit';
  const box = { x: defender.x - defender.facing * 20, y: defender.y - defender.def.height * 0.62 };
  burstHit(world.particles, box.x, box.y, attacker.def.accent, kind === 'heavy' || kind === 'dash', world.random);
  world.lastHitAt = { x: box.x, y: box.y, counter, kind };
  playPunch(kind === 'heavy' || kind === 'dash');
}

/** A hit was blocked: a small spark and a clink, no freeze. */
export function onBlock(world, defender, kind) {
  world.lastResult = 'block';
  const box = { x: defender.x - defender.facing * 24, y: defender.y - defender.def.height * 0.6 };
  burstDust(world.particles, box.x, box.y, world.random, '#e8f7ff');
  world.lastHitAt = { x: box.x, y: box.y, counter: false, kind: 'block' };
  playBlock();
}

/** A fireball struck: sparks where it burst. */
export function onProjectileHit(world, defender) {
  const box = { x: defender.x - defender.facing * 20, y: defender.y - defender.def.height * 0.6 };
  burstHit(world.particles, box.x, box.y, '#ffb347', false, world.random);
}

/** A fighter's health hit zero: slow motion, a big burst, the K.O. banner. */
export function onKnockout(world, loser) {
  world.slowmo = 42;
  world.shake = 12;
  burstKo(world.particles, loser.x, loser.y - loser.def.height * 0.5, loser.def.accent, world.random);
  playKo();
}

/** The round is decided: record the winner and move to the end banner.
 *  A draw (equal health at the bell) gives BOTH fighters the round, so a
 *  match can never loop on draws: two drawn rounds end it as a draw. */
function endRound(world, winner, reason) {
  world.phase = PHASE_ROUND_END;
  world.phaseFrame = 0;
  world.roundWinner = winner;
  if (winner === null) {
    world.p1.roundsWon += 1;
    world.p2.roundsWon += 1;
  } else {
    winner.roundsWon += 1;
    winner.state = 'win';
    const loser = winner === world.p1 ? world.p2 : world.p1;
    loser.state = 'down';
  }
  setBanner(world, reason === 'time' ? (winner === null ? 'DRAW' : 'TIME UP') : 'K.O.!');
  if (reason === 'time') playBell();
}

/** Step the whole match one frame. `actions1`/`actions2` are readPlayer outputs. */
export function stepWorld(world, actions1, actions2) {
  world.clock += 1;
  world.phaseFrame += 1;
  if (world.banner !== null) world.bannerFrame += 1;
  if (world.shake > 0) world.shake *= 0.88;
  if (world.slowmo > 0) world.slowmo -= 1;
  stepParticles(world.particles, STEP);

  if (world.phase === PHASE_INTRO) {
    if (world.phaseFrame === 1) setBanner(world, `ROUND ${world.round}`);
    if (world.phaseFrame === MATCH.introFrames) {
      setBanner(world, 'FIGHT!');
      playBell();
      world.bellRung = true;
    }
    if (world.phaseFrame >= MATCH.introFrames + MATCH.fightFrames) {
      world.phase = PHASE_FIGHT;
      world.phaseFrame = 0;
      setBanner(world, null);
    }
    return;
  }

  if (world.phase === PHASE_ROUND_END) {
    // The round is over but the fighters keep falling and sliding, so the
    // knockout reads instead of freezing mid-air.
    stepFighter(world.p1, IDLE_ACTIONS, world.p2, world);
    stepFighter(world.p2, IDLE_ACTIONS, world.p1, world);
    if (world.phaseFrame >= MATCH.endFrames) {
      const p1Done = world.p1.roundsWon >= MATCH.roundsToWin;
      const p2Done = world.p2.roundsWon >= MATCH.roundsToWin;
      if (p1Done || p2Done) {
        world.phase = PHASE_MATCH_END;
        world.phaseFrame = 0;
        world.winner = p1Done && !p2Done ? world.p1 : p2Done && !p1Done ? world.p2 : null;
        setBanner(world, world.winner !== null ? `${world.winner.name} WINS!` : 'DRAW!');
        playUi();
      } else {
        world.round += 1;
        startRound(world);
      }
    }
    return;
  }

  if (world.phase === PHASE_MATCH_END) return;

  // Fight phase.
  if (world.hitstop > 0) {
    world.hitstop -= 1;
    return;
  }
  const scale = world.slowmo > 0 ? 0.35 : 1;
  if (scale < 1 && world.clock % 3 !== 0) return;

  world.timerFrames -= 1;
  if (world.timerFrames <= 0) {
    world.timerFrames = 0;
    const winner = world.p1.hp === world.p2.hp ? null : world.p1.hp > world.p2.hp ? world.p1 : world.p2;
    endRound(world, winner, 'time');
    return;
  }

  const event1 = stepFighter(world.p1, actions1, world.p2, world);
  const event2 = stepFighter(world.p2, actions2, world.p1, world);
  for (const event of [event1, event2]) {
    if (event === 'jump') playJump();
    else if (event === 'whiff') playWhoosh();
    else if (event === 'fireball') playFireball();
    else if (event === 'dash') playDash();
  }

  // Ember's fireball leaves her hands when the move reaches its active frames.
  for (const fighter of [world.p1, world.p2]) {
    if (fighter.moveKind === 'special-fireball' && fighter.stateFrame === 14 && fighter.projectile === null) {
      const handX = fighter.x + fighter.facing * 44;
      const handY = fighter.y - fighter.def.height * 0.6;
      fighter.projectile = createProjectile(fighter, handX, handY, fighter.facing);
      world.projectiles.push(fighter.projectile);
    }
  }

  resolveMelee(world.p1, world.p2, world);

  for (const projectile of world.projectiles) {
    if (!projectile.alive) continue;
    burstTrail(world.particles, projectile.x, projectile.y, '#ffb347');
    const defender = projectile.owner === world.p1 ? world.p2 : world.p1;
    stepProjectile(projectile, defender, world);
    if (projectile.owner.projectile === projectile && !projectile.alive) {
      projectile.owner.projectile = null;
    }
  }
  world.projectiles = world.projectiles.filter((p) => p.alive);

  // A knockout decided the round (a hit can end it mid-step). Both fighters
  // at zero on the same frame is a double KO: a drawn round.
  if (world.phase === PHASE_FIGHT) {
    if (world.p1.hp <= 0 || world.p2.hp <= 0) {
      const bothDown = world.p1.hp <= 0 && world.p2.hp <= 0;
      const winner = bothDown ? null : world.p1.hp > 0 ? world.p1 : world.p2;
      endRound(world, winner, 'ko');
    }
  }
}

/** The round clock in whole seconds, for the HUD. */
export function timerSeconds(world) {
  return Math.ceil(world.timerFrames / 60);
}

/** Dust when a fighter lands from a jump: called by the renderer on landing. */
export function landDust(world, fighter) {
  burstDust(world.particles, fighter.x, fighter.y, world.random);
}
