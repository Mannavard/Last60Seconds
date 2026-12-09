import { audioContext, isMuted, onMuteChange } from './sfx';

/**
 * Generative music, synthesised live (no files). Three themes:
 *  - menu:   rain far away, a low drone, slow minor electric-piano chords, a lonely bass;
 *  - office: smooth jazzy lo-fi — warm electric-piano 9ths, a soft bass, a muffled lazy beat, vinyl crackle;
 *  - night:  no melody at all — a dark cluster drone, slow dissonant swells, distant metal.
 *            `hide` adds a pulse that speeds up as he reaches the door;
 *  - purge (the hunt, and the prologue): horror — tremolo string clusters that swell and fall,
 *            deep booms, now and then a string screech, a low drone under it all.
 * `memoryMotif()` plays the same warped five-note phrase every time a memory comes back.
 */
export type Mood = 'menu' | 'office' | 'recon' | 'hide' | 'purge' | 'prologue' | 'off';

interface MoodParams {
  drone: number;
  rain: number;
  /** Which generator plays on top of the drone. */
  layer: 'chords' | 'lofi' | 'suspense' | 'horror' | 'none';
  vol: number;
  pulse: boolean;
  /** Horror only: the bell pulse and the string screech (the prologue — too much for every hunt). */
  bells?: boolean;
}

const MOODS: Record<Mood, MoodParams> = {
  menu: { drone: 0.045, rain: 0.006, layer: 'chords', vol: 0.05, pulse: false },
  office: { drone: 0, rain: 0, layer: 'lofi', vol: 0.05, pulse: false },
  recon: { drone: 0.06, rain: 0, layer: 'suspense', vol: 0.022, pulse: false },
  hide: { drone: 0.075, rain: 0, layer: 'suspense', vol: 0.026, pulse: true },
  // Every hunt: only the low horror — clusters and booms, in the background.
  purge: { drone: 0.06, rain: 0, layer: 'horror', vol: 0.032, pulse: false },
  // The prologue: all of it, bells on top.
  prologue: { drone: 0.07, rain: 0, layer: 'horror', vol: 0.05, pulse: false, bells: true },
  off: { drone: 0, rain: 0, layer: 'none', vol: 0, pulse: false },
};

/** Menu: A minor — Am9, Fmaj7, Dm9, E7(b9). */
const CHORDS: readonly number[][] = [
  [45, 57, 60, 64, 71],
  [41, 57, 60, 64, 69],
  [38, 57, 60, 65, 69],
  [40, 56, 59, 62, 65],
];
/**
 * Office lo-fi: four bars of swung 8ths at 74 BPM, looped. One chord per bar,
 * a soft electric piano re-struck on the "and" of 3, the bass on 1 and 3.
 */
const EIGHTH = 60 / 74 / 2;
const LOFI: readonly { chord: number[]; bass: [number, number] }[] = [
  { chord: [53, 57, 60, 64], bass: [38, 45] }, // Dm9
  { chord: [53, 57, 59, 64], bass: [43, 50] }, // G13
  { chord: [52, 55, 59, 62], bass: [36, 43] }, // Cmaj9
  { chord: [55, 61, 65, 67], bass: [45, 40] }, // A7(b13)
];
/** One char per 8th in a bar: k = kick, s = brush snare, h = hat, . = rest (hats ride on every 8th anyway). */
const LOFI_BEAT = 'k.s.k.s.';
const LOFI_BEAT_TURN = 'k.s..ks.';
const MOTIF = [76, 72, 71, 68, 69];

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

let started = false;
let mood: Mood = 'menu';
let enabled = readEnabled();
let master: GainNode | null = null;
let droneGain: GainNode | null = null;
let rainGain: GainNode | null = null;
let vinylGain: GainNode | null = null;
let bus: AudioNode | null = null;
let timer: number | undefined;
let nextAt = 0;
let step = 0;
let nextPulseAt = 0;
let nextScrapeAt = 0;
/** Horror: the bells; `hush` — after the last boom, nothing. */
let nextBellAt = 0;
let hush = false;
/** 0..1: how close he is to the door (hide phase) — speeds the pulse up. */
let urgency = 0;

const KEY = 'last60.music';
function readEnabled(): boolean {
  try {
    return window.localStorage.getItem(KEY) !== '0';
  } catch {
    return true;
  }
}

export function musicEnabled(): boolean {
  return enabled;
}

