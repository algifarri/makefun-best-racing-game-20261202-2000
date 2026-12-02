// All drawing: the sunset circuit and its scenery, the cars, the particles,
// the HUD (lap, speed, position, minimap) and the screens (title, countdown,
// results). The camera follows the player's car with a lookahead, so the
// road ahead is always in frame.
import { TOTAL_LAPS, TRACK_HALF_WIDTH, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { makeRng, range } from './random.js';
import { CAR_HALF_LENGTH, CAR_HALF_WIDTH } from './car.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_RESULTS = 'results';
export const SCREEN_PAUSED = 'paused';

// Title-screen hit areas, shared with the race state machine.
export const TITLE_LAYOUT = {
  cards: [
    { x: 290, y: 330, w: 220, h: 190 },
    { x: 530, y: 330, w: 220, h: 190 },
    { x: 770, y: 330, w: 220, h: 190 },
  ],
  start: { x: 520, y: 560, w: 240, h: 56 },
};

const SKY_TOP = '#2b1a4d';
const SKY_BOTTOM = '#ff7a3d';
const GRASS = '#3f7a34';
const GRASS_DARK = '#356b2c';
const ASPHALT = '#3a3a40';
const ASPHALT_EDGE = '#e8e4d8';
const KERB_RED = '#d9382b';
const KERB_WHITE = '#f2ede0';

function inRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

export function makeRenderer(track, seed) {
  const rng = makeRng(seed);
  // Fixed scenery, placed once so every frame draws the same world.
  const speckles = [];
  for (let i = 0; i < 700; i += 1) {
    speckles.push([range(rng, 0, 2600), range(rng, 0, 1700), range(rng, 2, 5)]);
  }
  const trees = [];
  for (let i = 0; i < 90; i += 1) {
    const x = range(rng, 60, 2540);
    const y = range(rng, 60, 1640);
    if (track.onRoad(x, y, 0)) continue;
    const near = track.nearest(x, y, 0);
    if (near.distance < TRACK_HALF_WIDTH + 45) continue;
    trees.push([x, y, range(rng, 12, 20)]);
  }
  return {
    track,
    speckles,
    trees,
    camera: { x: 0, y: 0 },
    frame: 0,
  };
}

/** Ease the camera toward the player's car, looking ahead down the road. */
export function updateCamera(renderer, player, dt) {
  const look = 90;
  const tx = player.x + Math.cos(player.angle) * look - VIEW_WIDTH / 2;
  const ty = player.y + Math.sin(player.angle) * look - VIEW_HEIGHT / 2;
  const rate = 1 - Math.exp(-6 * dt);
  renderer.camera.x += (tx - renderer.camera.x) * rate;
  renderer.camera.y += (ty - renderer.camera.y) * rate;
}

function drawTrackPath(context, renderer) {
  const points = renderer.track.points;
  context.beginPath();
  context.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) context.lineTo(points[i][0], points[i][1]);
  context.closePath();
}

function drawScenery(context, renderer) {
  const bounds = renderer.track.bounds;
  context.fillStyle = GRASS;
  context.fillRect(bounds.minX - 260, bounds.minY - 260, bounds.maxX - bounds.minX + 520, bounds.maxY - bounds.minY + 520);
  context.fillStyle = GRASS_DARK;
  for (const [x, y, r] of renderer.speckles) {
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }
  // The grandstand beside the start straight.
  context.fillStyle = '#5a4632';
  context.fillRect(560, 1560, 420, 60);
  context.fillStyle = '#8a6f4d';
  for (let row = 0; row < 3; row += 1) context.fillRect(570, 1568 + row * 16, 400, 10);
  context.fillStyle = '#f2ede0';
  context.font = 'bold 20px sans-serif';
  context.textAlign = 'center';
  context.fillText('EMBERLINE', 770, 1652);
  // Trees ringing the circuit.
  for (const [x, y, r] of renderer.trees) {
    context.fillStyle = '#2c5c26';
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#4c8a3f';
    context.beginPath();
    context.arc(x - r * 0.25, y - r * 0.25, r * 0.7, 0, Math.PI * 2);
    context.fill();
  }
}

