import { signal } from '@preact/signals';
import { cycleMark, revealClues, takeEvidence, toggleStruck, type Clue } from '../core/caseGen';
import type { Rumor } from '../core/night';
import type { Observation } from '../core/observe';
import { markTraitSeen } from '../core/progress';
import { advanceNight, createRun, interrogate, nightRng, type Alibi, type Run } from '../core/run';
import { settleCase, type Verdict } from '../core/verdict';
import { caseById, COPYCAT_BASE, DAILY_MIN, isStoryCase, TRAINING_CASE } from '../data/cases';
import { BASE_POOL, FULL_POOL, LAYERS, poolFor, type LayerId } from '../data/traits';
import { progress } from './progress';
import { updateProgress } from './progress';

/** The case being played right now (null outside a case). */
export const run = signal<Run | null>(null);

export function startRun(caseId: number): void {
  const info = caseById(caseId);
  const p = progress.value;
  const story = isStoryCase(caseId);
  // Story cases grow their trait pool with every solved case; copycats and the daily use everything.
  const pool = story ? poolFor(p.solvedCases.length) : FULL_POOL;
  const pact = caseId > COPYCAT_BASE && caseId < DAILY_MIN ? [...p.pact] : [];
  const seed = caseId === TRAINING_CASE.id ? 'training' : caseId >= DAILY_MIN ? `daily-${caseId}` : `${caseId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  // The training case is the tutorial, every time it's played.
  run.value = { ...createRun(info, seed, caseId === TRAINING_CASE.id ? BASE_POOL : pool, pact), tutorial: caseId === TRAINING_CASE.id, coachSeen: [] };
  if (info.hint) {
    const { layer, trait } = info.hint;
    updateProgress((p) => markTraitSeen(p, layer, trait));
  }
}

export function nextNight(): void {
  if (run.value) run.value = advanceNight(run.value);
}

export function endRun(): void {
  run.value = null;
}

/** Remember a rumour the player heard (shown in the dossier). */
export function recordRumor(r: Rumor): void {
  const cur = run.value;
  if (!cur) return;
  run.value = {
    ...cur,
    rumors: [...cur.rumors, { night: cur.cs.night, layer: r.layer, traitId: r.traitId, text: r.text, sure: r.sure }],
  };
}

/** Keep what the player saw tonight for the dossier. */
export function recordObservations(obs: readonly Observation[]): void {
  const cur = run.value;
  if (!cur || !obs.length) return;
  run.value = { ...cur, observations: [...cur.observations, ...obs.map((o) => ({ ...o, night: cur.cs.night }))] };
}

/** Journal tap on a sign: nothing → ✓ → ✗ → nothing. */
export function toggleMark(layer: LayerId, traitId: string): void {
  const cur = run.value;
  if (!cur) return;
  const cs = structuredClone(cur.cs);
  cycleMark(cs, layer, traitId);
  run.value = { ...cur, cs };
}

/**
 * Found ✉: the next bundle of papers about the people on the board.
 * The tutorial (everyone's traits are open) still turns it into a fact about the killer.
 */
export function awardClues(count: number): Clue[] {
  const cur = run.value;
  if (!cur || count <= 0) return [];
  const cs = structuredClone(cur.cs);
  const clues: Clue[] = cs.open
    ? revealClues(nightRng(cur).fork('clues'), cs, count)
    : Array.from({ length: count }, (): Clue => {
        const evidence = takeEvidence(cs);
        return evidence ? { kind: 'evidence', evidence } : { kind: 'surplus' };
      });
  run.value = { ...cur, cs };
  updateProgress((p) => {
    for (const c of clues) if (c.kind === 'trait') markTraitSeen(p, c.layer, cs.killer[c.layer]);
    p.budget += clues.filter((c) => c.kind === 'surplus').length * 100;
  });
  return clues;
}

/** The UV lamp was used in this case (the "without UV" goal). */
export function markUvUsed(): void {
  const cur = run.value;
  if (cur && !cur.usedUv) run.value = { ...cur, usedUv: true };
}

/** The player died tonight (a flawless case wins a star back). */
export function recordDeath(): void {
  const cur = run.value;
  if (cur) run.value = { ...cur, deaths: cur.deaths + 1 };
}

/** Spend the next night interrogating a suspect. */
export function interrogateSuspect(index: number): Alibi | null {
  const cur = run.value;
  if (!cur) return null;
  const { run: next, alibi } = interrogate(cur, index);
  run.value = next;
  return alibi;
}

/** Cross a suspect out (or back in) on the board. */
export function toggleSuspect(index: number): void {
  const cur = run.value;
  if (!cur) return;
  const cs = structuredClone(cur.cs);
  toggleStruck(cs, index);
  run.value = { ...cur, cs };
}

/** Arrest someone (or let the last night pass with `null`) and apply the result to progress. */
export function closeCase(suspect: number | null): Verdict | null {
  const cur = run.value;
  if (!cur) return null;
  let verdict: Verdict | null = null;
  updateProgress((p) => {
    verdict = settleCase(p, cur, suspect);
    // The case is over and the killer is known either way: his traits go to the encyclopedia.
    for (const l of LAYERS) markTraitSeen(p, l, cur.cs.killer[l]);
  });
  return verdict;
}
