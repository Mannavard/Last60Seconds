import { describe, expect, it } from 'vitest';
import { planPurge, randomKiller } from '../src/core/killer';
import { createNight, hide, runPurge } from '../src/core/night';
import { defaultProgress, needsTutorial } from '../src/core/progress';
import { Rng } from '../src/core/rng';
import { createRun } from '../src/core/run';
import { settleCase } from '../src/core/verdict';
import { CASES } from '../src/data/cases';
import { COACH } from '../src/data/tutorial';

describe('tutorial', () => {
  it('runs on the first case until it is played or skipped', () => {
    const p = defaultProgress();
    expect(needsTutorial(p)).toBe(true);
    p.tutorialDone = true;
    expect(needsTutorial(p)).toBe(false);
    const q = defaultProgress();
    q.solvedCases = [1];
    expect(needsTutorial(q)).toBe(false);
  });

  it('a wrong arrest in the tutorial costs no star, and closes the tutorial', () => {
    const p = defaultProgress();
    const run = { ...createRun(CASES[0], 'tut'), tutorial: true };
    const wrong = run.cs.killerIndex === 0 ? 1 : 0;
    const v = settleCase(p, run, wrong);
    expect(v).toMatchObject({ kind: 'wrong', gameOver: false });
    expect(p.stars).toBe(3);
    expect(p.tutorialDone).toBe(true);
  });

  it('the two lit-up spots of night 1 are really safe', () => {
    for (let i = 0; i < 120; i++) {
      const rng = new Rng(300 + i);
      const killer = randomKiller(rng);
      const night = createNight(rng.fork('n'), killer, { night: 1 });
      const plan = planPurge(night.spots, killer, { clearCount: night.clearCount, house: night.house });
      const hint = [...plan.ranking].reverse().map((x) => x.index).filter((s) => !plan.targets.includes(s)).slice(0, 2);
      expect(hint).toHaveLength(2);
      for (const s of hint) {
        hide(night, s);
        expect(runPurge(rng.fork(`p${s}`), night, killer).outcome.survived).toBe(true);
      }
    }
  });

  it('every tip has text', () => {
    for (const step of Object.values(COACH)) expect(step.text.length).toBeGreaterThan(20);
  });
});
