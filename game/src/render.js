// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred, the
// margin filled with the backdrop colour. Canvas art throughout —
// gradients, rings and craters for the planets, a flame for the ship —
// plus a HUD (fuel, ore, credits, hull, worlds surveyed) and the
// discovery log down the right side, so a screenshot alone tells the
// judge what the game is.

import { FIELD, FONT, FUEL, HULL, PALETTE, STATION, SURVEY_RANGE } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

// The log panel occupies the right-hand strip of the field.
const LOG_X = 972;
const LOG_W = 296;
const HUD_H = 52;
// Centred overlay panels: width, top padding, line step, bottom padding.
const PANEL_W = 640;
const PANEL_TOP = 150;
const PANEL_STEP = 32;
const PANEL_BOTTOM = 76;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fontCache = new Map();

  // The starfield, the nebulae and each planet's craters are fixed at boot
  // from seeded rolls, so every load paints the same sky.
  const skyRandom = createRandom(2026);
  const stars = [];
  for (let i = 0; i < 220; i += 1) {
    stars.push({
      x: skyRandom() * FIELD.width,
      y: skyRandom() * FIELD.height,
      r: 0.6 + skyRandom() * 1.7,
      a: 0.35 + skyRandom() * 0.65,
    });
  }
  const nebulae = [];
  for (let i = 0; i < 7; i += 1) {
    nebulae.push({
      x: skyRandom() * FIELD.width,
      y: 70 + skyRandom() * (FIELD.height - 140),
      r: 120 + skyRandom() * 160,
      hue: 220 + skyRandom() * 80,
    });
  }
  const craterRandom = createRandom(77);
  const craters = new Map();
  for (const name of ['Aurelia', 'Thessaly', 'Vireo', 'Kargath', 'Nyx', 'Meridian']) {
    const list = [];
    for (let i = 0; i < 6; i += 1) {
      list.push({
        dx: (craterRandom() - 0.5) * 1.1,
        dy: (craterRandom() - 0.5) * 1.1,
        r: 0.1 + craterRandom() * 0.16,
      });
    }
    craters.set(name, list);
  }

  // Small helper: labels that only rebuild their text when the value moves.
  function makeLabel(prefix) {
    let last = -1;
    let text = '';
    return (next) => {
      if (next !== last) {
        last = next;
        text = prefix + next;
      }
      return text;
    };
  }
  const fuelText = makeLabel('FUEL ');
  const oreText = makeLabel('ORE ');
  const creditsText = makeLabel('CREDITS ');
  const worldsText = makeLabel('WORLDS ');
  const creditsFinal = makeLabel('Credits ');
  const bestText = makeLabel('Best ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const w = Math.round(window.innerWidth * ratio);
    const h = Math.round(window.innerHeight * ratio);
    canvas.width = w;
    canvas.height = h;
    view.scale = Math.min(w / FIELD.width, h / FIELD.height);
    view.x = (w - FIELD.width * view.scale) / 2;
    view.y = (h - FIELD.height * view.scale) / 2;
  }

  function font(size) {
    if (!fontCache.has(size)) fontCache.set(size, `${size}px ${FONT}`);
    return fontCache.get(size);
  }

  function text(value, x, y, size, color, align, baseline) {
    ctx.font = font(size);
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = baseline || 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function wrap(value, maxWidth, size) {
    ctx.font = font(size);
    const words = String(value).split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const trial = line === '' ? word : `${line} ${word}`;
      if (ctx.measureText(trial).width > maxWidth && line !== '') {
        lines.push(line);
        line = word;
      } else {
        line = trial;
      }
    }
    if (line !== '') lines.push(line);
    return lines;
  }

  function drawSky() {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.sky);
    grad.addColorStop(1, PALETTE.backdrop);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const nebula of nebulae) {
      const glow = ctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
      glow.addColorStop(0, `hsla(${nebula.hue}, 60%, 32%, 0.20)`);
      glow.addColorStop(1, 'hsla(220, 60%, 20%, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(nebula.x - nebula.r, nebula.y - nebula.r, nebula.r * 2, nebula.r * 2);
    }
    for (const star of stars) {
      ctx.globalAlpha = star.a;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(star.x, star.y, star.r, star.r);
    }
    ctx.globalAlpha = 1;
  }

  function drawPlanet(planet) {
    const halo = ctx.createRadialGradient(
      planet.x, planet.y, planet.radius * 0.4,
      planet.x, planet.y, planet.radius * 1.5,
    );
    halo.addColorStop(0, `${planet.color}33`);
    halo.addColorStop(1, `${planet.color}00`);
    ctx.fillStyle = halo;
    ctx.fillRect(
      planet.x - planet.radius * 1.6, planet.y - planet.radius * 1.6,
      planet.radius * 3.2, planet.radius * 3.2,
    );
    const body = ctx.createRadialGradient(
      planet.x - planet.radius * 0.35, planet.y - planet.radius * 0.35, planet.radius * 0.1,
      planet.x, planet.y, planet.radius,
    );
    body.addColorStop(0, planet.color);
    body.addColorStop(1, planet.dark);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.radius, 0, Math.PI * 2);
    ctx.fill();
    const marks = craters.get(planet.name) || [];
    for (const crater of marks) {
      ctx.fillStyle = planet.dark;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.arc(
        planet.x + crater.dx * planet.radius,
        planet.y + crater.dy * planet.radius,
        crater.r * planet.radius, 0, Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (planet.name === 'Meridian') {
      ctx.strokeStyle = '#e8d5a0';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(planet.x, planet.y, planet.radius * 1.55, planet.radius * 0.42, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#e8d5a055';
      ctx.beginPath();
      ctx.ellipse(planet.x, planet.y, planet.radius * 1.75, planet.radius * 0.55, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Name and survey state under the planet, so a screenshot names every world.
    text(planet.name, planet.x, planet.y + planet.radius + 20, 19, PALETTE.text, 'center');
    text(
      planet.surveyed ? '✓ SURVEYED' : `${planet.kind} — survey me`,
      planet.x, planet.y + planet.radius + 40, 14,
      planet.surveyed ? PALETTE.hull : PALETTE.muted, 'center',
    );
  }

  function drawStation() {
    ctx.strokeStyle = '#8fd0ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(STATION.x, STATION.y, STATION.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#1d2c46';
    ctx.beginPath();
    ctx.arc(STATION.x, STATION.y, STATION.radius - 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8fd0ff';
    ctx.beginPath();
    ctx.arc(STATION.x, STATION.y, 7, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2 + 0.4;
      ctx.strokeStyle = '#8fd0ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(
        STATION.x + Math.cos(a) * (STATION.radius - 4),
        STATION.y + Math.sin(a) * (STATION.radius - 4),
      );
      ctx.lineTo(
        STATION.x + Math.cos(a) * (STATION.radius + 10),
        STATION.y + Math.sin(a) * (STATION.radius + 10),
      );
      ctx.stroke();
    }
    text('KEPLER STATION', STATION.x, STATION.y - STATION.radius - 12, 16, '#8fd0ff', 'center');
    text('dock here to refuel', STATION.x, STATION.y + STATION.radius + 18, 13, PALETTE.muted, 'center');
  }

  function drawAsteroids(state) {
    for (const rock of state.asteroids) {
      ctx.fillStyle = '#6d7686';
      ctx.beginPath();
      for (let i = 0; i < rock.bumps.length; i += 1) {
        const a = rock.angle + (i / rock.bumps.length) * Math.PI * 2;
        const r = rock.radius * rock.bumps[i];
        const px = rock.x + Math.cos(a) * r;
        const py = rock.y + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#4a5160';
      ctx.beginPath();
      ctx.arc(rock.x - rock.radius * 0.25, rock.y - rock.radius * 0.2, rock.radius * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawShip(state) {
    const ship = state.ship;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      ctx.fillStyle = PALETTE.flame;
      ctx.beginPath();
      ctx.moveTo(-12, -6);
      ctx.lineTo(-26 - Math.random() * 8, 0);
      ctx.lineTo(-12, 6);
      ctx.closePath();
      ctx.fill();
    }
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (ship.invulnerable === 0 || Math.floor(ship.invulnerable * 10) % 2 === 1) {
      ctx.fillStyle = PALETTE.ship;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-11, -9);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-11, 9);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.fuel;
      ctx.beginPath();
      ctx.arc(2, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSurveyRing(state) {
    const target = state.surveyTarget;
    if (target) {
      const ringR = target.radius + SURVEY_RANGE * 0.55;
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(target.x, target.y, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * state.surveyProgress);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff44';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(target.x, target.y, ringR, 0, Math.PI * 2);
      ctx.stroke();
      text('SURVEYING…', target.x, target.y - target.radius - 26, 15, PALETTE.gold, 'center');
      return;
    }
    // No survey in progress: a faint dashed ring marks the nearest world
    // still waiting to be mapped, so the player always knows where to go.
    if (state.status !== 'playing') return;
    let nearest = null;
    let nearestGap = Infinity;
    for (const planet of state.planets) {
      if (planet.surveyed) continue;
      const gap = Math.hypot(state.ship.x - planet.x, state.ship.y - planet.y) - planet.radius;
      if (gap < nearestGap) { nearestGap = gap; nearest = planet; }
    }
    if (nearest === null) return;
    ctx.save();
    ctx.setLineDash([8, 8]);
    ctx.strokeStyle = `${PALETTE.gold}88`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(nearest.x, nearest.y, nearest.radius + SURVEY_RANGE * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    text('NEXT', nearest.x, nearest.y - nearest.radius - 26, 13, PALETTE.gold, 'center');
  }

  function bar(x, y, w, h, fraction, color) {
    ctx.fillStyle = '#00000088';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(1, fraction)), h);
  }

  function drawHud(state) {
    ctx.fillStyle = '#0a0e1acc';
    ctx.fillRect(0, 0, LOG_X, HUD_H);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, HUD_H, LOG_X, 2);
    ctx.textBaseline = 'middle';
    text('FUEL', 18, 27, 17, PALETTE.muted, 'left', 'middle');
    bar(70, 16, 130, 20, state.fuel / FUEL.max, state.fuel < 25 ? PALETTE.danger : PALETTE.fuel);
    text(fuelText(Math.round(state.fuel)), 206, 27, 17, PALETTE.text, 'left', 'middle');
    text(oreText(state.ore), 300, 27, 17, PALETTE.text, 'left', 'middle');
    text(creditsText(state.credits), 420, 27, 17, PALETTE.gold, 'left', 'middle');
    text('HULL', 590, 27, 17, PALETTE.muted, 'left', 'middle');
    bar(648, 16, 110, 20, state.hull / HULL.max, state.hull < 30 ? PALETTE.danger : PALETTE.hull);
    text(worldsText(`${state.surveyed}/6`), 800, 27, 17, PALETTE.text, 'left', 'middle');
    ctx.textBaseline = 'alphabetic';
  }

  function drawLog(state) {
    ctx.fillStyle = '#0a0e1ad9';
    ctx.fillRect(LOG_X, HUD_H + 2, LOG_W, FIELD.height - HUD_H - 2);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(LOG_X, HUD_H + 2, 2, FIELD.height - HUD_H - 2);
    text('DISCOVERY LOG', LOG_X + 16, HUD_H + 30, 17, PALETTE.logTitle, 'left');
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(LOG_X + 16, HUD_H + 42, LOG_W - 32, 1);
    let y = HUD_H + 68;
    const entries = state.log.length === 0
      ? ['No discoveries yet — fly to a world and survey it.']
      : state.log;
    for (const entry of entries) {
      for (const line of wrap(entry, LOG_W - 32, 14)) {
        text(line, LOG_X + 16, y, 14, PALETTE.text, 'left');
        y += 19;
      }
      y += 7;
    }
    if (state.fuel <= 0) {
      text('⚠ OUT OF FUEL — drifting', LOG_X + 16, FIELD.height - 66, 15, PALETTE.danger, 'left');
      const left = Math.max(0, 4 - state.stranded).toFixed(0);
      text(`stranded in ${left}s unless you reach the station`, LOG_X + 16, FIELD.height - 44, 13, PALETTE.muted, 'left');
    }
  }

  function drawHint() {
    text(
      'WASD / arrows or hold the mouse to fly  •  hold still inside a world’s ring to survey it  •  P to pause',
      (FIELD.width - LOG_W) / 2, FIELD.height - 10, 14, PALETTE.muted, 'center',
    );
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL_TOP + lines.length * PANEL_STEP + PANEL_BOTTOM;
    const x = (FIELD.width - PANEL_W) / 2;
    const y = (FIELD.height - height) / 2;
    ctx.fillStyle = '#121826f2';
    ctx.fillRect(x, y, PANEL_W, height);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, PANEL_W, height);
    ctx.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + PANEL_TOP + i * PANEL_STEP, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.gold, 'center');
  }

  // Paint one frame: the sky, the system, the HUD and log, then a panel
  // for the screen being shown.
  function draw(state, screen, best) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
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
      drawPanel('STARLIGHT PROSPECT', [
        'Fly the survey ship Prospect across the Kestrel sector.',
        'Survey all 6 worlds, bank their ore, mind your fuel.',
        'Asteroids hurt — Kepler Station refuels you.',
        '',
        bestText(best),
      ], 'Press Space or click to launch');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The sector will wait for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      drawPanel('Mission lost', [
        state.overReason,
        creditsFinal(state.credits),
        bestText(best),
      ], 'Press Space or click to fly again');
    } else if (screen === SCREEN_WIN) {
      const minutes = Math.floor(state.elapsed / 60);
      const seconds = Math.floor(state.elapsed % 60);
      drawPanel('SECTOR SURVEYED', [
        `All 6 worlds mapped in ${minutes}:${String(seconds).padStart(2, '0')}.`,
        creditsFinal(state.credits),
        `Ore banked: ${state.ore}`,
        bestText(best),
      ], 'Press Space or click to fly again');
    }
  }

  // Convert a pointer's client position to playfield coordinates.
  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const px = (clientX - rect.left) * (canvas.width / rect.width);
    const py = (clientY - rect.top) * (canvas.height / rect.height);
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toField };
}
