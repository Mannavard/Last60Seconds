import { audioContext, isMuted, onMuteChange } from './sfx';

/**
 * Generative noir music, synthesised live (no files). One mood at a time:
 *  - calm:   rain, a low drone, slow minor electric-piano chords, a lonely bass note;
 *  - recon:  the same, quieter and sparser, with tense voicings;
 *  - hide:   a pulse that speeds up as the clock runs out, chords tighten into dissonance;
 *  - purge:  almost silence — the house belongs to footsteps and the heartbeat;
 *  - off.
 * `memory()` plays the same warped five-note motif every time a memory comes back.
 */
export type Mood = 'calm' | 'recon' | 'hide' | 'purge' | 'off';

interface MoodParams {
  drone: number;
  rain: number;
  chordVol: number;
  /** Seconds between chords (0 = none). */
  chordEvery: number;
  tense: boolean;
  pulse: boolean;
}

const MOODS: Record<Mood, MoodParams> = {
  calm: { drone: 0.05, rain: 0.035, chordVol: 0.05, chordEvery: 5.5, tense: false, pulse: false },
  recon: { drone: 0.045, rain: 0.02, chordVol: 0.035, chordEvery: 7, tense: true, pulse: false },
  hide: { drone: 0.07, rain: 0.01, chordVol: 0.03, chordEvery: 3, tense: true, pulse: true },
  purge: { drone: 0.018, rain: 0, chordVol: 0, chordEvery: 0, tense: true, pulse: false },
  off: { drone: 0, rain: 0, chordVol: 0, chordEvery: 0, tense: false, pulse: false },
};

/** A minor, in MIDI. Calm: Am9 – Fmaj7 – Dm9 – E7(b9). Tense versions add semitone rubs. */
const CHORDS: readonly number[][] = [
  [45, 57, 60, 64, 71],
  [41, 57, 60, 64, 69],
  [38, 57, 60, 65, 69],
  [40, 56, 59, 62, 65],
];
const TENSE: readonly number[][] = [
  [45, 57, 60, 63, 70],
  [41, 56, 60, 63, 68],
  [38, 56, 59, 65, 68],
  [40, 55, 58, 62, 65],
];
const MOTIF = [76, 72, 71, 68, 69];

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

let started = false;
let mood: Mood = 'calm';
let enabled = readEnabled();
let master: GainNode | null = null;
let droneGain: GainNode | null = null;
let rainGain: GainNode | null = null;
let bus: AudioNode | null = null;
let timer: number | undefined;
let nextChordAt = 0;
let chordIndex = 0;
let nextPulseAt = 0;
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

  // A warm room: everything goes through a soft lowpass and a dark feedback echo.
  const tone = a.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 2400;
  const delay = a.createDelay(1);
  delay.delayTime.value = 0.38;
  const fb = a.createGain();
  fb.gain.value = 0.38;
  const damp = a.createBiquadFilter();
  damp.type = 'lowpass';
  damp.frequency.value = 1200;
  tone.connect(master);
  tone.connect(delay);
  delay.connect(damp).connect(fb).connect(delay);
  damp.connect(master);
  bus = tone;

  // Drone: two slightly detuned low voices that slowly beat against each other.
  droneGain = a.createGain();
  droneGain.gain.value = 0;
  droneGain.connect(tone);
  for (const [f, type] of [[hz(33), 'sine'], [hz(33) * 1.006, 'triangle'], [hz(40), 'sine']] as const) {
    const o = a.createOscillator();
    o.type = type;
    o.frequency.value = f;
    const g = a.createGain();
    g.gain.value = type === 'triangle' ? 0.5 : 0.8;
    o.connect(g).connect(droneGain);
    o.start();
  }

  // Rain: looping filtered noise.
  const buf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const rain = a.createBufferSource();
  rain.buffer = buf;
  rain.loop = true;
  const rainBand = a.createBiquadFilter();
  rainBand.type = 'bandpass';
  rainBand.frequency.value = 2800;
  rainBand.Q.value = 0.6;
  rainGain = a.createGain();
  rainGain.gain.value = 0;
  rain.connect(rainBand).connect(rainGain).connect(master);
  rain.start();

  onMuteChange(() => applyLevels());
  nextChordAt = a.currentTime + 1;
  nextPulseAt = a.currentTime + 0.5;
  timer = window.setInterval(schedule, 200);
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
  const a = audioContext();
  if (a && started) nextChordAt = Math.min(nextChordAt, a.currentTime + 0.3);
  applyLevels();
}

/** Hide phase: 0 at the start, 1 when he opens the door. */
export function setUrgency(value: number): void {
  urgency = Math.max(0, Math.min(1, value));
}

/** Soft electric-piano / vibraphone note. */
function note(midi: number, at: number, dur: number, vol: number): void {
  const a = audioContext();
  if (!a || !bus) return;
  const o = a.createOscillator();
  o.type = 'sine';
  o.frequency.value = hz(midi);
  const o2 = a.createOscillator();
  o2.type = 'triangle';
  o2.frequency.value = hz(midi) * 2.001;
  const trem = a.createOscillator();
  trem.frequency.value = 4.5;
  const tremDepth = a.createGain();
  tremDepth.gain.value = vol * 0.25;
  const g = a.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.08);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  trem.connect(tremDepth).connect(g.gain);
  const g2 = a.createGain();
  g2.gain.value = 0.18;
  o.connect(g).connect(bus);
  o2.connect(g2).connect(g);
  for (const x of [o, o2, trem]) {
    x.start(at);
    x.stop(at + dur + 0.1);
  }
}

/** Short low pluck: the bass, or the pulse in the hide phase. */
function pluck(midi: number, at: number, vol: number, dur = 0.5): void {
  const a = audioContext();
  if (!a || !bus) return;
  const o = a.createOscillator();
  o.type = 'triangle';
  o.frequency.value = hz(midi);
  const g = a.createGain();
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(bus);
  o.start(at);
  o.stop(at + dur + 0.05);
}

function schedule(): void {
  const a = audioContext();
  if (!a || !started || !enabled || isMuted()) return;
  const p = MOODS[mood];
  const now = a.currentTime;

  if (p.chordEvery > 0 && now >= nextChordAt - 0.1) {
    const at = Math.max(now, nextChordAt);
    const chord = (p.tense ? TENSE : CHORDS)[chordIndex % CHORDS.length];
    // Rolled chord, a touch of randomness so it never loops exactly.
    chord.slice(1).forEach((m, i) => {
      if (mood === 'recon' && Math.random() < 0.35) return;
      note(m, at + i * 0.09 + Math.random() * 0.04, p.chordEvery * 1.3, p.chordVol * (0.7 + Math.random() * 0.3));
    });
    if (chordIndex % 2 === 0 || mood !== 'recon') pluck(chord[0], at, p.chordVol * 1.6, 2.2);
    chordIndex++;
    nextChordAt = at + p.chordEvery * (0.9 + Math.random() * 0.25);
  }

  if (p.pulse && now >= nextPulseAt - 0.05) {
    const at = Math.max(now, nextPulseAt);
    // A semitone that rubs: A against B-flat, faster and louder as the door gets closer.
    pluck(Math.floor(at * 2) % 2 ? 46 : 45, at, 0.05 + urgency * 0.07, 0.25);
    nextPulseAt = at + (0.75 - urgency * 0.45);
  }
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
    wobDepth.gain.value = 9; // cents-ish detune wobble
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
