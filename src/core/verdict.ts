import { isKiller } from './caseGen';
import { addFlag, gainShards, gainStar, hasTalent, loseStar, markSolved, offerPerks, type Progress } from './progress';
import { SHARDS } from '../data/memories';
import { FINAL_CASE } from '../data/cases';
import { Rng } from './rng';
import { COPYCAT_BASE, DAILY_MIN, THREAT_REWARD, THREATS } from '../data/cases';
import type { Run } from './run';

export const REWARD = { base: 1000, perSavedNight: 250, wrongArrest: 600, escaped: 300 } as const;

/** Every verdict, good or bad, brings memories back (`memories` = the flashes it unlocked). */
export type Verdict = (
  | { kind: 'solved'; caseId: number; suspect: number; reward: number; savedNights: number; flawless: boolean; ending: boolean }
  | { kind: 'wrong'; caseId: number; suspect: number; penalty: number; gameOver: boolean }
  | { kind: 'escaped'; caseId: number; penalty: number; gameOver: boolean }
) & { memories: string[] };

/**
 * Close a case and apply its consequences to saved progress.
 * `suspect` = arrested index, or null if the player let the last night pass.
 */
export function settleCase(p: Progress, run: Run, suspect: number | null): Verdict {
  const { cs, caseId } = run;
  p.closed += 1;
  if (run.deaths > 0) addFlag(p, 'died');
  if (suspect !== null && isKiller(cs, suspect)) {
    const savedNights = cs.maxNights - cs.night;
    const bonus = hasTalent(p, 'debtor') ? 300 : 0;
    const reward = bonus + Math.round((REWARD.base + REWARD.perSavedNight * savedNights) * (1 + THREAT_REWARD * run.threat));
    p.budget += reward;
    if (caseId >= DAILY_MIN) {
      const best = p.daily[caseId];
      p.daily[caseId] = best === undefined ? cs.night : Math.min(best, cs.night);
    } else if (caseId > COPYCAT_BASE) {
      p.copycats = Math.max(p.copycats, caseId - COPYCAT_BASE);
      // Beating a copycat at your top threat opens the next one.
      if (run.threat >= p.maxThreat) p.maxThreat = Math.min(THREATS.length - 1, p.maxThreat + 1);
    } else markSolved(p, caseId);
    // Not a single death in the trance: the bureau trusts you again.
    const flawless = run.deaths === 0 || (run.deaths === 1 && hasTalent(p, 'secondChance'));
    addFlag(p, 'solved');
    if (flawless) addFlag(p, 'flawless');
    for (const l of ['sense', 'phobia', 'pattern', 'tool'] as const) addFlag(p, `killer:${l}:${cs.killer[l]}`);
    if (flawless) gainStar(p);
    offerPerks(p, new Rng(run.seed).fork('perks'));
    const ending = caseId === FINAL_CASE.id;
    if (ending) p.endingSeen = true;
    const memories = gainShards(p, SHARDS.solved);
    return { kind: 'solved', caseId, suspect, reward, savedNights, flawless, ending, memories };
  }
  if (suspect !== null) {
    addFlag(p, 'wrong');
    const penalty = hasTalent(p, 'calm') ? REWARD.wrongArrest / 2 : REWARD.wrongArrest;
    p.budget -= penalty;
    const memories = gainShards(p, SHARDS.wrongArrest);
    return { kind: 'wrong', caseId, suspect, penalty, gameOver: loseStar(p), memories };
  }
  addFlag(p, 'escaped');
  const penalty = hasTalent(p, 'calm') ? REWARD.escaped / 2 : REWARD.escaped;
  p.budget -= penalty;
  const memories = gainShards(p, SHARDS.escaped);
  return { kind: 'escaped', caseId, penalty, gameOver: loseStar(p), memories };
}
