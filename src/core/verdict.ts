import { isKiller } from './caseGen';
import { gainStar, loseStar, markSolved, offerPerks, type Progress } from './progress';
import { Rng } from './rng';
import { COPYCAT_BASE, DAILY_MIN, THREAT_REWARD, THREATS } from '../data/cases';
import type { Run } from './run';

export const REWARD = { base: 1000, perSavedNight: 250, wrongArrest: 600, escaped: 300 } as const;

export type Verdict =
  | { kind: 'solved'; caseId: number; suspect: number; reward: number; savedNights: number; flawless: boolean }
  | { kind: 'wrong'; caseId: number; suspect: number; penalty: number; gameOver: boolean }
  | { kind: 'escaped'; caseId: number; penalty: number; gameOver: boolean };

/**
 * Close a case and apply its consequences to saved progress.
 * `suspect` = arrested index, or null if the player let the last night pass.
 */
export function settleCase(p: Progress, run: Run, suspect: number | null): Verdict {
  const { cs, caseId } = run;
  if (suspect !== null && isKiller(cs, suspect)) {
    const savedNights = cs.maxNights - cs.night;
    const reward = Math.round((REWARD.base + REWARD.perSavedNight * savedNights) * (1 + THREAT_REWARD * run.threat));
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
    const flawless = run.deaths === 0;
    if (flawless) gainStar(p);
    offerPerks(p, new Rng(run.seed).fork('perks'));
    return { kind: 'solved', caseId, suspect, reward, savedNights, flawless };
  }
  if (suspect !== null) {
    p.budget -= REWARD.wrongArrest;
    return { kind: 'wrong', caseId, suspect, penalty: REWARD.wrongArrest, gameOver: loseStar(p) };
  }
  p.budget -= REWARD.escaped;
  return { kind: 'escaped', caseId, penalty: REWARD.escaped, gameOver: loseStar(p) };
}
