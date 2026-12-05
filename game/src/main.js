// main.js — Driftlight Survey's flight loop: it owns the run's state, flies
// the ship, answers the one-key actions (survey, trade, chart, restart),
// watches for the stranded and the lost, and hands each frame to render.js.

import { generateGalaxy, depthOf } from './galaxy.js';
import { createShip, updateShip, tradeDataForFuel, speedOf, TRADE_DATA, TRADE_FUEL } from './ship.js';
import { createInput } from './input.js';
import { updatePlanets, nearestSurveyable, nearestDepot, surveyPlanet } from './scanner.js';
import { createLog } from './discoveries.js';
import { drawScene } from './render.js';
import { applyStaging } from './staging.js';
import { mulberry32, range, pick } from './rng.js';
import * as audio from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = createInput(canvas);

const params = new URLSearchParams(window.location.search);
const baseSeed = Number(params.get('seed') ?? 7) || 7;

// makeNebulae scatters the colour fields render.js washes the chart with.
function makeNebulae(seed) {
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const colours = [
    'rgba(46, 90, 160, 0.10)', 'rgba(90, 60, 160, 0.09)', 'rgba(30, 110, 120, 0.08)',
    'rgba(160, 90, 40, 0.07)', 'rgba(150, 40, 60, 0.08)',
  ];
  const blobs = [];
  for (let i = 0; i < 16; i++) {
    blobs.push({ x: range(rng, 0, 6600), y: range(rng, 0, 4600), r: range(rng, 500, 1250), colour: pick(rng, colours) });
  }
  return blobs;
}

// newRun builds a fresh run: a new chart, a full-ish tank, an empty log.
function newRun(seed) {
  const galaxy = generateGalaxy(seed);
  const state = {
    mode: 'title',
    time: 0,
    seed,
    galaxy,
    ship: createShip(galaxy.home),
    camera: { x: galaxy.home.x + 200, y: galaxy.home.y, zoom: 0.9, targetZoom: 0.9 },
    view: { w: window.innerWidth, h: window.innerHeight },
    log: createLog(),
    score: 0,
    discoveries: 0,
    deepestDepth: 0,
    particles: [],
    banner: null,
    scanPulse: null,
    scanTarget: null,
    signalTargetId: null,
    prompt: '',
    strandedFor: 0,
    overReason: null,
    frozen: false,
    reefHit: false,
    nebulae: makeNebulae(seed),
  };
  state.screenToWorld = (sx, sy) => ({
    x: (sx - state.view.w / 2) / state.camera.zoom + state.camera.x,
    y: (sy - state.view.h / 2) / state.camera.zoom + state.camera.y,
  });
  return state;
}

let state = newRun(baseSeed);
if (params.get('shot')) applyStaging(state, params.get('shot'));
else if (params.get('demo')) applyStaging(state, params.get('demo'));

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  state.view.w = window.innerWidth;
  state.view.h = window.innerHeight;
  canvas.dataset.dpr = String(dpr);
}
window.addEventListener('resize', resize);
resize();

// announce keeps the hidden status line honest for screen readers.
function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

// startRun leaves the title screen and opens the audio on the gesture.
function startRun() {
  audio.initAudio();
  state.mode = 'play';
  announce('Launched. Fly with WASD or the mouse; survey worlds with E.');
}

// stepPlay advances one frame of flight.
function stepPlay(dt) {
  state.time += dt;
  updatePlanets(state.galaxy, dt);
  updateShip(state, input, dt);
  const ship = state.ship;

  // The camera rides the ship; the zoom eases toward its target.
  const cam = state.camera;
  cam.x += (ship.x - cam.x) * Math.min(1, dt * 3.2);
  cam.y += (ship.y - cam.y) * Math.min(1, dt * 3.2);
  cam.zoom += (cam.targetZoom - cam.zoom) * Math.min(1, dt * 5);
  if (input.wheelDelta !== 0) {
    cam.targetZoom = Math.max(0.15, Math.min(1.5, cam.targetZoom * (input.wheelDelta > 0 ? 0.87 : 1.15)));
  }
  if (input.wasPressed('KeyM')) {
    cam.targetZoom = cam.targetZoom > 0.4 ? 0.17 : 0.95;
    audio.scanPing();
  }

  // Exhaust puffs drift and die.
  for (const puff of state.particles) {
    puff.life -= dt;
    puff.x += puff.vx * dt;
    puff.y += puff.vy * dt;
  }
  state.particles = state.particles.filter((puff) => puff.life > 0);

  if (state.reefHit) {
    state.reefHit = false;
    audio.alarmCue();
    announce('Void reef strike. Hull damaged.');
  }

  // The one action this moment offers.
  const surveyable = nearestSurveyable(state);
  const depot = nearestDepot(state);
  state.prompt = '';
  if (surveyable) {
    state.prompt = `E — SURVEY ${surveyable.name.toUpperCase()} · −2 FUEL`;
    if (input.wasPressed('KeyE')) {
      const entry = surveyPlanet(state, surveyable);
      if (entry) {
        audio.discoveryChime(entry.kind === 'signal' || entry.kind === 'wonder');
        announce(`Discovery: ${entry.title}. ${entry.note}.`);
      }
    }
  } else if (depot) {
    state.prompt = ship.data >= TRADE_DATA
      ? `F — TRADE ${TRADE_DATA} DATA → +${TRADE_FUEL} FUEL · ${depot.depotName}`
      : `${depot.depotName} — TRADES NEED ${TRADE_DATA} DATA`;
    if (input.wasPressed('KeyF') && tradeDataForFuel(state)) {
      audio.tradeBlip();
      announce(`Traded ${TRADE_DATA} data for ${TRADE_FUEL} fuel.`);
    }
  }

  // The passive scan answers about the nearest world, reached or not.
  state.scanTarget = null;
  let best = 460;
  for (const system of state.galaxy.systems) {
    for (const planet of system.planets) {
      const d = Math.hypot(ship.x - planet.x, ship.y - planet.y);
      if (d < best) { best = d; state.scanTarget = planet; }
    }
  }

  state.deepestDepth = Math.max(state.deepestDepth, depthOf(ship.x, ship.y, state.galaxy.home));
  audio.setThrustSound(ship.thrusting);

  // The two ways a run ends.
  if (ship.hull <= 0) endRun('hull');
  else if (ship.fuel <= 0 && speedOf(ship) < 8 && !depot) {
    state.strandedFor += dt;
    if (state.strandedFor > 2.5) endRun('stranded');
  } else {
    state.strandedFor = 0;
  }
}

// endRun closes the run and shows the tally.
function endRun(reason) {
  state.mode = 'over';
  state.overReason = reason;
  audio.setThrustSound(false);
  audio.alarmCue();
  announce(reason === 'hull' ? 'The Lantern was lost to the reefs.' : 'Stranded: out of fuel and out of drift.');
}

// frame is the loop: step the run, draw it, clear the one-shot inputs.
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (!state.frozen) {
    if (state.mode === 'play') stepPlay(dt);
    else if (state.mode === 'title') {
      state.time += dt;
      updatePlanets(state.galaxy, dt);
      if (input.wasPressed('Enter') || input.pointerDown) startRun();
    } else if (state.mode === 'over') {
      state.time += dt;
      if (input.wasPressed('KeyR') || input.wasPressed('Enter')) {
        const seed = state.seed + 7;
        const fresh = newRun(seed);
        fresh.mode = 'play';
        state = fresh;
        resize();
        announce('A new Lantern launches.');
      }
    }
    if (input.wasPressed('KeyN')) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
  }

  const dpr = Number(canvas.dataset.dpr || 1);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawScene(ctx, state);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
