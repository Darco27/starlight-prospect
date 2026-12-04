// The game's rules and state, with no drawing and no browser in it: the ship, the six worlds,
// the station, the drifting asteroids, fuel, hull, ore, credits and the discovery log. step()
// advances one fixed step and returns what happened as bit flags, so the caller can react without
// the world knowing about screens or sound. Nothing here allocates after createWorld returns.

import { ASTEROIDS, FIELD, FUEL, HULL, PLANETS, SHIP, STATION, STRANDED_SECONDS, SURVEY_RANGE, SURVEY_SECONDS } from './config.js';

export const EVENT_SURVEY = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_WIN = 8;
export const EVENT_REFUEL = 16;

const LOG_MAX = 9;

function distance(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}

export function createWorld(random) {
  const ship = { x: STATION.x, y: STATION.y + 52, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false, invulnerable: 0 };
  const planets = PLANETS.map((p) => ({ ...p, surveyed: false }));
  const asteroids = [];
  for (let index = 0; index < ASTEROIDS.count; index += 1) {
    asteroids.push({
      x: 60 + random() * (FIELD.width - 420),
      y: 80 + random() * (FIELD.height - 160),
      vx: (random() - 0.5) * 2 * ASTEROIDS.maxSpeed,
      vy: (random() - 0.5) * 2 * ASTEROIDS.maxSpeed,
      radius: ASTEROIDS.minRadius + random() * (ASTEROIDS.maxRadius - ASTEROIDS.minRadius),
      spin: (random() - 0.5) * 1.2,
      angle: random() * Math.PI * 2,
      bumps: [0.78, 1.12, 0.9, 1.18, 0.84, 1.05, 0.95, 1.1],
    });
  }
  const state = {
    ship,
    planets,
    asteroids,
    fuel: FUEL.max,
    hull: HULL.max,
    ore: 0,
    credits: 0,
    surveyed: 0,
    elapsed: 0,
    surveyTarget: null,
    surveyProgress: 0,
    stranded: 0,
    status: 'playing',
    overReason: '',
    log: [],
  };

  function log(message) {
    state.log.push(message);
    if (state.log.length > LOG_MAX) state.log.shift();
  }

  function reset() {
    ship.x = STATION.x;
    ship.y = STATION.y + 52;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.thrusting = false;
    ship.invulnerable = 0;
    for (const planet of planets) planet.surveyed = false;
    for (const rock of asteroids) {
      rock.x = 60 + random() * (FIELD.width - 420);
      rock.y = 80 + random() * (FIELD.height - 160);
    }
    state.fuel = FUEL.max;
    state.hull = HULL.max;
    state.ore = 0;
    state.credits = 0;
    state.surveyed = 0;
    state.elapsed = 0;
    state.surveyTarget = null;
    state.surveyProgress = 0;
    state.stranded = 0;
    state.status = 'playing';
    state.overReason = '';
    state.log = [];
    log('Launched from Kepler Station — survey all 6 worlds.');
  }

  /**
   * One fixed step. `thrust` is {x, y} in -1..1 (0,0 for none). With `harmless` set (the title
   * screen's backdrop) the ship drifts, asteroids drift, but nothing surveys, drains or breaks.
   */
  function step(dt, thrust, harmless) {
    if (state.status !== 'playing') return 0;
    let events = 0;
    state.elapsed += dt;

    const magnitude = Math.sqrt(thrust.x * thrust.x + thrust.y * thrust.y);
    const hasThrust = magnitude > 0.05 && state.fuel > 0;
    ship.thrusting = hasThrust;
    if (hasThrust) {
      const nx = thrust.x / Math.max(1, magnitude);
      const ny = thrust.y / Math.max(1, magnitude);
      ship.vx += nx * SHIP.accel * dt;
      ship.vy += ny * SHIP.accel * dt;
      ship.angle = Math.atan2(ny, nx);
      if (!harmless) state.fuel = Math.max(0, state.fuel - FUEL.drainPerSecond * dt);
    }
    const drag = Math.exp(-SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // Soft bounce off the map's edges: the sector is bounded.
    if (ship.x < 16) { ship.x = 16; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > FIELD.width - 16) { ship.x = FIELD.width - 16; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < 60) { ship.y = 60; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > FIELD.height - 16) { ship.y = FIELD.height - 16; ship.vy = -Math.abs(ship.vy) * 0.5; }
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);

    for (const rock of asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      if (rock.x < -30) rock.x = FIELD.width + 20;
      if (rock.x > FIELD.width + 30) rock.x = -20;
      if (rock.y < 40) rock.y = FIELD.height + 20;
      if (rock.y > FIELD.height + 30) rock.y = 40;
    }

    if (harmless) return events;

    // Docking at Kepler Station refuels.
    const stationDist = distance(ship.x, ship.y, STATION.x, STATION.y);
    if (stationDist < STATION.refuelRange && state.fuel < FUEL.max) {
      state.fuel = Math.min(FUEL.max, state.fuel + FUEL.refuelPerSecond * dt);
      if (state.fuel >= FUEL.max - 0.5) events |= EVENT_REFUEL;
    }

    // Survey: hold inside a world's survey ring and the scan completes.
    let target = null;
    let targetDist = Infinity;
    for (const planet of planets) {
      if (planet.surveyed) continue;
      const d = distance(ship.x, ship.y, planet.x, planet.y) - planet.radius;
      if (d < targetDist) { targetDist = d; target = planet; }
    }
    if (target !== null && targetDist < SURVEY_RANGE) {
      if (state.surveyTarget !== target) {
        state.surveyTarget = target;
        state.surveyProgress = 0;
      }
      state.surveyProgress += dt / SURVEY_SECONDS;
      if (state.surveyProgress >= 1) {
        target.surveyed = true;
        state.surveyed += 1;
        state.ore += target.ore;
        const value = target.ore * target.value;
        state.credits += value;
        state.fuel = Math.min(FUEL.max, state.fuel + FUEL.surveyBonus);
        log(`Surveyed ${target.name} — ${target.find} (+${target.ore} ore, +${value} cr)`);
        state.surveyTarget = null;
        state.surveyProgress = 0;
        events |= EVENT_SURVEY;
        if (state.surveyed === planets.length) {
          state.status = 'won';
          log(`Sector surveyed — all 6 worlds. ${state.credits} credits banked.`);
          events |= EVENT_WIN;
          return events;
        }
      }
    } else {
      state.surveyTarget = null;
      state.surveyProgress = 0;
    }

    // Asteroid strikes cost hull and knock the ship away.
    if (ship.invulnerable === 0) {
      for (const rock of asteroids) {
        const d = distance(ship.x, ship.y, rock.x, rock.y);
        if (d < rock.radius + SHIP.radius) {
          state.hull -= HULL.asteroidDamage;
          ship.invulnerable = SHIP.invulnerable;
          const push = Math.max(1, d);
          ship.vx += ((ship.x - rock.x) / push) * 260;
          ship.vy += ((ship.y - rock.y) / push) * 260;
          log(`Asteroid strike — hull ${Math.max(0, state.hull)}%`);
          events |= EVENT_HIT;
          if (state.hull <= 0) {
            state.hull = 0;
            state.status = 'over';
            state.overReason = 'Hull destroyed by asteroids.';
            log('Hull destroyed — the Prospect is lost.');
            events |= EVENT_OVER;
            return events;
          }
          break;
        }
      }
    }

    // Out of fuel and far from the station: adrift, then stranded.
    if (state.fuel <= 0 && stationDist >= STATION.refuelRange) {
      state.stranded += dt;
      if (state.stranded >= STRANDED_SECONDS) {
        state.status = 'over';
        state.overReason = 'Out of fuel, adrift far from Kepler Station.';
        log('Fuel exhausted — adrift in the dark.');
        events |= EVENT_OVER;
      }
    } else {
      state.stranded = 0;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