function drawRoad(context, renderer, startSample) {
  const track = renderer.track;
  // Edge line first (a wider pale stroke), then the asphalt over it.
  context.lineJoin = 'round';
  context.lineCap = 'round';
  drawTrackPath(context, renderer);
  context.strokeStyle = ASPHALT_EDGE;
  context.lineWidth = TRACK_HALF_WIDTH * 2 + 10;
  context.stroke();
  drawTrackPath(context, renderer);
  context.strokeStyle = ASPHALT;
  context.lineWidth = TRACK_HALF_WIDTH * 2;
  context.stroke();
  // Centre dashes.
  drawTrackPath(context, renderer);
  context.strokeStyle = 'rgba(232, 228, 216, 0.55)';
  context.lineWidth = 3;
  context.setLineDash([26, 34]);
  context.stroke();
  context.setLineDash([]);
  // Red-and-white kerbs where the road bends hard.
  for (let i = 0; i < track.count; i += 8) {
    if (track.bendAhead(i, 30) < 0.55) continue;
    for (const side of [-1, 1]) {
      const [x, y] = track.offsetPoint(i, side * (TRACK_HALF_WIDTH + 2));
      const [dx, dy] = track.directionAt(i);
      context.save();
      context.translate(x, y);
      context.rotate(Math.atan2(dy, dx));
      context.fillStyle = Math.floor(i / 8) % 2 === 0 ? KERB_RED : KERB_WHITE;
      context.fillRect(-7, -7, 14, 14);
      context.restore();
    }
  }
  // The start/finish line: a checkered band across the road.
  const p = track.pointAt(startSample);
  const [dx, dy] = track.directionAt(startSample);
  const angle = Math.atan2(dy, dx);
  context.save();
  context.translate(p[0], p[1]);
  context.rotate(angle);
  const cols = 8;
  const rows = 2;
  const cellW = (TRACK_HALF_WIDTH * 2) / cols;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      context.fillStyle = (row + col) % 2 === 0 ? '#111114' : '#f5f2e8';
      context.fillRect(-TRACK_HALF_WIDTH + col * cellW, -14 + row * 14, cellW, 14);
    }
  }
  context.restore();
}

