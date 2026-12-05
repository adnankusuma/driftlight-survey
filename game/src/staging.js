// staging.js — screenshot staging for the game's own hand-in pictures, and a
// demo door for players: ?shot=chart|flight|discovery|deep&seed=N starts the
// real game in a rich, deterministic state reached through the game's own
// systems (planets are surveyed by the survey function itself, the log is
// the real log). Nothing here draws or fakes a frame; it only plays the
// opening of a run very fast, then freezes it for the camera.

import { surveyPlanet } from './scanner.js';
import { systemById } from './galaxy.js';

// surveyNear teleports the Lantern beside each of the first `count` worlds
// near a point and surveys them for real, topping the tank back up after.
function surveyNear(state, cx, cy, count) {
  const ship = state.ship;
  const worlds = [];
  for (const system of state.galaxy.systems) {
    for (const planet of system.planets) {
      if (!planet.surveyed && planet.type !== 'garden') {
        worlds.push({ planet, d: Math.hypot(planet.x - cx, planet.y - cy) });
      }
    }
  }
  worlds.sort((a, b) => a.d - b.d);
  for (const { planet } of worlds.slice(0, count)) {
    ship.x = planet.x + 30;
    ship.y = planet.y + 10;
    ship.fuel = ship.fuelMax;
    surveyPlanet(state, planet);
  }
  ship.data = Math.max(ship.data, 40);
}

// frameOn points the camera at a place with a chosen zoom.
function frameOn(state, x, y, zoom) {
  state.camera.x = x;
  state.camera.y = y;
  state.camera.zoom = zoom;
  state.camera.targetZoom = zoom;
}

// applyStaging sets up one named scene.
export function applyStaging(state, shot) {
  const ship = state.ship;
  const galaxy = state.galaxy;
  state.time = 2;

  if (shot === 'chart') {
    surveyNear(state, galaxy.home.x, galaxy.home.y, 5);
    const deep = galaxy.systems.filter((s) => s.depth >= 2 && !s.isHeart)[0];
    state.signalTargetId = deep.id;
    state.banner = null;
    ship.x = 2650; ship.y = 2150;
    ship.vx = 26; ship.vy = -8;
    ship.angle = Math.atan2(ship.vy, ship.vx);
    ship.fuel = 64;
    state.score = 210;
    frameOn(state, 3250, 2300, 0.175);
  } else if (shot === 'flight') {
    // Close flight past a big banded world, engines lit, scan answering.
    // A non-home system with a gas giant, the lonelier the better.
    const hosts = galaxy.systems
      .filter((s) => !s.isDepot && s.planets.some((p) => p.type === 'gas'))
      .sort((a, b) => a.planets.length - b.planets.length);
    const host = hosts[0] ?? galaxy.systems[3];
    const planet = host.planets.find((p) => p.type === 'gas') ?? host.planets[0];
    // Two finds already in the log, banked at the nearest other system.
    const neighbour = galaxy.systems
      .filter((s) => s !== host)
      .sort((a, b) => Math.hypot(a.x - host.x, a.y - host.y) - Math.hypot(b.x - host.x, b.y - host.y))[0];
    surveyNear(state, neighbour.x, neighbour.y, 2);
    state.banner = null;
    state.signalTargetId = null;
    ship.x = planet.x - 170;
    ship.y = planet.y + 74;
    ship.vx = 40; ship.vy = -12;
    ship.angle = Math.atan2(ship.vy, ship.vx);
    ship.thrusting = true;
    ship.fuel = 71;
    ship.data = Math.max(ship.data, 24);
    state.scanTarget = planet;
    state.prompt = `E — SURVEY ${planet.name.toUpperCase()} · −2 FUEL`;
    frameOn(state, planet.x - 40, planet.y + 6, 1.45);
  } else if (shot === 'discovery') {
    // The moment a real find answers: banner up, log written, pulse open.
    // The hero world is the first exciting discovery in the mid sectors.
    let hero = null;
    for (const system of galaxy.systems) {
      for (const planet of system.planets) {
        if (planet.depth >= 1 && planet.depth <= 2 && ['ruins', 'life', 'wonder', 'signal'].includes(planet.discovery.kind)) {
          hero = planet;
          break;
        }
      }
      if (hero) break;
    }
    hero = hero ?? galaxy.systems[5].planets[0];
    surveyNear(state, galaxy.home.x, galaxy.home.y, 2);
    ship.x = hero.x + 92;
    ship.y = hero.y + 36;
    ship.fuel = 58;
    surveyPlanet(state, hero);
    if (state.banner) state.banner.until = state.time + 500;
    if (state.scanPulse) state.scanPulse.started = state.time - 0.85;
    state.scanTarget = hero;
    frameOn(state, hero.x + 26, hero.y, 1.15);
  } else if (shot === 'deep') {
    // Late run in the Ember Deep: low fuel, a scarred hull, the heart ahead.
    const heart = galaxy.systems.find((s) => s.isHeart);
    surveyNear(state, heart.x, heart.y, 6);
    state.banner = null;
    ship.x = heart.x - 620;
    ship.y = heart.y + 260;
    ship.vx = 34; ship.vy = -14;
    ship.angle = Math.atan2(ship.vy, ship.vx);
    ship.fuel = 23;
    ship.hull = 68;
    ship.data = 96;
    state.score = 640;
    state.signalTargetId = heart.id;
    state.deepestDepth = 3;
    state.scanTarget = heart.planets[0];
    frameOn(state, heart.x - 330, heart.y + 120, 0.5);
  }

  state.frozen = true;
  state.mode = 'play';
  return systemById(state.galaxy, state.signalTargetId);
}
