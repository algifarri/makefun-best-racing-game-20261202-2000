// EMBERLINE GP — every tuning number in one place.
// A top-down circuit racer: one original sunset circuit, three cars that
// play differently, five AI rivals, three laps, and a finish that matters.
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const STEP = 1 / 60;
export const TOTAL_LAPS = 3;

// The circuit: control points of a closed loop in world pixels. The shape is
// a long start straight, a tight hairpin at the far end, a pair of S-curves
// across the top, and a fast downhill sweeper back to the straight.
export const TRACK_POINTS = [
  [650, 1400],
  [1100, 1400],
  [1900, 1400],
  [2250, 1320],
  [2380, 1050],
  [2300, 750],
  [2050, 600],
  [1750, 700],
  [1600, 450],
  [1300, 380],
  [1050, 550],
  [800, 350],
  [500, 420],
  [380, 700],
  [450, 1000],
  [450, 1200],
  [477, 1300],
  [550, 1373],
];
export const TRACK_HALF_WIDTH = 58;
export const TRACK_SAMPLES = 900;
// The start/finish line sits at sample 0, where lap distance wraps: a lap
// is counted exactly as a car crosses the painted line.
export const START_SAMPLE = 0;
export const CHECKPOINT_SAMPLE = 450;

// Speed shown on the HUD: world pixels per second scaled to road-car km/h.
export const KMH_PER_PXS = 0.36;

// The three cars the player can pick on the title screen. Same engine, three
// characters: the all-rounder, the straight-line rocket, the cornering dart.
export const CARS = [
  {
    id: 'comet',
    name: 'Comet S',
    tag: 'Balanced all-rounder',
    color: '#ffcf3d',
    accent: '#1c1c22',
    topSpeed: 600,
    accel: 430,
    brake: 760,
    grip: 7.3,
    steer: 2.9,
    shape: 'wedge',
  },
  {
    id: 'kestrel',
    name: 'Kestrel R',
    tag: 'Fastest on the straight',
    color: '#ff4d5e',
    accent: '#f5f0e6',
    topSpeed: 665,
    accel: 360,
    brake: 700,
    grip: 6.4,
    steer: 2.6,
    shape: 'longtail',
  },
  {
    id: 'badger',
    name: 'Badger GT',
    tag: 'Grips and launches',
    color: '#37c8ab',
    accent: '#10231e',
    topSpeed: 555,
    accel: 510,
    brake: 820,
    grip: 8.5,
    steer: 3.3,
    shape: 'hatch',
  },
];

// The five AI rivals: a name, a colour and a silhouette each, so the field
// reads at a glance, plus a skill number that sets their cornering nerve.
export const RIVALS = [
  { name: 'Mara', color: '#7c5cff', shape: 'wedge', skill: 0.97 },
  { name: 'Juno', color: '#ff8a3d', shape: 'hatch', skill: 0.93 },
  { name: 'Pip', color: '#4da6ff', shape: 'longtail', skill: 0.9 },
  { name: 'Sable', color: '#e8e8e8', shape: 'wedge', skill: 0.86 },
  { name: 'Rook', color: '#ff5fa2', shape: 'hatch', skill: 0.82 },
];

export const AI_LOOKAHEAD = 150;
export const AI_RUBBER_BAND = 0.05;

export const GRASS_DRAG = 260;
export const GRASS_TOP_SPEED = 300;
export const WALL_SCRAPE_LOSS = 0.55;
export const DRIFT_SLIP = 0.72;
export const DRIFT_STEER_BOOST = 1.35;

export const COUNTDOWN_SECONDS = 3;
export const GO_HOLD_SECONDS = 0.9;
export const FINISH_HOLD_SECONDS = 2.2;
