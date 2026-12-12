import { isKiller, pickedTrait, proofAgainst } from './caseGen';
import { BALANCE } from '../data/balance';
import { addFlag, addPanic, gainShards, gainStar, hasTalent, loseStar, markSolved, offerPerks, type CaseFile, type Progress } from './progress';
import { SHARDS } from '../data/memories';
import { archiveFlag, isArchiveCase } from '../data/archive';
import { caseById, FINAL_CASE, isRevengeCase, isTestCase, REVENGE_BASE, TRAINING_CASE } from '../data/cases';
import { LAYERS } from '../data/traits';
import { Rng } from './rng';
import { CASES, COPYCAT_BASE, DAILY_MIN } from '../data/cases';
import { GOALS, PACT_REWARD, TROPHIES } from '../data/meta';
import type { Run } from './run';
import { caseVerdict, convicted, courtOn, courtScore, credits, haulOf, type CourtOutcome } from './court';

/** The lesson counts as fully proven. */
const LAYERS_PROVEN = 4;

export const REWARD = { base: 1000, perSavedNight: 250, wrongArrest: 600, escaped: 300 } as const;

/** Every verdict, good or bad, brings memories back (`memories` = the flashes it unlocked). */
export type Verdict = (
  | { kind: 'solved'; caseId: number; suspect: number; reward: number; savedNights: number; flawless: boolean; ending: boolean; proof: number; court?: CourtOutcome; episodes?: { proven: number; total: number }; haul?: string[]; credit?: { text: string; weight: number }[] }
  | { kind: 'wrong'; caseId: number; suspect: number; penalty: number; gameOver: boolean }
  | { kind: 'escaped'; caseId: number; penalty: number; gameOver: boolean }
) & {
  memories: string[];
  /** Trophies taken from this killer and goals met (names, for the verdict screen). */
  trophies?: string[];
  goals?: string[];
  /** The city's panic after this case, and whether this killer will be back. */
  panic?: number;
  fugitive?: boolean;
  /** Reputation and panic before this case was settled: the result screen shows what changed. */
  starsBefore?: number;
  panicBefore?: number;
  /** The service (run) as it stands after this case; `end` is set when it just ended. */
  service?: { number: number; cases: number; caught: number; lost: number; end: 'dismissed' | 'completed' | null; shards: number };
};

/**
 * Close a case and apply its consequences to saved progress.
 * `suspect` = arrested index, or null if the player let the last night pass.
 */
export function settleCase(p: Progress, run: Run, suspect: number | null): Verdict {
  const before = { starsBefore: p.stars, panicBefore: p.panic };
  if (run.caseId === TRAINING_CASE.id) {
    const t = settleTraining(p, run, suspect);
    if (t.kind === 'solved') fileCase(p, run, t);
    return { ...t, ...before };
  }
  const v = settle(p, run, suspect);
  if (v.kind === 'solved') fileCase(p, run, v);
  return run.tutorial || run.caseId >= DAILY_MIN ? { ...v, ...before } : { ...v, ...afterCase(p, run, v), ...before };
}

/** Cases that stay on the shelf keep a record of how they were closed (the last time). */
function fileCase(p: Progress, run: Run, v: Verdict & { kind: 'solved' }): void {
  const id = run.caseId;
  const kept = id === TRAINING_CASE.id || id === FINAL_CASE.id || isArchiveCase(id) || CASES.some((c) => c.id === id);
  if (!kept) return;
  const { cs } = run;
  const who = cs.suspects[cs.killerIndex];
  const debrief = Object.fromEntries(LAYERS.map((l) => {
    const real = cs.killer[l] as string;
    const guess = pickedTrait(cs, l);
    const status = cs.revealed[l] ? 'fact' : !guess ? 'none' : guess === real ? 'right' : 'wrong';
    return [l, status === 'wrong' ? { status, guess: guess! } : { status }];
  })) as CaseFile['debrief'];
  p.caseFiles = {
    ...(p.caseFiles ?? {}),
    [id]: {
      name: who.name, job: who.job, tint: who.tint, she: Boolean(who.she), height: who.height ?? 'mid', killer: { ...cs.killer }, debrief,
      dives: cs.night, maxDives: cs.maxNights, died: [...(run.diedNights ?? [])], reward: v.reward, proof: v.proof,
    },
  };
}

