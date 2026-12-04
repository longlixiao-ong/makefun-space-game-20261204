// The world: one ship, nine survey targets, a rock belt, fuel, hull, a discovery log and a
// score. step() takes the pilot's controls and advances a fixed slice of time; it never touches
// the DOM, so the screenshot scenes can run it forward fast without a screen.
import { ASTEROIDS, ASTEROID_DAMAGE, DISCOVERY_BONUS, HOME, SCAN, SHIP, TARGETS, WORLD } from './config.js';
import { createRandom } from './random.js';

export const EVENT_DISCOVER = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_WIN = 8;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Where the nine targets sit: spread on a ring around Hearth Station, the Whisper far past the belt. */
function placeTargets(random) {
  const placed = [];
  for (const target of TARGETS) {
    let x = 0;
    let y = 0;
    if (target.id === 'whisper') {
      x = WORLD.width - 260;
      y = 300;
    } else if (target.id === 'kestrel') {
      x = WORLD.width * 0.72;
      y = WORLD.height * 0.78;
    } else {
      for (let attempt = 0; attempt < 60; attempt += 1) {
        const angle = random.next() * Math.PI * 2;
        const radius = random.range(620, 1450);
        x = HOME.x + Math.cos(angle) * radius;
        y = HOME.y + Math.sin(angle) * radius * 0.78;
        x = Math.max(220, Math.min(WORLD.width - 220, x));
        y = Math.max(220, Math.min(WORLD.height - 220, y));
        const clear = placed.every((other) => distance(x, y, other.x, other.y) > 420);
        if (clear) break;
      }
    }
    placed.push({ ...target, x, y, discovered: false, pingedUntil: 0 });
  }
  return placed;
}

function placeAsteroids(random) {
  const rocks = [];
  for (let index = 0; index < ASTEROIDS; index += 1) {
    let x = 0;
    let y = 0;
    if (index < 28) {
      // The belt: a thick diagonal band the Whisper sits beyond.
      const along = random.next();
      const across = random.range(-280, 280);
      x = 500 + along * 3400 - across * 0.45;
      y = 2500 - along * 1900 + across * 0.8;
    } else {
      x = random.range(150, WORLD.width - 150);
      y = random.range(150, WORLD.height - 150);
    }
    rocks.push({
      x,
      y,
      vx: random.range(-9, 9),
      vy: random.range(-9, 9),
      radius: random.range(13, 34),
      spin: random.range(-0.5, 0.5),
      angle: random.range(0, Math.PI * 2),
      crags: random.int(3, 6),
      shade: random.pick(['#8a7f74', '#7d7468', '#96897c']),
    });
  }
  return rocks;
}

