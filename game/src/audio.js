// audio.js — every sound is synthesised with WebAudio at play time: the
// engine's filtered-noise burn, the scan's rising ping, the little arpeggio
// a discovery lands with, and a low ambient drone under it all. No files.

let ctx = null;
let thrustNodes = null;
let muted = false;

// initAudio opens the audio context on the first player gesture.
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return;
  ctx = new Ctor();
  startAmbient();
}

export function toggleMute() {
  muted = !muted;
  if (ctx) ctx.resume();
  return muted;
}

function gainAt(value) {
  const g = ctx.createGain();
  g.gain.value = muted ? 0 : value;
  g.connect(ctx.destination);
  return g;
}

// startAmbient lays two detuned triangles far under the mix.
function startAmbient() {
  const g = gainAt(0.016);
  for (const freq of [55, 55.7, 110.3]) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    osc.connect(g);
    osc.start();
  }
}

// setThrustSound starts or stops the engine burn loop.
export function setThrustSound(on) {
  if (!ctx) return;
  if (on && !thrustNodes) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const g = gainAt(0.05);
    source.connect(filter).connect(g);
    source.start();
    thrustNodes = { source, g };
  } else if (!on && thrustNodes) {
    try { thrustNodes.source.stop(); } catch { /* already stopped */ }
    thrustNodes = null;
  }
}

// blip plays one short tone with a soft envelope.
function blip(freqFrom, freqTo, seconds, type = 'sine', volume = 0.08) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const g = gainAt(0);
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), ctx.currentTime + seconds);
  g.gain.setValueAtTime(volume, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
  osc.connect(g);
  osc.start();
  osc.stop(ctx.currentTime + seconds);
}

// scanPing is the passive scanner answering.
export function scanPing() {
  blip(620, 1240, 0.18, 'sine', 0.05);
}

// tradeBlip is the depot exchange confirming.
export function tradeBlip() {
  blip(440, 440, 0.09, 'square', 0.04);
  setTimeout(() => blip(660, 660, 0.12, 'square', 0.04), 90);
}

// discoveryChime lands a find: bigger finds climb more notes.
export function discoveryChime(big) {
  const notes = big ? [523, 659, 784, 1046] : [523, 659, 784];
  notes.forEach((freq, i) => setTimeout(() => blip(freq, freq, 0.22, 'triangle', 0.07), i * 95));
}

// alarmCue warns of hull damage and of the stranded end.
export function alarmCue() {
  blip(220, 110, 0.3, 'sawtooth', 0.06);
}