/**
 * What a case leaves behind in the service: panic, a killer who will be back,
 * and the service itself (dismissed after the last star, or the term is up).
 */
function afterCase(p: Progress, run: Run, v: Verdict): Pick<Verdict, 'panic' | 'fugitive' | 'service' | 'memories'> {
  const solved = v.kind === 'solved';
  for (const f of p.fugitives) f.dueIn -= 1;
  let title = caseById(run.caseId).title;
  if (isRevengeCase(run.caseId)) {
    const n = run.caseId - REVENGE_BASE;
    const old = p.fugitives.find((f) => f.n === n);
    if (old) title = old.title;
    p.fugitives = p.fugitives.filter((f) => f.n !== n);
  }
  // Acquitted: the right man walks out of court — the city knows, and he'll be back.
  const walks = v.kind === 'solved' && v.court === 'acquitted';
  if (walks) addPanic(p, 1);
  else if (solved && v.court) addPanic(p, convicted(v.court) ? (run.revenge ? -2 : -1) : 0);
  else if (solved) addPanic(p, run.revenge ? -2 : v.proof > 0 ? -1 : 0);
  else addPanic(p, 1);
  let fugitive = false;
  if ((!solved || walks) && run.caseId !== FINAL_CASE.id) {
    const { dueMin, dueMax } = BALANCE.revenge;
    const n = ++p.service.fugitivesSeen;
    p.fugitives.push({
      n, title, killer: { ...run.cs.killer }, revealed: LAYERS.filter((l) => run.cs.revealed[l]), marks: { ...run.cs.marks },
      dueIn: new Rng(run.seed).fork('fugitive').int(dueMin, dueMax),
    });
    fugitive = true;
  }
  const sv = p.service;
  sv.cases += 1;
  if (solved && !walks) sv.caught += 1;
  else sv.lost += 1;
  const gameOver = v.kind !== 'solved' && v.gameOver;
  let shards = 0;
  const memories = [...v.memories];
  if (gameOver) {
    sv.ended = 'dismissed';
    addFlag(p, 'dismissed');
  } else if (sv.cases >= BALANCE.service.cases) {
    sv.ended = 'completed';
    shards = BALANCE.service.completeShards;
    memories.push(...gainShards(p, shards));
    addFlag(p, 'served');
  }
  return { panic: p.panic, fugitive, memories, service: { number: sv.number, cases: sv.cases, caught: sv.caught, lost: sv.lost, end: sv.ended, shards } };
}

