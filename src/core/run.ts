import type { CaseInfo } from '../data/cases';
import { BASE_POOL, type LayerId, type TraitPool } from '../data/traits';
import type { Observation } from './observe';
import { ALIBI_HOLDS } from '../data/office';
import { AGENT } from '../data/memories';
import type { PactId } from '../data/meta';
import { FINAL_CASE, TRAINING_CASE } from '../data/cases';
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

/** Something the player saw during a purge, kept for the dossier. */
export interface NightObservation extends Observation {
  night: number;
}

/** One attempt at a case: its seed and live case state. */
export interface Run {
  caseId: number;
  seed: string;
  cs: CaseState;
  rumors: HeardRumor[];
  observations: NightObservation[];
  /** Nights the player died in (a flawless case wins a star back). */
  deaths: number;
  /** Interrogated suspects: 'clear' = alibi holds, 'none' = no alibi. */
  alibis: Record<number, Alibi>;
  /** Traits this case's killer and suspects come from. */
  pool: TraitPool;
  /** Pact conditions this case is played under (copycats only). */
  pact: PactId[];
  /** The UV lamp was switched on at some point in this case. */
  usedUv?: boolean;
  /** Played as the tutorial: coach tips, double time, no star lost for a mistake. */
  tutorial?: boolean;
  /** Tutorial tips already shown. */
  coachSeen?: string[];
}

export type Alibi = 'clear' | 'none';

/**
 * Start a case. The story's hinted trait is fixed and already confirmed;
 * everything else comes from the seed, so every replay is a new killer.
 */
/** The killer of the training case: a lame axe-man who listens and starts at the door. */
export const TRAINING_KILLER = { sense: 'ear', phobia: 'lame', pattern: 'brawler', tool: 'axe' } as const;

export function createRun(info: CaseInfo, seed: string, pool: TraitPool = BASE_POOL, pact: PactId[] = []): Run {
  // The training killer is fixed whole, so every run of the lesson is the same story.
  const fixed = info.id === TRAINING_CASE.id ? TRAINING_KILLER : info.hint ? { [info.hint.layer]: info.hint.trait } : {};
  const cs = generateCase(new Rng(seed).fork('case'), {
    fixed,
    revealed: info.hint ? [info.hint.layer] : [],
    pool,
    // The lesson keeps everyone's traits on the cards: it teaches the night, not the papers.
    open: info.id === TRAINING_CASE.id,
  });
  if (info.id === FINAL_CASE.id) {
    // The final case: his traits are the agent's own, and the agent is on the board.
    const cs2 = generateCase(new Rng(seed).fork('case'), { fixed: AGENT, pool });
    const me = cs2.suspects[cs2.killerIndex];
    me.name = 'Ты';
    me.job = 'агент Отдела 60';
    cs2.night = 1;
    return { caseId: info.id, seed, cs: cs2, rumors: [], observations: [], deaths: 0, alibis: {}, pool, pact };
  }
  cs.night = 1;
  return { caseId: info.id, seed, cs, rumors: [], observations: [], deaths: 0, alibis: {}, pool, pact };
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

/**
 * Spend tonight interrogating a suspect instead of going into a trance.
 * The killer never has an alibi; an innocent's alibi holds most of the time.
 */
export function interrogate(run: Run, suspect: number): { run: Run; alibi: Alibi } {
  const killer = suspect === run.cs.killerIndex;
  const holds = new Rng(run.seed).fork(`alibi-${suspect}`).chance(ALIBI_HOLDS);
  const alibi: Alibi = !killer && holds ? 'clear' : 'none';
  const next = advanceNight({ ...run, alibis: { ...run.alibis, [suspect]: alibi } });
  return { run: next, alibi };
}
