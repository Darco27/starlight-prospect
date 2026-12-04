// The screenshot scenes behind ?shot=start|play|survey|end. Each one
// plays the real rules forward from a fresh world for a fixed time,
// steered by a simple autopilot (fly toward the nearest unsurveyed
// world, hold inside its ring until the scan completes, detour to Kepler
// Station when fuel runs low, keep clear of asteroids), so the frame is
// what a real game looks like and the same seed always gives the same
// frame.

import { FIELD, SHIP, STATION, STEP, SURVEY_RANGE } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 22;
const SURVEY_SECONDS = 120;
const END_LIMIT_SECONDS = 600;
const LOW_FUEL = 35;
const AVOID_RADIUS = 130;

function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

// Where the autopilot wants to go: the station when fuel is low, else
// the nearest world still waiting to be surveyed.
function pickTarget(state) {
  const ship = state.ship;
  if (state.fuel < LOW_FUEL) {
    const stationDist = distance(ship.x, ship.y, STATION.x, STATION.y);
    if (stationDist > STATION.refuelRange * 0.8) return { x: STATION.x, y: STATION.y };
  }
  let best = null;
  let bestDist = Infinity;
  for (const planet of state.planets) {
    if (planet.surveyed) continue;
    const d = distance(ship.x, ship.y, planet.x, planet.y);
    if (d < bestDist) { bestDist = d; best = planet; }
  }
  return best;
}

// Steer toward `target`, slowing near it, and push away from any
// asteroid that gets too close.
function autopilot(state) {
  const ship = state.ship;
  const target = pickTarget(state);
  if (target === null) return { x: 0, y: 0 };
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const arrive = target.radius !== undefined ? target.radius + SURVEY_RANGE * 0.5 : 40;
  if (dist < arrive) {
    // Hold still inside the ring: brake against the drift.
    return { x: -ship.vx / SHIP.maxSpeed, y: -ship.vy / SHIP.maxSpeed };
  }
  // Slow down as the target nears so the ship settles into the ring
  // instead of overshooting it.
  const slow = Math.min(1, dist / 220);
  let x = (dx / dist) * slow;
  let y = (dy / dist) * slow;
  for (const rock of state.asteroids) {
    const rx = ship.x - rock.x;
    const ry = ship.y - rock.y;
    const rd = Math.hypot(rx, ry);
    if (rd < AVOID_RADIUS && rd > 1) {
      const push = (AVOID_RADIUS - rd) / AVOID_RADIUS;
      x += (rx / rd) * push * 1.4;
      y += (ry / rd) * push * 1.4;
    }
  }
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  return { x, y };
}

/**
 * Set `world` to the named scene (start, play, survey or end; any other
 * name is start) and return the screen to draw over it and the best
 * credits to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'survey' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, { x: 0, y: 0 }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'survey' ? SURVEY_SECONDS : PLAY_SECONDS;
  const wantSurveyed = name === 'survey' ? 3 : Infinity;
  for (let i = 0; i < limit / STEP; i += 1) {
    const events = world.step(STEP, autopilot(world.state), false);
    if (events & (EVENT_OVER | EVENT_WIN)) break;
    if (world.state.surveyed >= wantSurveyed) break;
  }
  const state = world.state;
  if (state.status === 'won') return { screen: SCREEN_WIN, best: state.credits };
  if (state.status === 'over') return { screen: SCREEN_OVER, best: state.credits };
  return { screen: SCREEN_PLAY, best: state.credits };
}
