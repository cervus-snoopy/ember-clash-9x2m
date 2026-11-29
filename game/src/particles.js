// Particles: hit sparks, dust, and the knockout burst. A fixed pool, no
// allocation during play: spawn writes into dead slots, step moves the living.

export function createParticles(capacity = 220) {
  const pool = [];
  for (let i = 0; i < capacity; i += 1) {
    pool.push({ alive: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#ffffff', gravity: 0, drag: 1 });
  }
  return { pool, next: 0 };
}

function spawn(particles, x, y, vx, vy, life, size, color, gravity, drag) {
  const p = particles.pool[particles.next];
  particles.next = (particles.next + 1) % particles.pool.length;
  p.alive = true;
  p.x = x;
  p.y = y;
  p.vx = vx;
  p.vy = vy;
  p.life = life;
  p.maxLife = life;
  p.size = size;
  p.color = color;
  p.gravity = gravity;
  p.drag = drag;
}

/** A star burst where a hit lands: 10 fast shards plus a bright core. */
export function burstHit(particles, x, y, color, big = false, random) {
  const count = big ? 16 : 10;
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + random.next() * 0.5;
    const speed = random.range(big ? 260 : 160, big ? 520 : 340);
    spawn(particles, x, y, Math.cos(angle) * speed, Math.sin(angle) * speed - 60,
      random.range(0.18, 0.34), random.range(2, big ? 5 : 4), i % 3 === 0 ? '#ffffff' : color, 500, 0.92);
  }
  spawn(particles, x, y, 0, 0, 0.12, big ? 14 : 9, '#ffffff', 0, 1);
}

/** A small grey puff where a fighter lands or a block absorbs a hit. */
export function burstDust(particles, x, y, random, color = '#8b93a3') {
  for (let i = 0; i < 6; i += 1) {
    spawn(particles, x + random.range(-14, 14), y - random.range(0, 6),
      random.range(-70, 70), random.range(-90, -20),
      random.range(0.25, 0.45), random.range(2, 4), color, -60, 0.94);
  }
}

/** The knockout burst: a wide ring of shards and embers. */
export function burstKo(particles, x, y, color, random) {
  for (let i = 0; i < 34; i += 1) {
    const angle = (i / 34) * Math.PI * 2 + random.next() * 0.4;
    const speed = random.range(200, 640);
    spawn(particles, x, y, Math.cos(angle) * speed, Math.sin(angle) * speed - 120,
      random.range(0.35, 0.7), random.range(2, 6), i % 4 === 0 ? '#ffffff' : color, 700, 0.93);
  }
  spawn(particles, x, y, 0, 0, 0.3, 26, '#ffffff', 0, 1);
}

/** A brief trail behind a dash or a fireball. */
export function burstTrail(particles, x, y, color) {
  spawn(particles, x, y, 0, 0, 0.16, 5, color, 0, 1);
}

export function stepParticles(particles, dt) {
  for (const p of particles.pool) {
    if (!p.alive) continue;
    p.life -= dt;
    if (p.life <= 0) {
      p.alive = false;
      continue;
    }
    p.vy += p.gravity * dt;
    p.vx *= p.drag;
    p.vy *= p.drag;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
}

export function clearParticles(particles) {
  for (const p of particles.pool) p.alive = false;
}
