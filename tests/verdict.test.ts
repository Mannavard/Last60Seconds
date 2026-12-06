import { describe, expect, it } from 'vitest';
import { defaultProgress } from '../src/core/progress';
import { createRun } from '../src/core/run';
import { cycleMark, seePhobia } from '../src/core/caseGen';
import { REWARD, settleCase } from '../src/core/verdict';
import { CASES } from '../src/data/cases';
import { BALANCE } from '../src/data/balance';
import { proveInCourt } from './helpers/court';

const fresh = () => createRun(CASES[0], 'verdict');
/** His profile in the journal and all the papers found: the arrest is well proven. */
const proven = () => {
  const r = fresh();
  r.cs.found = r.cs.deck.map((e) => e.id);
  for (const l of ['sense', 'phobia', 'pattern', 'tool'] as const) if (!r.cs.revealed[l]) cycleMark(r.cs, l, r.cs.killer[l]);
  seePhobia(r.cs, r.cs.killerIndex);
  return proveInCourt(r);
};

describe('settleCase', () => {
  it('right arrest pays a bonus per saved night and unlocks the next case', () => {
    const p = defaultProgress();
    const run = proven();
    run.cs.night = 2;
    const v = settleCase(p, run, run.cs.killerIndex);
    // Nothing cut: the pay for the arrest, and every proven thing adds its weight on top.
    const pay = BALANCE.court.pay;
    const want = Math.round((pay.base + 3 * pay.perSaved) * (1 + pay.perWeight * (v.kind === 'solved' ? v.proof : 0)));
    expect(v).toMatchObject({ kind: 'solved', savedNights: 3, reward: want, court: 'life' });
    expect(want).toBeGreaterThanOrEqual(REWARD.base + 3 * REWARD.perSavedNight);
    expect(p.budget).toBe(want);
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

  it('a right arrest with nothing for the court: acquitted, pays little, no star, and he walks', () => {
    const p = defaultProgress();
    p.stars = 2;
    const run = fresh();
    run.cs.night = 2;
    // His home was searched before, and nothing turned up.
    run.searched = [run.cs.killerIndex];
    const v = settleCase(p, run, run.cs.killerIndex);
    expect(v).toMatchObject({ kind: 'solved', proof: 0, court: 'acquitted', reward: BALANCE.court.pay.base + 3 * BALANCE.court.pay.perSaved });
    expect(p.stars).toBe(2);
    expect(v.fugitive).toBe(true);
    expect(p.panic).toBe(1);
  });

  it('half a case: a deal — part of the pay, the city no calmer, no star', () => {
    const p = defaultProgress();
    p.stars = 2;
    const run = fresh();
    run.cs.night = 2;
    run.interrogated = [run.cs.killerIndex];
    run.searched = [run.cs.killerIndex];
    run.cs.found = run.cs.deck.map((e) => e.id);
    const v = settleCase(p, run, run.cs.killerIndex);
    // Asked, but nothing shows how he got in: no alibi and the papers — light things, a deal.
    expect(v).toMatchObject({ kind: 'solved', proof: 2, court: 'plea', reward: Math.round((BALANCE.court.pay.base + 3 * BALANCE.court.pay.perSaved) * (1 + 2 * BALANCE.court.pay.perWeight)) });
    expect(v.kind === 'solved' && v.credit?.map((c) => c.weight)).toEqual([1, 1]);
    expect(p.stars).toBe(2);
    expect(v.fugitive).toBe(false);
    expect(p.panic).toBe(0);
  });

  it('the arrest takes the case as it stands: no search of his home comes with it', () => {
    const p = defaultProgress();
    const run = fresh();
    run.cs.night = 2;
    const v = settleCase(p, run, run.cs.killerIndex);
    expect(v).toMatchObject({ kind: 'solved', proof: 0, court: 'acquitted' });
    expect(run.searched).toEqual([]);
  });

  it('the old proof counts on a save from before the court', () => {
    const p = defaultProgress();
    const run = fresh();
    delete run.cs.mo;
    run.cs.night = 2;
    const v = settleCase(p, run, run.cs.killerIndex);
    expect(v).toMatchObject({ kind: 'solved', proof: 0, reward: Math.round((REWARD.base + 3 * REWARD.perSavedNight) * BALANCE.proofReward[0]) });
    expect(v).not.toHaveProperty('court');
  });

  it('letting him go costs a star', () => {
    const p = defaultProgress();
    expect(settleCase(p, fresh(), null)).toMatchObject({ kind: 'escaped', gameOver: false });
    expect(p.stars).toBe(2);
  });
});
