// EMBERLINE GP — the boot. Builds the race, wires the input and the loop,
// and hands screenshot scenes to the staging module when ?shot= is given.
// The game runs on one canvas, one requestAnimationFrame loop, and a fixed
// 60 Hz step, so a race plays the same on every machine.
import { STEP, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { makeRace, stepRace } from './race.js';
import { attachInput, makeInput } from './input.js';
import { drawFrame, makeRenderer, updateCamera } from './render.js';
import { makeAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;
const context = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? 7) || 7;
const shotName = params.get('shot');
const race = makeRace(seed);
const renderer = makeRenderer(race.track, seed);
const input = makeInput();
const audio = makeAudio();
attachInput(input, canvas);

let screen;
if (shotName) {
  // A staged scene: the race is played forward by an autopilot, then one
  // frame is drawn. No loop, no input — the screenshot is the game itself.
  document.getElementById('loading').remove();
  const staged = stageShot(shotName, race);
  screen = staged.screen;
  if (race.playerCar) updateCamera(renderer, race.playerCar, 1);
  drawFrame(context, renderer, race, input, screen);
  document.title = `EMBERLINE GP — ${shotName}`;
} else {
  let last = performance.now();
  let accumulator = 0;
  document.getElementById('loading').remove();
  (function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      screen = stepRace(race, input, audio, STEP);
      accumulator -= STEP;
    }
    if (race.playerCar) updateCamera(renderer, race.playerCar, elapsed);
    drawFrame(context, renderer, race, input, screen ?? race.screen);
  })(last);
}
