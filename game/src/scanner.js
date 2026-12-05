// scanner.js — the survey instruments: a passive scan that answers what a
// world is before you spend fuel reaching it, and the close survey that
// lands the discovery in the log.

import { SURVEY_COST } from './ship.js';
import { applyDiscovery, addLogEntry } from './discoveries.js';
import { signalTargetFor } from './galaxy.js';

export const SURVEY_RANGE = 120;

// updatePlanets walks every planet along its orbit for one frame.
export function updatePlanets(galaxy, dt) {
  for (const system of galaxy.systems) {
    for (const planet of system.planets) {
      planet.angle += planet.speed * dt;
      planet.x = system.x + Math.cos(planet.angle) * planet.orbit;
      planet.y = system.y + Math.sin(planet.angle) * planet.orbit;
    }
  }
}

// nearestSurveyable finds the unsurveyed planet close enough to survey.
export function nearestSurveyable(state) {
  const ship = state.ship;
  let best = null;
  let bestDist = SURVEY_RANGE;
  for (const system of state.galaxy.systems) {
    for (const planet of system.planets) {
      if (planet.surveyed) continue;
      const d = Math.hypot(ship.x - planet.x, ship.y - planet.y);
      if (d < bestDist) { best = planet; bestDist = d; }
    }
  }
  return best;
}

// nearestDepot finds a depot close enough to trade at, if any.
export function nearestDepot(state) {
  const ship = state.ship;
  for (const system of state.galaxy.systems) {
    if (system.isDepot && Math.hypot(ship.x - system.x, ship.y - system.y) < 190) return system;
  }
  return null;
}

// scanReading is the passive scan's answer about one planet: its kind and
// whether the instruments smell something worth the fuel.
export function scanReading(planet) {
  const kindWord = {
    ocean: 'ocean world', jungle: 'jungle world', desert: 'desert world',
    ice: 'ice world', barren: 'barren rock', lava: 'volcanic world',
    gas: 'gas giant', garden: 'garden world',
  }[planet.type];
  if (planet.surveyed) return `${planet.name} — ${kindWord} · surveyed`;
  const hint = planet.discovery.kind === 'quiet'
    ? 'no strong return'
    : 'a strong return on the scope';
  return `${planet.name} — ${kindWord} · ${hint}`;
}

// surveyPlanet spends the fuel, marks the world surveyed and lands whatever
// it holds in the log, the banner and the ship's banks.
export function surveyPlanet(state, planet) {
  if (planet.surveyed || state.ship.fuel < SURVEY_COST) return null;
  state.ship.fuel -= SURVEY_COST;
  planet.surveyed = true;
  const target = planet.discovery.kind === 'signal'
    ? signalTargetFor(state.galaxy, planet.depth)
    : null;
  const entry = applyDiscovery(state, planet, target);
  addLogEntry(state.log, entry);
  state.banner = {
    kind: entry.kind,
    title: entry.title,
    note: entry.note,
    until: state.time + 5.5,
  };
  state.scanPulse = { x: planet.x, y: planet.y, started: state.time };
  return entry;
}
