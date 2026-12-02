// The race itself: the state machine (title → countdown → racing → results),
// the grid, the laps, the timing, the positions, and the rules that make a
// finish line mean something — a lap only counts after the mid-track
// checkpoint, and the race only ends when the leader crosses the line for
// the third time.
import {
  CARS,
  CHECKPOINT_SAMPLE,
  COUNTDOWN_SECONDS,
  FINISH_HOLD_SECONDS,
  GO_HOLD_SECONDS,
  RIVALS,
  START_SAMPLE,
  TOTAL_LAPS,
} from './config.js';
import { Track } from './track.js';
import { makeCar, stepCar } from './car.js';
import { driveAi, makeDriver } from './ai.js';
import { makeParticles, puffDust, puffSmoke, sparkBurst, stepParticles } from './effects.js';
import { beep, startAudio, toggleMute, updateAudio } from './audio.js';
import { clickedOnce, playerDrive, pressedOnce } from './input.js';
import { SCREEN_COUNTDOWN, SCREEN_PAUSED, SCREEN_RACE, SCREEN_RESULTS, SCREEN_TITLE, TITLE_LAYOUT } from './render.js';
import { makeRng } from './random.js';

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

/** A fresh race, on the title screen, waiting for the player to pick a car. */
export function makeRace(seed) {
  const track = new Track();
  const rng = makeRng(seed);
  return {
    seed,
    track,
    startSample: START_SAMPLE,
    screen: SCREEN_TITLE,
    cars: CARS,
    selectedCar: 0,
    entries: [],
    playerCar: null,
    playerEntry: null,
    particles: makeParticles(seed + 11),
    lap: 1,
    lapTime: 0,
    lastLap: Infinity,
    bestLap: Infinity,
    totalTime: 0,
    raceTime: 0,
    position: 6,
    countdownLeft: COUNTDOWN_SECONDS,
    countdownLights: 0,
    banner: null,
    bannerTime: 0,
    results: [],
    finished: false,
    finishHold: 0,
    paused: false,
    checkpointPassed: false,
    lastBeep: -1,
    rng,
  };
}

