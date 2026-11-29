// Synthesised sound effects: every sound the game makes is built here from
// oscillators and filtered noise, so the game ships no audio files and plays
// offline. The context is created on the first key or pointer gesture (the
// browser's autoplay rule), and every call before that is a silent no-op.

let context = null;
let master = null;
let muted = false;

function ensureContext() {
  if (context !== null) return context;
  try {
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0.5;
    master.connect(context.destination);
  } catch {
    context = null;
  }
  return context;
}

export function unlockAudio() {
  const ctx = ensureContext();
  if (ctx !== null && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function toggleMute() {
  muted = !muted;
  if (master !== null) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() {
  return muted;
}

/** A short burst of white noise through a band-pass filter. */
function noiseBurst(when, duration, frequency, gainValue, type = 'bandpass') {
  const ctx = ensureContext();
  if (ctx === null || master === null) return;
  const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainValue, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start(when);
  source.stop(when + duration);
}

/** A sine or square tone that slides from one frequency to another. */
function tone(when, duration, from, to, gainValue, type = 'sine') {
  const ctx = ensureContext();
  if (ctx === null || master === null) return;
  const oscillator = ctx.createOscillator();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, when);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), when + duration);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainValue, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
  oscillator.connect(gain);
  gain.connect(master);
  oscillator.start(when);
  oscillator.stop(when + duration);
}

function now() {
  const ctx = ensureContext();
  return ctx === null ? 0 : ctx.currentTime;
}

/** A punch landing: low thump plus a noise snap. */
export function playPunch(heavy = false) {
  if (muted) return;
  const t = now();
  tone(t, heavy ? 0.16 : 0.1, heavy ? 180 : 220, 55, heavy ? 0.5 : 0.35);
  noiseBurst(t, heavy ? 0.09 : 0.05, heavy ? 900 : 1400, heavy ? 0.4 : 0.25);
}

/** A blocked hit: a short metallic ping. */
export function playBlock() {
  if (muted) return;
  const t = now();
  tone(t, 0.08, 1250, 900, 0.22, 'square');
  noiseBurst(t, 0.05, 3200, 0.12, 'highpass');
}

/** A swing through the air: filtered noise sweeping down. */
export function playWhoosh() {
  if (muted) return;
  const t = now();
  noiseBurst(t, 0.14, 700, 0.16);
}

/** Ember's fireball: a crackling saw sweep downwards. */
export function playFireball() {
  if (muted) return;
  const t = now();
  tone(t, 0.3, 620, 140, 0.3, 'sawtooth');
  noiseBurst(t, 0.25, 1800, 0.18);
}

/** Heron's dash: a quick rising sweep. */
export function playDash() {
  if (muted) return;
  const t = now();
  tone(t, 0.16, 300, 980, 0.22, 'triangle');
  noiseBurst(t, 0.12, 1100, 0.14);
}

/** A jump: a soft rising blip. */
export function playJump() {
  if (muted) return;
  tone(now(), 0.1, 320, 560, 0.1, 'triangle');
}

/** A knockout: a deep boom under a noise crash. */
export function playKo() {
  if (muted) return;
  const t = now();
  tone(t, 0.55, 120, 38, 0.6);
  noiseBurst(t, 0.4, 500, 0.35, 'lowpass');
  tone(t + 0.05, 0.3, 880, 880, 0.12, 'sine');
}

/** The round bell: two clear chimes. */
export function playBell() {
  if (muted) return;
  const t = now();
  tone(t, 0.5, 880, 880, 0.2);
  tone(t, 0.5, 1318, 1318, 0.1);
  tone(t + 0.18, 0.5, 880, 880, 0.2);
}

/** A UI confirm blip. */
export function playUi() {
  if (muted) return;
  tone(now(), 0.07, 660, 880, 0.14, 'triangle');
}