export function setMusicEnabled(on: boolean): void {
  enabled = on;
  try {
    window.localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    /* ignore */
  }
  applyLevels();
}

/** Start on the first user gesture (browsers keep audio locked until then). */
export function startMusic(): void {
  if (started) return;
  const a = audioContext();
  if (!a) return;
  started = true;

  master = a.createGain();
  master.gain.value = 0;
  master.connect(a.destination);

  // A warm room: a soft lowpass and a dark feedback echo.
  const tone = a.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 2400;
  const delay = a.createDelay(1);
  delay.delayTime.value = 0.38;
  const fb = a.createGain();
  fb.gain.value = 0.32;
  const damp = a.createBiquadFilter();
  damp.type = 'lowpass';
  damp.frequency.value = 1100;
  tone.connect(master);
  tone.connect(delay);
  delay.connect(damp).connect(fb).connect(delay);
  damp.connect(master);
  bus = tone;

  // Drone: low voices a hair apart, beating slowly; a semitone cluster under it for the night.
  droneGain = a.createGain();
  droneGain.gain.value = 0;
  droneGain.connect(tone);
  for (const [f, type, v] of [[hz(33), 'sine', 0.8], [hz(33) * 1.006, 'triangle', 0.45], [hz(34), 'sine', 0.35], [hz(40), 'sine', 0.5]] as const) {
    const o = a.createOscillator();
    o.type = type;
    o.frequency.value = f;
    const g = a.createGain();
    g.gain.value = v;
    o.connect(g).connect(droneGain);
    o.start();
  }

  // Rain: far away, behind glass — soft, dark, and quiet.
  const buf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const rain = a.createBufferSource();
  rain.buffer = buf;
  rain.loop = true;
  const rainLow = a.createBiquadFilter();
  rainLow.type = 'lowpass';
  rainLow.frequency.value = 1600;
  const rainHigh = a.createBiquadFilter();
  rainHigh.type = 'highpass';
  rainHigh.frequency.value = 300;
  rainGain = a.createGain();
  rainGain.gain.value = 0;
  rain.connect(rainHigh).connect(rainLow).connect(rainGain).connect(master);
  rain.start();

  // Vinyl crackle for the lo-fi: sparse clicks and a faint hiss, on a loop.
  const vbuf = a.createBuffer(1, a.sampleRate * 3, a.sampleRate);
  const vd = vbuf.getChannelData(0);
  for (let i = 0; i < vd.length; i++) vd[i] = (Math.random() * 2 - 1) * 0.05 + (Math.random() < 0.0004 ? (Math.random() * 2 - 1) : 0);
  const vinyl = a.createBufferSource();
  vinyl.buffer = vbuf;
  vinyl.loop = true;
  const vf = a.createBiquadFilter();
  vf.type = 'bandpass';
  vf.frequency.value = 2500;
  vf.Q.value = 0.5;
  vinylGain = a.createGain();
  vinylGain.gain.value = 0;
  vinyl.connect(vf).connect(vinylGain).connect(master);
  vinyl.start();

  onMuteChange(() => applyLevels());
  nextAt = a.currentTime + 0.8;
  nextPulseAt = a.currentTime + 0.5;
  nextScrapeAt = a.currentTime + 8;
  timer = window.setInterval(schedule, 150);
  applyLevels();
}

function applyLevels(): void {
  const a = audioContext();
  if (!a || !master || !droneGain || !rainGain) return;
  const p = MOODS[mood];
  const on = enabled && !isMuted();
  const t = a.currentTime;
  master.gain.setTargetAtTime(on ? 1 : 0, t, 0.4);
  droneGain.gain.setTargetAtTime(p.drone, t, mood === 'purge' || mood === 'prologue' ? 0.8 : 1.5);
  rainGain.gain.setTargetAtTime(p.rain, t, 1.5);
  vinylGain?.gain.setTargetAtTime(p.layer === 'lofi' ? 0.05 : 0, t, 1);
}

export function setMood(next: Mood): void {
  if (next === mood) return;
  mood = next;
  urgency = 0;
  hush = false;
  step = 0;
  const a = audioContext();
  cutStrings(a?.currentTime ?? 0, 0.3);
  if (a && started) nextAt = a.currentTime + 0.4;
  applyLevels();
}

/** Hide phase: 0 at the start, 1 when he opens the door. */
export function setUrgency(value: number): void {
  urgency = Math.max(0, Math.min(1, value));
}

