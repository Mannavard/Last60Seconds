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
