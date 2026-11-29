import { describe, expect, it } from 'vitest';
import { defaultProgress } from '../src/core/progress';
import { createRun } from '../src/core/run';
import { REWARD, settleCase } from '../src/core/verdict';
import { CASES } from '../src/data/cases';

const fresh = () => createRun(CASES[0], 'verdict');

describe('settleCase', () => {
  it('right arrest pays a bonus per saved night and unlocks the next case', () => {
    const p = defaultProgress();
    const run = fresh();
    run.cs.night = 2;
    const v = settleCase(p, run, run.cs.killerIndex);
    expect(v).toMatchObject({ kind: 'solved', savedNights: 3, reward: REWARD.base + 3 * REWARD.perSavedNight });
    expect(p.budget).toBe(REWARD.base + 3 * REWARD.perSavedNight);
    expect(p.unlockedCase).toBe(2);
    expect(p.solvedCases).toEqual([1]);
    expect(p.stars).toBe(3);
  });

  it('wrong arrest costs money and a star; the third one ends the game', () => {
    const p = defaultProgress();
    const run = fresh();
    const innocent = (run.cs.killerIndex + 1) % run.cs.suspects.length;
    expect(settleCase(p, run, innocent)).toMatchObject({ kind: 'wrong', gameOver: false });
    expect(settleCase(p, run, innocent)).toMatchObject({ kind: 'wrong', gameOver: false });
    expect(settleCase(p, run, innocent)).toMatchObject({ kind: 'wrong', gameOver: true });
    expect(p.stars).toBe(0);
    expect(p.budget).toBe(-3 * REWARD.wrongArrest);
    expect(p.unlockedCase).toBe(1);
  });

  it('letting him go costs a star', () => {
    const p = defaultProgress();
    expect(settleCase(p, fresh(), null)).toMatchObject({ kind: 'escaped', gameOver: false });
    expect(p.stars).toBe(2);
  });
});
