// Boot and the one loop: input is read every frame, the world advances
// in fixed 1/60 s steps (several in a slow frame, none in a fast one),
// and the renderer paints what is there. The game moves between five
// screens: title, play, paused, game over and sector surveyed.
//
// ?seed=N fixes the star system's layout. ?shot=start|play|survey|end
// (with &seed=N) stages that scene instead of running the loop, paints
// it twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_OVER, EVENT_SURVEY, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import {
  createRenderer,
  SCREEN_OVER,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_TITLE,
  SCREEN_WIN,
} from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

// The longest frame the loop catches up on; a longer stall (a hidden
// tab) is dropped, not replayed.
const MAX_FRAME = 0.25;
// Steer toward the pointer only when it is this far from the ship.
const POINTER_DEAD_ZONE = 30;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam)
  ? seedParam
  : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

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
    // Storage can be off (private windows): the best total then lasts
    // this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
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

  // Screen readers (and anyone watching the page's text) hear the screen
  // changes and each event.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Survey all 6 worlds. Watch your fuel.');
  }

  function bankBest() {
    if (world.state.credits > best) {
      best = world.state.credits;
      saveBest(best);
    }
  }

  function endGame(reason) {
    screen = SCREEN_OVER;
    bankBest();
    sound.over();
    announce(`Mission lost. ${reason} Credits ${world.state.credits}. Best ${best}.`);
  }

  function winGame() {
    screen = SCREEN_WIN;
    bankBest();
    sound.win();
    announce(`Sector surveyed. Credits ${world.state.credits}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) {
        startGame();
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    } else if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function thrustVector() {
    const keys = input.vector();
    if (keys.x !== 0 || keys.y !== 0) return keys;
    const pointer = input.pointerClient();
    if (pointer === null) return { x: 0, y: 0 };
    const target = renderer.toField(pointer.x, pointer.y);
    const dx = target.x - world.state.ship.x;
    const dy = target.y - world.state.ship.y;
    const length = Math.hypot(dx, dy);
    if (length <= POINTER_DEAD_ZONE) return { x: 0, y: 0 };
    return { x: dx / length, y: dy / length };
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { x: 0, y: 0 }, true);
      return;
    }
    const events = world.step(STEP, thrustVector(), false);
    if (events & EVENT_WIN) winGame();
    else if (events & EVENT_OVER) endGame(world.state.overReason);
    else if (events & EVENT_SURVEY) {
      sound.survey();
      announce(world.state.log[world.state.log.length - 1]);
    } else if (events & EVENT_HIT) {
      sound.hit();
      announce(world.state.log[world.state.log.length - 1]);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the ship
  // drift unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Starlight Prospect. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