/* ---------- Instruments ---------- */

/** Soft electric piano / vibraphone. */
function note(midi: number, at: number, dur: number, vol: number, trem = 4.5): void {
  const a = audioContext();
  if (!a || !bus) return;
  const o = a.createOscillator();
  o.type = 'sine';
  o.frequency.value = hz(midi);
  const o2 = a.createOscillator();
  o2.type = 'triangle';
  o2.frequency.value = hz(midi) * 2.001;
  const lfo = a.createOscillator();
  lfo.frequency.value = trem;
  const depth = a.createGain();
  depth.gain.value = vol * 0.25;
  const g = a.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  lfo.connect(depth).connect(g.gain);
  const g2 = a.createGain();
  g2.gain.value = 0.15;
  o.connect(g).connect(bus);
  o2.connect(g2).connect(g);
  for (const x of [o, o2, lfo]) {
    x.start(at);
    x.stop(at + dur + 0.1);
  }
}

/** Upright-bass pluck: round, short, a little thump. */
function bass(midi: number, at: number, vol: number, dur = 0.6): void {
  const a = audioContext();
  if (!a || !bus) return;
  const o = a.createOscillator();
  o.type = 'triangle';
  o.frequency.setValueAtTime(hz(midi) * 1.02, at);
  o.frequency.exponentialRampToValueAtTime(hz(midi), at + 0.05);
  const f = a.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 500;
  const g = a.createGain();
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(f).connect(g).connect(bus);
  o.start(at);
  o.stop(at + dur + 0.05);
}

/** A noise burst through a filter: brushes, scrapes. */
function noiseHit(at: number, dur: number, vol: number, from: number, to: number, q = 1): void {
  const a = audioContext();
  if (!a || !bus) return;
  const len = Math.ceil(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = q;
  f.frequency.setValueAtTime(from, at);
  f.frequency.exponentialRampToValueAtTime(to, at + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + dur * 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f).connect(g).connect(bus);
  src.start(at);
}

/** Muffled kick: a low thump, no click. */
function softKick(at: number, vol: number): void {
  const a = audioContext();
  if (!a || !bus) return;
  const o = a.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(85, at);
  o.frequency.exponentialRampToValueAtTime(45, at + 0.1);
  const g = a.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.32);
  o.connect(g).connect(bus);
  o.start(at);
  o.stop(at + 0.35);
}

/** Brush snare: a soft, dark swish. */
function brush(at: number, vol: number): void {
  noiseHit(at, 0.22, vol, 1800, 900, 0.8);
}

/** Dark hi-hat: quiet, filtered low, no sizzle. */
function darkHat(at: number, vol: number): void {
  noiseHit(at, 0.05, vol, 4200, 3600, 1.5);
}

/** A slow swell of two tones a semitone apart, high and thin — the sound of dread. */
function swell(midi: number, at: number, vol: number): void {
  const a = audioContext();
  if (!a || !bus) return;
  const g = a.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + 3.5);
  g.gain.linearRampToValueAtTime(0, at + 8);
  g.connect(bus);
  for (const m of [midi, midi + 1]) {
    const o = a.createOscillator();
    o.type = 'sine';
    o.frequency.value = hz(m);
    const vib = a.createOscillator();
    vib.frequency.value = 0.3 + Math.random() * 0.3;
    const vd = a.createGain();
    vd.gain.value = 6;
    vib.connect(vd).connect(o.detune);
    o.connect(g);
    for (const x of [o, vib]) {
      x.start(at);
      x.stop(at + 8.2);
    }
  }
}

/** Strings bowed fast (tremolo): a dissonant cluster of detuned saws that swells, shudders and falls away. */
function tremolo(midis: readonly number[], at: number, dur: number, vol: number): void {
  const a = audioContext();
  if (!a || !bus) return;
  const f = a.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(700, at);
  f.frequency.linearRampToValueAtTime(1900, at + dur * 0.6);
  f.frequency.linearRampToValueAtTime(800, at + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + dur * 0.55);
  g.gain.linearRampToValueAtTime(0, at + dur);
  // The bow: the loudness shudders ten times a second.
  const trem = a.createGain();
  trem.gain.value = 0.6;
  const lfo = a.createOscillator();
  lfo.frequency.value = 9 + Math.random() * 3;
  const depth = a.createGain();
  depth.gain.value = 0.4;
  lfo.connect(depth).connect(trem.gain);
  trem.connect(f).connect(g).connect(bus);
  lfo.start(at);
  lfo.stop(at + dur + 0.1);
  for (const m of midis) {
    for (const det of [-9, 7]) {
      const o = a.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = hz(m);
      o.detune.value = det;
      const og = a.createGain();
      og.gain.value = 0.22 / midis.length;
      o.connect(og).connect(trem);
      o.start(at);
      o.stop(at + dur + 0.1);
    }
  }
}

