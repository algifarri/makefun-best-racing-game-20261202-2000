// The screenshot scenes behind ?shot=cover|corner|finish|title. Each one
// plays the real rules forward from a fresh race for a fixed number of
// steps, steered by an autopilot that chases the road ahead and brakes for
// corners, so the frame is what a real race looks like and the same seed
// always gives the same frame. The title scene just shows the menu.
import { STEP } from './config.js';
import { currentOrder, startRace } from './race.js';
import { SCREEN_COUNTDOWN, SCREEN_RACE, SCREEN_RESULTS, SCREEN_TITLE } from './render.js';
import { driveAi } from './ai.js';
import { stepCar } from './car.js';

const SAMPLE = STEP;
const COVER_SECONDS = 42;
const CORNER_SECONDS = 58;
const FINISH_SECONDS = 150;
const FINISH_LIMIT = 600;

/** Steer the player like a decent driver: aim up the road, brake for bends.
 * `pace` scales the corner speed: the finish scene's driver pushes a little
 * harder, so the staged race ends at the front of the field. `calm` caps the
 * speed on the run to the line, so the staged finish crosses it on the
 * asphalt instead of sliding wide across the grass. */
function autopilot(car, track, pace, calm) {
  const speed = Math.max(0, car.speed);
  const look = Math.round(120 / 12 + speed / 8);
  const [tx, ty] = track.offsetPoint(car.sample + look, 0);
  const want = Math.atan2(ty - car.y, tx - car.x);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 1.6));
  const bend = track.bendAhead(car.sample, look + 40);
  let cornerSpeed = 620 - Math.min(1, bend / 1.1) * 400;
  if (bend > 1.2) cornerSpeed = Math.min(cornerSpeed, 200);
  cornerSpeed *= pace;
  // No drifting through the final corner onto the start straight: the car
  // should cross the line on the asphalt, not sliding across the grass.
  const nearLine = car.sample > 820 || car.sample < 140;
  if (calm && nearLine) cornerSpeed = Math.min(cornerSpeed, 300);
  const braking = speed > cornerSpeed + 12;
  return { steer, throttle: braking ? 0 : 1, brake: braking, drift: bend > 0.85 && speed > 330 && Math.abs(steer) > 0.55 && !nearLine };
}

/** Drive every car one step: the player by the autopilot, rivals by their AI. */
function stepAll(race, dt, pace, calm) {
  const track = race.track;
  const player = race.playerCar;
  stepCar(player, autopilot(player, track, pace, calm), track, dt);
  for (const entry of race.entries) {
    if (entry.isPlayer) continue;
    stepCar(entry.car, driveAi(entry.car, entry.driver, track, race.raceTime, race.playerEntry.progress, dt), track, dt);
  }
  for (const entry of race.entries) {
    const car = entry.car;
    const prev = entry.lastDistance ?? car.distance;
    const wrapped = car.distance - prev;
    if (wrapped < -track.length / 2 && entry.started && entry.checkpoint) {
      entry.checkpoint = false;
      entry.lapsDone += 1;
      if (entry.lapsDone >= 3 && !entry.finished) {
        entry.finished = true;
        entry.finishTime = race.totalTime;
      }
      if (entry.isPlayer) {
        race.lastLap = race.lapTime;
        if (race.lapTime < race.bestLap) race.bestLap = race.lapTime;
        race.lap = entry.lapsDone + 1;
        race.lapTime = 0;
      }
    } else if (wrapped < -track.length / 2) {
      entry.started = true;
    }
    entry.lastDistance = car.distance;
    if (Math.abs(car.sample - 450) < 14) entry.checkpoint = true;
    entry.progress = entry.lapsDone * track.length + car.distance;
  }
  race.position = currentOrder(race).findIndex((e) => e.isPlayer) + 1;
  race.raceTime += dt;
  race.totalTime += dt;
  race.lapTime += dt;
}

/**
 * Set `race` to the named scene and return the screen to draw over it.
 * cover: mid-race on lap 2, the pack tight on the start straight.
 * corner: the player drifting the hairpin with rivals alongside.
 * finish: the player crossing the line to win, results about to show.
 * title: the car-select menu (the race never starts).
 */
export function stageShot(name, race) {
  if (name === 'title') {
    return { screen: SCREEN_TITLE };
  }
  startRace(race);
  race.screen = SCREEN_RACE;
  race.countdownLeft = 0;
  // The cover waits for the player barrelling down the start straight at
  // speed, so the finish line is in the frame; the corner waits for the
  // player mid-bend; the finish runs the whole race through.
  const pace = name === 'finish' ? 1.15 : 1;
  const calm = name === 'finish';
  const seconds = name === 'corner' ? CORNER_SECONDS : name === 'finish' ? FINISH_SECONDS : COVER_SECONDS;
  const limit = name === 'finish' ? FINISH_LIMIT : seconds;
  const steps = Math.round(limit / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (name === 'finish' && race.playerEntry.lapsDone >= 3) break;
    stepAll(race, SAMPLE, pace, calm);
    if (name === 'cover' && race.raceTime > 15 && race.playerCar.sample > 0 && race.playerCar.sample < 220 && race.playerCar.speed > 380) break;
    if (name === 'corner' && race.raceTime > 20 && race.track.bendAhead(race.playerCar.sample, 30) > 0.8) break;
    if (name !== 'finish' && name !== 'cover' && name !== 'corner' && race.raceTime >= seconds) break;
    if ((name === 'corner' || name === 'cover') && race.raceTime >= seconds) break;
  }
  if (name === 'finish') {
    race.finished = true;
    race.totalTime = race.raceTime;
    race.results = currentOrder(race).map((entry) => {
      let time = entry.finishTime;
      if (!Number.isFinite(time)) {
        // Still racing when the player finished: project from the road left.
        const remaining = 3 * race.track.length - entry.progress;
        time = race.totalTime + remaining / Math.max(240, entry.car.speed || 380);
      }
      return { name: entry.name, carName: entry.carName, time, isPlayer: entry.isPlayer };
    });
    race.position = race.results.findIndex((r) => r.isPlayer) + 1;
    return { screen: SCREEN_RESULTS };
  }
  return { screen: SCREEN_RACE };
}
