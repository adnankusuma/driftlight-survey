// ship.js — the SSV Lantern: Newtonian flight where thrust costs fuel and
// drift is free, so every route is a decision. Also the depot trade that
// turns banked survey data back into fuel.

export const THRUST_ACCEL = 150;      // units per second squared
export const THRUST_BURN = 2.6;       // fuel per second under thrust
export const SURVEY_COST = 2;         // fuel to hold station and survey
export const TRADE_DATA = 10;         // data handed over per trade
export const TRADE_FUEL = 26;         // fuel received per trade

// createShip places the Lantern just off Port Meridian, tanks nearly full.
export function createShip(home) {
  return {
    x: home.x + 150, y: home.y + 90,
    vx: 0, vy: 0,
    angle: -0.6,
    thrusting: false,
    fuel: 92, fuelMax: 100,
    hull: 100,
    data: 0,
    reefCooldown: 0,
  };
}

// updateShip flies the ship for one step. Thrust follows the held keys or the
// pointer; with no thrust the ship simply drifts, burning nothing.
export function updateShip(state, input, dt) {
  const ship = state.ship;
  ship.thrusting = false;
  let ax = 0, ay = 0;

  let dx = 0, dy = 0;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) dy -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) dy += 1;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) dx -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) dx += 1;
  if (dx === 0 && dy === 0 && input.pointerDown) {
    const world = state.screenToWorld(input.pointerX, input.pointerY);
    dx = world.x - ship.x;
    dy = world.y - ship.y;
    if (Math.hypot(dx, dy) < 24) { dx = 0; dy = 0; }
  }

  if ((dx !== 0 || dy !== 0) && ship.fuel > 0) {
    const len = Math.hypot(dx, dy);
    ax = (dx / len) * THRUST_ACCEL;
    ay = (dy / len) * THRUST_ACCEL;
    ship.angle = Math.atan2(dy, dx);
    ship.thrusting = true;
    ship.fuel = Math.max(0, ship.fuel - THRUST_BURN * dt);
    spawnExhaust(state);
  }

  ship.vx += ax * dt;
  ship.vy += ay * dt;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(30, Math.min(state.galaxy.width - 30, ship.x));
  ship.y = Math.max(30, Math.min(state.galaxy.height - 30, ship.y));
  if (ship.reefCooldown > 0) ship.reefCooldown -= dt;

  // Drifting into a void reef rock costs hull and kills the drift line.
  if (ship.reefCooldown <= 0) {
    for (const system of state.galaxy.systems) {
      for (const rock of system.reefs) {
        if (Math.hypot(ship.x - rock.x, ship.y - rock.y) < rock.r + 10) {
          ship.hull = Math.max(0, ship.hull - 9);
          ship.vx *= -0.35; ship.vy *= -0.35;
          ship.reefCooldown = 1.2;
          state.reefHit = true;
        }
      }
    }
  }
}

// spawnExhaust leaves a fading puff behind the ship while it burns.
function spawnExhaust(state) {
  const ship = state.ship;
  if (state.particles.length > 240) return;
  state.particles.push({
    x: ship.x - Math.cos(ship.angle) * 16,
    y: ship.y - Math.sin(ship.angle) * 16,
    vx: ship.vx - Math.cos(ship.angle) * 42,
    vy: ship.vy - Math.sin(ship.angle) * 42,
    life: 0.55, maxLife: 0.55,
  });
}

// tradeDataForFuel is the depot exchange: banked data becomes fuel.
export function tradeDataForFuel(state) {
  const ship = state.ship;
  if (ship.data < TRADE_DATA || ship.fuel >= ship.fuelMax) return false;
  ship.data -= TRADE_DATA;
  ship.fuel = Math.min(ship.fuelMax, ship.fuel + TRADE_FUEL);
  return true;
}

// speedOf reads the drift speed for the HUD and the stranded check.
export function speedOf(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
