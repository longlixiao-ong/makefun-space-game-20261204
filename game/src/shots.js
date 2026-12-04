// Screenshot scenes: each one plays the real rules forward from a fresh world, steered by an
// autopilot that flies like a player would — pick the nearest unsurveyed target, thrust to it,
// hold inside its ring until the scan lands, refuel at Hearth Station when the tanks run low.
// The same seed always deals the same Reach, so the same frame comes out every run.
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { HOME, SCAN, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const SAMPLE = STEP;

/** Nearest rock dead ahead of the ship, close enough to matter. */
function rockAhead(state) {
  const ship = state.ship;
  let nearest = null;
  let nearestDist = 150;
  for (const rock of state.asteroids) {
    const dx = rock.x - ship.x;
    const dy = rock.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < nearestDist) {
      nearest = rock;
      nearestDist = dist;
    }
  }
  return nearest;
}

/** Where the autopilot wants to go next: the nearest unsurveyed target, or home when thirsty. */
function pickDestination(world) {
  const state = world.state;
  if (state.ship.fuel < 32) {
    const homeDist = Math.hypot(state.ship.x - HOME.x, state.ship.y - HOME.y);
    if (homeDist > HOME.refuelRadius * 0.8) return { x: HOME.x, y: HOME.y, home: true };
  }
  let best = null;
  let bestDist = Infinity;
  for (const target of state.targets) {
    if (target.discovered) continue;
    const dist = Math.hypot(target.x - state.ship.x, target.y - state.ship.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = target;
    }
  }
  return best ? { x: best.x, y: best.y, home: false } : null;
}

function autopilot(world) {
  const state = world.state;
  const rock = rockAhead(state);
  if (rock) {
    // Dodge: fly away from the rock until it is behind us.
    const away = Math.atan2(state.ship.y - rock.y, state.ship.x - rock.x);
    state.nav = { x: state.ship.x + Math.cos(away) * 300, y: state.ship.y + Math.sin(away) * 300 };
    return world.autopilotControl();
  }
  const destination = pickDestination(world);
  if (!destination) {
    state.nav = null;
    return { turn: 0, thrust: false, brake: true };
  }
  const dist = Math.hypot(destination.x - state.ship.x, destination.y - state.ship.y);
  if (destination.home && dist < HOME.refuelRadius * 0.7) {
    state.nav = null;
    return { turn: 0, thrust: false, brake: true };
  }
  state.nav = { x: destination.x, y: destination.y };
  // Inside a survey ring, hold position and let the scan finish.
  if (!destination.home && dist < SCAN.radius + 60) {
    return { turn: 0, thrust: false, brake: Math.hypot(state.ship.vx, state.ship.vy) > 40 };
  }
  return world.autopilotControl();
}

/**
 * Set `world` to the named scene and return the screen to draw over it. cover flies to the
 * nearest planets and surveys two; scan parks inside a ring mid-scan; belt threads the rock
 * belt toward the Whisper; complete surveys the whole Reach.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'scan') {
    for (let index = 0; index < 60 / SAMPLE; index += 1) {
      world.step(SAMPLE, autopilot(world));
      if (state.scanTarget && state.scanProgress > 0.45) break;
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'belt') {
    // A busy mid-survey frame on the far side of the belt: four finds in the log, the
    // ringed giant in view, the ship already steering for the next target.
    const whisper = state.targets.find((target) => target.id === 'whisper');
    state.nav = { x: whisper.x, y: whisper.y };
    for (let index = 0; index < 200 / SAMPLE; index += 1) {
      const events = world.step(SAMPLE, autopilot(world));
      if (events & EVENT_OVER || events & EVENT_WIN) break;
      if (state.discovered >= 4) break;
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'complete') {
    for (let index = 0; index < 900 / SAMPLE; index += 1) {
      const events = world.step(SAMPLE, autopilot(world));
      if (events & EVENT_WIN) return { screen: SCREEN_WIN };
      if (events & EVENT_OVER) break;
    }
    return { screen: state.discovered === 9 ? SCREEN_WIN : SCREEN_OVER };
  }
  // cover: a busy mid-survey frame, two finds already in the log.
  for (let index = 0; index < 150 / SAMPLE; index += 1) {
    const events = world.step(SAMPLE, autopilot(world));
    if (events & EVENT_OVER) break;
    if (state.discovered >= 2) break;
  }
  if (state.discovered === 0) return { screen: SCREEN_TITLE };
  return { screen: SCREEN_PLAY };
}
