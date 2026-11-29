// Entry point: the game loop, the screens (title / play / pause / game over),
// the staged-screenshot mode (?shot=<name>&seed=<n>), and the fixed 60 Hz
// step. Everything else lives in src/: the world owns the match, fighter.js
// owns each fighter, combat.js owns hits, render.js owns the picture.

import { CONTROLS, FIELD, FIGHTERS, STEP } from './config.js';
import { createInput, readMenu, readPlayer } from './input.js';
import { createCpu, cpuDecide } from './cpu.js';
import { createWorld, PHASE_MATCH_END, stepWorld } from './world.js';
import { drawBanner, drawFighter, drawFireball, drawGameOver, drawHud, drawParticles, drawPause, drawStage, drawTitle } from './render.js';
import { getShot } from './shots.js';
import { toggleMute, unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isFinite(seedParam) ? seedParam : Math.floor(Math.random() * 100000);

const input = createInput(canvas);

let mode = 'title';
let selectedMode = 0; // 0 = two players, 1 = vs CPU
let world = createWorld(FIGHTERS.ember, FIGHTERS.heron, seed);
let cpu = null;

// A read-only test hook for automated playtests: the harness reads the
// match state through window.__emberClash instead of scraping pixels.
window.__emberClash = {
  get world() { return world; },
  get mode() { return mode; },
};

function newMatch(vsCpu) {
  world = createWorld(FIGHTERS.ember, FIGHTERS.heron, seed);
  cpu = vsCpu ? createCpu(world.p2, 0.8) : null;
  mode = 'play';
}

function render() {
  ctx.save();
  // Screen shake: a small offset from the world's seeded RNG, so a staged
  // screenshot is byte-identical every time it is taken from its seed.
  if (world.shake > 0.5) {
    ctx.translate((world.random.next() - 0.5) * world.shake, (world.random.next() - 0.5) * world.shake);
  }
  drawStage(ctx, world.clock);
  for (const projectile of world.projectiles) drawFireball(ctx, projectile, world.clock);
  // On the title screen the fighters stand in front of the dimmed overlay,
  // flanking the menu like a fighting game's character select.
  if (mode !== 'title') {
    drawFighter(ctx, world.p1);
    drawFighter(ctx, world.p2);
  }
  drawParticles(ctx, world.particles);
  ctx.restore();
  if (mode !== 'title') {
    drawHud(ctx, world);
    drawBanner(ctx, world);
  }
  if (mode === 'title') {
    drawTitle(ctx, selectedMode, world.clock);
    drawFighter(ctx, world.p1);
    drawFighter(ctx, world.p2);
  }
  if (mode === 'pause') drawPause(ctx);
  if (mode === 'over') drawGameOver(ctx, world);
  // A white flash while the knockout slow motion runs.
  if (world.slowmo > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.25, world.slowmo / 160)})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }
}

/** One fixed step of the match, given the two players' actions. */
function step(a1, a2) {
  stepWorld(world, a1, a2);
  if (world.phase === PHASE_MATCH_END && mode === 'play') mode = 'over';
}

function tick() {
  const menu = readMenu(input);
  if (menu.mute) toggleMute();
  if (menu.confirm) unlockAudio();

  if (mode === 'title') {
    world.clock += 1;
    if (input.wasPressed('ArrowUp') || input.wasPressed('ArrowDown')) {
      selectedMode = 1 - selectedMode;
    }
    if (input.wasPressed('KeyC')) selectedMode = 1 - selectedMode;
    if (menu.confirm) {
      unlockAudio();
      newMatch(selectedMode === 1);
    }
  } else if (mode === 'play') {
    if (menu.pause) {
      mode = 'pause';
    } else if (menu.back) {
      mode = 'title';
      world = createWorld(FIGHTERS.ember, FIGHTERS.heron, seed);
    } else if (menu.restart) {
      newMatch(cpu !== null);
    } else {
      const a1 = readPlayer(input, CONTROLS.p1, world.p1.facing);
      const a2 = cpu !== null
        ? cpuDecide(cpu, world.p2, world.p1, world.random)
        : readPlayer(input, CONTROLS.p2, world.p2.facing);
      step(a1, a2);
    }
  } else if (mode === 'pause') {
    if (menu.pause || menu.confirm) mode = 'play';
    if (menu.restart) newMatch(cpu !== null);
    if (menu.back) {
      mode = 'title';
      world = createWorld(FIGHTERS.ember, FIGHTERS.heron, seed);
    }
  } else if (mode === 'over') {
    if (menu.confirm) newMatch(cpu !== null);
    if (menu.back) {
      mode = 'title';
      world = createWorld(FIGHTERS.ember, FIGHTERS.heron, seed);
    }
  }
  input.endFrame();
}

// --- Staged screenshot mode -------------------------------------------------
// ?shot=<name>&seed=<n>: play the scripted scene, render once, and tell the
// harness the frame is ready. No animation loop, no audio, no waiting.
if (shotName !== null) {
  const shot = getShot(shotName);
  if (shot !== null) {
    world = createWorld(FIGHTERS.ember, FIGHTERS.heron, shot.seed);
    shot.setup(world);
    if (shotName === 'title') {
      mode = 'title';
      world.clock = 120;
      render();
    } else {
      mode = 'play';
      let frame = 0;
      for (frame = 0; frame < shot.frames; frame += 1) {
        const [a1, a2] = shot.drive(world, frame);
        step(a1, a2);
        if (typeof shot.stopAt === 'function' && shot.stopAt(world, frame)) break;
      }
      render();
    }
    window.__shotReady = true;
  } else {
    document.getElementById('error').textContent = `Unknown shot: ${shotName}`;
    window.__shotReady = true;
  }
} else {
  // --- Normal play: a fixed-step loop at 60 Hz. ---------------------------
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    accumulator += Math.min(100, now - last);
    last = now;
    while (accumulator >= STEP * 1000) {
      tick();
      accumulator -= STEP * 1000;
    }
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