/** Place the six cars on the grid, two by two, behind the start line. */
export function buildGrid(race) {
  const track = race.track;
  const playerSpec = CARS[race.selectedCar];
  const specs = [playerSpec, ...RIVALS.map((r) => ({
    ...playerSpec,
    color: r.color,
    shape: r.shape,
    name: r.name,
    topSpeed: playerSpec.topSpeed * (0.94 + r.skill * 0.06),
    accel: playerSpec.accel * (0.92 + r.skill * 0.08),
    grip: playerSpec.grip * (0.94 + r.skill * 0.06),
  }))];
  // Shuffle the grid order (seeded): the player does not always start last.
  const order = specs.map((spec, i) => i);
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(race.rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  race.entries = order.map((specIndex, gridSlot) => {
    const spec = specs[specIndex];
    const row = Math.floor(gridSlot / 2);
    const side = gridSlot % 2 === 0 ? -26 : 26;
    const sample = START_SAMPLE - 14 - row * 16;
    const [x, y] = track.offsetPoint(sample, side);
    const car = makeCar(spec, x, y, track.angleAt(sample));
    car.sample = sample;
    const isPlayer = specIndex === 0;
    return {
      car,
      isPlayer,
      name: isPlayer ? 'You' : RIVALS[specIndex - 1].name,
      carName: isPlayer ? spec.name : CARS[(specIndex - 1) % CARS.length].name,
      driver: isPlayer ? null : makeDriver(RIVALS[specIndex - 1], specIndex * 7 + 3),
      lapsDone: 0,
      started: false,
      checkpoint: false,
      progress: 0,
      lastDistance: car.distance,
      finished: false,
      finishTime: Infinity,
    };
  });
  race.playerEntry = race.entries.find((e) => e.isPlayer);
  race.playerCar = race.playerEntry.car;
}

/** Back to the title screen (after a race, or from the pause menu). */
export function toTitle(race) {
  race.screen = SCREEN_TITLE;
  race.entries = [];
  race.playerCar = null;
  race.playerEntry = null;
  race.results = [];
  race.finished = false;
  race.banner = null;
}

/** Start the countdown for a new race with the chosen car. */
export function startRace(race) {
  buildGrid(race);
  race.lap = 1;
  race.lapTime = 0;
  race.lastLap = Infinity;
  race.bestLap = Infinity;
  race.totalTime = 0;
  race.raceTime = 0;
  race.position = 6;
  race.countdownLeft = COUNTDOWN_SECONDS;
  race.countdownLights = 0;
  race.banner = null;
  race.finished = false;
  race.finishHold = 0;
  race.checkpointPassed = false;
  race.lastBeep = -1;
  race.screen = SCREEN_COUNTDOWN;
}

/** The running order right now, best first. A car that has finished ranks by
 * its finish time; the rest rank by total race progress. */
export function currentOrder(race) {
  return [...race.entries].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}

function showBanner(race, text, sub, color, seconds) {
  race.banner = { text, sub, color };
  race.bannerTime = seconds;
}

function crossStartLine(entry, race, track) {
  // The first crossing is the race start, not a finished lap: the cars grid
  // up behind the line. Only later crossings count, and only if the car
  // passed the mid-track checkpoint first — cutting the start straight and
  // looping the line earns nothing.
  if (!entry.started) {
    entry.started = true;
    return;
  }
  if (!entry.checkpoint) return;
  entry.checkpoint = false;
  entry.lapsDone += 1;
  if (entry.isPlayer) {
    race.lastLap = race.lapTime;
    if (race.lapTime < race.bestLap) race.bestLap = race.lapTime;
    race.lapTime = 0;
    race.lap = entry.lapsDone + 1;
    beep(race.audio, 880, 0.18, 0.12);
    if (race.lap > TOTAL_LAPS) {
      finishPlayer(race);
    } else if (race.lap === TOTAL_LAPS) {
      showBanner(race, 'FINAL LAP', 'One more time around', '#ffd166', 2.2);
    } else {
      showBanner(race, `LAP ${race.lap}`, '', '#ffffff', 1.4);
    }
  } else if (entry.lapsDone >= TOTAL_LAPS && !entry.finished) {
    entry.finished = true;
    entry.finishTime = race.totalTime;
  }
}

function finishPlayer(race) {
  const entry = race.playerEntry;
  entry.finished = true;
  entry.finishTime = race.totalTime;
  race.finished = true;
  race.finishHold = FINISH_HOLD_SECONDS;
  showBanner(race, 'FINISH!', 'Great drive', '#ffd166', FINISH_HOLD_SECONDS);
  beep(race.audio, 1320, 0.4, 0.15);
}

function buildResults(race) {
  // Anyone still racing when the player finishes gets a projected time from
  // how far along the lap they are — no one is left without a place.
  const order = currentOrder(race);
  race.results = order.map((entry) => {
    let time = entry.finishTime;
    if (!Number.isFinite(time)) {
      const remaining = (TOTAL_LAPS - entry.lapsDone) * race.track.length - entry.car.distance;
      const pace = Math.max(240, entry.car.speed || 380);
      time = race.totalTime + remaining / pace;
    }
    return {
      name: entry.name,
      carName: entry.carName,
      time,
      isPlayer: entry.isPlayer,
    };
  });
  race.position = race.results.findIndex((r) => r.isPlayer) + 1;
  race.screen = SCREEN_RESULTS;
}

function stepWorld(race, input, dt) {
  const track = race.track;
  const player = race.playerCar;
  const drive = playerDrive(input);
  stepCar(player, drive, track, dt);
  for (const entry of race.entries) {
    if (entry.isPlayer) continue;
    const aiDrive = driveAi(entry.car, entry.driver, track, race.raceTime, race.playerEntry.progress, dt);
    stepCar(entry.car, aiDrive, track, dt);
  }
  // Progress, checkpoints and the start line, for every car.
  for (const entry of race.entries) {
    const car = entry.car;
    const prevDistance = entry.lastDistance ?? car.distance;
    const wrapped = car.distance - prevDistance;
    if (wrapped < -track.length / 2) {
      // Crossed the start line forward: the lap counter's moment.
      crossStartLine(entry, race, track);
    } else if (wrapped > track.length / 2) {
      // Crossed it backwards: ignore it, laps never go down.
    }
    entry.lastDistance = car.distance;
    if (Math.abs(car.sample - CHECKPOINT_SAMPLE) < 14) entry.checkpoint = true;
    entry.progress = entry.lapsDone * track.length + car.distance;
    // Feel: smoke, sparks and dust where the tyres are working.
    const rearX = car.x - Math.cos(car.angle) * 14;
    const rearY = car.y - Math.sin(car.angle) * 14;
    if (car.drifting) puffSmoke(race.particles, rearX, rearY, car.angle, car.speed);
    if (car.scraping) sparkBurst(race.particles, car.x, car.y, car.angle + Math.PI / 2);
    if (car.offRoad && car.speed > 120) puffDust(race.particles, rearX, rearY);
  }
  race.position = currentOrder(race).findIndex((e) => e.isPlayer) + 1;
  stepParticles(race.particles, dt);
  if (race.banner) {
    race.bannerTime -= dt;
    if (race.bannerTime <= 0) race.banner = null;
  }
}

/**
 * One frame of the race: read the input, advance the state machine, and
 * return the screen the renderer should draw. `audio` is the sound graph.
 */
export function stepRace(race, input, audio, dt) {
  race.audio = audio;
  if (pressedOnce(input, 'mute')) toggleMute(audio);
  if (race.screen === SCREEN_TITLE) {
    if (clickedOnce(input)) {
      const { mouseX, mouseY } = { mouseX: input.clickX, mouseY: input.clickY };
      TITLE_LAYOUT.cards.forEach((rect, i) => {
        if (mouseX >= rect.x && mouseX <= rect.x + rect.w && mouseY >= rect.y && mouseY <= rect.y + rect.h) {
          race.selectedCar = i;
        }
      });
      const start = TITLE_LAYOUT.start;
      if (mouseX >= start.x && mouseX <= start.x + start.w && mouseY >= start.y && mouseY <= start.y + start.h) {
        startAudio(audio);
        startRace(race);
      }
    }
    if (pressedOnce(input, 'confirm')) {
      startAudio(audio);
      startRace(race);
    }
    return race.screen;
  }

  if (pressedOnce(input, 'pause') && (race.screen === SCREEN_RACE || race.screen === SCREEN_PAUSED)) {
    race.screen = race.screen === SCREEN_RACE ? SCREEN_PAUSED : SCREEN_RACE;
    return race.screen;
  }
  if (race.screen === SCREEN_PAUSED) {
    if (pressedOnce(input, 'restart')) {
      startRace(race);
      return race.screen;
    }
    return race.screen;
  }

  if (race.screen === SCREEN_COUNTDOWN) {
    race.countdownLeft -= dt;
    const lit = clamp(COUNTDOWN_SECONDS - Math.ceil(race.countdownLeft), 0, 3);
    if (lit !== race.countdownLights) {
      race.countdownLights = lit;
      if (lit > 0 && lit < 3) beep(audio, 440, 0.12, 0.1);
    }
    if (race.countdownLeft <= -GO_HOLD_SECONDS) {
      race.screen = SCREEN_RACE;
      showBanner(race, 'GO!', '', '#7dff6a', GO_HOLD_SECONDS);
      beep(audio, 880, 0.3, 0.14);
    }
    return race.screen;
  }

  if (race.screen === SCREEN_RESULTS) {
    if (pressedOnce(input, 'restart')) startRace(race);
    if (pressedOnce(input, 'confirm')) toTitle(race);
    return race.screen;
  }

  // Racing.
  if (pressedOnce(input, 'restart')) {
    startRace(race);
    return race.screen;
  }
  race.raceTime += dt;
  race.totalTime += dt;
  race.lapTime += dt;
  stepWorld(race, input, dt);
  updateAudio(audio, race.playerCar.speed, playerDrive(input).throttle, race.playerCar.drifting, race.playerCar.offRoad, true);
  if (race.finished) {
    race.finishHold -= dt;
    if (race.finishHold <= 0) buildResults(race);
  }
  return race.screen;
}
