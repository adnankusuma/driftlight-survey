// discoveries.js — what a planet survey can find, the survey log that records
// it, and how a find changes the run: data banks fill, fuel ice tops the tank,
// and ancient signals point the ship at a deeper system worth the burn.

import { pick, range } from './rng.js';

// The kinds of thing a survey turns up. tag is the short label the log shows.
export const DISCOVERY_KINDS = {
  ruins: { tag: 'RUINS', colour: '#e8b34b' },
  life: { tag: 'LIFE', colour: '#7fe08a' },
  minerals: { tag: 'ORE', colour: '#d98f5f' },
  fuelice: { tag: 'FUEL ICE', colour: '#8fd8ff' },
  signal: { tag: 'SIGNAL', colour: '#c99aff' },
  wonder: { tag: 'WONDER', colour: '#ffe9a3' },
  hazard: { tag: 'HAZARD', colour: '#ff7a6b' },
  quiet: { tag: 'SURVEY', colour: '#9fb4c8' },
};

const RUIN_NAMES = [
  'the Glass Bastion', 'a choir of stone antennae', 'the Drowned Archive',
  'a gatehouse with no gate', 'the Ninth Stair', 'a harbour of hollow ships',
  'the Calendar Tombs', 'an observatory aimed at nothing',
];
const LIFE_NAMES = [
  'chlorophyll seas that breathe in tides', 'moth forests under a violet sky',
  'singing reed beds', 'a reef of lantern jellyfish', 'walking dunes of moss',
  'cloud plankton in a amber sky', 'a night side lit by fungus',
];
const WONDER_NAMES = [
  'a mountain range folded like paper', 'rivers that run uphill at dusk',
  'a moon-wide geode, still warm', 'rain that falls in perfect rings',
  'an aurora you can hear through the hull', 'a canyon of frozen lightning',
];

// rollDiscovery decides, before the player ever arrives, what one planet holds.
// Deeper systems hold richer finds; the richest worlds lean toward signals and
// wonders, the dangerous ones toward hazards.
export function rollDiscovery(rng, planetType, depth) {
  const roll = rng();
  const rich = depth * 0.06;
  if (roll < 0.10 + rich) {
    return { kind: 'signal', title: 'An ancient signal, still repeating', data: 15 + depth * 5 };
  }
  if (roll < 0.24 + rich) {
    return { kind: 'ruins', title: pick(rng, RUIN_NAMES), data: Math.round(range(rng, 18, 30)) + depth * 6 };
  }
  if (roll < 0.38 && planetType !== 'barren' && planetType !== 'lava') {
    return { kind: 'life', title: pick(rng, LIFE_NAMES), data: Math.round(range(rng, 16, 26)) + depth * 6 };
  }
  if (roll < 0.50) {
    return { kind: 'minerals', title: 'dense ore veins, mapped and claimed', data: Math.round(range(rng, 12, 22)) + depth * 5 };
  }
  if (roll < 0.58) {
    return { kind: 'fuelice', title: 'a comet tail of clean fuel ice', data: 4, fuel: Math.round(range(rng, 16, 26)) };
  }
  if (roll < 0.66 + rich) {
    return { kind: 'wonder', title: pick(rng, WONDER_NAMES), data: Math.round(range(rng, 14, 24)) + depth * 7 };
  }
  if (roll < 0.74 && depth >= 1) {
    return { kind: 'hazard', title: 'a charged reef — the hull took the worst of it', data: 6, hull: -14 };
  }
  return { kind: 'quiet', title: 'a quiet world, charted and named', data: Math.round(range(rng, 5, 10)) + depth * 2 };
}

// The grand find waiting at the heart of the galaxy.
export function heartDiscovery() {
  return {
    kind: 'wonder',
    title: 'THE FIRST GARDEN — a world planted on purpose, still tended by no one',
    data: 120,
  };
}

// --- the survey log -------------------------------------------------------

export function createLog() {
  return [];
}

// addLogEntry puts a find at the head of the log; the panel shows the newest.
export function addLogEntry(log, entry) {
  log.unshift(entry);
  if (log.length > 40) log.length = 40;
}

// applyDiscovery banks a find's effects on the run and returns the log entry
// text pieces the caller displays. A signal also names its target system.
export function applyDiscovery(state, planet, targetSystem) {
  const found = planet.discovery;
  const ship = state.ship;
  ship.data += found.data;
  if (found.fuel) ship.fuel = Math.min(ship.fuelMax, ship.fuel + found.fuel);
  if (found.hull) ship.hull = Math.max(0, ship.hull + found.hull);
  state.score += found.data * (planet.depth + 1);
  state.discoveries += 1;
  let note = `+${found.data} DATA`;
  if (found.fuel) note += ` · +${found.fuel} FUEL`;
  if (found.hull) note += ` · HULL ${found.hull}`;
  if (found.kind === 'signal' && targetSystem) {
    state.signalTargetId = targetSystem.id;
    note += ` · bearing locked: ${targetSystem.name}`;
  }
  return {
    kind: found.kind,
    title: `${planet.name}: ${found.title}`,
    note,
    depth: planet.depth,
  };
}
