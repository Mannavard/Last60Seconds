import { signal } from '@preact/signals';
import { cycleLook, cycleMark, revealClues, takeEvidence, takeNote, toggleStruck, type Clue, type LookId } from '../core/caseGen';
import type { Rumor } from '../core/night';
import type { Observation } from '../core/observe';
import { difficultyOf, markTraitSeen, talents } from '../core/progress';
import { advanceNight, createRun, nightRng, type Run, type RunContext } from '../core/run';
import { askArchive, showPhotos, interrogate, observe, searchHome, takeSample, type DayCosts, type DayResult } from '../core/day';
import { recordScene, sendToLab, type LabResult, type Scene } from '../core/court';
import type { Handled } from '../core/lures';
import { askConsent, present, type Shown } from '../core/interrogation';
import { petition } from '../core/warrant';
import type { Protocol } from '../core/witness';
import type { Blood, ScenePiece } from '../data/court';
import type { House } from '../core/types';
import { dayCosts } from '../core/mods';
import { settleCase, type Verdict } from '../core/verdict';
import { buildReport } from '../core/report';
import { knownHint, caseById, COPYCAT_BASE, DAILY_MIN, FINAL_CASE, isRevengeCase, isStoryCase, isTestCase, REVENGE_BASE, TRAINING_CASE } from '../data/cases';
import { BALANCE } from '../data/balance';
import { isArchiveCase } from '../data/archive';
import { Rng } from '../core/rng';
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
  // Copycats take the pact you chose; later story cases come with their own conditions.
  const pact = info.pact ? [...info.pact] : caseId > COPYCAT_BASE && caseId < DAILY_MIN && !isTestCase(caseId) && !isArchiveCase(caseId) ? [...p.pact] : [];
  const seed = caseId === TRAINING_CASE.id ? 'training' : caseId >= DAILY_MIN ? `daily-${caseId}` : `${caseId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  // The training case is the tutorial, every time it's played.
  // Trust decides what you may do; the city's panic makes him jumpy; a returning killer brings his old file.
  const ctx: RunContext = caseId === TRAINING_CASE.id || caseId >= DAILY_MIN ? {} : { stars: p.stars, panic: p.panic };
  if (isRevengeCase(caseId)) {
    const f = p.fugitives.find((x) => x.n === caseId - REVENGE_BASE);
    if (f) ctx.fugitive = { killer: f.killer, revealed: f.revealed, marks: f.marks };
  }
  if (caseId !== TRAINING_CASE.id && caseId < DAILY_MIN) ctx.moreSuspects = difficultyOf(p).moreSuspects;
  ctx.inside = hidesInside(info, seed, p.solvedCases.length);
  const token = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const made = createRun(info, seed, caseId === TRAINING_CASE.id ? BASE_POOL : pool, pact, ctx);
  // The lab works with what it has today (data/lab.ts): an upgrade bought mid-case waits for the next one.
  // The lesson is the same for everyone: no upgrades.
  if (p.lab?.length && !made.cs.lesson) made.cs.kit = [...p.lab];
  run.value = { ...made, token, tutorial: caseId === TRAINING_CASE.id, coachSeen: [], knew: [...p.seenTraits] };
  const known = knownHint(info);
  if (known) {
    const { layer, trait } = known;
    updateProgress((p) => markTraitSeen(p, layer, trait));
  }
}

/**
 * Does this killer wait inside the houses (Part 46)? A test case says so; the lesson and the last
 * case never; otherwise, once you've solved a few, some cases are like that — fixed by the seed.
 */
function hidesInside(info: { id: number; inside?: boolean }, seed: string, solved: number): boolean {
  if (info.inside !== undefined) return info.inside;
  if (info.id === TRAINING_CASE.id || info.id === FINAL_CASE.id || isTestCase(info.id)) return false;
  if (solved < BALANCE.inside.from) return false;
  return new Rng(seed).fork('inside').chance(BALANCE.inside.chance);
}

export function nextNight(): void {
  if (run.value) run.value = advanceNight(run.value);
}

export function endRun(): void {
  run.value = null;
}

/** Remember a sign the player heard at the door (shown in the journal). */
export function recordRumor(r: Rumor): void {
  const cur = run.value;
  if (!cur) return;
  run.value = {
    ...cur,
    rumors: [...cur.rumors, { night: cur.cs.night, layer: r.layer, traitId: r.traitId, text: r.text, hint: r.hint, sure: r.sure }],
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

/** Journal tap on his height or sex: nothing → ✓ → ✗ → nothing. */
export function toggleLook(look: LookId, value: string): void {
  const cur = run.value;
  if (!cur) return;
  const cs = structuredClone(cur.cs);
  cycleLook(cs, look, value);
  run.value = { ...cur, cs };
}

/**
 * Found ✉: the next bundle of papers about the people on the board.
 * In the lesson, a ✉ past the prepared papers is a fact about the killer.
 */
export function awardClues(count: number): Clue[] {
  const cur = run.value;
  if (!cur || count <= 0) return [];
  const cs = structuredClone(cur.cs);
  const clues: Clue[] = Array.from({ length: count }, (_, i): Clue => {
    const evidence = takeEvidence(cs);
    if (evidence) return { kind: 'evidence', evidence };
    return cur.tutorial ? revealClues(nightRng(cur).fork(`clues-${i}`), cs, 1)[0] : { kind: 'surplus' };
  });
  run.value = { ...cur, cs };
  updateProgress((p) => {
    for (const c of clues) if (c.kind === 'trait') markTraitSeen(p, c.layer, cs.killer[c.layer]);
    p.budget += clues.filter((c) => c.kind === 'surplus').length * 100;
  });
  return clues;
}

/** Found notes about fears (the second find in a house): each makes someone's fear known. */
export function awardNotes(count: number): Clue[] {
  const cur = run.value;
  if (!cur || count <= 0) return [];
  const cs = structuredClone(cur.cs);
  const out: Clue[] = [];
  for (let i = 0; i < count; i++) {
    const note = takeNote(cs);
    if (note) out.push({ kind: 'evidence', evidence: note });
  }
  run.value = { ...cur, cs };
  return out;
}

/** The UV lamp was used in this case (the "without UV" goal). */
export function markUvUsed(): void {
  const cur = run.value;
  if (cur && !cur.usedUv) run.value = { ...cur, usedUv: true };
}

/** The player died tonight (a flawless case wins a star back). */
export function recordDeath(): void {
  const cur = run.value;
  if (cur) run.value = { ...cur, deaths: cur.deaths + 1, diedNights: [...(cur.diedNights ?? []), cur.cs.night] };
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

/** What day actions cost right now (perks, talents). */
export function currentDayCosts(): DayCosts {
  return dayCosts(progress.value.perks, talents(progress.value));
}

/** Day: watch someone from a distance (quiet). */
export function dayWatch(index: number): DayResult {
  return dayAct((r) => observe(r, index, currentDayCosts()));
}

/** Day: interrogate someone (loud). */
export function dayAsk(index: number): DayResult {
  return dayAct((r) => interrogate(r, index, currentDayCosts()));
}

/** Day: search a home with a warrant (very loud). */
export function daySearch(index: number): DayResult {
  return dayAct((r) => searchHome(r, index, currentDayCosts()));
}

/** Day: a petition to the prosecutor for a warrant on this person's home (a refusal costs nothing). */
export function dayPetition(index: number): { text: string; signed: boolean; fled: boolean } {
  const cur = run.value;
  if (!cur) return { text: '', signed: false, fled: false };
  const next: Run = structuredClone(cur);
  const { answer, fled } = petition(next, index, progress.value.perks.includes('friendlyWarrant'));
  run.value = next;
  return { ...answer, fled };
}

/** The interrogation room: may the agent look around this person's home (core/interrogation.ts)? */
export function dayConsent(index: number): { agreed: boolean; text: string } {
  const next: Run = structuredClone(run.value!);
  const res = askConsent(next, index);
  run.value = next;
  return res;
}

/** The interrogation room: put a paper on the table. */
export function dayPresent(index: number, id: string): Shown {
  const next: Run = structuredClone(run.value!);
  const res = present(next, index, id);
  if (res.ok) run.value = next;
  return res;
}

/** Day: a sample for the lab (quiet): blood group and prints. */
export function daySample(index: number): DayResult {
  return dayAct((r) => takeSample(r, index, currentDayCosts()));
}

/** Day: six photos for an old file's witness, one of them this person. */
export function dayLineup(p: Protocol, index: number): DayResult {
  return dayAct((r) => showPhotos(r, p, index));
}

/** Day: ask Арчи to dig out the papers of those years on someone (quiet, one between dives). */
export function dayArchive(index: number): DayResult {
  return dayAct((r) => askArchive(r, index));
}

/** Tonight he did his thing in the house: the case keeps it. */
export function keepScene(house: House, scene: Scene, victim: Blood): void {
  const cur = run.value;
  if (!cur) return;
  const cs = structuredClone(cur.cs);
  recordScene(cs, cs.night, house, scene, victim);
  run.value = { ...cur, cs };
}

/** The dive's marks: re-checked by the lab today, kept by the case. */
export function labSend(
  house: House, scene: Scene | null, victim: Blood, pieces: readonly ScenePiece[], handled: readonly Handled[] = [], fire: readonly (readonly number[])[] | null = null,
): LabResult[] {
  const cur = run.value;
  if (!cur) return [];
  const cs = structuredClone(cur.cs);
  // Re-checked today, years later: what didn't last is gone (the seed decides, so a replay of the dive can't reroll it).
  const out = sendToLab(cs, cs.night, house, scene, victim, pieces, new Rng(cur.seed).fork(`lab-${cs.night}`), handled, fire);
  run.value = { ...cur, cs };
  return out;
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
    const before = { n: p.lastCase?.n ?? 0, stars: p.stars, panic: p.panic, knew: cur.knew ?? [...p.seenTraits] };
    verdict = settleCase(p, cur, suspect);
    p.lastCase = buildReport(before, p, cur, verdict);
    // The case is over and the killer is known either way: his traits go to the encyclopedia.
    for (const l of LAYERS) markTraitSeen(p, l, cur.cs.killer[l]);
  });
  return verdict;
}
