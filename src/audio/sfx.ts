/**
 * Synthesised 8-bit sound effects (Web Audio, no files).
 * The AudioContext is created lazily on the first sound, which always follows a user tap.
 */
let ctx: AudioContext | null = null;
let muted = false;

function audio(): AudioContext | null {
  if (muted) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** The shared AudioContext, created even while muted (music fades itself). Null if unsupported. */
export function audioContext(): AudioContext | null {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

const muteListeners: ((muted: boolean) => void)[] = [];
export function onMuteChange(fn: (muted: boolean) => void): void {
  muteListeners.push(fn);
}

export function setMuted(value: boolean): void {
  muted = value;
  muteListeners.forEach((fn) => fn(value));
}
export function isMuted(): boolean {
  return muted;
}

function tone(freq: number, dur: number, type: OscillatorType = 'square', vol = 0.06, slide = 0): void {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur: number, vol = 0.2, cutoff = 800): void {
  const a = audio();
  if (!a) return;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = cutoff;
  const g = a.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(a.destination);
  src.start();
}

const later = (ms: number, fn: () => void) => window.setTimeout(fn, ms);

export const sfx = {
  step: (v = 1) => { noise(0.09, 0.45 * v, 220); tone(55, 0.08, 'sine', 0.16 * v); },
  drag: () => noise(0.22, 0.22, 500),
  /** Lub-dub: the deep part, and a thump around 100 Hz that small speakers can still play. */
  heart: (v = 1) => {
    const beat = (k: number) => {
      tone(52, 0.13, 'sine', 0.3 * v * k);
      tone(96, 0.1, 'sine', 0.26 * v * k, -40);
      tone(150, 0.05, 'triangle', 0.08 * v * k, -70);
      noise(0.05, 0.12 * v * k, 240);
    };
    beat(1);
    later(150, () => beat(0.7));
  },
  stab: () => { noise(0.3, 0.6, 2600); tone(200, 0.35, 'sawtooth', 0.1, -170); },
  creak: () => tone(320, 0.9, 'sawtooth', 0.03, -220),
  sniff: () => { noise(0.15, 0.15, 1200); later(220, () => noise(0.15, 0.15, 1200)); },
  tick: () => tone(1400, 0.03, 'square', 0.03),
  blip: () => tone(720, 0.06, 'square', 0.05),
  rumor: () => tone(180, 0.4, 'triangle', 0.07, -60),
  good: () => { tone(523, 0.1); later(110, () => tone(784, 0.15)); },
  sting: () => { tone(110, 1.4, 'sawtooth', 0.08, -60); noise(0.7, 0.25, 600); },
  zap: () => { for (let i = 0; i < 5; i++) later(i * 40, () => tone(900 + Math.random() * 900, 0.03, 'square', 0.04)); },
  /** A shoulder against the front door: a heavy, boomy blow, the frame rattling after it. */
  bang: (v = 1) => {
    noise(0.18, 0.9 * v, 260);
    tone(62, 0.35, 'sine', 0.5 * v, -30);
    tone(110, 0.12, 'square', 0.06 * v, -50);
    later(70, () => noise(0.25, 0.22 * v, 1400));
  },
  knock: () => { noise(0.07, 0.6, 350); later(180, () => noise(0.07, 0.6, 350)); },
  scrape: () => tone(2200, 0.25, 'sawtooth', 0.02, -600),
  /** Door handle turning: two dry metal clicks. */
  handle: () => { tone(1900, 0.03, 'square', 0.05); later(140, () => tone(1500, 0.04, 'square', 0.05)); later(300, () => noise(0.12, 0.2, 900)); },
  /** A match, then the splash catching: a soft rising roar. */
  whoosh: () => { tone(1800, 0.05, 'square', 0.03); later(120, () => noise(0.6, 0.35, 700)); },
  /** Fire crackling. */
  crackle: () => noise(0.04 + Math.random() * 0.05, 0.12 + Math.random() * 0.1, 1500 + Math.random() * 1500),
  /** A light switch: one dry click. */
  click: () => { tone(2400, 0.02, 'square', 0.05); noise(0.03, 0.15, 3000); },
  /** The breaker thrown: a heavy clunk, and the hum of the house stops. */
  breaker: () => { tone(2000, 0.02, 'square', 0.05); noise(0.09, 0.5, 700); tone(70, 0.18, 'square', 0.07, -30); later(120, () => tone(50, 0.5, 'sine', 0.05, -20)); },
  /** A long uneasy breath out. */
  exhale: () => noise(0.55, 0.12, 450),
  /** A floorboard under him as he stops dead: a low groan. */
  board: () => { tone(120, 0.32, 'sawtooth', 0.035, -35); noise(0.06, 0.12, 400); },
  /** The pedant setting something straight: a soft wooden knock. */
  tidy: () => tone(140, 0.06, 'triangle', 0.08),
  /** A curtain drawn shut: a soft cloth rustle. */
  curtain: () => { noise(0.4, 0.14, 1800); later(90, () => noise(0.25, 0.08, 1200)); },
  /** Pages leafed through: three dry, soft rustles. */
  pages: () => { for (let i = 0; i < 3; i++) later(i * 170, () => noise(0.08, 0.07, 5200)); },
  /** One piano key pressed in an empty house: a soft note that hangs. */
  note: () => { tone(262, 1.6, 'triangle', 0.07); tone(524, 0.9, 'sine', 0.015); },
  /** A fridge door: the seal lets go with a soft thud. */
  fridge: () => { noise(0.05, 0.25, 600); tone(90, 0.12, 'sine', 0.06); },
  lameSteps: () => { sfx.step(); later(260, sfx.drag); later(620, () => sfx.step()); later(880, sfx.drag); },
};

/** The sound that goes with a rumour: weapons and limps are audible clues. */
export function rumorSound(layer: string, traitId: string): void {
  if (layer === 'tool' && traitId === 'axe') sfx.knock();
  else if (layer === 'tool' && traitId === 'shock') sfx.zap();
  else if (layer === 'tool' && traitId === 'knife') sfx.scrape();
  else if (layer === 'phobia' && traitId === 'lame') sfx.lameSteps();
  else sfx.rumor();
}
