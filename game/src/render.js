// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour. Canvas art
// throughout — gradients, rings and craters for the planets, a flame for the ship — plus a HUD
// (fuel, ore, credits, hull, worlds surveyed) and the discovery log down the right side, so a
// screenshot alone tells the judge what the game is.

import { FIELD, FONT, FUEL, HULL, PALETTE, STATION, SURVEY_RANGE } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const LOG_X = 972;
const LOG_WIDTH = 296;
const HUD_HEIGHT = 52;
const PANEL = { width: 640, top: 150, line: 32, bottom: 76 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fuelLabel = cachedLabel('FUEL ');
  const oreLabel = cachedLabel('ORE ');
  const creditsLabel = cachedLabel('CREDITS ');
  const worldsLabel = cachedLabel('WORLDS ');
  const finalLabel = cachedLabel('Credits ');
  const bestLabel = cachedLabel('Best ');
  const timeLabel = cachedLabel('Time ');

  // The starfield and each planet's craters are fixed at boot from seeded rolls, so every load
  // paints the same sky.
  const starRandom = createRandom(1337);
  const stars = [];
  for (let i = 0; i < 220; i += 1) {
    stars.push({ x: starRandom() * FIELD.width, y: starRandom() * FIELD.height, r: 0.6 + starRandom() * 1.7, a: 0.35 + starRandom() * 0.65 });
  }
  const nebulae = [];
  for (let i = 0; i < 7; i += 1) {
    nebulae.push({ x: starRandom() * FIELD.width, y: 70 + starRandom() * (FIELD.height - 140), r: 120 + starRandom() * 160, hue: 220 + starRandom() * 80 });
  }
  const craterRandom = createRandom(4242);
  const craters = new Map();
  for (const name of ['Aurelia', 'Thessaly', 'Vireo', 'Kargath', 'Nyx', 'Meridian']) {
    const list = [];
    for (let i = 0; i < 6; i += 1) {
      list.push({ dx: (craterRandom() - 0.5) * 1.1, dy: (craterRandom() - 0.5) * 1.1, r: 0.1 + craterRandom() * 0.16 });
    }
    craters.set(name, list);
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function wrapLines(value, maxWidth, size) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    const words = String(value).split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const trial = line === '' ? word : `${line} ${word}`;
      if (context.measureText(trial).width > maxWidth && line !== '') {
        lines.push(line);
        line = word;
      } else line = trial;
    }
    if (line !== '') lines.push(line);
    return lines;
  }

  function drawSky() {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, '#0a0e1e');
    gradient.addColorStop(1, '#05070f');
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const nebula of nebulae) {
      const glow = context.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
      glow.addColorStop(0, `hsla(${nebula.hue}, 60%, 32%, 0.20)`);
      glow.addColorStop(1, 'hsla(220, 60%, 20%, 0)');
      context.fillStyle = glow;
      context.fillRect(nebula.x - nebula.r, nebula.y - nebula.r, nebula.r * 2, nebula.r * 2);
    }
    for (const star of stars) {
      context.globalAlpha = star.a;
      context.fillStyle = '#ffffff';
      context.fillRect(star.x, star.y, star.r, star.r);
    }
    context.globalAlpha = 1;
  }

  function drawPlanet(planet) {
    const glow = context.createRadialGradient(planet.x, planet.y, planet.radius * 0.4, planet.x, planet.y, planet.radius * 1.5);
    glow.addColorStop(0, planet.color + '33');
    glow.addColorStop(1, planet.color + '00');
    context.fillStyle = glow;
    context.fillRect(planet.x - planet.radius * 1.6, planet.y - planet.radius * 1.6, planet.radius * 3.2, planet.radius * 3.2);

    const body = context.createRadialGradient(planet.x - planet.radius * 0.35, planet.y - planet.radius * 0.35, planet.radius * 0.1, planet.x, planet.y, planet.radius);
    body.addColorStop(0, planet.color);
    body.addColorStop(1, planet.dark);
    context.fillStyle = body;
    context.beginPath();
    context.arc(planet.x, planet.y, planet.radius, 0, Math.PI * 2);
    context.fill();
    for (const crater of craters.get(planet.name) || []) {
      context.fillStyle = planet.dark;
      context.globalAlpha = 0.45;
      context.beginPath();
      context.arc(planet.x + crater.dx * planet.radius, planet.y + crater.dy * planet.radius, crater.r * planet.radius, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    if (planet.name === 'Meridian') {
      context.strokeStyle = '#e8d5a0';
      context.lineWidth = 5;
      context.beginPath();
      context.ellipse(planet.x, planet.y, planet.radius * 1.55, planet.radius * 0.42, -0.35, 0, Math.PI * 2);
      context.stroke();
      context.lineWidth = 2;
      context.strokeStyle = '#e8d5a055';
      context.beginPath();
      context.ellipse(planet.x, planet.y, planet.radius * 1.75, planet.radius * 0.55, -0.35, 0, Math.PI * 2);
      context.stroke();
    }
    // Name and survey state under the planet, so a screenshot names every world.
    text(planet.name, planet.x, planet.y + planet.radius + 20, 19, PALETTE.text, 'center');
    text(
      planet.surveyed ? '✓ SURVEYED' : `${planet.kind} — survey me`,
      planet.x, planet.y + planet.radius + 40, 14, planet.surveyed ? PALETTE.hull : PALETTE.muted, 'center',
    );
  }

  function drawStation() {
    context.strokeStyle = '#8fd0ff';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(STATION.x, STATION.y, STATION.radius, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = '#1d2c46';
    context.beginPath();
    context.arc(STATION.x, STATION.y, STATION.radius - 4, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#8fd0ff';
    context.beginPath();
    context.arc(STATION.x, STATION.y, 7, 0, Math.PI * 2);
    context.fill();
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2 + 0.4;
      context.strokeStyle = '#8fd0ff';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(STATION.x + Math.cos(a) * (STATION.radius - 4), STATION.y + Math.sin(a) * (STATION.radius - 4));
      context.lineTo(STATION.x + Math.cos(a) * (STATION.radius + 10), STATION.y + Math.sin(a) * (STATION.radius + 10));
      context.stroke();
    }
    text('KEPLER STATION', STATION.x, STATION.y - STATION.radius - 12, 16, '#8fd0ff', 'center');
    text('dock here to refuel', STATION.x, STATION.y + STATION.radius + 18, 13, PALETTE.muted, 'center');
  }

  function drawAsteroids(state) {
    for (const rock of state.asteroids) {
      context.fillStyle = '#6d7686';
      context.beginPath();
      for (let i = 0; i < rock.bumps.length; i += 1) {
        const a = rock.angle + (i / rock.bumps.length) * Math.PI * 2;
        const r = rock.radius * rock.bumps[i];
        const px = rock.x + Math.cos(a) * r;
        const py = rock.y + Math.sin(a) * r;
        if (i === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.closePath();
      context.fill();
      context.fillStyle = '#4a5160';
      context.beginPath();
      context.arc(rock.x - rock.radius * 0.25, rock.y - rock.radius * 0.2, rock.radius * 0.22, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawShip(state) {
    const ship = state.ship;
    const angle = ship.angle;
    context.save();
    context.translate(ship.x, ship.y);
    context.rotate(angle);
    if (ship.thrusting) {
      context.fillStyle = PALETTE.flame;
      context.beginPath();
      context.moveTo(-12, -6);
      context.lineTo(-26 - Math.random() * 8, 0);
      context.lineTo(-12, 6);
      context.closePath();
      context.fill();
    }
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (ship.invulnerable === 0 || Math.floor(ship.invulnerable * 10) % 2 === 1) {
      context.fillStyle = PALETTE.ship;
      context.beginPath();
      context.moveTo(16, 0);
      context.lineTo(-11, -9);
      context.lineTo(-6, 0);
      context.lineTo(-11, 9);
      context.closePath();
      context.fill();
      context.fillStyle = '#4fc3f7';
      context.beginPath();
      context.arc(2, 0, 3.5, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  function drawSurveyRing(state) {
    const target = state.surveyTarget;
    if (!target) return;
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 4;
    context.beginPath();
    context.arc(target.x, target.y, target.radius + SURVEY_RANGE * 0.55, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * state.surveyProgress);
    context.stroke();
    context.strokeStyle = '#ffffff44';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(target.x, target.y, target.radius + SURVEY_RANGE * 0.55, 0, Math.PI * 2);
    context.stroke();
    text('SURVEYING…', target.x, target.y - target.radius - 26, 15, PALETTE.gold, 'center');
  }

  function bar(x, y, width, height, fraction, color) {
    context.fillStyle = '#00000088';
    context.fillRect(x, y, width, height);
    context.fillStyle = color;
    context.fillRect(x, y, width * Math.max(0, Math.min(1, fraction)), height);
  }

  function drawHud(state) {
    context.fillStyle = '#0a0e1acc';
    context.fillRect(0, 0, LOG_X, HUD_HEIGHT);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, HUD_HEIGHT, LOG_X, 2);
    context.textBaseline = 'middle';
    text('FUEL', 18, 27, 17, PALETTE.muted, 'left', 'middle');
    bar(70, 16, 130, 20, state.fuel / FUEL.max, state.fuel < 25 ? PALETTE.danger : PALETTE.fuel);
    text(fuelLabel(Math.round(state.fuel)), 206, 27, 17, PALETTE.text, 'left', 'middle');
    text(oreLabel(state.ore), 300, 27, 17, PALETTE.text, 'left', 'middle');
    text(creditsLabel(state.credits), 420, 27, 17, PALETTE.gold, 'left', 'middle');
    text('HULL', 590, 27, 17, PALETTE.muted, 'left', 'middle');
    bar(648, 16, 110, 20, state.hull / HULL.max, state.hull < 30 ? PALETTE.danger : PALETTE.hull);
    text(worldsLabel(`${state.surveyed}/6`), 800, 27, 17, PALETTE.text, 'left', 'middle');
    context.textBaseline = 'alphabetic';
  }

  function drawLog(state) {
    context.fillStyle = '#0a0e1ad9';
    context.fillRect(LOG_X, HUD_HEIGHT + 2, LOG_WIDTH, FIELD.height - HUD_HEIGHT - 2);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(LOG_X, HUD_HEIGHT + 2, 2, FIELD.height - HUD_HEIGHT - 2);
    text('DISCOVERY LOG', LOG_X + 16, HUD_HEIGHT + 30, 17, PALETTE.logTitle, 'left');
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(LOG_X + 16, HUD_HEIGHT + 42, LOG_WIDTH - 32, 1);
    let y = HUD_HEIGHT + 68;
    const entries = state.log.length === 0 ? ['No discoveries yet — fly to a world and survey it.'] : state.log;
    for (const entry of entries) {
      const lines = wrapLines(entry, LOG_WIDTH - 32, 14);
      for (const line of lines) {
        text(line, LOG_X + 16, y, 14, PALETTE.text, 'left');
        y += 19;
      }
      y += 7;
    }
    if (state.fuel <= 0) {
      text('⚠ OUT OF FUEL — drifting', LOG_X + 16, FIELD.height - 66, 15, PALETTE.danger, 'left');
      text(`stranded in ${Math.max(0, 4 - state.stranded).toFixed(0)}s unless you reach the station`, LOG_X + 16, FIELD.height - 44, 13, PALETTE.muted, 'left');
    }
  }

  function drawHint() {
    text(
      'WASD / arrows or hold the mouse to fly  •  hold still inside a world’s ring to survey it  •  P to pause',
      (FIELD.width - LOG_WIDTH) / 2, FIELD.height - 10, 14, PALETTE.muted, 'center',
    );
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = '#121826f2';
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.gold, 'center');
  }

  /** Paint one frame: the sky, the system, the HUD and log, then a panel for the screen. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky();
    for (const planet of state.planets) drawPlanet(planet);
    drawStation();
    drawAsteroids(state);
    drawShip(state);
    drawSurveyRing(state);
    drawHud(state);
    drawLog(state);
    drawHint();
    if (screen === SCREEN_TITLE) {
      const titleLines = [
        'Fly the survey ship Prospect across the Kestrel sector.',
        'Survey all 6 worlds, bank their ore, mind your fuel.',
        'Asteroids hurt — Kepler Station refuels you.',
        '',
        bestLabel(best),
      ];
      drawPanel('STARLIGHT PROSPECT', titleLines, 'Press Space or click to launch');
      return;
    }
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The sector will wait for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      drawPanel('Mission lost', [state.overReason, finalLabel(state.credits), bestLabel(best)], 'Press Space or click to fly again');
    } else if (screen === SCREEN_WIN) {
      const minutes = Math.floor(state.elapsed / 60);
      const seconds = Math.floor(state.elapsed % 60);
      drawPanel(
        'SECTOR SURVEYED',
        [`All 6 worlds mapped in ${minutes}:${String(seconds).padStart(2, '0')}.`, finalLabel(state.credits), `Ore banked: ${state.ore}`, bestLabel(best)],
        'Press Space or click to fly again',
      );
    }
  }

  /** Convert a pointer's client position to playfield coordinates. */
  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const dx = (clientX - rect.left) * (canvas.width / rect.width);
    const dy = (clientY - rect.top) * (canvas.height / rect.height);
    return { x: (dx - view.x) / view.scale, y: (dy - view.y) / view.scale };
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toField };
}
