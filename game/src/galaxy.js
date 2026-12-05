// galaxy.js — builds the chart the player explores: a seeded scatter of star
// systems in four deepening sectors, each with orbiting planets that already
// hold their discoveries, plus depots where data trades back into fuel and
// the void reefs that make the deep sectors dangerous.

import { mulberry32, range, intRange, pick, chance } from './rng.js';
import { rollDiscovery, heartDiscovery } from './discoveries.js';

export const WORLD_WIDTH = 6600;
export const WORLD_HEIGHT = 4600;

export const SECTORS = [
  { name: 'THE NEAR DRIFT', tint: '#16283f' },
  { name: 'THE AMBER VERGE', tint: '#2e2413' },
  { name: 'THE HOLLOW REACH', tint: '#241a33' },
  { name: 'THE EMBER DEEP', tint: '#33161a' },
];

const STAR_A = ['Kes', 'Vael', 'Ond', 'Mir', 'Tal', 'Ru', 'Seph', 'An', 'Cor', 'Il', 'Nav', 'Ost'];
const STAR_B = ['ra', 'ith', 'ara', 'une', 'os', 'emi', 'ath', 'or', 'ia', 'ek'];
const STAR_COLOURS = ['#ffd9a0', '#fff3d6', '#a8c8ff', '#ffb08a', '#e8f4ff', '#ffc4c4'];
export const PLANET_TYPES = ['ocean', 'jungle', 'desert', 'ice', 'barren', 'lava', 'gas'];
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

function starName(rng) {
  return pick(rng, STAR_A) + pick(rng, STAR_B);
}

// depthOf grades a position: how far from home, in whole sectors.
export function depthOf(x, y, home) {
  const d = Math.hypot(x - home.x, y - home.y);
  return Math.min(3, Math.floor(d / 1500));
}

// generateGalaxy lays out the whole chart from one seed.
export function generateGalaxy(seed) {
  const rng = mulberry32(seed);
  const home = { x: 620, y: 2300 };
  const systems = [];
  let id = 0;

  const makeSystem = (x, y, forced = {}) => {
    const depth = forced.depth ?? depthOf(x, y, home);
    const system = {
      id: id++,
      name: forced.name ?? starName(rng),
      x, y, depth,
      starColour: pick(rng, STAR_COLOURS),
      starRadius: range(rng, 16, 26),
      isDepot: false,
      isHeart: false,
      planets: [],
      reefs: [],
    };
    const planetCount = forced.planets ?? intRange(rng, 1, 3);
    for (let i = 0; i < planetCount; i++) {
      const type = pick(rng, PLANET_TYPES);
      const planet = {
        id: `${system.id}-${i}`,
        systemId: system.id,
        name: `${system.name} ${ROMAN[i]}`,
        type,
        orbit: 70 + i * 52 + range(rng, 0, 22),
        angle: range(rng, 0, Math.PI * 2),
        speed: range(rng, 0.008, 0.03) * (chance(rng, 0.3) ? -1 : 1),
        radius: type === 'gas' ? range(rng, 20, 27) : range(rng, 11, 19),
        hue: range(rng, 0, Math.PI * 2),
        depth,
        surveyed: false,
        discovery: rollDiscovery(rng, type, depth),
        x: x, y: y,
      };
      system.planets.push(planet);
    }
    // Deep systems grow void reefs: rock clusters that punish careless lines.
    if (depth >= 2) {
      const rocks = intRange(rng, 4, 8);
      for (let i = 0; i < rocks; i++) {
        const a = range(rng, 0, Math.PI * 2);
        const d = range(rng, 210, 330);
        system.reefs.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, r: range(rng, 10, 22), spin: range(rng, 0, 6) });
      }
    }
    systems.push(system);
    return system;
  };

  // Home: Port Meridian, the depot every run starts beside.
  const homeSystem = makeSystem(home.x, home.y, { name: 'Meridian', depth: 0, planets: 2 });
  homeSystem.isDepot = true;
  homeSystem.depotName = 'PORT MERIDIAN';

  // The scatter: keep systems far enough apart to read as separate places.
  let guard = 0;
  while (systems.length < 34 && guard++ < 900) {
    const x = range(rng, 260, WORLD_WIDTH - 260);
    const y = range(rng, 260, WORLD_HEIGHT - 260);
    if (systems.every((s) => Math.hypot(s.x - x, s.y - y) > 430)) makeSystem(x, y);
  }

  // Two more depots, one mid-chart and one deep, so a route can be planned.
  const byDepth = [...systems].sort((a, b) => a.depth - b.depth);
  const midDepot = byDepth[Math.floor(byDepth.length * 0.55)];
  midDepot.isDepot = true;
  midDepot.depotName = 'KESTREL EXCHANGE';
  const farDepot = byDepth[byDepth.length - 3];
  farDepot.isDepot = true;
  farDepot.depotName = 'LASTLIGHT DEPOT';

  // The heart: the farthest system holds the First Garden.
  const heart = [...systems].sort((a, b) =>
    Math.hypot(b.x - home.x, b.y - home.y) - Math.hypot(a.x - home.x, a.y - home.y))[0];
  heart.isHeart = true;
  heart.name = 'Heart of the Drift';
  const garden = heart.planets[0];
  garden.type = 'garden';
  garden.name = 'Heart of the Drift I';
  garden.discovery = heartDiscovery();
  garden.radius = 24;

  // A field of background stars for the parallax backdrop, in world space.
  const starfield = [];
  for (let i = 0; i < 700; i++) {
    starfield.push({ x: rng() * WORLD_WIDTH, y: rng() * WORLD_HEIGHT, r: range(rng, 0.6, 1.9), layer: intRange(rng, 0, 2) });
  }

  return { systems, home, starfield, width: WORLD_WIDTH, height: WORLD_HEIGHT };
}

// systemById finds one system in the chart.
export function systemById(galaxy, id) {
  return galaxy.systems.find((s) => s.id === id) ?? null;
}

// signalTargetFor finds the closest system at least one sector deeper than
// the given depth that still hides an unsurveyed planet: where a signal points.
export function signalTargetFor(galaxy, fromDepth) {
  const want = Math.min(3, fromDepth + 1);
  const candidates = galaxy.systems.filter(
    (s) => s.depth >= want && s.planets.some((p) => !p.surveyed),
  );
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.depth - b.depth);
  return candidates[0];
}
