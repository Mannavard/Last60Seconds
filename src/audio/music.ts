import { audioContext, isMuted, onMuteChange } from './sfx';

/**
 * Generative music, synthesised live (no files). Three themes:
 *  - menu:   rain far away, a low drone, slow minor electric-piano chords, a lonely bass;
 *  - office: noir jazz — a walking upright bass, brushes, a muted vibraphone now and then;
 *  - night:  no melody at all — a dark cluster drone, slow dissonant swells, distant metal.
 *            `hide` adds a pulse that speeds up as he reaches the door, `purge` is near silence.
 * `memoryMotif()` plays the same warped five-note phrase every time a memory comes back.
 */
export type Mood = 'menu' | 'office' | 'recon' | 'hide' | 'purge' | 'off';

interface MoodParams {
  drone: number;
  rain: number;
  /** Which generator plays on top of the drone. */
  layer: 'chords' | 'jazz' | 'suspense' | 'none';
  vol: number;
  pulse: boolean;
}

const MOODS: Record<Mood, MoodParams> = {
  menu: { drone: 0.045, rain: 0.006, layer: 'chords', vol: 0.05, pulse: false },
  office: { drone: 0, rain: 0, layer: 'jazz', vol: 0.05, pulse: false },
  recon: { drone: 0.06, rain: 0, layer: 'suspense', vol: 0.022, pulse: false },
  hide: { drone: 0.075, rain: 0, layer: 'suspense', vol: 0.026, pulse: true },
  purge: { drone: 0.02, rain: 0, layer: 'none', vol: 0, pulse: false },
  off: { drone: 0, rain: 0, layer: 'none', vol: 0, pulse: false },
};

/** Menu: A minor — Am9, Fmaj7, Dm9, E7(b9). */
const CHORDS: readonly number[][] = [
  [45, 57, 60, 64, 71],
  [41, 57, 60, 64, 69],
  [38, 57, 60, 65, 69],
  [40, 56, 59, 62, 65],
];
/** Office: D minor noir turnaround — Dm7, Bb7, Gm7, A7(b9); walking bass lines per bar. */
const JAZZ: readonly { bass: number[]; chord: number[] }[] = [
  { bass: [38, 41, 45, 44], chord: [53, 57, 60, 65] },
  { bass: [46, 45, 43, 41], chord: [50, 56, 58, 62] },
  { bass: [43, 46, 50, 49], chord: [50, 53, 58, 62] },
  { bass: [45, 44, 43, 37], chord: [49, 55, 58, 61] },
];
/** D minor blues for the vibraphone. */
const BLUES = [62, 65, 67, 68, 69, 72, 74, 77];
const MOTIF = [76, 72, 71, 68, 69];
const BEAT = 60 / 72;

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

let started = false;
let mood: Mood = 'menu';
let enabled = readEnabled();
let master: GainNode | null = null;
let droneGain: GainNode | null = null;
let rainGain: GainNode | null = null;
let bus: AudioNode | null = null;
let timer: number | undefined;
let nextAt = 0;
let step = 0;
let nextPulseAt = 0;
let nextScrapeAt = 0;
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
  droneGain.gain.setTargetAtTime(p.drone, t, mood === 'purge' ? 0.8 : 1.5);
  rainGain.gain.setTargetAtTime(p.rain, t, 1.5);
}

export function setMood(next: Mood): void {
  if (next === mood) return;
  mood = next;
  urgency = 0;
  step = 0;
  const a = audioContext();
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
    } else if (p.layer === 'jazz') {
      // One beat at a time: walking bass on every beat, brushes on 2 and 4,
      // a soft chord at the top of the bar, a vibraphone phrase now and then.
      const bar = JAZZ[Math.floor(step / 4) % JAZZ.length];
      const beat = step % 4;
      const swing = beat % 2 ? BEAT * 0.08 : 0;
      bass(bar.bass[beat], at + swing, p.vol * 1.6, BEAT * 0.9);
      noiseHit(at + swing, BEAT * 0.5, p.vol * (beat % 2 ? 0.35 : 0.15), 5000, 2500, 0.7);
      if (beat === 0) bar.chord.forEach((m, i) => note(m, at + i * 0.02, BEAT * 3.5, p.vol * 0.45, 3));
      if (beat === 0 && Math.random() < 0.45) {
        const start = Math.floor(Math.random() * (BLUES.length - 3));
        const len = 2 + Math.floor(Math.random() * 3);
        for (let i = 0; i < len; i++) {
          const m = BLUES[Math.min(BLUES.length - 1, Math.max(0, start + (Math.random() < 0.5 ? i : -i)))];
          note(m + 12, at + BEAT * (1 + i * (Math.random() < 0.5 ? 0.5 : 0.66)), BEAT * 2.5, p.vol * 0.6, 5.5);
        }
      }
      step++;
      nextAt = at + BEAT;
    } else if (p.layer === 'suspense') {
      swell(rngPick([72, 74, 75, 79, 80]), at, p.vol);
      if (Math.random() < 0.5) swell(rngPick([60, 61, 63]), at + 2, p.vol * 0.7);
      nextAt = at + 6 + Math.random() * 5;
    } else {
      nextAt = at + 1;
    }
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