function drawCarShape(context, car, isPlayer) {
  const shape = car.spec.shape;
  const color = car.spec.color;
  const accent = car.spec.accent;
  context.save();
  context.translate(car.x, car.y);
  context.rotate(car.angle);
  // Shadow.
  context.fillStyle = 'rgba(0, 0, 0, 0.35)';
  context.beginPath();
  context.ellipse(2, 3, CAR_HALF_LENGTH + 2, CAR_HALF_WIDTH + 2, 0, 0, Math.PI * 2);
  context.fill();
  // Wheels.
  context.fillStyle = '#141416';
  for (const [wx, wy] of [[-11, -11], [-11, 9], [11, -11], [11, 9]]) {
    context.fillRect(wx - 1, wy, 7, 4);
  }
  // Body, told apart by silhouette.
  context.fillStyle = color;
  context.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  context.lineWidth = 1.5;
  context.beginPath();
  if (shape === 'wedge') {
    context.moveTo(CAR_HALF_LENGTH, 0);
    context.lineTo(6, -CAR_HALF_WIDTH);
    context.lineTo(-CAR_HALF_LENGTH + 4, -CAR_HALF_WIDTH + 2);
    context.lineTo(-CAR_HALF_LENGTH, -CAR_HALF_WIDTH + 5);
    context.lineTo(-CAR_HALF_LENGTH, CAR_HALF_WIDTH - 5);
    context.lineTo(-CAR_HALF_LENGTH + 4, CAR_HALF_WIDTH - 2);
    context.lineTo(6, CAR_HALF_WIDTH);
    context.closePath();
  } else if (shape === 'longtail') {
    context.moveTo(CAR_HALF_LENGTH - 4, 0);
    context.lineTo(10, -CAR_HALF_WIDTH + 1);
    context.lineTo(-CAR_HALF_LENGTH - 8, -CAR_HALF_WIDTH + 3);
    context.lineTo(-CAR_HALF_LENGTH - 8, CAR_HALF_WIDTH - 3);
    context.lineTo(10, CAR_HALF_WIDTH - 1);
    context.closePath();
    context.fill();
    context.stroke();
    context.fillStyle = accent;
    context.fillRect(-CAR_HALF_LENGTH - 9, -CAR_HALF_WIDTH + 2, 4, CAR_HALF_WIDTH * 2 - 4);
    context.beginPath();
  } else {
    const r = 7;
    context.moveTo(-CAR_HALF_LENGTH + r, -CAR_HALF_WIDTH);
    context.lineTo(CAR_HALF_LENGTH - r - 4, -CAR_HALF_WIDTH);
    context.quadraticCurveTo(CAR_HALF_LENGTH, -CAR_HALF_WIDTH, CAR_HALF_LENGTH, -CAR_HALF_WIDTH + r);
    context.lineTo(CAR_HALF_LENGTH, CAR_HALF_WIDTH - r);
    context.quadraticCurveTo(CAR_HALF_LENGTH, CAR_HALF_WIDTH, CAR_HALF_LENGTH - r - 4, CAR_HALF_WIDTH);
    context.lineTo(-CAR_HALF_LENGTH + r, CAR_HALF_WIDTH);
    context.quadraticCurveTo(-CAR_HALF_LENGTH, CAR_HALF_WIDTH, -CAR_HALF_LENGTH, CAR_HALF_WIDTH - r);
    context.lineTo(-CAR_HALF_LENGTH, -CAR_HALF_WIDTH + r);
    context.quadraticCurveTo(-CAR_HALF_LENGTH, -CAR_HALF_WIDTH, -CAR_HALF_LENGTH + r, -CAR_HALF_WIDTH);
    context.closePath();
  }
  context.fill();
  context.stroke();
  // Cockpit and nose stripe.
  context.fillStyle = '#1d2733';
  context.beginPath();
  context.ellipse(1, 0, 8, 6, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = isPlayer ? '#ffffff' : accent;
  context.fillRect(-2, -2, CAR_HALF_LENGTH - 4, 4);
  context.restore();
}

function drawParticles(context, particles) {
  for (const p of particles.list) {
    const alpha = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'smoke' || p.kind === 'dust') {
      context.fillStyle = p.kind === 'smoke' ? `rgba(210, 210, 210, ${alpha * 0.55})` : `rgba(160, 130, 90, ${alpha * 0.6})`;
      context.beginPath();
      context.arc(p.x, p.y, p.size * (1.6 - alpha * 0.6), 0, Math.PI * 2);
      context.fill();
    } else {
      context.fillStyle = `rgba(255, 180, 60, ${alpha})`;
      context.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
  }
}

function ordinal(place) {
  return place === 1 ? '1st' : place === 2 ? '2nd' : place === 3 ? '3rd' : `${place}th`;
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.---';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}:${rest.toFixed(3).padStart(6, '0')}`;
}

function drawHud(context, race, player) {
  context.textAlign = 'left';
  context.textBaseline = 'alphabetic';
  // Lap panel, top-left.
  context.fillStyle = 'rgba(12, 12, 20, 0.72)';
  roundRect(context, 16, 14, 210, 108, 10);
  context.fill();
  context.fillStyle = '#ffffff';
  context.font = 'bold 30px sans-serif';
  context.fillText(`LAP ${Math.min(race.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 30, 50);
  context.font = '15px sans-serif';
  context.fillStyle = '#ffd166';
  context.fillText(`Lap ${formatTime(race.lapTime)}`, 30, 76);
  context.fillStyle = '#b8b8c8';
  context.fillText(`Last ${formatTime(race.lastLap)}`, 30, 98);
  context.fillText(`Best ${formatTime(race.bestLap)}`, 30, 116);
  // Position badge, top-centre.
  const place = race.position;
  context.fillStyle = place === 1 ? '#ffd166' : 'rgba(12, 12, 20, 0.72)';
  roundRect(context, VIEW_WIDTH / 2 - 70, 14, 140, 52, 10);
  context.fill();
  context.fillStyle = place === 1 ? '#1c1c22' : '#ffffff';
  context.font = 'bold 30px sans-serif';
  context.textAlign = 'center';
  context.fillText(`${ordinal(place)} / 6`, VIEW_WIDTH / 2, 51);
  context.textAlign = 'left';
  // Speed readout, top-right.
  context.fillStyle = 'rgba(12, 12, 20, 0.72)';
  roundRect(context, VIEW_WIDTH - 226, 14, 210, 108, 10);
  context.fill();
  context.fillStyle = '#ffffff';
  context.font = 'bold 46px sans-serif';
  context.textAlign = 'right';
  context.fillText(`${Math.round(player.speed * 0.36)}`, VIEW_WIDTH - 66, 66);
  context.font = '16px sans-serif';
  context.fillStyle = '#b8b8c8';
  context.fillText('km/h', VIEW_WIDTH - 30, 66);
  context.font = '15px sans-serif';
  context.fillText(player.offRoad ? 'OFF TRACK' : player.drifting ? 'DRIFT!' : 'EMBERLINE', VIEW_WIDTH - 30, 96);
  context.textAlign = 'left';
  // Minimap, bottom-left.
  const mapW = 220;
  const mapH = 150;
  const mapX = 16;
  const mapY = VIEW_HEIGHT - mapH - 16;
  const bounds = race.track.bounds;
  const scale = Math.min(mapW / (bounds.maxX - bounds.minX), mapH / (bounds.maxY - bounds.minY));
  const toMap = (x, y) => [mapX + (x - bounds.minX) * scale, mapY + (y - bounds.minY) * scale];
  context.fillStyle = 'rgba(12, 12, 20, 0.72)';
  roundRect(context, mapX - 8, mapY - 8, mapW + 16, mapH + 16, 10);
  context.fill();
  context.strokeStyle = '#e8e4d8';
  context.lineWidth = 5;
  context.lineJoin = 'round';
  context.beginPath();
  race.track.points.forEach(([x, y], i) => {
    const [mx, my] = toMap(x, y);
    if (i === 0) context.moveTo(mx, my);
    else context.lineTo(mx, my);
  });
  context.closePath();
  context.stroke();
  for (const entry of race.entries) {
    const [mx, my] = toMap(entry.car.x, entry.car.y);
    context.fillStyle = entry.isPlayer ? '#ffffff' : entry.car.spec.color;
    context.beginPath();
    context.arc(mx, my, entry.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
    context.fill();
    if (entry.isPlayer) {
      context.strokeStyle = '#1c1c22';
      context.lineWidth = 2;
      context.stroke();
    }
  }
  // Controls hint, bottom-right.
  context.fillStyle = 'rgba(12, 12, 20, 0.6)';
  roundRect(context, VIEW_WIDTH - 340, VIEW_HEIGHT - 46, 324, 30, 8);
  context.fill();
  context.fillStyle = '#cfcfdd';
  context.font = '13px sans-serif';
  context.fillText('WASD drive · Space drift · P pause · R restart', VIEW_WIDTH - 328, VIEW_HEIGHT - 26);
}

function roundRect(context, x, y, w, h, r) {
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

function drawCenterMessage(context, text, sub, color) {
  context.textAlign = 'center';
  context.fillStyle = color;
  context.font = 'bold 84px sans-serif';
  context.shadowColor = 'rgba(0, 0, 0, 0.6)';
  context.shadowBlur = 18;
  context.fillText(text, VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 10);
  context.shadowBlur = 0;
  if (sub) {
    context.fillStyle = '#ffffff';
    context.font = 'bold 22px sans-serif';
    context.fillText(sub, VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 34);
  }
  context.textAlign = 'left';
}

function drawCountdownLights(context, race) {
  const lights = race.countdownLights;
  for (let i = 0; i < 3; i += 1) {
    const x = VIEW_WIDTH / 2 - 110 + i * 110;
    const y = 150;
    context.fillStyle = '#14141c';
    context.beginPath();
    context.arc(x, y, 34, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = i < lights ? '#ff3b30' : '#3a3a44';
    context.beginPath();
    context.arc(x, y, 26, 0, Math.PI * 2);
    context.fill();
  }
}

function drawTitle(context, race, input) {
  const gradient = context.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  gradient.addColorStop(0, SKY_TOP);
  gradient.addColorStop(0.62, '#7a2d5e');
  gradient.addColorStop(1, SKY_BOTTOM);
  context.fillStyle = gradient;
  context.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  // A strip of the circuit as a title backdrop.
  context.save();
  context.globalAlpha = 0.35;
  context.translate(0, -620);
  context.scale(0.62, 0.62);
  drawRoad(context, { track: race.track }, race.startSample);
  context.restore();
  context.textAlign = 'center';
  context.fillStyle = '#ffffff';
  context.font = 'bold 76px sans-serif';
  context.shadowColor = 'rgba(0, 0, 0, 0.55)';
  context.shadowBlur = 16;
  context.fillText('EMBERLINE GP', VIEW_WIDTH / 2, 150);
  context.shadowBlur = 0;
  context.font = '20px sans-serif';
  context.fillStyle = '#ffd166';
  context.fillText('Three laps. Six cars. One sunset circuit.', VIEW_WIDTH / 2, 190);
  context.fillStyle = '#ffffff';
  context.font = 'bold 18px sans-serif';
  context.fillText('CHOOSE YOUR CAR — click one, then START', VIEW_WIDTH / 2, 300);
  race.cars.forEach((car, i) => {
    const rect = TITLE_LAYOUT.cards[i];
    const hovered = inRect(input.mouseX, input.mouseY, rect);
    const selected = race.selectedCar === i;
    context.fillStyle = selected ? 'rgba(255, 209, 102, 0.95)' : hovered ? 'rgba(255, 255, 255, 0.22)' : 'rgba(12, 12, 20, 0.72)';
    roundRect(context, rect.x, rect.y, rect.w, rect.h, 12);
    context.fill();
    context.fillStyle = selected ? '#1c1c22' : '#ffffff';
    context.font = 'bold 22px sans-serif';
    context.fillText(car.name, rect.x + rect.w / 2, rect.y + 34);
    context.font = '14px sans-serif';
    context.fillStyle = selected ? '#3a3a44' : '#cfcfdd';
    context.fillText(car.tag, rect.x + rect.w / 2, rect.y + 58);
    // The car itself, drawn large.
    context.save();
    context.translate(rect.x + rect.w / 2, rect.y + 108);
    context.scale(2.1, 2.1);
    drawCarShape(context, { spec: car, x: 0, y: 0, angle: 0 }, false);
    context.restore();
    // Stat bars: top speed, acceleration, grip.
    const stats = [
      ['SPEED', car.topSpeed / 665],
      ['ACCEL', car.accel / 510],
      ['GRIP', car.grip / 8.5],
    ];
    stats.forEach(([label, value], j) => {
      const y = rect.y + 140 + j * 15;
      context.fillStyle = selected ? '#3a3a44' : '#9a9aad';
      context.font = '11px sans-serif';
      context.textAlign = 'left';
      context.fillText(label, rect.x + 16, y);
      context.fillStyle = 'rgba(255, 255, 255, 0.25)';
      context.fillRect(rect.x + 66, y - 9, 130, 7);
      context.fillStyle = car.color;
      context.fillRect(rect.x + 66, y - 9, 130 * value, 7);
    });
    context.textAlign = 'center';
  });
  const start = TITLE_LAYOUT.start;
  const hoverStart = inRect(input.mouseX, input.mouseY, start);
  context.fillStyle = hoverStart ? '#ffe08a' : '#ffd166';
  roundRect(context, start.x, start.y, start.w, start.h, 12);
  context.fill();
  context.fillStyle = '#1c1c22';
  context.font = 'bold 26px sans-serif';
  context.fillText('START RACE', start.x + start.w / 2, start.y + 37);
  context.fillStyle = 'rgba(255, 255, 255, 0.85)';
  context.font = '15px sans-serif';
  context.fillText('WASD or arrows to drive · Space to drift · brake early, the hairpin bites', VIEW_WIDTH / 2, 660);
  context.textAlign = 'left';
}

function drawResults(context, race) {
  context.fillStyle = 'rgba(10, 10, 18, 0.82)';
  context.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  context.textAlign = 'center';
  context.fillStyle = race.position === 1 ? '#ffd166' : '#ffffff';
  context.font = 'bold 54px sans-serif';
  context.fillText(race.position === 1 ? 'YOU WIN!' : `FINISH — ${ordinal(race.position)} PLACE`, VIEW_WIDTH / 2, 120);
  context.fillStyle = '#cfcfdd';
  context.font = '19px sans-serif';
  context.fillText(`Best lap ${formatTime(race.bestLap)}  ·  Total ${formatTime(race.totalTime)}`, VIEW_WIDTH / 2, 156);
  const tableX = 340;
  const tableY = 200;
  const rowH = 44;
  context.font = 'bold 19px sans-serif';
  context.fillStyle = '#ffd166';
  context.fillText('POS', tableX, tableY);
  context.fillText('DRIVER', tableX + 90, tableY);
  context.fillText('CAR', tableX + 300, tableY);
  context.fillText('TIME', tableX + 470, tableY);
  race.results.forEach((row, i) => {
    const y = tableY + 24 + i * rowH;
    context.fillStyle = row.isPlayer ? 'rgba(255, 209, 102, 0.18)' : 'rgba(255, 255, 255, 0.05)';
    context.fillRect(tableX - 16, y - 24, 560, rowH - 6);
    context.fillStyle = row.isPlayer ? '#ffd166' : '#ffffff';
    context.font = 'bold 19px sans-serif';
    context.fillText(ordinal(i + 1), tableX, y);
    context.font = '19px sans-serif';
    context.fillText(row.name + (row.isPlayer ? '  (YOU)' : ''), tableX + 90, y);
    context.fillText(row.carName, tableX + 300, y);
    context.fillText(formatTime(row.time), tableX + 470, y);
  });
  context.fillStyle = '#ffffff';
  context.font = '18px sans-serif';
  context.fillText('Press R to race again · click START to change car', VIEW_WIDTH / 2, tableY + 24 + race.results.length * rowH + 30);
  context.textAlign = 'left';
}

/** Draw one frame. `screen` picks the overlay; the world draws underneath. */
export function drawFrame(context, renderer, race, input, screen) {
  renderer.frame += 1;
  context.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  if (screen === SCREEN_TITLE) {
    drawTitle(context, race, input);
    return;
  }
  const cam = renderer.camera;
  // The world is bigger than the camera's view, and the camera can look past
  // the scenery's edge: paint grass across the whole canvas first.
  context.fillStyle = GRASS;
  context.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  context.save();
  context.translate(-cam.x, -cam.y);
  drawScenery(context, renderer);
  drawRoad(context, renderer, race.startSample);
  drawParticles(context, race.particles);
  // Slowest cars first so the leaders draw on top.
  const ordered = [...race.entries].sort((a, b) => a.car.progress - b.car.progress);
  for (const entry of ordered) drawCarShape(context, entry.car, entry.isPlayer);
  context.restore();

  // Speed streaks at full throttle, in screen space.
  const player = race.playerCar;
  if (player.speed > 470 && screen === SCREEN_RACE) {
    context.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    context.lineWidth = 2;
    for (let i = 0; i < 10; i += 1) {
      const y = ((renderer.frame * 37 + i * 173) % 720);
      const x = ((renderer.frame * 91 + i * 311) % 1280);
      const len = 40 + player.speed * 0.12;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x - len, y + len * 0.12);
      context.stroke();
    }
  }

  drawHud(context, race, player);
  if (screen === SCREEN_COUNTDOWN) {
    drawCountdownLights(context, race);
    if (race.countdownLeft > 0) {
      drawCenterMessage(context, `${Math.ceil(race.countdownLeft)}`, 'Get ready…', '#ffffff');
    }
  } else if (race.banner) {
    drawCenterMessage(context, race.banner.text, race.banner.sub, race.banner.color);
  } else if (screen === SCREEN_RESULTS) {
    drawResults(context, race);
  } else if (screen === SCREEN_PAUSED) {
    context.fillStyle = 'rgba(10, 10, 18, 0.6)';
    context.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    drawCenterMessage(context, 'PAUSED', 'P to resume · R to restart', '#ffffff');
  }
}
