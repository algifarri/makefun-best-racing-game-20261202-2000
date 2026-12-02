# EMBERLINE GP — a sunset circuit racer

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/algifarri/makefun-best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/algifarri/makefun-best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

An original top-down racing game for the [make.fun bounty](https://make.fun/bounty/best-racing-game-20261202-2000). Six cars, one sunset circuit: a long start straight, a tight hairpin, a pair of S-curves and a fast sweeper home. Three laps, a field that stays close, and a finish line that decides it.

## How to play

Serve `game/` with any static server (`node serve.ts`, then open http://localhost:8080) — the game runs fully offline, no network requests, no libraries.

|  | Key |
|---|---|
| Drive | WASD / arrow keys |
| Drift | Space (hold through a corner) |
| Brake / reverse | S / Down |
| Pause | P or Esc |
| Mute | M |
| Instant restart | R |

Pick one of three cars on the title screen (click, or press Enter): the balanced Comet S, the straight-line rocket Kestrel R, or the grippy Badger GT. Five AI rivals — Mara, Juno, Pip, Sable and Rook — each with their own line and nerve, and a rubber band that keeps the pack within reach for all three laps.

The HUD shows the lap (with current, last and best times), your position out of six, and a big speed readout, plus a live minimap. Brake early for the hairpin: the corners reward it, the grass punishes it, and the wall scrapes sparks off anyone who leans on it. Cross the checkered line after lap three and the results table shows every driver's time.

## Layout

- `game/index.html` — the page; `game/src/main.js` — the boot, the frame loop, the screenshot scenes
- `game/src/config.js` — every tuning number in one place: the circuit, the cars, the rivals
- `game/src/track.js` — the circuit: a closed spline, its centreline, and every road query
- `game/src/car.js` — one racing car: arcade physics, grip, drift, grass and walls
- `game/src/ai.js` — the rival drivers: racing line, braking points, rubber band
- `game/src/race.js` — the state machine: title, countdown, racing, results; laps and timing
- `game/src/render.js` — all drawing: the circuit and scenery, the cars, the HUD, the screens
- `game/src/effects.js` — tyre smoke, wall sparks, dust, speed lines
- `game/src/audio.js` — sounds synthesised with WebAudio, no audio files
- `game/src/input.js` — keyboard and mouse
- `game/src/shots.js` — the staged screenshot scenes (an autopilot plays the real rules)
- `game/src/random.js` — the seeded generator behind the race
- `main.ts` — the hand-in program (copies `game/` + `screenshots/`, writes `dossier.json`)
- `screenshots/` — four real renders of the game's own code
