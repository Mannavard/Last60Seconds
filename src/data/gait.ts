import type { PatternId } from './traits';

/**
 * How each habit moves through the house during the purge (presentation only, ms at ×1).
 * A stop at a spot looks the same whether he strikes or walks on: both come from `stop`
 * (`mine` at your own spot — always long), and a strike is only a short `windup` after it.
 */
export interface Gait {
  /** Time per tile. */
  tile: number;
  /** ± share of `tile` each step varies by (0 = a metronome). */
  jitter: number;
  /** Time per tile on a rush (the brawler's last tiles to a spot). */
  rush: number;
  /** Stop at a spot: [min, max]. */
  stop: readonly [number, number];
  /** Stop at YOUR spot: [min, max]. */
  mine: readonly [number, number];
  /** From raising the weapon to the blow. */
  windup: number;
  /** Looking around in a doorway: [min, max]. */
  threshold: readonly [number, number];
  /** Freezing mid-step: [min, max]. */
  listen: readonly [number, number];
  /** After every stop: the pedant straightens what he touched. */
  tidy: number;
}

export const GAIT: Record<PatternId, Gait> = {
  // A metronome: every step, every stop, every doorway exactly the same — his stops tell nothing.
  pedant: { tile: 130, jitter: 0, rush: 130, stop: [1300, 1300], mine: [1300, 1300], windup: 200, threshold: [600, 600], listen: [0, 0], tidy: 450 },
  // Fast and blunt near the door; runs the last tiles and barely stops before a blow.
  brawler: { tile: 95, jitter: 0.15, rush: 48, stop: [350, 900], mine: [1400, 2200], windup: 120, threshold: [300, 500], listen: [350, 600], tidy: 0 },
  // Jerky: uneven steps, twitches, freezes; knocks and waits.
  sadist: { tile: 110, jitter: 0.6, rush: 110, stop: [700, 2200], mine: [2200, 3300], windup: 160, threshold: [400, 800], listen: [200, 500], tidy: 0 },
  returner: { tile: 115, jitter: 0.12, rush: 115, stop: [550, 1500], mine: [1800, 2800], windup: 180, threshold: [400, 700], listen: [400, 700], tidy: 0 },
  // Unhurried: the canister is heavy, he takes his time.
  arson: { tile: 140, jitter: 0.2, rush: 140, stop: [700, 1700], mine: [1800, 2700], windup: 180, threshold: [450, 750], listen: [500, 800], tidy: 0 },
};

/** The listener freezes longest. */
export const EAR_LISTEN: readonly [number, number] = [800, 1300];
/** He takes the time to switch on the light (afraid of the dark) or to make himself go in (claustro, water). */
export const LIGHT_PAUSE = 450;
export const BALK_PAUSE = 950;
/** The returner: how long the house stays empty before the door creaks again. */
export const OUT_PAUSE = 2600;
/** The brawler in the hall at the start, between you and the door. */
export const BLOCK_PAUSE = 1700;

/**
 * «Подозрение»: passing a hiding place he stops dead, the torch snaps onto it, he creeps up,
 * leans in, narrows his eyes, thinks — then strikes or walks on. Presentation only: where he
 * strikes was decided before he came in; the weight only decides where he grows suspicious.
 * It looks the same at a spot he'll hit and one he won't — only the windup gives a blow away.
 */
export interface Suspicion {
  /** Chance he comes up to a spot he means to hit this way, not with a plain stop. */
  onTarget: number;
  /** Chance a fake-out stop is one too (0: his stops are plain — when he freezes, he hits). */
  onDetour: number;
  /** He freezes mid-step and the torch snaps onto it; without it (the pedant) he turns to it calmly. */
  startle: boolean;
  /** The last tiles to it: this many times slower — or he rushes them. */
  creep: number | 'rush';
  /** Leaning in, thinking: [little doubt, much doubt], ms. */
  think: readonly [number, number];
  /** Chance he walks off, stops, and turns back to it (the double take). */
  release: number;
  /** The freeze: [min, max] ms. */
  halt: readonly [number, number];
}

export const SUSPICION: Record<PatternId, Suspicion> = {
  // No start, no hurry: the same slow turn and the same long look every time — tells nothing.
  pedant: { onTarget: 0.35, onDetour: 1, startle: false, creep: 1.7, think: [1500, 1500], release: 0, halt: [650, 650] },
  // Freezes seldom and briefly — and when he does, he goes for it.
  brawler: { onTarget: 0.4, onDetour: 0, startle: true, creep: 'rush', think: [250, 600], release: 0, halt: [250, 450] },
  // Plays: long looks, walks off and comes back.
  sadist: { onTarget: 0.4, onDetour: 1, startle: true, creep: 2.4, think: [900, 2900], release: 0.5, halt: [300, 900] },
  // Can't let it go: the double take is his.
  returner: { onTarget: 0.3, onDetour: 1, startle: true, creep: 2, think: [800, 2400], release: 0.55, halt: [500, 1000] },
  // The canister is heavy: slow to come up, slow to decide.
  arson: { onTarget: 0.3, onDetour: 1, startle: true, creep: 2.2, think: [900, 2300], release: 0, halt: [500, 900] },
};
/** The listener freezes longest: he heard something. */
export const EAR_HALT: readonly [number, number] = [1100, 1700];
/** The double take: turned back, the torch on it again. */
export const LOOKBACK: readonly [number, number] = [800, 1400];

/** He looks at no more than this many hiding places from a doorway (spread over the room). */
export const SURVEY_MARKS = 4;
/** The returner's look back over his shoulder: [turn, hold] ms. */
export const OVER_SHOULDER: readonly [number, number] = [200, 450];

/**
 * How he looks a room over from its doorway, by habit:
 *  - sweep: the torch goes from hiding place to hiding place in the room, slowly, one by one (`move` to
 *    turn, `dwell` on each) — the pedant takes stock, the arsonist takes his time;
 *  - snap: hop-hop-hop — the torch jerks to `count` quarters of the room, barely stopping;
 *  - jerk: uneven darts, and back to one he's already looked at;
 *  - over: looks it over — then over his shoulder, back at the way he came.
 */
export interface Survey {
  style: 'sweep' | 'snap' | 'jerk' | 'over';
  /** ms to swing the torch to the next point. */
  move: number;
  /** ms it rests there. */
  dwell: number;
}
export const SURVEY: Record<PatternId, Survey> = {
  pedant: { style: 'sweep', move: 300, dwell: 180 },
  brawler: { style: 'snap', move: 40, dwell: 100 },
  sadist: { style: 'jerk', move: 60, dwell: 150 },
  returner: { style: 'over', move: 150, dwell: 130 },
  arson: { style: 'sweep', move: 380, dwell: 110 },
};
