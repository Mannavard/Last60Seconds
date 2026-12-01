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
    const ctx = { left: ['Грач', 'Лосев'], cleared: 'Мельник' };
    for (const step of Object.values(COACH)) {
      const text = typeof step.text === 'string' ? step.text : step.text(ctx);
      expect(text.length).toBeGreaterThan(20);
    }
  });
});

describe('training case', () => {
  it('is the same lesson every time and ends with the office tour, not a solved case', async () => {
    const { TRAINING_CASE } = await import('../src/data/cases');
    const { TRAINING_KILLER } = await import('../src/core/run');
    const a = createRun(TRAINING_CASE, 'training');
    const b = createRun(TRAINING_CASE, 'training');
    expect(a.cs.killer).toEqual(TRAINING_KILLER);
    expect(a.cs).toEqual(b.cs);
    expect(a.cs.revealed).toEqual({ tool: true });
    const p = defaultProgress();
    const v = settleCase(p, { ...a, tutorial: true }, a.cs.killerIndex);
    expect(v).toMatchObject({ kind: 'solved', reward: 500 });
    expect(p.solvedCases).toEqual([]);
    expect(p.trophies).toEqual([]);
    expect(p.tutorialDone).toBe(true);
    expect(p.tourPending).toBe(true);
    expect(needsTutorial(p)).toBe(false);
    // Replaying it later: no second reward, no second tour.
    const again = settleCase(p, { ...a, tutorial: true }, a.cs.killerIndex);
    expect(again).toMatchObject({ kind: 'solved', reward: 0 });
  });

  it('the lesson: three share his profile, a paper clears one, a talk another, a search finds the axe', async () => {
    const { TRAINING_CASE } = await import('../src/data/cases');
    const { killerKey } = await import('../src/core/killer');
    const { takeEvidence, isCleared } = await import('../src/core/caseGen');
    const { interrogate, searchHome } = await import('../src/core/day');
    const r = { ...createRun(TRAINING_CASE, 'training'), tutorial: true };
    const { cs } = r;
    const same = cs.suspects.filter((s) => killerKey(s.traits) === killerKey(cs.killer));
    expect(same).toHaveLength(3);
    // Nobody else holds his weapon: the briefing's axe leaves exactly those three.
    expect(cs.suspects.filter((s) => s.traits.tool === cs.killer.tool)).toHaveLength(3);
    const paper = takeEvidence(cs)!;
    expect(paper.clears).toBeDefined();
    expect(paper.clears).not.toBe(cs.killerIndex);
    expect(isCleared(cs, paper.clears!)).toBe(true);
    const other = same.find((s) => s.index !== cs.killerIndex && s.index !== paper.clears)!;
    const talk = interrogate(r, other.index);
    expect(talk.ok && talk.note?.clears).toBe(other.index);
    const him = interrogate(r, cs.killerIndex);
    expect(him.ok && him.note?.clears).toBeUndefined();
    expect(isCleared(cs, cs.killerIndex)).toBe(false);
    const search = searchHome(r, cs.killerIndex);
    expect(search.ok && search.note?.proves).toBe(cs.killerIndex);
    // The scale rises, but in the lesson he doesn't act on it.
    expect(r.alert).toBeGreaterThan(0);
    expect(r.alertLog).toEqual([]);
  });

  it('a wrong arrest in training costs nothing', async () => {
    const { TRAINING_CASE } = await import('../src/data/cases');
    const p = defaultProgress();
    const r = createRun(TRAINING_CASE, 'training');
    const v = settleCase(p, r, r.cs.killerIndex === 0 ? 1 : 0);
    expect(v).toMatchObject({ kind: 'wrong', penalty: 0, gameOver: false });
    expect(p.stars).toBe(3);
    expect(p.budget).toBe(0);
  });
});
