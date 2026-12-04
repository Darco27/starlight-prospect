// The game's rules and state, with no drawing and no browser in it: the
// ship, the six worlds, the station, the drifting asteroids, fuel, hull,
// ore, credits and the discovery log. step() moves the world one fixed
// step and reports what happened as bit flags, so the caller can react
// (sounds, announcements) without the world knowing about screens.

import {
  ASTEROIDS,
  FIELD,
  FUEL,
  HULL,
  PLANETS,
  SHIP,
  STATION,
  STRANDED_SECONDS,
  SURVEY_RANGE,
  SURVEY_SECONDS,
} from './config.js';

export const EVENT_SURVEY = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_WIN = 8;
export const EVENT_REFUEL = 16;

const LOG_MAX = 9;

function dist(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.hypot(dx, dy);
}

export function createWorld(random) {
  // Everything the game needs to know, in one object the renderer reads.
  const state = {
    ship: { x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false, invulnerable: 0 },
    planets: [],
    asteroids: [],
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

  function placeAsteroids() {
    state.asteroids = [];
    for (let i = 0; i < ASTEROIDS.count; i += 1) {
      const speed = ASTEROIDS.minSpeed + random() * (ASTEROIDS.maxSpeed - ASTEROIDS.minSpeed);
      const heading = random() * Math.PI * 2;
      const bumps = [];
      for (let b = 0; b < 8; b += 1) bumps.push(0.78 + random() * 0.4);
      state.asteroids.push({
        x: 60 + random() * (FIELD.width - 420),
        y: 80 + random() * (FIELD.height - 160),
        vx: Math.cos(heading) * speed,
        vy: Math.sin(heading) * speed,
        radius: ASTEROIDS.minRadius + random() * (ASTEROIDS.maxRadius - ASTEROIDS.minRadius),
        spin: (random() - 0.5) * 1.2,
        angle: random() * Math.PI * 2,
        bumps,
      });
    }
  }

  function reset() {
    const ship = state.ship;
    ship.x = STATION.x;
    ship.y = STATION.y + 52;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.thrusting = false;
    ship.invulnerable = 0;
    state.planets = PLANETS.map((p) => ({ ...p, surveyed: false }));
    placeAsteroids();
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

  function driftShip(dt, thrust) {
    const ship = state.ship;
    const mag = Math.hypot(thrust.x, thrust.y);
    const pushing = mag > 0.05 && state.fuel > 0;
    ship.thrusting = pushing;
    if (pushing) {
      const nx = thrust.x / Math.max(1, mag);
      const ny = thrust.y / Math.max(1, mag);
      ship.vx += nx * SHIP.accel * dt;
      ship.vy += ny * SHIP.accel * dt;
      ship.angle = Math.atan2(ny, nx);
    }
    const drag = Math.exp(-SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // Soft bounce off the sector's edges.
    if (ship.x < 16) { ship.x = 16; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > FIELD.width - 16) { ship.x = FIELD.width - 16; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < 60) { ship.y = 60; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > FIELD.height - 16) { ship.y = FIELD.height - 16; ship.vy = -Math.abs(ship.vy) * 0.5; }
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);
  }

  function driftAsteroids(dt) {
    for (const rock of state.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      if (rock.x < -30) rock.x = FIELD.width + 20;
      if (rock.x > FIELD.width + 30) rock.x = -20;
      if (rock.y < 40) rock.y = FIELD.height + 20;
      if (rock.y > FIELD.height + 30) rock.y = 40;
    }
  }

  function refuel(dt, stationDist) {
    if (stationDist >= STATION.refuelRange || state.fuel >= FUEL.max) return 0;
    state.fuel = Math.min(FUEL.max, state.fuel + FUEL.refuelPerSecond * dt);
    return state.fuel >= FUEL.max - 0.5 ? EVENT_REFUEL : 0;
  }

  function survey(dt) {
    // Nearest world not yet mapped, measured from the edge of its ring.
    let target = null;
    let nearest = Infinity;
    for (const planet of state.planets) {
      if (planet.surveyed) continue;
      const gap = dist(state.ship.x, state.ship.y, planet.x, planet.y) - planet.radius;
      if (gap < nearest) { nearest = gap; target = planet; }
    }
    if (target === null || nearest >= SURVEY_RANGE) {
      state.surveyTarget = null;
      state.surveyProgress = 0;
      return 0;
    }
    if (state.surveyTarget !== target) {
      state.surveyTarget = target;
      state.surveyProgress = 0;
    }
    state.surveyProgress += dt / SURVEY_SECONDS;
    if (state.surveyProgress < 1) return 0;
    target.surveyed = true;
    state.surveyed += 1;
    state.ore += target.ore;
    const value = target.ore * target.value;
    state.credits += value;
    state.fuel = Math.min(FUEL.max, state.fuel + FUEL.surveyBonus);
    log(`Surveyed ${target.name} — ${target.find} (+${target.ore} ore, +${value} cr)`);
    state.surveyTarget = null;
    state.surveyProgress = 0;
    let events = EVENT_SURVEY;
    if (state.surveyed === state.planets.length) {
      state.status = 'won';
      log(`Sector surveyed — all 6 worlds. ${state.credits} credits banked.`);
      events |= EVENT_WIN;
    }
    return events;
  }

  function collide() {
    const ship = state.ship;
    if (ship.invulnerable !== 0) return 0;
    for (const rock of state.asteroids) {
      const d = dist(ship.x, ship.y, rock.x, rock.y);
      if (d >= rock.radius + SHIP.radius) continue;
      state.hull -= HULL.asteroidDamage;
      ship.invulnerable = SHIP.invulnerable;
      const push = Math.max(1, d);
      ship.vx += ((ship.x - rock.x) / push) * 260;
      ship.vy += ((ship.y - rock.y) / push) * 260;
      log(`Asteroid strike — hull ${Math.max(0, state.hull)}%`);
      let events = EVENT_HIT;
      if (state.hull <= 0) {
        state.hull = 0;
        state.status = 'over';
        state.overReason = 'Hull destroyed by asteroids.';
        log('Hull destroyed — the Prospect is lost.');
        events |= EVENT_OVER;
      }
      return events;
    }
    return 0;
  }

  function strand(dt, stationDist) {
    if (state.fuel > 0 || stationDist < STATION.refuelRange) {
      state.stranded = 0;
      return 0;
    }
    state.stranded += dt;
    if (state.stranded < STRANDED_SECONDS) return 0;
    state.status = 'over';
    state.overReason = 'Out of fuel, adrift far from Kepler Station.';
    log('Fuel exhausted — adrift in the dark.');
    return EVENT_OVER;
  }

  /**
   * One fixed step. `thrust` is {x, y} in -1..1 (0,0 for none). With
   * `harmless` set (the title screen's backdrop) the ship and the rocks
   * drift, but nothing surveys, drains or breaks.
   */
  function step(dt, thrust, harmless) {
    if (state.status !== 'playing') return 0;
    state.elapsed += dt;
    const ship = state.ship;
    driftShip(dt, thrust);
    if (!harmless && ship.thrusting) {
      state.fuel = Math.max(0, state.fuel - FUEL.drainPerSecond * dt);
    }
    driftAsteroids(dt);
    if (harmless) return 0;

    const stationDist = dist(ship.x, ship.y, STATION.x, STATION.y);
    let events = refuel(dt, stationDist);
    events |= survey(dt);
    if (events & EVENT_WIN) return events;
    events |= collide();
    if (events & EVENT_OVER) return events;
    events |= strand(dt, stationDist);
    return events;
  }

  reset();
  return { state, reset, step };
}
