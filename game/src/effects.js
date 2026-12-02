// The short-lived things a race throws off: tyre smoke when a car drifts,
// sparks when it scrapes the wall, dust on the grass, and the speed lines
// that streak past at full throttle. Particles carry no gameplay, only feel.
import { makeRng, range } from './random.js';

export function makeParticles(seed) {
  return { list: [], rng: makeRng(seed) };
}

function spawn(list, particle) {
  if (list.length > 320) list.shift();
  list.push(particle);
}

/** Grey smoke from a drifting or sliding rear tyre. */
export function puffSmoke(particles, x, y, angle, speed) {
  const rng = particles.rng;
  spawn(particles.list, {
    kind: 'smoke',
    x: x + range(rng, -6, 6),
    y: y + range(rng, -6, 6),
    vx: -Math.cos(angle) * speed * 0.25 + range(rng, -18, 18),
    vy: -Math.sin(angle) * speed * 0.25 + range(rng, -18, 18),
    life: range(rng, 0.5, 0.9),
    maxLife: 0.9,
    size: range(rng, 7, 13),
  });
}

/** Orange sparks where a car grinds the wall. */
export function sparkBurst(particles, x, y, angle) {
  const rng = particles.rng;
  for (let i = 0; i < 5; i += 1) {
    const a = angle + range(rng, -1.2, 1.2);
    const v = range(rng, 90, 260);
    spawn(particles.list, {
      kind: 'spark',
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: range(rng, 0.2, 0.45),
      maxLife: 0.45,
      size: range(rng, 1.5, 3),
    });
  }
}

/** Brown dust kicked up on the grass. */
export function puffDust(particles, x, y) {
  const rng = particles.rng;
  spawn(particles.list, {
    kind: 'dust',
    x: x + range(rng, -8, 8),
    y: y + range(rng, -8, 8),
    vx: range(rng, -30, 30),
    vy: range(rng, -30, 30),
    life: range(rng, 0.4, 0.7),
    maxLife: 0.7,
    size: range(rng, 6, 11),
  });
}

/** Age every particle by `dt` and drop the dead ones. */
export function stepParticles(particles, dt) {
  const list = particles.list;
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const p = list[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - 1.6 * dt;
    p.vy *= 1 - 1.6 * dt;
    if (p.life <= 0) list.splice(i, 1);
  }
}
