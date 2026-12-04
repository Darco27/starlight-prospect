// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.
// The right-hand 308 px strip is the discovery-log panel; planets keep clear of it.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 11,
  accel: 420,
  drag: 0.55,
  maxSpeed: 240,
  invulnerable: 1.5,
};

export const FUEL = { max: 100, drainPerSecond: 3.5, surveyBonus: 25, refuelPerSecond: 30 };
export const HULL = { max: 100, asteroidDamage: 14 };
export const STRANDED_SECONDS = 4;
export const SURVEY_SECONDS = 3.0;
export const SURVEY_RANGE = 58;

export const STATION = { x: 640, y: 108, radius: 26, refuelRange: 86 };

// Six worlds to survey, each with its own look, resource and story. Original names, original art.
export const PLANETS = [
  { name: 'Aurelia', kind: 'Desert world', x: 200, y: 205, radius: 46, color: '#d9a05b', dark: '#8a5f2e', ore: 42, value: 9, find: 'Iridium dunes — rich ore' },
  { name: 'Thessaly', kind: 'Ocean world', x: 900, y: 185, radius: 52, color: '#4fa8d8', dark: '#1f5f86', ore: 36, value: 11, find: 'Kelp forests — rare proteins' },
  { name: 'Vireo', kind: 'Jungle world', x: 600, y: 330, radius: 40, color: '#58b368', dark: '#2c6b38', ore: 48, value: 10, find: 'Xenocrystal groves — glowing ore' },
  { name: 'Kargath', kind: 'Volcanic world', x: 185, y: 545, radius: 38, color: '#c65b3c', dark: '#7a2f1a', ore: 55, value: 8, find: 'Sulfur vents — raw fuel stock' },
  { name: 'Nyx', kind: 'Ice world', x: 895, y: 505, radius: 44, color: '#bcd8e8', dark: '#5f8296', ore: 33, value: 12, find: 'Water-ice fields — life support' },
  { name: 'Meridian', kind: 'Ringed giant', x: 640, y: 585, radius: 58, color: '#c9a86a', dark: '#7d6435', ore: 60, value: 13, find: 'Helium lakes — high-value gas' },
];

export const ASTEROIDS = { count: 8, minRadius: 13, maxRadius: 24, minSpeed: 12, maxSpeed: 30 };

export const PALETTE = {
  backdrop: '#05070f',
  sky: '#0a0e1e',
  panel: '#121826',
  panelEdge: '#2a3450',
  text: '#eef1f5',
  muted: '#9aa5b8',
  gold: '#f2c94c',
  fuel: '#4fc3f7',
  hull: '#7dd87d',
  danger: '#e5534b',
  ship: '#e8f4ff',
  flame: '#ffb347',
  logTitle: '#8fd0ff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best credits total is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-prospect.best';
