// Hit resolution: attack boxes against body boxes, with block, counter hits,
// chip damage, meter gain, hitstop and knockback. The world owns the shared
// state (hitstop frames, shake, projectiles, particles); this file only
// decides what a hit does.

import { BLOCK, COUNTER, DASH, FIREBALL, METER } from './config.js';
import {
  STATE_ATTACK,
  STATE_DOWN,
  STATE_HIT,
  attackBox,
  awardHit,
  awardHurt,
  bodyBox,
  isBlocking,
  isVulnerable,
  takeBlock,
  takeHit,
} from './fighter.js';

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Stun frames a hit inflicts: longer for heavier moves. */
function hitStunFrames(def) {
  return 10 + Math.round(def.damage * 0.9);
}

/**
 * One hit lands. Returns 'hit' | 'block' | 'ko' so the world can play the
 * right sound, spark and banner. `moveDef` is the move's config entry and
 * `kind` is 'jab' | 'heavy' | 'kick' | 'air' | 'fireball' | 'dash'.
 */
export function applyHit(attacker, defender, moveDef, kind, world) {
  const counter = isVulnerable(defender) && kind !== 'fireball';
  const blocked =
    isBlocking(defender) &&
    defender.state !== STATE_ATTACK &&
    defender.state !== STATE_HIT &&
    defender.state !== STATE_DOWN &&
    defender.onGround &&
    !defender.dashing;
  const fromX = attacker.x;

  if (blocked) {
    const chip = kind === 'fireball' ? FIREBALL.chip : BLOCK.chip;
    takeBlock(defender, chip, fromX);
    world.onBlock(defender, kind);
    return defender.hp <= 0 ? 'ko' : 'block';
  }

  const damage = Math.round(moveDef.damage * (counter ? COUNTER.damageScale : 1));
  const knockback = moveDef.knockback ?? 100;
  takeHit(defender, damage, knockback, fromX, hitStunFrames(moveDef));
  awardHit(attacker);
  awardHurt(defender);
  world.onHit(attacker, defender, kind, counter, moveDef.hitstop);
  return defender.hp <= 0 ? 'ko' : 'hit';
}

/**
 * Resolve every melee hit this step. Each attacker whose move is in its active
 * frames and has not landed it yet checks its attack box against the other
 * fighter's body box. A dashing fighter cannot be hit by a melee box (the
 * lunge passes through).
 */
export function resolveMelee(a, b, world) {
  for (const [attacker, defender] of [[a, b], [b, a]]) {
    if (attacker.attackHasHit) continue;
    const box = attackBox(attacker);
    if (box === null) continue;
    if (defender.dashing && box.moveKind !== 'special-dash') continue;
    if (defender.state === STATE_DOWN) continue;
    if (boxesOverlap(box, bodyBox(defender))) {
      attacker.attackHasHit = true;
      const result = applyHit(attacker, defender, box.def, box.move, world);
      if (result === 'ko') world.onKnockout(defender);
    }
  }
}

/** A fireball projectile the world moves and tests each step. */
export function createProjectile(owner, x, y, facing) {
  return {
    owner,
    x,
    y,
    vx: facing * FIREBALL.speed,
    radius: FIREBALL.radius,
    alive: true,
  };
}

export function stepProjectile(projectile, defender, world) {
  projectile.x += projectile.vx / 60;
  if (projectile.x < -40 || projectile.x > 1320) {
    projectile.alive = false;
    return;
  }
  if (defender.state === STATE_DOWN) return;
  const box = bodyBox(defender);
  const closestX = Math.max(box.x, Math.min(projectile.x, box.x + box.w));
  const closestY = Math.max(box.y, Math.min(projectile.y, box.y + box.h));
  const dx = projectile.x - closestX;
  const dy = projectile.y - closestY;
  if (dx * dx + dy * dy < projectile.radius * projectile.radius) {
    projectile.alive = false;
    const result = applyHit(projectile.owner, defender, FIREBALL, 'fireball', world);
    world.onProjectileHit(defender);
    if (result === 'ko') world.onKnockout(defender);
  }
}

/** Meter the attacker gains for landing a special (on top of the normal hit gain). */
export function awardSpecial(attacker) {
  attacker.meter = Math.min(100, attacker.meter + METER.onHit);
}

export { DASH };
