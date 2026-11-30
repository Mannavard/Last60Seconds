import { signal } from '@preact/signals';
import { revealClues, toggleGuess, toggleStruck, type Clue } from '../core/caseGen';
import type { Rumor } from '../core/night';
import type { Observation } from '../core/observe';
import { markTraitSeen } from '../core/progress';
import { advanceNight, createRun, nightRng, type Run } from '../core/run';
import { settleCase, type Verdict } from '../core/verdict';
import { caseById } from '../data/cases';
import { LAYERS, type LayerId } from '../data/traits';
import { updateProgress } from './progress';

/** The case being played right now (null outside a case). */
export const run = signal<Run | null>(null);

export function startRun(caseId: number): void {
  const info = caseById(caseId);
  run.value = createRun(info, `${caseId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);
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

/** The player's guess for a layer (tap again to clear). */
export function setGuess(layer: LayerId, traitId: string): void {
  const cur = run.value;
  if (!cur) return;
  const cs = structuredClone(cur.cs);
  toggleGuess(cs, layer, traitId);
  run.value = { ...cur, cs };
}

/** Turn evidence into confirmed traits for this case and the encyclopedia. */
export function awardClues(count: number): Clue[] {
  const cur = run.value;
  if (!cur || count <= 0) return [];
  const cs = structuredClone(cur.cs);
  const clues = revealClues(nightRng(cur).fork('clues'), cs, count);
  run.value = { ...cur, cs };
  updateProgress((p) => {
    for (const c of clues) if (c.kind === 'trait') markTraitSeen(p, c.layer, cs.killer[c.layer]);
    p.budget += clues.filter((c) => c.kind === 'surplus').length * 100;
  });
  return clues;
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
