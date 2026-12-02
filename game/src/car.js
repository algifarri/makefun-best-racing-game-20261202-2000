// One racing car: position, heading and a velocity vector, stepped with
// arcade physics — throttle along the nose, steering that bites harder the
// slower you go, grip that pulls the velocity back behind the nose, and a
// drift state when you throw the car sideways at speed.
import {
  DRIFT_SLIP,
  DRIFT_STEER_BOOST,
  GRASS_DRAG,
  GRASS_TOP_SPEED,
  TRACK_HALF_WIDTH,
  WALL_SCRAPE_LOSS,
} from './config.js';

export const CAR_HALF_LENGTH = 19;
export const CAR_HALF_WIDTH = 10;

/** A fresh car on the grid: `spec` is one of the CARS entries. */
export function makeCar(spec, x, y, angle) {
  return {
    spec,
    x,
    y,
    angle,
    vx: 0,
    vy: 0,
    speed: 0,
    steer: 0,
    throttle: 0,
    braking: false,
    drifting: false,
    offRoad: false,
    scraping: false,
    sample: 0,
    lateral: 0,
    distance: 0,
    progress: 0,
  };
}

/** Forward speed along the car's nose, in world pixels per second. */
export function forwardSpeed(car) {
  return car.vx * Math.cos(car.angle) + car.vy * Math.sin(car.angle);
}

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

/**
 * Step one car for `dt` seconds. `drive` is { steer (-1..1), throttle (0..1),
 * brake (bool), drift (bool) }. `track` keeps the car honest: grass drags,
 * the wall scrapes. Returns nothing; the car is stepped in place.
 */
export function stepCar(car, drive, track, dt) {
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const fwd = forwardSpeed(car);
  car.speed = Math.abs(fwd);

  // Throttle and braking along the nose.
  if (drive.throttle > 0) {
    const pull = car.spec.accel * drive.throttle;
    car.vx += fx * pull * dt;
    car.vy += fy * pull * dt;
  }
  if (drive.brake) {
    const decel = car.spec.brake * dt;
    if (fwd > 0) {
      const cut = Math.min(fwd, decel);
      car.vx -= fx * cut;
      car.vy -= fy * cut;
    } else {
      // Stopped and still holding brake: reverse, slowly.
      car.vx -= fx * 180 * dt;
      car.vy -= fy * 180 * dt;
    }
  }

  // Steering: sharper at low speed, and a drift throws the tail out.
  const steerAuthority = clamp(Math.abs(fwd) / 220, 0, 1) * (1 - clamp(Math.abs(fwd) / 900, 0, 0.55));
  const wantDrift = drive.drift && Math.abs(fwd) > 240 && Math.abs(drive.steer) > 0.4;
  car.drifting = wantDrift;
  const steerRate = car.spec.steer * (wantDrift ? DRIFT_STEER_BOOST : 1) * steerAuthority;
  car.angle += drive.steer * steerRate * dt * (fwd < -1 ? -1 : 1);
  car.steer = drive.steer;

  // Grip: pull the velocity vector back toward the nose. Drifting loosens it,
  // so the car slides and the tail hangs out — fast through a corner, if you
  // hold it.
  const gripRate = wantDrift ? car.spec.grip * DRIFT_SLIP : car.spec.grip;
  const nx = Math.cos(car.angle);
  const ny = Math.sin(car.angle);
  const along = car.vx * nx + car.vy * ny;
  const sideX = car.vx - nx * along;
  const sideY = car.vy - ny * along;
  const keep = Math.max(0, 1 - gripRate * dt);
  car.vx = nx * along + sideX * keep;
  car.vy = ny * along + sideY * keep;

  // Rolling drag and the top speed cap.
  const drag = 0.12 + 0.00045 * Math.abs(along);
  car.vx *= Math.max(0, 1 - drag * dt);
  car.vy *= Math.max(0, 1 - drag * dt);
  const after = Math.hypot(car.vx, car.vy);
  if (after > car.spec.topSpeed) {
    car.vx *= car.spec.topSpeed / after;
    car.vy *= car.spec.topSpeed / after;
  }

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Where is the car on the circuit, and what is under its tyres?
  const near = track.nearest(car.x, car.y, car.sample);
  car.sample = near.index;
  car.lateral = near.lateral;
  car.distance = track.distanceAt(near.index);
  car.offRoad = near.distance > TRACK_HALF_WIDTH - 4;
  car.scraping = false;

  if (car.offRoad) {
    // Grass: heavy drag and a low speed ceiling.
    car.vx *= Math.max(0, 1 - (GRASS_DRAG / 600) * dt * 3);
    car.vy *= Math.max(0, 1 - (GRASS_DRAG / 600) * dt * 3);
    const speedNow = Math.hypot(car.vx, car.vy);
    if (speedNow > GRASS_TOP_SPEED) {
      car.vx *= GRASS_TOP_SPEED / speedNow;
      car.vy *= GRASS_TOP_SPEED / speedNow;
    }
  }

  // The wall: the road's edge is a hard limit. Push the car back inside,
  // kill the outward velocity, keep the along-road speed, and mark the scrape
  // so the renderer can throw sparks.
  const edge = TRACK_HALF_WIDTH + CAR_HALF_WIDTH - 2;
  if (near.distance > edge) {
    const p = track.pointAt(near.index);
    const [dx, dy] = track.directionAt(near.index);
    const over = near.distance - edge;
    const side = near.lateral >= 0 ? 1 : -1;
    car.x -= -dy * side * over;
    car.y -= dx * side * over;
    const outward = car.vx * -dy * side + car.vy * dx * side;
    if (outward > 0) {
      car.vx -= -dy * side * outward * WALL_SCRAPE_LOSS;
      car.vy -= dx * side * outward * WALL_SCRAPE_LOSS;
      car.scraping = true;
    }
    const fixed = track.nearest(car.x, car.y, car.sample);
    car.sample = fixed.index;
    car.lateral = fixed.lateral;
    car.distance = track.distanceAt(fixed.index);
  }

  car.speed = Math.abs(forwardSpeed(car));
}
