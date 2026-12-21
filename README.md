# ballast-run-flight

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/816624/ballast-run-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/816624/ballast-run-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

**BALLAST RUN — Scoop water, lose climb: dump to clear the ridge or carry to kill the fire · 24 fires, 9 lakes, 7 ridge gates, 5 wind bands, 12 missions, 16 achievements**

A complete, original flight game that runs offline in a desktop browser
from static files. You fly a firefighting seaplane over a burning 26 km
valley. The water you scoop from lakes is **ballast**: every tonne aboard
raises your stall speed and cuts your climb rate, so each sortie is a
decision — skim a lake and fill up, carry the weight over ridge gates to
kill a fire, or emergency-dump it to climb and live, losing the drop.

Every number above is generated in code: `WORLD_COUNTS` in
`game/src/config-ballast-systems.js` drives the world builder
(24 wildfires, 9 scoop lakes, 7 ridge gates), the 5 altitude wind bands,
the 12 missions, the 16 achievements and the 4 selectable tank sizes.
The HUD prints the same counts and shows live stall speed and max climb
rate at your current weight, so the trade-off is always on screen.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

Or open `game/index.html` directly in a desktop browser.
Hand-in build: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`
copies `game/` + `screenshots/` to `out/` and writes `out/dossier.json`.

## Play

- **↑ ↓ / W S** — pitch (climb trades speed for altitude)
- **← → / A D** — bank and turn (heading flips 090° ⇄ 270°)
- **Shift / Ctrl** — throttle up / down
- **hold F** — SCOOP: skim a lake low (under 26 m) at 62–118 kt to fill the tank
- **Space** — DROP water over a fire (wind band drift moves the impact)
- **B** — EMERGENCY DUMP: shed ballast, restore climb, lose the drop
- **1–4** — tank size 3.0t / 4.5t / 6.0t / 7.5t (bigger = worse climb & stall)
- **L** — land / take off on the home strip (refuel + hull patch)
- **P** pause, **R** restart; mouse/touch halves steer, bottom band scoops

Fires regrow while ignored and need tonnes of water by intensity.
Ridge gates show a dashed clearance altitude; the HUD warns when your
loaded climb rate falls short of it in the distance left. Five wind
bands (valley drainage to jet edge) change headwind, gusts and drop
drift with altitude. Stall speed is 74 kt empty and rises with the
square root of total mass; a full 6.0t tank stalls near 92 kt and
cuts max climb from 9.8 to 3.8 m/s.

## Layout

- `game/index.html` — page and canvas
- `game/src/config-ballast-systems.js` — system counts and tuning
- `game/src/world-lakes-fires-ridges.js` — generates 24 fires, 9 lakes, 7 ridge gates
- `game/src/ballast-scoop-dump.js` — the mechanism: mass, stall, climb, scoop, dump
- `game/src/flight-stall-climb.js` — flight model, terrain/ridge collisions, landing
- `game/src/wind-bands.js` — 5 altitude wind bands and drop drift
- `game/src/fire-spread-suppression.js` — fire regrowth and water suppression
- `game/src/mission-achievements.js` — 12 missions, 16 achievements
- `game/src/render-seaplane-terrain.js` — seaplane, valley, lakes, fires, ridge gates
- `game/src/hud-ballast-gauge.js` — compass, ALT/SPD/HDG, ballast gauge, minimap
- `game/src/input-controls.js`, `game/src/audio-engine-water.js` — input, procedural audio
- `game/src/screenshot-poses.js` — deterministic poses (`?shot=cover|scoop|drop|ridge`)
- `main.ts` — hand-in program; `serve.ts` — local server

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>