/** A deep boom, like something heavy dropped somewhere below: the pitch sinks under it. */
function boom(at: number, vol: number): void {
  const a = audioContext();
  if (!a || !bus) return;
  const o = a.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(72, at);
  o.frequency.exponentialRampToValueAtTime(26, at + 1.4);
  const g = a.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 2.2);
  o.connect(g).connect(bus);
  o.start(at);
  o.stop(at + 2.3);
  noiseHit(at, 0.6, vol * 0.35, 260, 90, 0.7);
}

/** A string screech: two high notes a semitone apart, sliding down, scraped. */
function screech(at: number, vol: number): void {
  const a = audioContext();
  if (!a || !bus) return;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 2400;
  f.Q.value = 2.5;
  const g = a.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.08);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 1.3);
  g.connect(bus);
  f.connect(g);
  for (const m of [91, 92]) {
    const o = a.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(hz(m), at);
    o.frequency.exponentialRampToValueAtTime(hz(m - 9), at + 1.2);
    o.connect(f);
    o.start(at);
    o.stop(at + 1.35);
  }
}

/** A long dark hall: a convolution reverb from decaying noise, made once. */
let hall: AudioNode | null = null;
function hallIn(): AudioNode | null {
  const a = audioContext();
  if (!a || !master) return null;
  if (hall) return hall;
  const len = Math.floor(a.sampleRate * 4.5);
  const ir = a.createBuffer(2, len, a.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let k = 0; k < len; k++) d[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / len, 3.2);
  }
  const conv = a.createConvolver();
  conv.buffer = ir;
  const wet = a.createGain();
  wet.gain.value = 0.9;
  conv.connect(wet).connect(master);
  hall = conv;
  return hall;
}

/**
 * A music box / celesta: a bright tine — almost harmonic overtones that die fast, the fundamental ringing
 * on — into a long hall.
 */
const TINE: readonly [number, number, number][] = [[1, 1, 2.4], [2, 0.38, 1.1], [3.01, 0.16, 0.6], [4.2, 0.1, 0.35], [5.43, 0.05, 0.2]];

function bell(at: number, vol: number, midi: number): void {
  const a = audioContext();
  const room = hallIn();
  if (!a || !master || !room) return;
  const f0 = hz(midi);
  const out = a.createGain();
  const dry = a.createGain();
  dry.gain.value = 0.45;
  out.connect(dry).connect(master);
  out.connect(room);
  for (const [ratio, v, ring] of TINE) {
    const o = a.createOscillator();
    o.type = 'sine';
    o.frequency.value = f0 * ratio;
    // A worn box: each tine a hair out of tune.
    o.detune.value = (Math.random() * 2 - 1) * 8;
    const g = a.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vol * v, at + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, at + ring);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + ring + 0.05);
  }
}

/**
 * The hunt's ostinato: two bells a semitone apart, struck over and over like a pulse that won't stop;
 * every bar a dissonant bell chord slammed on top (minor-major seventh, diminished, a minor ninth).
 */
const OSTINATO: readonly number[] = [81, 82, 81, 82, 81, 82, 80, 82];
const BELL_CHORDS: readonly number[][] = [
  [81, 84, 88, 92], // Am(maj7)
  [80, 83, 86, 89], // G#dim7
  [81, 82, 88, 93], // A + Bb: a minor ninth, raw
  [77, 81, 84, 88, 92], // F(maj7) over the A's pulse
];
let bellStep = 0;
let bellBar = 0;
/**
 * A violin bowed long and hard, climbing: two detuned saws through a body-like filter, with vibrato that
 * widens as it rises; the pitch glides up `from` → `to` and the bow presses harder all the way. Returns
 * the voice's gain, to cut it dead.
 */
