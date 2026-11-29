// Everything on screen: the lantern bridge at dusk, the two vector fighters,
// the fireball, particles, the HUD (health, meter, timer, round pips), the
// banners, and the title / pause / game-over screens. The canvas is a fixed
// 1280×720 field; CSS scales it to the window. No image files: the stage is
// gradients and shapes, the fighters are drawn from primitives.

import { CONTROLS, DASH, FIELD, FIGHTERS, MATCH, MOVES } from './config.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';

const W = FIELD.width;
const H = FIELD.height;
const GROUND = FIELD.groundY;

/** Seeded star positions so the sky never flickers between frames. */
const STARS = [];
for (let i = 0; i < 90; i += 1) {
  const seed = (i * 2654435761) % 4294967296;
  const rand = (seed / 4294967296);
  STARS.push({ x: rand * W, y: (seed % 1000) / 1000 * 260, r: 0.5 + ((seed >>> 8) % 100) / 100 * 1.4, twinkle: (seed >>> 16) % 360 });
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function linearGradient(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [at, color] of stops) g.addColorStop(at, color);
  return g;
}

/** The stage: dusk sky, moon, mountains, water, and the stone bridge. */
export function drawStage(ctx, clock) {
  // Sky.
  ctx.fillStyle = linearGradient(ctx, 0, 0, 0, 420, [
    [0, '#150e2e'], [0.45, '#3b1d4e'], [0.8, '#7a2d4d'], [1, '#a34a52'],
  ]);
  ctx.fillRect(0, 0, W, 430);

  // Stars, twinkling slowly.
  for (const star of STARS) {
    const alpha = 0.35 + 0.3 * Math.sin((clock / 60) * 2 + star.twinkle);
    ctx.globalAlpha = Math.max(0.05, alpha);
    ctx.fillStyle = '#fff8e7';
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Moon with a soft halo.
  const moonX = 1050;
  const moonY = 110;
  const halo = ctx.createRadialGradient(moonX, moonY, 20, moonX, moonY, 120);
  halo.addColorStop(0, 'rgba(255, 244, 214, 0.5)');
  halo.addColorStop(1, 'rgba(255, 244, 214, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(moonX - 120, moonY - 120, 240, 240);
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath();
  ctx.arc(moonX, moonY, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(214, 190, 150, 0.5)';
  ctx.beginPath();
  ctx.arc(moonX - 14, moonY - 8, 8, 0, Math.PI * 2);
  ctx.arc(moonX + 12, moonY + 14, 6, 0, Math.PI * 2);
  ctx.fill();

  // Distant mountains.
  ctx.fillStyle = '#241636';
  ctx.beginPath();
  ctx.moveTo(0, 400);
  ctx.lineTo(180, 250);
  ctx.lineTo(330, 380);
  ctx.lineTo(520, 270);
  ctx.lineTo(700, 400);
  ctx.lineTo(900, 300);
  ctx.lineTo(1080, 400);
  ctx.lineTo(1280, 330);
  ctx.lineTo(1280, 430);
  ctx.lineTo(0, 430);
  ctx.closePath();
  ctx.fill();

  // Water below the bridge.
  ctx.fillStyle = linearGradient(ctx, 0, GROUND + 64, 0, H, [[0, '#1d2f4d'], [1, '#0d1626']]);
  ctx.fillRect(0, GROUND + 64, W, H - GROUND - 64);
  ctx.strokeStyle = 'rgba(255, 180, 120, 0.18)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i += 1) {
    const y = GROUND + 84 + i * 14;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const wave = Math.sin(x / 90 + clock / 40 + i * 1.7) * 3;
      if (x === 0) ctx.moveTo(x, y + wave);
      else ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }
  // Lantern reflections on the water.
  for (const lx of [150, 420, 640, 860, 1130]) {
    ctx.fillStyle = 'rgba(255, 170, 90, 0.16)';
    const sway = Math.sin(clock / 55 + lx) * 6;
    ctx.fillRect(lx - 8 + sway, GROUND + 78, 16, 34);
  }

  // Bridge deck.
  ctx.fillStyle = '#3a3345';
  ctx.fillRect(0, GROUND, W, 64);
  ctx.fillStyle = '#4a4356';
  ctx.fillRect(0, GROUND, W, 10);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 2;
  for (let x = 40; x < W; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND + 10);
    ctx.lineTo(x, GROUND + 64);
    ctx.stroke();
  }
  // Bridge posts with hanging paper lanterns.
  for (const [px, phase] of [[150, 0], [420, 2], [640, 4], [860, 1], [1130, 3]]) {
    const sway = Math.sin(clock / 50 + phase) * 4;
    ctx.strokeStyle = '#241f2e';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(px, GROUND - 96);
    ctx.lineTo(px, GROUND);
    ctx.stroke();
    // Hanging cord and lantern.
    ctx.strokeStyle = '#1c1626';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, GROUND - 96);
    ctx.lineTo(px + sway, GROUND - 66);
    ctx.stroke();
    const glow = ctx.createRadialGradient(px + sway, GROUND - 48, 4, px + sway, GROUND - 48, 54);
    glow.addColorStop(0, 'rgba(255, 190, 110, 0.55)');
    glow.addColorStop(1, 'rgba(255, 190, 110, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(px + sway - 54, GROUND - 102, 108, 108);
    ctx.fillStyle = '#ff9e4f';
    ctx.beginPath();
    ctx.ellipse(px + sway, GROUND - 48, 15, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd9a0';
    ctx.beginPath();
    ctx.ellipse(px + sway, GROUND - 48, 9, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a2d1d';
    ctx.fillRect(px + sway - 5, GROUND - 70, 10, 5);
    ctx.fillRect(px + sway - 5, GROUND - 31, 10, 5);
  }
}

/** A fighter's pose this frame, from its state and move progress. */
function poseFor(fighter) {
  const pose = { lean: 0, armExt: 0, legSpread: 0, crouch: 0, armRaise: 0, airborne: !fighter.onGround };
  const bob = Math.sin(fighter.stateFrame / 14) * 2;
  switch (fighter.state) {
    case 'idle':
      pose.lean = Math.sin(fighter.stateFrame / 30) * 0.03;
      pose.crouch = bob;
      break;
    case 'walk':
      pose.legSpread = Math.sin(fighter.stateFrame / 6) * 10;
      pose.crouch = Math.abs(Math.sin(fighter.stateFrame / 6)) * 2;
      pose.lean = 0.08;
      break;
    case 'jump':
      pose.legSpread = 14;
      pose.armRaise = 0.6;
      break;
    case 'attack': {
      // The pose follows the real move timing: wind up, strike, recover.
      const def = fighter.moveKind === 'special-dash'
        ? DASH
        : MOVES[fighter.move] ?? { startup: 14, active: 4, recovery: 18 };
      const f = fighter.stateFrame;
      const progress = f < def.startup ? f / def.startup : f < def.startup + def.active ? 1 : Math.max(0, 1 - (f - def.startup - def.active) / def.recovery);
      pose.armExt = progress;
      pose.lean = 0.1 + progress * 0.14;
      if (fighter.move === 'kick' || fighter.move === 'air') pose.legSpread = progress * 26;
      if (fighter.move === 'heavy') pose.armRaise = progress * 0.5;
      break;
    }
    case 'block':
      pose.crouch = 8;
      pose.armExt = 0.4;
      pose.lean = -0.08;
      break;
    case 'hit':
      pose.lean = -0.22;
      pose.armRaise = 0.5;
      break;
    case 'down':
      pose.lean = 0;
      break;
    case 'win':
      pose.armRaise = 1;
      pose.crouch = -Math.abs(Math.sin(fighter.stateFrame / 12)) * 6;
      break;
    default:
      break;
  }
  return pose;
}

function drawEmber(ctx, fighter, pose) {
  const h = fighter.def.height;
  const s = h / 148;
  ctx.save();
  ctx.translate(fighter.x, fighter.y);
  ctx.scale(fighter.facing * s, s);
  ctx.rotate(pose.lean);
  if (fighter.state === 'down') {
    ctx.rotate(-Math.PI / 2 * fighter.facing);
    ctx.translate(0, -8);
  }
  const crouch = pose.crouch;
  // Back leg.
  ctx.fillStyle = '#7a1f1f';
  ctx.fillRect(-20 - pose.legSpread * 0.4, -52 + crouch, 15, 52 - crouch);
  // Back arm.
  ctx.strokeStyle = '#a33327';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, -102);
  ctx.lineTo(-20, -72 + crouch);
  ctx.stroke();
  // Torso.
  const torso = linearGradient(ctx, -26, -118, 26, -52, [[0, '#d94f2b'], [1, '#8f1d1d']]);
  ctx.fillStyle = torso;
  roundedRect(ctx, -26, -118 + crouch, 52, 66, 12);
  ctx.fill();
  // Belt.
  ctx.fillStyle = '#f2b544';
  ctx.fillRect(-26, -60 + crouch, 52, 8);
  ctx.fillStyle = '#7a2d1d';
  ctx.fillRect(-6, -60 + crouch, 12, 8);
  // Front leg.
  ctx.fillStyle = '#a33327';
  ctx.fillRect(5 + pose.legSpread * 0.4, -52 + crouch, 15, 52 - crouch);
  // Front arm: extends with the punch.
  const reach = pose.armExt * 42;
  ctx.strokeStyle = '#d94f2b';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(12, -106 + crouch);
  ctx.lineTo(22 + reach, -104 + crouch - pose.armRaise * 22);
  ctx.stroke();
  // Fist with an ember glow.
  const fistX = 24 + reach;
  const fistY = -104 + crouch - pose.armRaise * 22;
  const glow = ctx.createRadialGradient(fistX, fistY, 2, fistX, fistY, 22);
  glow.addColorStop(0, 'rgba(255, 160, 60, 0.7)');
  glow.addColorStop(1, 'rgba(255, 160, 60, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(fistX - 22, fistY - 22, 44, 44);
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(fistX, fistY, 9, 0, Math.PI * 2);
  ctx.fill();
  // Head with horns and flame hair.
  ctx.fillStyle = '#e8b08a';
  ctx.beginPath();
  ctx.arc(2, -134 + crouch, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2e3c9';
  ctx.beginPath();
  ctx.moveTo(-14, -146 + crouch);
  ctx.lineTo(-30, -162 + crouch);
  ctx.lineTo(-10, -152 + crouch);
  ctx.closePath();
  ctx.moveTo(18, -146 + crouch);
  ctx.lineTo(34, -162 + crouch);
  ctx.lineTo(14, -152 + crouch);
  ctx.closePath();
  ctx.fill();
  // Flame tuft.
  ctx.fillStyle = '#ff7a2f';
  ctx.beginPath();
  ctx.moveTo(-10, -148 + crouch);
  ctx.quadraticCurveTo(-14, -168 + crouch, -2, -162 + crouch);
  ctx.quadraticCurveTo(2, -172 + crouch, 8, -160 + crouch);
  ctx.quadraticCurveTo(12, -150 + crouch, 8, -146 + crouch);
  ctx.closePath();
  ctx.fill();
  // Determined eyes.
  ctx.fillStyle = '#1c1214';
  ctx.fillRect(-4, -138 + crouch, 5, 3);
  ctx.fillRect(8, -138 + crouch, 5, 3);
  ctx.restore();
}

function drawHeron(ctx, fighter, pose) {
  const h = fighter.def.height;
  const s = h / 172;
  ctx.save();
  ctx.translate(fighter.x, fighter.y);
  ctx.scale(fighter.facing * s, s);
  ctx.rotate(pose.lean);
  if (fighter.state === 'down') {
    ctx.rotate(-Math.PI / 2 * fighter.facing);
    ctx.translate(0, -8);
  }
  const crouch = pose.crouch;
  // Back leg (long, thin, with a knee).
  ctx.strokeStyle = '#155e63';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, -66 + crouch);
  ctx.lineTo(-14 - pose.legSpread * 0.4, -34);
  ctx.lineTo(-16 - pose.legSpread * 0.4, 0);
  ctx.stroke();
  // Back wing, folded.
  ctx.strokeStyle = '#1b7a72';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-6, -118 + crouch);
  ctx.lineTo(-22, -88 + crouch);
  ctx.stroke();
  // Torso, slim with a cream belly.
  const torso = linearGradient(ctx, -18, -130, 18, -66, [[0, '#2aa198'], [1, '#155e63']]);
  ctx.fillStyle = torso;
  roundedRect(ctx, -18, -130 + crouch, 36, 64, 14);
  ctx.fill();
  ctx.fillStyle = '#f2ead8';
  roundedRect(ctx, -10, -118 + crouch, 20, 44, 8);
  ctx.fill();
  // Front leg.
  ctx.strokeStyle = '#1b7a72';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(8, -66 + crouch);
  ctx.lineTo(12 + pose.legSpread * 0.4, -34);
  ctx.lineTo(14 + pose.legSpread * 0.4, 0);
  ctx.stroke();
  // Front wing: extends into a slash with the attack.
  const reach = pose.armExt * 46;
  ctx.strokeStyle = '#2aa198';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(8, -122 + crouch);
  ctx.lineTo(18 + reach, -116 + crouch - pose.armRaise * 26);
  ctx.stroke();
  // Wing-tip feathers.
  const tipX = 20 + reach;
  const tipY = -116 + crouch - pose.armRaise * 26;
  ctx.strokeStyle = '#7fd4c1';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX + 12, tipY - 6 + i * 7);
    ctx.stroke();
  }
  // Long neck and head.
  ctx.strokeStyle = '#2aa198';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(2, -128 + crouch);
  ctx.quadraticCurveTo(8, -146 + crouch, 12, -152 + crouch);
  ctx.stroke();
  ctx.fillStyle = '#f2ead8';
  ctx.beginPath();
  ctx.ellipse(14, -154 + crouch, 11, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Beak.
  ctx.fillStyle = '#f2b544';
  ctx.beginPath();
  ctx.moveTo(22, -158 + crouch);
  ctx.lineTo(46, -152 + crouch);
  ctx.lineTo(22, -149 + crouch);
  ctx.closePath();
  ctx.fill();
  // Crest feathers.
  ctx.strokeStyle = '#155e63';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(6, -160 + crouch);
    ctx.quadraticCurveTo(-6 - i * 4, -168 - i * 3 + crouch, -14 - i * 5, -164 - i * 4 + crouch);
    ctx.stroke();
  }
  // Eye.
  ctx.fillStyle = '#1c1214';
  ctx.beginPath();
  ctx.arc(16, -156 + crouch, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawFighter(ctx, fighter) {
  // A soft shadow on the bridge.
  const shadowScale = fighter.onGround ? 1 : Math.max(0.4, 1 - (GROUND - fighter.y) / 400);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(fighter.x, GROUND + 6, 34 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const pose = poseFor(fighter);
  if (fighter.def.id === 'ember') drawEmber(ctx, fighter, pose);
  else drawHeron(ctx, fighter, pose);
  // A guard shimmer while blocking.
  if (fighter.guard && fighter.state !== 'attack') {
    ctx.strokeStyle = 'rgba(140, 220, 255, 0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(fighter.x + fighter.facing * 10, fighter.y - fighter.def.height * 0.55, 34, -Math.PI / 2.4, Math.PI / 2.4);
    ctx.stroke();
  }
}

export function drawFireball(ctx, projectile, clock) {
  const flicker = Math.sin(clock / 3) * 3;
  const glow = ctx.createRadialGradient(projectile.x, projectile.y, 4, projectile.x, projectile.y, 40);
  glow.addColorStop(0, 'rgba(255, 220, 130, 0.9)');
  glow.addColorStop(0.4, 'rgba(255, 140, 50, 0.55)');
  glow.addColorStop(1, 'rgba(255, 140, 50, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(projectile.x - 40, projectile.y - 40, 80, 80);
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.arc(projectile.x, projectile.y, 13 + flicker, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff7a2f';
  ctx.beginPath();
  ctx.arc(projectile.x, projectile.y, 8, 0, Math.PI * 2);
  ctx.fill();
}

export function drawParticles(ctx, particles) {
  for (const p of particles.pool) {
    if (!p.alive) continue;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function healthBar(ctx, x, y, w, h, fraction, alignRight, color) {
  ctx.fillStyle = 'rgba(10, 8, 18, 0.8)';
  roundedRect(ctx, x, y, w, h, 6);
  ctx.fill();
  const fillW = Math.max(0, w - 6) * Math.max(0, Math.min(1, fraction));
  ctx.fillStyle = color;
  if (alignRight) {
    roundedRect(ctx, x + 3 + (w - 6 - fillW), y + 3, fillW, h - 6, 4);
  } else {
    roundedRect(ctx, x + 3, y + 3, fillW, h - 6, 4);
  }
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 2;
  roundedRect(ctx, x, y, w, h, 6);
  ctx.stroke();
}

function meterBar(ctx, x, y, w, h, fraction, alignRight, ready) {
  ctx.fillStyle = 'rgba(10, 8, 18, 0.8)';
  roundedRect(ctx, x, y, w, h, 4);
  ctx.fill();
  const fillW = Math.max(0, w - 4) * Math.max(0, Math.min(1, fraction));
  ctx.fillStyle = ready ? '#ffd24d' : '#7fd4c1';
  if (alignRight) roundedRect(ctx, x + 2 + (w - 4 - fillW), y + 2, fillW, h - 4, 3);
  else roundedRect(ctx, x + 2, y + 2, fillW, h - 4, 3);
  ctx.fill();
  // The halfway tick: the special costs 50 meter.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 1;
  const tickX = alignRight ? x + w / 2 : x + w / 2;
  ctx.beginPath();
  ctx.moveTo(tickX, y);
  ctx.lineTo(tickX, y + h);
  ctx.stroke();
}

export function drawHud(ctx, world) {
  const { p1, p2 } = world;
  ctx.textBaseline = 'alphabetic';
  // Names.
  ctx.font = '700 22px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText(`P1 · ${p1.name}`, 40, 34);
  ctx.textAlign = 'right';
  ctx.fillText(`${p2.name} · P2`, W - 40, 34);
  // Health bars.
  healthBar(ctx, 40, 44, 480, 22, p1.hp / 100, false, p1.hp <= 25 ? '#ff5a3c' : p1.def.accent);
  healthBar(ctx, W - 40 - 480, 44, 480, 22, p2.hp / 100, true, p2.hp <= 25 ? '#ff5a3c' : p2.def.accent);
  // Timer.
  ctx.fillStyle = 'rgba(10, 8, 18, 0.8)';
  ctx.beginPath();
  ctx.arc(W / 2, 56, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f2b544';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 26px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.ceil(world.timerFrames / 60))), W / 2, 65);
  // Round pips.
  for (let i = 0; i < MATCH.roundsToWin; i += 1) {
    ctx.fillStyle = i < p1.roundsWon ? '#f2b544' : 'rgba(255, 255, 255, 0.25)';
    ctx.beginPath();
    ctx.arc(52 + i * 22, 82, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < p2.roundsWon ? '#f2b544' : 'rgba(255, 255, 255, 0.25)';
    ctx.beginPath();
    ctx.arc(W - 52 - i * 22, 82, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // Meter bars with a SPECIAL READY tag.
  meterBar(ctx, 40, 92, 240, 12, p1.meter / 100, false, p1.meter >= 50);
  meterBar(ctx, W - 40 - 240, 92, 240, 12, p2.meter / 100, true, p2.meter >= 50);
  ctx.font = '600 12px Inter, system-ui, sans-serif';
  ctx.fillStyle = p1.meter >= 50 ? '#ffd24d' : 'rgba(255, 255, 255, 0.55)';
  ctx.textAlign = 'left';
  ctx.fillText(p1.meter >= 50 ? 'SPECIAL READY — J / \' ' : 'METER', 40, 120);
  ctx.fillStyle = p2.meter >= 50 ? '#ffd24d' : 'rgba(255, 255, 255, 0.55)';
  ctx.textAlign = 'right';
  ctx.fillText(p2.meter >= 50 ? 'SPECIAL READY — J / \' ' : 'METER', W - 40, 120);
  // Controls hint, small and out of the way.
  ctx.font = '500 13px Inter, system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.textAlign = 'center';
  ctx.fillText('P1: A/D move · W jump · F jab · G heavy · H kick · J special      P2: ←/→ move · ↑ jump · K jab · L heavy · ; kick · \' special      P pause · R restart · M mute', W / 2, H - 14);
}

export function drawBanner(ctx, world) {
  if (world.banner === null) return;
  const age = world.bannerFrame;
  const scale = age < 8 ? 0.6 + (age / 8) * 0.4 : 1;
  const alpha = age > 90 ? Math.max(0, 1 - (age - 90) / 20) : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(W / 2, 300);
  ctx.scale(scale, scale);
  ctx.font = '800 84px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(10, 8, 18, 0.85)';
  ctx.strokeText(world.banner, 0, 0);
  const color = world.banner === 'K.O.!' ? '#ff5a3c' : world.banner === 'FIGHT!' ? '#ffd24d' : '#ffffff';
  ctx.fillStyle = color;
  ctx.fillText(world.banner, 0, 0);
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
  // Counter popup near the last hit.
  if (world.lastHitAt !== null && world.lastHitAt.counter && world.bannerFrame < 40) {
    ctx.font = '800 30px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd24d';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(10, 8, 18, 0.8)';
    const y = Math.max(140, world.lastHitAt.y - 90);
    ctx.strokeText('COUNTER!', world.lastHitAt.x, y);
    ctx.fillText('COUNTER!', world.lastHitAt.x, y);
  }
}

/** The title screen: the logo, the mode menu, and both players' controls.
 *  The fighters stand on the bridge below the menu, so the text stays above
 *  their heads and the controls ride one line over the water at the bottom. */
export function drawTitle(ctx, selected, clock) {
  ctx.fillStyle = 'rgba(12, 8, 24, 0.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const flicker = Math.sin(clock / 24) * 0.5 + 0.5;
  ctx.font = '800 92px Inter, system-ui, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(10, 8, 18, 0.9)';
  ctx.strokeText('EMBER CLASH', W / 2, 140);
  const titleGradient = linearGradient(ctx, W / 2 - 320, 80, W / 2 + 320, 200, [[0, '#ff7a2f'], [0.55, '#ffd24d'], [1, '#2aa198']]);
  ctx.fillStyle = titleGradient;
  ctx.fillText('EMBER CLASH', W / 2, 140);
  ctx.font = '600 26px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#ffe9c4';
  ctx.fillText('— LANTERN BRIDGE DUEL —', W / 2, 198);
  ctx.font = '500 18px Inter, system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillText('Two fighters. One bridge. Best of three rounds.', W / 2, 234);

  // Mode menu.
  const modes = ['2 PLAYERS — one keyboard, two humans', 'VS CPU — P1 fights the Heron brain'];
  modes.forEach((label, i) => {
    const y = 300 + i * 62;
    const active = selected === i;
    ctx.fillStyle = active ? 'rgba(255, 210, 77, 0.92)' : 'rgba(255, 255, 255, 0.10)';
    roundedRect(ctx, W / 2 - 330, y - 26, 660, 52, 10);
    ctx.fill();
    ctx.fillStyle = active ? '#1c1214' : '#ffffff';
    ctx.font = '700 22px Inter, system-ui, sans-serif';
    ctx.fillText(label, W / 2, y + 1);
  });
  ctx.font = '500 16px Inter, system-ui, sans-serif';
  ctx.fillStyle = `rgba(255, 255, 255, ${0.55 + flicker * 0.35})`;
  ctx.fillText('↑ ↓ choose · ENTER start · C toggle CPU', W / 2, 418);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.font = '500 14px Inter, system-ui, sans-serif';
  ctx.fillText('Hold away to block · 50 meter = special · P pause · R restart · M mute', W / 2, 444);

  // Controls, one line over the water at the bottom.
  ctx.font = '500 15px Inter, system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.fillText('P1: A/D move · W jump · F jab · G heavy · H kick · J fireball      P2: ←/→ move · ↑ jump · K jab · L heavy · ; kick · \' dash-slash', W / 2, 702);
  ctx.textBaseline = 'alphabetic';
}

/** The pause overlay. */
export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(12, 8, 24, 0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 64px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PAUSED', W / 2, 320);
  ctx.font = '500 20px Inter, system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.fillText('P resume · R restart match · ESC title screen', W / 2, 380);
  ctx.textBaseline = 'alphabetic';
}

/** The game-over screen after the match is decided. */
export function drawGameOver(ctx, world) {
  ctx.fillStyle = 'rgba(12, 8, 24, 0.66)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const winner = world.winner;
  ctx.font = '800 72px Inter, system-ui, sans-serif';
  ctx.fillStyle = winner !== null ? winner.def.accent : '#ffffff';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(10, 8, 18, 0.9)';
  const line = winner !== null ? `${winner.name} WINS!` : 'DRAW';
  ctx.strokeText(line, W / 2, 280);
  ctx.fillText(line, W / 2, 280);
  ctx.font = '600 24px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${world.p1.name} ${world.p1.roundsWon} — ${world.p2.roundsWon} ${world.p2.name}`, W / 2, 350);
  ctx.font = '500 19px Inter, system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillText('ENTER rematch · ESC title screen', W / 2, 410);
  ctx.textBaseline = 'alphabetic';
}

export { CONTROLS, FIGHTERS };