export function createWorld(seed) {
  const random = createRandom(seed);
  const state = {
    ship: { x: HOME.x + 150, y: HOME.y + 60, vx: 0, vy: 0, angle: -Math.PI / 2, fuel: SHIP.fuelMax, hull: SHIP.hullMax },
    targets: placeTargets(random),
    asteroids: placeAsteroids(random),
    nav: null,
    ore: 0,
    ice: 0,
    data: 0,
    discovered: 0,
    score: 0,
    elapsed: 0,
    scanTarget: null,
    scanProgress: 0,
    pulseCooldown: 0,
    pulseAge: 99,
    invulnerable: 0,
    shake: 0,
    flash: 0,
    reserveUsed: false,
    overReason: null,
    log: [{ t: 0, text: 'Launched from Hearth Station. Survey all 9 targets.' }],
  };

  function addLog(text) {
    state.log.push({ t: state.elapsed, text });
    if (state.log.length > 8) state.log.shift();
  }

  function discover(target) {
    target.discovered = true;
    state.discovered += 1;
    state.ore += target.ore;
    state.ice += target.ice;
    state.data += target.data;
    const gains = [];
    if (target.ore > 0) gains.push(`+${target.ore} ORE`);
    if (target.ice > 0) gains.push(`+${target.ice} ICE`);
    if (target.data > 0) gains.push(`+${target.data} DATA`);
    if (target.ice > 0) {
      state.ship.fuel = Math.min(SHIP.fuelMax, state.ship.fuel + 45);
      gains.push('+45 FUEL');
    }
    state.score += DISCOVERY_BONUS;
    state.flash = 0.7;
    addLog(`Found ${target.name}: ${target.note} (${gains.join(' · ')})`);
  }

  function reset() {
    // Rebuild from the same seed, so a reset deals the identical star system.
    const fresh = createWorld(seed);
    for (const key of Object.keys(state)) delete state[key];
    Object.assign(state, fresh.state);
  }

  /** Steer toward the nav point: turn, thrust when lined up, brake when close. Shared by mouse and shots. */
  function autopilotControl() {
    const ship = state.ship;
    const nav = state.nav;
    if (!nav) return { turn: 0, thrust: false, brake: false };
    const dx = nav.x - ship.x;
    const dy = nav.y - ship.y;
    const dist = Math.hypot(dx, dy);
    const speed = Math.hypot(ship.vx, ship.vy);
    let wanted = Math.atan2(dy, dx);
    let diff = wanted - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const turn = Math.abs(diff) < 0.08 ? 0 : diff > 0 ? 1 : -1;
    if (dist < 130) return { turn, thrust: false, brake: speed > 50 };
    return { turn, thrust: Math.abs(diff) < 0.6, brake: false };
  }

  function step(dt, controls) {
    const ship = state.ship;
    let events = 0;
    state.elapsed += dt;
    if (state.invulnerable > 0) state.invulnerable -= dt;
    if (state.shake > 0) state.shake -= dt;
    if (state.flash > 0) state.flash -= dt;
    if (state.pulseCooldown > 0) state.pulseCooldown -= dt;
    state.pulseAge += dt;

    // Pilot the ship: rotate, burn, brake. Thrust is the only thing that spends fuel.
    ship.angle += controls.turn * SHIP.turnRate * dt;
    const thrusting = controls.thrust && ship.fuel > 0;
    if (thrusting) {
      ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
    }
    if (controls.brake) {
      const damp = Math.max(0, 1 - (SHIP.brake / Math.max(1, Math.hypot(ship.vx, ship.vy))) * dt);
      ship.vx *= damp;
      ship.vy *= damp;
    }
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > WORLD.width - 40) { ship.x = WORLD.width - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > WORLD.height - 40) { ship.y = WORLD.height - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }

    // Home is the only free fuel: sit in its ring and the tanks fill, the hull mends.
    const homeDist = distance(ship.x, ship.y, HOME.x, HOME.y);
    if (homeDist < HOME.refuelRadius) {
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + HOME.refuelRate * dt);
      ship.hull = Math.min(SHIP.hullMax, ship.hull + HOME.repairRate * dt);
    }

    // Scan: hold still inside a target's ring and the survey completes.
    let near = null;
    for (const target of state.targets) {
      if (target.discovered) continue;
      if (distance(ship.x, ship.y, target.x, target.y) < SCAN.radius + target.radius) {
        near = target;
        break;
      }
    }
    if (near) {
      state.scanTarget = near;
      state.scanProgress += dt / SCAN.seconds;
      if (state.scanProgress >= 1) {
        state.scanProgress = 0;
        state.scanTarget = null;
        discover(near);
        events |= EVENT_DISCOVER;
        if (state.discovered === TARGETS.length) {
          events |= EVENT_WIN;
          return events;
        }
      }
    } else {
      state.scanTarget = null;
      state.scanProgress = Math.max(0, state.scanProgress - dt / SCAN.seconds);
    }

    // Rocks drift and hurt: a strike costs hull, bounces the ship, and shakes the camera.
    for (const rock of state.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      if (rock.x < 0) rock.x += WORLD.width;
      if (rock.x > WORLD.width) rock.x -= WORLD.width;
      if (rock.y < 0) rock.y += WORLD.height;
      if (rock.y > WORLD.height) rock.y -= WORLD.height;
      if (state.invulnerable <= 0 && distance(ship.x, ship.y, rock.x, rock.y) < rock.radius + SHIP.radius) {
        ship.hull -= ASTEROID_DAMAGE;
        state.invulnerable = 1;
        state.shake = 0.4;
        const push = Math.atan2(ship.y - rock.y, ship.x - rock.x);
        ship.vx = Math.cos(push) * 160;
        ship.vy = Math.sin(push) * 160;
        addLog(`Hull strike on a rock! -${ASTEROID_DAMAGE} hull.`);
        events |= EVENT_HIT;
        if (ship.hull <= 0) {
          ship.hull = 0;
          state.overReason = 'hull';
          events |= EVENT_OVER;
          return events;
        }
      }
    }

    // Out of fuel far from home ends the survey; near home, the emergency reserve saves it once.
    if (ship.fuel <= 0 && homeDist >= HOME.refuelRadius) {
      if (!state.reserveUsed) {
        state.reserveUsed = true;
        ship.fuel = 25;
        addLog('Emergency reserve tapped: +25 fuel. Get home, pilot.');
      } else {
        state.overReason = 'fuel';
        events |= EVENT_OVER;
        return events;
      }
    }
    return events;
  }

  function firePulse() {
    if (state.pulseCooldown > 0) return false;
    state.pulseCooldown = SCAN.pulseCooldown;
    state.pulseAge = 0;
    for (const target of state.targets) {
      if (!target.discovered && distance(state.ship.x, state.ship.y, target.x, target.y) < SCAN.pulseRange) {
        target.pingedUntil = state.elapsed + 5;
      }
    }
    return true;
  }

  return { state, step, reset, autopilotControl, firePulse, addLog };
}