function violin(at: number, dur: number, from: number, to: number, vol: number): GainNode | null {
  const a = audioContext();
  const room = hallIn();
  if (!a || !master || !room) return null;
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol * 0.25, at + 0.4);
  g.gain.exponentialRampToValueAtTime(vol, at + dur);
  const body = a.createBiquadFilter();
  body.type = 'bandpass';
  body.frequency.setValueAtTime(hz(from) * 2.5, at);
  body.frequency.exponentialRampToValueAtTime(hz(to) * 3, at + dur);
  body.Q.value = 0.9;
  const hi = a.createBiquadFilter();
  hi.type = 'lowpass';
  hi.frequency.value = 5200;
  body.connect(hi).connect(g);
  g.connect(master);
  g.connect(room);
  const vib = a.createOscillator();
  vib.frequency.setValueAtTime(5, at);
  vib.frequency.linearRampToValueAtTime(7, at + dur);
  const depth = a.createGain();
  depth.gain.setValueAtTime(8, at);
  depth.gain.linearRampToValueAtTime(30, at + dur);
  vib.connect(depth);
  for (const cents of [-6, 7]) {
    const o = a.createOscillator();
    o.type = 'sawtooth';
    o.detune.value = cents;
    o.frequency.setValueAtTime(hz(from), at);
    o.frequency.exponentialRampToValueAtTime(hz(to), at + dur);
    depth.connect(o.detune);
    o.connect(body);
    o.start(at);
    o.stop(at + dur + 6);
  }
  vib.start(at);
  vib.stop(at + dur + 6);
  return g;
}

/** The violins climbing now (dread), to be cut by the blow. */
let strings: GainNode[] = [];

/** He has seen you (the prologue's last turn): violins climb over the bells, louder and higher, until the blow. */
export function setDread(on: boolean): void {
  const a = audioContext();
  if (!on) {
    cutStrings(a?.currentTime ?? 0, 0.3);
    return;
  }
  if (!a || !started || !enabled || isMuted() || hush || strings.length) return;
  const at = a.currentTime + 0.05;
  // One violin climbs an octave and a half; a second a semitone above it, grinding against it.
  for (const [from, to, v] of [[69, 88, 0.05], [70, 89, 0.03]] as const) {
    const g = violin(at, 5, from, to, v);
    if (g) strings.push(g);
  }
}

function cutStrings(at: number, fall: number): void {
  for (const g of strings) {
    g.gain.cancelScheduledValues(at);
    g.gain.setTargetAtTime(0, at, fall);
  }
  strings = [];
}

/** The blow: one huge boom — and the music stops dead. */
export function finalBoom(): void {
  const a = audioContext();
  hush = true;
  if (a) cutStrings(a.currentTime, 0.02);
  if (!a || !started || !enabled || isMuted()) return;
  const at = a.currentTime + 0.01;
  boom(at, 0.9);
  boom(at, 0.6);
  noiseHit(at, 1.6, 0.5, 1800, 120, 0.8);
  if (droneGain) droneGain.gain.setTargetAtTime(0, at, 0.05);
}

/** The horror clusters: low, close, never resolving. */
const HORROR: readonly number[][] = [[37, 38, 44], [36, 42, 43], [39, 40, 46], [35, 41, 42, 48]];

/* ---------- Scheduler ---------- */