function settle(p: Progress, run: Run, suspect: number | null): Verdict {
  const { cs, caseId } = run;
  p.closed += 1;
  // The tutorial forgives mistakes, and once it's closed it's done.
  // The case of the day is a contest, not a service: it never costs a star.
  const forgiving = Boolean(run.tutorial) || caseId >= DAILY_MIN || isTestCase(caseId);
  if (run.tutorial) p.tutorialDone = true;
  if (run.deaths > 0) addFlag(p, 'died');
  if (suspect !== null && isKiller(cs, suspect)) {
    const savedNights = cs.maxNights - cs.night;
    const bonus = hasTalent(p, 'debtor') ? 300 : 0;
    // Right man, but how much of it holds up in court? With the court (core/court.ts): its four questions.
    // Old saves: his file fits the journal, a hint, the weapon.
    const court = courtOn(run);
    // With the court the case goes as it stands: what wasn't searched for before the arrest isn't in it.
    const proof = court ? courtScore(cs, run, suspect) : proofAgainst(cs, suspect);
    const judged = court ? caseVerdict(cs, run, suspect) : undefined;
    const outcome = judged?.outcome;
    const revengeMul = run.revenge ? BALANCE.revenge.reward : 1;
    const pact = 1 + PACT_REWARD * run.pact.length;
    // With the court nothing is cut: the right arrest pays its base, and every proven thing adds to it by its weight.
    const pay = BALANCE.court.pay;
    const credit = court ? credits(cs, run, suspect) : undefined;
    const reward = bonus + Math.round(court
      ? (pay.base + pay.perSaved * savedNights) * pact * (1 + pay.perWeight * proof) * revengeMul
      : (REWARD.base + REWARD.perSavedNight * savedNights) * pact * BALANCE.proofReward[Math.min(proof, BALANCE.proofReward.length - 1)] * revengeMul);
    p.budget += reward;
    if (caseId >= DAILY_MIN) {
      const best = p.daily[caseId];
      p.daily[caseId] = best === undefined ? cs.night : Math.min(best, cs.night);
    } else if (isTestCase(caseId)) {
      // A test case: nothing to unlock.
    } else if (isArchiveCase(caseId)) {
      // An old real case: solved once, its true story is yours to read (and the next one opens).
      addFlag(p, archiveFlag(caseId));
    } else if (isRevengeCase(caseId)) {
      addFlag(p, 'revenge');
    } else if (caseId > COPYCAT_BASE) {
      p.copycats = Math.max(p.copycats, caseId - COPYCAT_BASE);
    } else markSolved(p, caseId);
    // Not a single death in the dive: the bureau trusts you again.
    const flawless = run.deaths === 0 || (run.deaths === 1 && hasTalent(p, 'secondChance'));
    addFlag(p, 'solved');
    if (flawless) addFlag(p, 'flawless');
    for (const l of ['sense', 'phobia', 'pattern', 'tool'] as const) addFlag(p, `killer:${l}:${cs.killer[l]}`);
    // No proof — no trust: the bureau doesn't give a star back for a lucky guess (with the court: only for a conviction).
    if (flawless && (outcome ? convicted(outcome) : proof > 0)) gainStar(p);
    // Life: the court's best word — the bureau's lab gets a grant (data/lab.ts).
    if (outcome === 'life') p.grants = (p.grants ?? 0) + 1;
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
    return { kind: 'solved', caseId, suspect, reward, savedNights, flawless, ending, proof, ...(judged ? { court: judged.outcome, episodes: { proven: judged.proven, total: judged.total } } : {}), ...(court ? { haul: haulOf(cs, suspect), credit } : {}), memories, trophies, goals };
  }
  // A story case lost: its folder comes back stamped «ПОВТОРНО».
  if (caseId < COPYCAT_BASE && !isArchiveCase(caseId) && !p.solvedCases.includes(caseId)) addFlag(p, `failed:${caseId}`);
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
    interrogated: run.interrogated.length > 0,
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

/** The training case: a lesson, not a case. A small budget to start with the first time. */
function settleTraining(p: Progress, run: Run, suspect: number | null): Verdict {
  const first = !p.tutorialDone;
  p.tutorialDone = true;
  if (suspect !== null && isKiller(run.cs, suspect)) {
    const reward = first ? 500 : 0;
    p.budget += reward;
    // No hearing in the lesson, but the case as it was built: what the court would have made of it.
    const judged = courtOn(run) ? caseVerdict(run.cs, run, suspect) : undefined;
    const court = judged ? { court: judged.outcome, episodes: { proven: judged.proven, total: judged.total }, haul: haulOf(run.cs, suspect), credit: credits(run.cs, run, suspect) } : {};
    return { kind: 'solved', caseId: run.caseId, suspect, reward, savedNights: 0, flawless: run.deaths === 0, ending: false, proof: LAYERS_PROVEN, memories: [], ...court };
  }
  if (suspect !== null) return { kind: 'wrong', caseId: run.caseId, suspect, penalty: 0, gameOver: false, memories: [] };
  return { kind: 'escaped', caseId: run.caseId, penalty: 0, gameOver: false, memories: [] };
}
