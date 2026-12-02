// The rival drivers. Each one chases a point up the road — a lookahead
// that grows with speed, offset sideways by its own racing line — brakes
// for the bend it can see coming, and drifts the hairpin like everyone
// else. A rubber band keeps the field honest: a rival far behind the player
// finds a little extra pace, one far ahead eases off, so a race stays a
// race for all three laps.
import { AI_LOOKAHEAD, AI_RUBBER_BAND } from './config.js';

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function angleDiff(target, current) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/** One rival's brain: its line offset and how hard it pushes. */
export function makeDriver(rival, seed) {
  return {
    rival,
    lane: ((seed % 5) - 2) * 16,
    wobble: seed * 0.37,
    patience: 0,
  };
}

/**
 * The drive input for one rival this step: { steer, throttle, brake, drift }.
 * `playerProgress` is the player's total race progress, for the rubber band.
 */
export function driveAi(car, driver, track, raceTime, playerProgress, dt) {
  const speed = Math.max(0, car.speed);
  const lookSamples = Math.round(AI_LOOKAHEAD / 12 + speed / 8);
  const targetIndex = car.sample + lookSamples;
  const [tx, ty] = track.offsetPoint(targetIndex, driver.lane + Math.sin(raceTime * 0.7 + driver.wobble) * 6);
  const wantAngle = Math.atan2(ty - car.y, tx - car.x);
  const turn = angleDiff(wantAngle, car.angle);
  const steer = clamp(turn * 1.6, -1, 1);

  // Brake for the bend ahead: the sharper the road bends, the slower the
  // target speed. A skilled driver brakes later and carries more speed in.
  // A very sharp bend (over ~70 degrees in the lookahead) means crawling
  // through it: no one holds the road at speed there.
  const bend = track.bendAhead(car.sample, lookSamples + 40);
  let cornerSpeed = 620 - Math.min(1, bend / 1.1) * 400;
  if (bend > 1.2) cornerSpeed = Math.min(cornerSpeed, 200);
  const targetSpeed = cornerSpeed * (0.82 + driver.rival.skill * 0.18);

  // Rubber band: keep the pack within reach of the player either way.
  const gap = playerProgress - car.progress;
  const band = clamp(gap * AI_RUBBER_BAND, -26, 34);
  const finalTarget = targetSpeed + band;

  const braking = speed > finalTarget + 12;
  const throttle = braking ? 0 : 1;
  const drift = bend > 0.85 && speed > 330 && Math.abs(steer) > 0.55;
  return { steer, throttle, brake: braking, drift };
}
