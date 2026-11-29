import { isKiller } from './caseGen';
import { loseStar, markSolved, type Progress } from './progress';
import type { Run } from './run';

export const REWARD = { base: 1000, perSavedNight: 250, wrongArrest: 600, escaped: 300 } as const;

export type Verdict =
  | { kind: 'solved'; caseId: number; suspect: number; reward: number; savedNights: number }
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
    const reward = REWARD.base + REWARD.perSavedNight * savedNights;
    p.budget += reward;
    markSolved(p, caseId);
    return { kind: 'solved', caseId, suspect, reward, savedNights };
  }
  if (suspect !== null) {
    p.budget -= REWARD.wrongArrest;
    return { kind: 'wrong', caseId, suspect, penalty: REWARD.wrongArrest, gameOver: loseStar(p) };
  }
  p.budget -= REWARD.escaped;
  return { kind: 'escaped', caseId, penalty: REWARD.escaped, gameOver: loseStar(p) };
}
