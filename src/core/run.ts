import type { CaseInfo } from '../data/cases';
import type { LayerId } from '../data/traits';
import { generateCase, type CaseState } from './caseGen';
import { Rng } from './rng';

/** A rumour the player has heard, kept for the dossier. */
export interface HeardRumor {
  night: number;
  layer: LayerId;
  traitId: string;
  text: string;
  sure: boolean;
}

/** One attempt at a case: its seed and live case state. */
export interface Run {
  caseId: number;
  seed: string;
  cs: CaseState;
  rumors: HeardRumor[];
}

/**
 * Start a case. The story's hinted trait is fixed and already confirmed;
 * everything else comes from the seed, so every replay is a new killer.
 */
export function createRun(info: CaseInfo, seed: string): Run {
  const fixed = info.hint ? { [info.hint.layer]: info.hint.trait } : {};
  const cs = generateCase(new Rng(seed).fork('case'), {
    fixed,
    revealed: info.hint ? [info.hint.layer] : [],
  });
  cs.night = 1;
  return { caseId: info.id, seed, cs, rumors: [] };
}

/** Deterministic per-night generator for this run. */
export function nightRng(run: Run): Rng {
  return new Rng(run.seed).fork(`night-${run.cs.night}`);
}

export function isLastNight(run: Run): boolean {
  return run.cs.night >= run.cs.maxNights;
}

/** Advance to the next night (returns a new object so signals update). */
export function advanceNight(run: Run): Run {
  return { ...run, cs: { ...run.cs, night: Math.min(run.cs.maxNights, run.cs.night + 1) } };
}
