import { describe, expect, it } from 'vitest';
import { planPurge, randomKiller } from '../src/core/killer';
import { createNight, hide, runPurge } from '../src/core/night';
import { defaultProgress, needsTutorial } from '../src/core/progress';
import { Rng } from '../src/core/rng';
import { createRun } from '../src/core/run';
import { settleCase } from '../src/core/verdict';
import { CASES } from '../src/data/cases';
import { COACH, stepLines } from '../src/data/tutorial';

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
    const ctx = { left: ['Грач', 'Лосев'], cleared: 'Мельник', story: 'Грач', silent: 'Лосев' };
    for (const step of Object.values(COACH)) {
      const lines = stepLines(step, ctx);
      expect(lines.length).toBeGreaterThan(0);
      // One thought a page: a note pinned beside the game has to stay small.
      for (const l of lines) expect(l.length).toBeLessThan(230);
      // A tip either explains or asks: a task has its own words for the slip.
      if (step.task) expect(step.task(ctx).length).toBeGreaterThan(5);
    }
  });
});

describe('training case', () => {
  it('is the same lesson every time and is a lesson, not a solved case', async () => {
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
    // The office tour comes before the lesson now, not after it.
    expect(p.tourPending).toBe(false);
    expect(needsTutorial(p)).toBe(false);
    // Replaying it later: no second reward.
    const again = settleCase(p, { ...a, tutorial: true }, a.cs.killerIndex);
    expect(again).toMatchObject({ kind: 'solved', reward: 0 });
  });

  it('the lesson walks the funnel: the eye puts out one, the ear leaves five, the paper four, the faces two — the search ends it', async () => {
    const { TRAINING_CASE } = await import('../src/data/cases');
    const { cycleLook, cycleMark, inPlay, knownTrait, takeEvidence, takeNote, weaponAt } = await import('../src/core/caseGen');
    const { interrogate, searchHome, statementOf } = await import('../src/core/day');
    const { createNight } = await import('../src/core/night');
    const { Rng } = await import('../src/core/rng');
    const { profileOf } = await import('../src/data/traits');
    const r = { ...createRun(TRAINING_CASE, 'training'), tutorial: true };
    const { cs } = r;
    const left = () => cs.suspects.filter((s) => inPlay(cs, s)).map((s) => s.index);
    // The briefing's axe is a fact, but nobody's file has a weapon: everyone is still in.
    expect(left()).toHaveLength(8);
    // Night 1 at the door: he limps and listens — the lesson makes sure both are heard right.
    const n = createNight(new Rng('t').fork('n'), cs.killer, { night: 1, signLayers: ['phobia', 'sense'], rumorTruth: 1 });
    expect(n.rumors.map((x) => x.layer).sort()).toEqual(['phobia', 'sense']);
    // He comes robed: the hunt shows his height; marked in the journal, it puts out exactly one card — not one of the five.
    expect(cs.plain).toBe(false);
    const him = cs.suspects[cs.killerIndex];
    cycleLook(cs, 'height', him.height!);
    expect(left()).toHaveLength(7);
    expect(cs.suspects.filter((s) => s.height !== him.height)).toHaveLength(1);
    // The limp sets nobody apart yet: fears aren't on file.
    cycleMark(cs, 'phobia', 'lame');
    expect(left()).toHaveLength(7);
    cycleMark(cs, 'sense', 'ear');
    expect(left()).toHaveLength(5);
    expect(left()).toContain(cs.killerIndex);
    for (const i of left()) expect(knownTrait(cs, cs.suspects[i], 'pattern')).toBe(cs.killer.pattern);
    // Night 2: the paper in the house is one of them's alibi.
    const paper = takeEvidence(cs)!;
    expect(paper.kind).toBe('alibi');
    expect(paper.about).not.toBe(cs.killerIndex);
    // Beside it, a note: one of the four limps. A fear the file lacks — and nobody is crossed out by it.
    const note = takeNote(cs)!;
    expect(note.kind).toBe('fact');
    expect(note.about).not.toBe(cs.killerIndex);
    expect(knownTrait(cs, cs.suspects[note.about], 'phobia')).toBe(cs.killer.phobia);
    expect(takeNote(cs)).toBeNull();
    const four = left();
    expect(four).toHaveLength(4);
    expect(four).toContain(note.about);
    // Four people nobody can tell apart by the file; one of them walks straight.
    expect(four.filter((i) => cs.suspects[i].traits.phobia !== cs.killer.phobia)).toHaveLength(1);
    for (const i of four) expect(profileOf({ ...cs.suspects[i].traits, phobia: cs.killer.phobia })).toEqual(profileOf(cs.killer));
    // The day: the walker shows he doesn't limp, one proves where he was, one has no alibi, the killer tells a story.
    for (const i of four) interrogate(r, i);
    expect(four.map((i) => statementOf(r, i)).sort()).toEqual(['alibi', 'none', 'none', 'story']);
    expect(statementOf(r, cs.killerIndex)).toBe('story');
    expect(left()).toHaveLength(2);
    // The innocent without an alibi: an empty search. His place: the axe.
    const silent = left().find((i) => i !== cs.killerIndex)!;
    expect(searchHome(r, silent).ok && weaponAt(cs, silent)).toBe(false);
    searchHome(r, cs.killerIndex);
    expect(weaponAt(cs, cs.killerIndex)).toBe(true);
  });

  it('in the lesson he never runs, however loud the day', async () => {
    const { TRAINING_CASE } = await import('../src/data/cases');
    const { interrogate, searchHome } = await import('../src/core/day');
    const r = { ...createRun(TRAINING_CASE, 'training'), tutorial: true };
    for (const s of r.cs.suspects) interrogate(r, s.index);
    const search = searchHome(r, r.cs.killerIndex);
    expect(search.ok).toBe(true);
    expect(r.alert).toBeGreaterThan(0);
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
