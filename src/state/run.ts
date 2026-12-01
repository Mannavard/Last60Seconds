import { signal } from '@preact/signals';
import { cycleMark, revealClues, takeEvidence, toggleStruck, type Clue } from '../core/caseGen';
import type { Rumor } from '../core/night';
import type { Observation } from '../core/observe';
import { markTraitSeen } from '../core/progress';
import { advanceNight, authority, createRun, nightRng, type Run, type RunContext } from '../core/run';
import { archive, archivePrice, interrogate, searchHome, type DayResult } from '../core/day';
import { BALANCE } from '../data/balance';
import { settleCase, type Verdict } from '../core/verdict';
import { caseById, COPYCAT_BASE, DAILY_MIN, isRevengeCase, isStoryCase, REVENGE_BASE, TRAINING_CASE } from '../data/cases';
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
  // Trust decides what you may do; the city's panic makes him jumpy; a returning killer brings his old file.
  const ctx: RunContext = caseId === TRAINING_CASE.id || caseId >= DAILY_MIN ? {} : { stars: p.stars, panic: p.panic };
  if (isRevengeCase(caseId)) {
    const f = p.fugitives.find((x) => x.n === caseId - REVENGE_BASE);
    if (f) ctx.fugitive = { killer: f.killer, revealed: f.revealed, marks: f.marks };
  }
  run.value = { ...createRun(info, seed, caseId === TRAINING_CASE.id ? BASE_POOL : pool, pact, ctx), tutorial: caseId === TRAINING_CASE.id, coachSeen: [] };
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
 * With everyone's traits open (the tutorial), a ✉ past the prepared papers is a fact about the killer.
 */
export function awardClues(count: number): Clue[] {
  const cur = run.value;
  if (!cur || count <= 0) return [];
  const cs = structuredClone(cur.cs);
  const clues: Clue[] = Array.from({ length: count }, (_, i): Clue => {
    const evidence = takeEvidence(cs);
    if (evidence) return { kind: 'evidence', evidence };
    return cs.open ? revealClues(nightRng(cur).fork(`clues-${i}`), cs, 1)[0] : { kind: 'surplus' };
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

/** Apply a day action to a copy of the run; keep it only if it worked. */
function dayAct(f: (r: Run) => DayResult): DayResult {
  const cur = run.value;
  if (!cur) return { ok: false, reason: 'Нет дела.' };
  const next: Run = structuredClone(cur);
  const res = f(next);
  if (res.ok) run.value = next;
  return res;
}

/** Day: interrogate someone (loud). */
export function dayAsk(index: number): DayResult {
  return dayAct((r) => interrogate(r, index));
}

/** Day: the archive or the expert (quiet, costs money). */
export function dayArchive(index: number, layer: LayerId): DayResult {
  const price = archivePrice(progress.value.panic);
  if (progress.value.budget < price) return { ok: false, reason: `Справка из архива стоит $${price}. Денег нет.` };
  const res = dayAct((r) => archive(r, index, layer));
  if (res.ok) updateProgress((p) => { p.budget = p.budget - price; });
  return res;
}

/** Day: search a home with a warrant (very loud). */
export function daySearch(index: number): DayResult {
  return dayAct((r) => searchHome(r, index));
}

/** Buy a warrant from the prosecutor, only while the bureau still trusts you enough. */
export function buyWarrant(): boolean {
  const cur = run.value;
  const price = BALANCE.day.warrantPrice;
  if (!cur || !authority(cur.stars).buyWarrant || progress.value.budget < price) return false;
  updateProgress((p) => { p.budget = p.budget - price; });
  run.value = { ...cur, warrants: cur.warrants + 1 };
  return true;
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
