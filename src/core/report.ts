import { pickedTrait } from './caseGen';
import type { Run } from './run';
import type { Verdict } from './verdict';
import { isArchiveCase } from '../data/archive';
import { COPYCAT_BASE, DAILY_MIN, FINAL_CASE, caseById, isRevengeCase, isTestCase, TRAINING_CASE } from '../data/cases';
import { LAYERS, type Killer } from '../data/traits';

export type CaseSort = 'training' | 'story' | 'copycat' | 'daily' | 'revenge' | 'final' | 'test' | 'archive';

/**
 * What the people of the bureau know about the last closed case: the report, the autopsy,
 * the papers and the dive record. Their reactions are picked from this (docs/PEOPLE_VOICES.md).
 */
export interface CaseReport {
  /** Grows with every closed case: a reaction to report n is new until heard. */
  n: number;
  caseId: number;
  sort: CaseSort;
  title: string;
  kind: Verdict['kind'];
  /** `she`: the person is a woman (for the words around the name). */
  killer: { name: string; job: string; she: boolean } & Killer;
  /** The innocent who was arrested. */
  wrong?: { name: string; job: string; she: boolean };
  deaths: number;
  /** The night the case was closed on, out of how many. */
  night: number;
  maxNights: number;
  proof: number;
  /** Money made (negative: the cut). */
  reward: number;
  flawless: boolean;
  /** The killer's traits that weren't in the encyclopedia before this case ("layer:id"). */
  newTraits: string[];
  /** Journal: layers read right / wrong (facts given by the briefing don't count). */
  guessed: number;
  misread: number;
  interrogated: number;
  searched: number;
  usedUv: boolean;
  inside: boolean;
  starsBefore: number;
  starsAfter: number;
  panicBefore: number;
  panicAfter: number;
  fugitive: boolean;
  serviceEnd: 'dismissed' | 'completed' | null;
  memories: number;
  trophies: number;
  goals: number;
  /** How alarmed he was by the end, %. */
  alert: number;
}

export function caseSort(caseId: number): CaseSort {
  if (caseId === TRAINING_CASE.id) return 'training';
  if (caseId === FINAL_CASE.id) return 'final';
  if (caseId >= DAILY_MIN) return 'daily';
  if (isRevengeCase(caseId)) return 'revenge';
  if (isTestCase(caseId)) return 'test';
  if (isArchiveCase(caseId)) return 'archive';
  if (caseId > COPYCAT_BASE) return 'copycat';
  return 'story';
}

const WOMEN_JOBS = /(сестра|швея|ница|иха)$/;

/** Suspects are "И. Фамилия, job": a woman's surname ends in -а/-я, or her job gives it away. */
export function isWoman(name: string, job: string): boolean {
  const surname = name.split(' ').pop() ?? '';
  return /[ая]$/.test(surname) || WOMEN_JOBS.test(job);
}

/** What progress looked like right before the verdict was applied. */
export interface Before {
  n: number;
  stars: number;
  panic: number;
  /** The encyclopedia when the case began. */
  knew: readonly string[];
}

export function buildReport(before: Before, after: { stars: number; panic: number }, run: Run, v: Verdict): CaseReport {
  const { cs } = run;
  const k = cs.suspects[cs.killerIndex];
  let guessed = 0;
  let misread = 0;
  for (const l of LAYERS) {
    if (cs.revealed[l]) continue;
    const g = pickedTrait(cs, l);
    if (g === cs.killer[l]) guessed++;
    else if (g) misread++;
  }
  const arrested = v.kind === 'wrong' ? cs.suspects[v.suspect] : null;
  return {
    n: before.n + 1,
    caseId: v.caseId,
    sort: caseSort(v.caseId),
    title: caseById(v.caseId).title,
    kind: v.kind,
    killer: { name: k.name, job: k.job, she: k.she ?? isWoman(k.name, k.job), ...cs.killer },
    ...(arrested ? { wrong: { name: arrested.name, job: arrested.job, she: arrested.she ?? isWoman(arrested.name, arrested.job) } } : {}),
    deaths: run.deaths,
    night: cs.night,
    maxNights: cs.maxNights,
    proof: v.kind === 'solved' ? v.proof : 0,
    reward: v.kind === 'solved' ? v.reward : -v.penalty,
    flawless: run.deaths === 0,
    newTraits: LAYERS.map((l) => `${l}:${cs.killer[l]}`).filter((t) => !before.knew.includes(t)),
    guessed,
    misread,
    interrogated: run.interrogated.length,
    searched: run.searched.length,
    usedUv: Boolean(run.usedUv),
    inside: Boolean(run.inside),
    starsBefore: before.stars,
    starsAfter: after.stars,
    panicBefore: before.panic,
    panicAfter: after.panic,
    fugitive: Boolean(v.fugitive),
    serviceEnd: v.service?.end ?? null,
    memories: v.memories.length,
    trophies: v.trophies?.length ?? 0,
    goals: v.goals?.length ?? 0,
    alert: run.alert,
  };
}
