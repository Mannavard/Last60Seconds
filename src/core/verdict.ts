import { isKiller, proofAgainst } from './caseGen';
import { BALANCE } from '../data/balance';
import { addFlag, gainShards, gainStar, hasTalent, loseStar, markSolved, offerPerks, type Progress } from './progress';
import { SHARDS } from '../data/memories';
import { FINAL_CASE, TRAINING_CASE } from '../data/cases';
import { Rng } from './rng';
import { CASES, COPYCAT_BASE, DAILY_MIN } from '../data/cases';
import { GOALS, PACT_REWARD, TROPHIES } from '../data/meta';
import type { Run } from './run';

/** Open-board cases (the tutorial) count as fully proven. */
const LAYERS_PROVEN = 4;

export const REWARD = { base: 1000, perSavedNight: 250, wrongArrest: 600, escaped: 300 } as const;

/** Every verdict, good or bad, brings memories back (`memories` = the flashes it unlocked). */
export type Verdict = (
  | { kind: 'solved'; caseId: number; suspect: number; reward: number; savedNights: number; flawless: boolean; ending: boolean; proof: number }
  | { kind: 'wrong'; caseId: number; suspect: number; penalty: number; gameOver: boolean }
  | { kind: 'escaped'; caseId: number; penalty: number; gameOver: boolean }
) & {
  memories: string[];
  /** Trophies taken from this killer and goals met (names, for the verdict screen). */
  trophies?: string[];
  goals?: string[];
};

/**
 * Close a case and apply its consequences to saved progress.
 * `suspect` = arrested index, or null if the player let the last night pass.
 */
export function settleCase(p: Progress, run: Run, suspect: number | null): Verdict {
  const { cs, caseId } = run;
  if (caseId === TRAINING_CASE.id) return settleTraining(p, run, suspect);
  p.closed += 1;
  // The tutorial forgives mistakes, and once it's closed it's done.
  const forgiving = Boolean(run.tutorial);
  if (run.tutorial) p.tutorialDone = true;
  if (run.deaths > 0) addFlag(p, 'died');
  if (suspect !== null && isKiller(cs, suspect)) {
    const savedNights = cs.maxNights - cs.night;
    const bonus = hasTalent(p, 'debtor') ? 300 : 0;
    // Right man, but how much of it holds up in court? Papers that prove his traits pay.
    const proof = cs.open ? LAYERS_PROVEN : proofAgainst(cs, suspect);
    const proofMul = BALANCE.proofReward[Math.min(proof, BALANCE.proofReward.length - 1)];
    const reward = bonus + Math.round((REWARD.base + REWARD.perSavedNight * savedNights) * (1 + PACT_REWARD * run.pact.length) * proofMul);
    p.budget += reward;
    if (caseId >= DAILY_MIN) {
      const best = p.daily[caseId];
      p.daily[caseId] = best === undefined ? cs.night : Math.min(best, cs.night);
    } else if (caseId > COPYCAT_BASE) {
      p.copycats = Math.max(p.copycats, caseId - COPYCAT_BASE);
    } else markSolved(p, caseId);
    // Not a single death in the trance: the bureau trusts you again.
    const flawless = run.deaths === 0 || (run.deaths === 1 && hasTalent(p, 'secondChance'));
    addFlag(p, 'solved');
    if (flawless) addFlag(p, 'flawless');
    for (const l of ['sense', 'phobia', 'pattern', 'tool'] as const) addFlag(p, `killer:${l}:${cs.killer[l]}`);
    // No proof — no trust: the bureau doesn't give a star back for a lucky guess.
    if (flawless && proof > 0) gainStar(p);
    offerPerks(p, new Rng(run.seed).fork('perks'));
    const ending = caseId === FINAL_CASE.id;
    if (ending) p.endingSeen = true;
    const memories = gainShards(p, SHARDS.solved);
    // A trophy from every kind of killer: his weapon and his habit.
    const trophies: string[] = [];
    for (const id of [`tool:${cs.killer.tool}`, `pattern:${cs.killer.pattern}`]) {
      const t = TROPHIES.find((x) => x.id === id);
      if (t && !p.trophies.includes(id)) {
        p.trophies.push(id);
        trophies.push(t.name);
      }
    }
    const goals = checkGoals(p, run, true, ending, memories);
    return { kind: 'solved', caseId, suspect, reward, savedNights, flawless, ending, proof, memories, trophies, goals };
  }
  if (suspect !== null) {
    addFlag(p, 'wrong');
    const penalty = hasTalent(p, 'calm') ? REWARD.wrongArrest / 2 : REWARD.wrongArrest;
    p.budget -= penalty;
    const memories = gainShards(p, SHARDS.wrongArrest);
    return { kind: 'wrong', caseId, suspect, penalty, gameOver: forgiving ? false : loseStar(p), memories };
  }
  addFlag(p, 'escaped');
  const penalty = hasTalent(p, 'calm') ? REWARD.escaped / 2 : REWARD.escaped;
  p.budget -= penalty;
  const memories = gainShards(p, SHARDS.escaped);
  return { kind: 'escaped', caseId, penalty, gameOver: forgiving ? false : loseStar(p), memories };
}

/** Mark newly met goals of "the case of a lifetime" and pay them in shards (memories go to `memories`). */
function checkGoals(p: Progress, run: Run, solved: boolean, ending: boolean, memories: string[]): string[] {
  const { cs, caseId } = run;
  const ctx = {
    solved,
    caseId,
    night: cs.night,
    deaths: run.deaths,
    facts: Object.keys(cs.revealed).length,
    interrogated: Object.keys(run.alibis).length > 0,
    tookUv: !!run.usedUv,
    pact: run.pact.length,
    flags: p.flags,
    copycats: p.copycats,
    storyDone: CASES.every((c) => p.solvedCases.includes(c.id)),
    ending,
    daily: caseId >= DAILY_MIN,
  };
  const met: string[] = [];
  for (const g of GOALS) {
    if (p.goals.includes(g.id) || !g.done(ctx)) continue;
    p.goals.push(g.id);
    met.push(`${g.text} (+${g.shards} оск.)`);
    memories.push(...gainShards(p, g.shards));
  }
  return met;
}

/** The training case: a lesson, not a case. A small budget to start with, then the office tour. */
function settleTraining(p: Progress, run: Run, suspect: number | null): Verdict {
  const first = !p.tutorialDone;
  p.tutorialDone = true;
  p.tourPending = first;
  if (suspect !== null && isKiller(run.cs, suspect)) {
    const reward = first ? 500 : 0;
    p.budget += reward;
    return { kind: 'solved', caseId: run.caseId, suspect, reward, savedNights: 0, flawless: run.deaths === 0, ending: false, proof: LAYERS_PROVEN, memories: [] };
  }
  if (suspect !== null) return { kind: 'wrong', caseId: run.caseId, suspect, penalty: 0, gameOver: false, memories: [] };
  return { kind: 'escaped', caseId: run.caseId, penalty: 0, gameOver: false, memories: [] };
}
