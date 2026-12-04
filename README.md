[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/longlixiao-ong/makefun-space-game-20261204/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/longlixiao-ong/makefun-space-game-20261204/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

# Starlight Harvest

Fly the survey ship **SS Lumen** through the Veridian Reach and chart all nine of its
wonders: seven worlds, the wreck of the *Kestrel*, and the signal with no source they call
**the Whisper**. A complete space exploration game that runs offline in a desktop browser
from its own static files — no build step, no network request.

## How it plays

- **Fly** with WASD or arrow keys — thrust, drift, brake. Or **click anywhere** and the
  autopilot flies you there; click a planet to target it.
- **Scan**: hold inside a planet's ring and the survey completes — ore, ice and data flow
  into the hold, and the discovery is written into the log.
- **Fuel is the decision**: thrust burns it, ice worlds refill it, and Hearth Station is
  the only free fuel in the Reach. The Whisper sits far past the rock belt for a reason.
- **Rocks hurt**: the belt between you and the far targets costs hull on every strike.
- **SPACE** fires a scan pulse that pings nearby unsurveyed targets. **P** pauses.
- Survey all 9 targets to complete the mission. Best score is kept between visits.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

## Layout

- `game/index.html` — the page; `game/src/main.js` boots the loop
- `game/src/world.js` — the simulation: ship, targets, belt, fuel, scans, log
- `game/src/render.js` — canvas painter: planets, ship, HUD, checklist, log, star chart
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized WebAudio sounds, no audio files
- `game/src/shots.js` — the screenshot scenes (`?shot=cover|scan|belt|complete&seed=7`)
- `game/src/config.js`, `game/src/random.js` — tuning and the seeded random source
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and
  writes `/output/dossier.json` with the vendored make.fun library

An entry for the [make.fun best space exploration game](https://make.fun/c/best-space-exploration-game-20261204-1200) bounty. MIT licensed.