function schedule(): void {
  const a = audioContext();
  if (!a || !started || !enabled || isMuted()) return;
  const p = MOODS[mood];
  const now = a.currentTime;

  if (now >= nextAt - 0.1) {
    const at = Math.max(now, nextAt);
    if (p.layer === 'chords') {
      const chord = CHORDS[step % CHORDS.length];
      chord.slice(1).forEach((m, i) => note(m, at + i * 0.09 + Math.random() * 0.04, 7, p.vol * (0.7 + Math.random() * 0.3)));
      bass(chord[0], at, p.vol * 1.5, 2.4);
      nextAt = at + 5.5 * (0.9 + Math.random() * 0.25);
    } else if (p.layer === 'lofi') {
      // One 8th at a time. Off-beats lag behind (lazy swing), everything soft and dark.
      const k = step % 32;
      const bar = LOFI[Math.floor(k / 8)];
      const e = k % 8;
      const t = at + (e % 2 ? EIGHTH * 0.22 : 0);
      const beat = (Math.floor(k / 8) === 3 ? LOFI_BEAT_TURN : LOFI_BEAT)[e];
      if (beat === 'k') softKick(t, p.vol * 1.8);
      if (beat === 's') brush(t, p.vol * 0.9);
      darkHat(t, p.vol * (e % 2 ? 0.16 : 0.24));
      if (e === 0) {
        bar.chord.forEach((m, i) => note(m, t + i * 0.025, EIGHTH * 7, p.vol * 0.55, 2.5));
        bass(bar.bass[0], t, p.vol * 1.7, EIGHTH * 3.5);
      }
      if (e === 4) bass(bar.bass[1], t, p.vol * 1.4, EIGHTH * 3);
      if (e === 5) bar.chord.slice(1).forEach((m, i) => note(m, t + i * 0.02, EIGHTH * 2.5, p.vol * 0.3, 2.5));
      step++;
      nextAt = at + EIGHTH;
    } else if (p.layer === 'horror') {
      if (hush) {
        nextAt = at + 1;
        return;
      }
      const dur = 5 + Math.random() * 3;
      tremolo(rngPick(HORROR), at, dur, p.vol);
      // Above it, now and then, a thin high cluster too.
      if (Math.random() < 0.45) tremolo([rngPick([68, 69, 70]), rngPick([71, 72])], at + 1 + Math.random() * 2, dur - 1, p.vol * 0.45);
      if (Math.random() < 0.6) boom(at + Math.random() * dur * 0.7, p.vol * 2.4);
      if (p.bells && Math.random() < 0.22) screech(at + 1 + Math.random() * (dur - 2), p.vol * 0.55);
      nextAt = at + dur * (0.75 + Math.random() * 0.2);
    } else if (p.layer === 'suspense') {
      swell(rngPick([72, 74, 75, 79, 80]), at, p.vol);
      if (Math.random() < 0.5) swell(rngPick([60, 61, 63]), at + 2, p.vol * 0.7);
      nextAt = at + 6 + Math.random() * 5;
    } else {
      nextAt = at + 1;
    }
  }

  // Horror: bells in a long hall — a semitone pulse that never stops, chords slammed on it
  // (scheduled a little ahead: faster than the scheduler ticks).
  while (p.bells && !hush && nextBellAt < now + 0.2) {
    const at = Math.max(now, nextBellAt);
    // The pulse: steady, a little too fast for comfort; on each bar's first beat, a chord slammed on top.
    const k = bellStep % OSTINATO.length;
    bell(at, k % 2 ? 0.05 : 0.065, OSTINATO[k]);
    if (k === 0) {
      BELL_CHORDS[bellBar % BELL_CHORDS.length].forEach((m) => bell(at, 0.045, m));
      bellBar++;
    }
    bellStep++;
    nextBellAt = at + 0.3;
  }
  // Night: distant metal — a scrape or a creak somewhere in the house, rarely.
  if (p.layer === 'suspense' && now >= nextScrapeAt) {
    noiseHit(now + 0.05, 1.6, p.vol * 0.9, rngPick([300, 500]), rngPick([1400, 2200]), 6);
    nextScrapeAt = now + 12 + Math.random() * 14;
  }

  if (p.pulse && now >= nextPulseAt - 0.05) {
    const at = Math.max(now, nextPulseAt);
    bass(Math.floor(at * 2) % 2 ? 34 : 33, at, 0.06 + urgency * 0.08, 0.3);
    nextPulseAt = at + (0.8 - urgency * 0.5);
  }
}

function rngPick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

/** The memory motif: always the same five notes, slightly out of tune, like a recording of a recording. */
export function memoryMotif(): void {
  const a = audioContext();
  if (!a || !started || !enabled || isMuted() || !bus) return;
  const t = a.currentTime + 0.1;
  MOTIF.forEach((m, i) => {
    const at = t + i * 0.42;
    const o = a.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = hz(m);
    const wob = a.createOscillator();
    wob.frequency.value = 5.5;
    const wobDepth = a.createGain();
    wobDepth.gain.value = 9;
    wob.connect(wobDepth).connect(o.detune);
    const f = a.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900;
    const g = a.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(0.045, at + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, at + (i === MOTIF.length - 1 ? 2.2 : 0.6));
    o.connect(f).connect(g).connect(bus!);
    for (const x of [o, wob]) {
      x.start(at);
      x.stop(at + 2.4);
    }
  });
}

/** For tests / teardown. */
export function stopMusic(): void {
  window.clearInterval(timer);
}
