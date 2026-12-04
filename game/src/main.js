// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps,
// and the renderer paints what is there. The game moves between five screens: title, play,
// paused, mission lost and survey complete.
//
// ?seed=N fixes the star system. ?shot=cover|scan|belt|complete (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot. window.__game exposes the live state for play-testing.
import { BEST_KEY, STEP } from './config.js';
import { createWorld, EVENT_HIT, EVENT_OVER, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_PULSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { createSoundBank } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas, seed);
const sounds = createSoundBank();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, 0, performance.now() / 1000, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let thrusting = false;

  window.__game = { world, get screen() { return screen; }, get best() { return best; } };

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Survey all 9 targets. Ice is fuel.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    if (won) sounds.win();
    announce(won
      ? `Survey complete. Score ${world.state.score}. Best ${best}.`
      : `Mission lost. Score ${world.state.score}. Best ${best}.`);
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      sounds.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) {
        startGame();
        return;
      }
      if (screen !== SCREEN_PLAY) return;
      if (click.button === 2) {
        world.state.nav = null;
        return;
      }
      const point = renderer.screenToWorld(click.x, click.y);
      // Clicking a planet targets the planet itself; anywhere else sets a nav point.
      let body = null;
      for (const target of world.state.targets) {
        if (Math.hypot(target.x - point.x, target.y - point.y) < target.radius + 30) {
          body = target;
          break;
        }
      }
      world.state.nav = body ? { x: body.x, y: body.y } : point;
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      sounds.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) startGame();
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if ((actions & ACTION_PULSE) && screen === SCREEN_PLAY) {
      if (world.firePulse()) sounds.pulse();
    }
  }

  function step() {
    let controls;
    if (input.manual()) {
      // A hand on the stick cancels the autopilot.
      world.state.nav = null;
      controls = { turn: input.turn(), thrust: input.thrust(), brake: input.brake() };
    } else if (world.state.nav) {
      controls = world.autopilotControl();
    } else {
      controls = { turn: 0, thrust: false, brake: false };
    }
    thrusting = controls.thrust && world.state.ship.fuel > 0;
    sounds.thrust(thrusting && screen === SCREEN_PLAY);
    const events = world.step(STEP, controls);
    if (events & EVENT_HIT) {
      sounds.thud();
      announce(`Hull strike. ${Math.ceil(world.state.ship.hull)} hull left.`);
    }
    if (events & EVENT_OVER) endGame(false);
    else if (events & EVENT_WIN) endGame(true);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleClicks();
    handleActions();
    if (screen === SCREEN_TITLE) {
      // The title drifts: the Reach idles behind it.
      world.step(STEP, { turn: 0, thrust: false, brake: false });
      thrusting = false;
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      thrusting = false;
    }
    renderer.draw(world.state, screen, best, now / 1000, thrusting);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  announce('Starlight Harvest. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
