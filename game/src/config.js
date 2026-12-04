// Tuning for Starlight Harvest: one survey ship, one star system, nine things worth finding.
// All distances are world pixels, all times seconds. The ship burns fuel to thrust, so a route
// is a decision: ice worlds and Hearth Station are the only fuel in the Reach.
export const STEP = 1 / 60;
export const WORLD = { width: 4400, height: 3000 };

export const SHIP = {
  radius: 14,
  turnRate: 3.4,
  thrust: 210,
  brake: 150,
  maxSpeed: 300,
  fuelBurn: 1.1,
  fuelMax: 100,
  hullMax: 100,
};

export const SCAN = {
  radius: 190,
  seconds: 2.5,
  pulseCooldown: 4,
  pulseRange: 950,
};

export const HOME = {
  x: WORLD.width / 2,
  y: WORLD.height / 2,
  radius: 46,
  refuelRadius: 260,
  refuelRate: 22,
  repairRate: 10,
};

// The nine survey targets. kind decides what the discovery pays: ore, ice, data, or a mix.
// ice also refuels the ship, which is what makes the far targets reachable at all.
export const TARGETS = [
  { id: 'ember', name: 'Ember', kind: 'ore', ore: 18, ice: 0, data: 0, radius: 62, body: '#ff7a2f', dark: '#8a2f08', note: 'molten ore veins under a cracked crust' },
  { id: 'verdant', name: 'Verdant', kind: 'data', ore: 0, ice: 0, data: 14, radius: 74, body: '#4ecb5d', dark: '#14532a', note: 'chlorophyll seas, something alive below' },
  { id: 'frostbite', name: 'Frostbite', kind: 'ice', ore: 0, ice: 22, data: 0, radius: 58, body: '#a8dcff', dark: '#1d4e6e', note: 'glacier fields, fuel-grade water ice' },
  { id: 'rustfall', name: 'Rustfall', kind: 'ore', ore: 16, ice: 0, data: 0, radius: 66, body: '#e0784a', dark: '#6e2a12', note: 'iron dunes a kilometre deep' },
  { id: 'tidepool', name: 'Tidepool', kind: 'ice', ore: 0, ice: 18, data: 8, radius: 70, body: '#37c8b8', dark: '#0d4f4a', note: 'brine lakes with old signal buoys' },
  { id: 'cinder', name: 'Cinder', kind: 'ore', ore: 14, ice: 0, data: 0, radius: 52, body: '#d95f4b', dark: '#57150c', note: 'ash plains over a dead core' },
  { id: 'auroria', name: 'Auroria', kind: 'data', ore: 0, ice: 0, data: 18, radius: 96, body: '#b78cff', dark: '#3d2370', note: 'a ringed giant humming in radio' },
  { id: 'kestrel', name: 'Wreck of the Kestrel', kind: 'data', ore: 0, ice: 0, data: 25, radius: 40, body: '#c9d4dd', dark: '#4a5a66', note: 'a derelict survey ship, logs intact' },
  { id: 'whisper', name: 'The Whisper', kind: 'data', ore: 0, ice: 0, data: 40, radius: 44, body: '#ffe9a8', dark: '#8a6d1f', note: 'a signal with no source, far past the belt' },
];

export const ASTEROIDS = 42;
export const ASTEROID_DAMAGE = 10;
export const DISCOVERY_BONUS = 40;
export const BEST_KEY = 'starlight-harvest-best';
