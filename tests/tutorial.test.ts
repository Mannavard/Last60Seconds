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

  it('the lesson walks the funnel: the eye and the ear leave six, the habit five, the paper four, watching two — the search ends it', async () => {
    const { TRAINING_CASE } = await import('../src/data/cases');
    const { cycleLook, cycleMark, inPlay, knownTrait, takeEvidence, takeNote, weaponAt } = await import('../src/core/caseGen');
    const { interrogate, observe, searchHome, statementOf } = await import('../src/core/day');
    const { createNight } = await import('../src/core/night');
    const { Rng } = await import('../src/core/rng');
    const r = { ...createRun(TRAINING_CASE, 'training'), tutorial: true };
    const { cs } = r;
    const left = () => cs.suspects.filter((s) => inPlay(cs, s)).map((s) => s.index);
    // The briefing's axe is a fact, but nobody's file has a weapon: everyone is still in.
    expect(left()).toHaveLength(8);
    // Dive 1 at the door: he limps and listens — the lesson makes sure both are heard right.
    const n = createNight(new Rng('t').fork('n'), cs.killer, { night: 1, signLayers: ['phobia', 'sense'], rumorTruth: 1 });
    expect(n.rumors.map((x) => x.layer).sort()).toEqual(['phobia', 'sense']);
    // He comes robed: the hunt shows his height; marked in the journal, it puts out exactly one card.
    expect(cs.plain).toBe(false);
    const him = cs.suspects[cs.killerIndex];
    cycleLook(cs, 'height', him.height!);
    expect(left()).toHaveLength(7);
    expect(cs.suspects.filter((s) => s.height !== him.height)).toHaveLength(1);
    // The limp sets nobody apart yet: fears aren't on file. The ear puts out one more.
    cycleMark(cs, 'phobia', 'lame');
    expect(left()).toHaveLength(7);
    cycleMark(cs, 'sense', 'ear');
    expect(left()).toHaveLength(6);
    expect(left()).toContain(cs.killerIndex);
    // Dive 2 at the door: his habit (he can't wait) — marked, it puts out one more.
    const n2 = createNight(new Rng('t2').fork('n'), cs.killer, { night: 2, signLayers: ['pattern'], rumorTruth: 1 });
    expect(n2.rumors[0]).toMatchObject({ layer: 'pattern', traitId: cs.killer.pattern, sure: true });
    cycleMark(cs, 'pattern', cs.killer.pattern);
    expect(left()).toHaveLength(5);
    // The paper in the house is one of them's alibi.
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
    // Every sign but the sex is marked, and the file can't tell the four apart.
    for (const i of four) for (const l of ['sense', 'pattern'] as const) expect(knownTrait(cs, cs.suspects[i], l)).toBe(cs.killer[l]);
    // The day: watching the three with «?» — two walk straight. Two are left, both limping.
    const unknown = four.filter((i) => knownTrait(cs, cs.suspects[i], 'phobia') === null);
    expect(unknown).toHaveLength(3);
    for (const i of unknown) expect(observe(r, i).ok).toBe(true);
    expect(left()).toHaveLength(2);
    expect(left()).toContain(cs.killerIndex);
    expect(left()).toContain(note.about);
    // The two asked: the innocent has no alibi, he tells a story.
    for (const i of left()) interrogate(r, i);
    expect(statementOf(r, note.about)).toBe('none');
    expect(statementOf(r, cs.killerIndex)).toBe('story');
    expect(left()).toHaveLength(2);
    // The innocent: an empty search. His place: the axe.
    expect(searchHome(r, note.about).ok && weaponAt(cs, note.about)).toBe(false);
    searchHome(r, cs.killerIndex);
    expect(weaponAt(cs, cs.killerIndex)).toBe(true);
    // Every step shown once, at half the noise: he's nervous, not gone, and the meter never hits the top.
    expect(r.alert).toBeLessThan(100);
  });

  it('the lesson builds the case for the court: his print where he put out the light, the thing he took, a slip, a warrant — life', async () => {
    const { TRAINING_CASE } = await import('../src/data/cases');
    const { LESSON_MO, LESSON_SCENE } = await import('../src/core/run');
    const { askArchive, interrogate, searchHome, takeSample } = await import('../src/core/day');
    const { askConsent, present, showable } = await import('../src/core/interrogation');
    const { petition, hasWarrant } = await import('../src/core/warrant');
    const { caseVerdict, courtOn, hearingOn, pickScene, recordScene, sendToLab, victimBlood } = await import('../src/core/court');
    const { createNight } = await import('../src/core/night');
    const { Rng } = await import('../src/core/rng');
    const r = { ...createRun(TRAINING_CASE, 'training'), tutorial: true };
    const { cs } = r;
    const k = cs.killerIndex;
    expect(courtOn(r)).toBe(true);
    expect(hearingOn(r)).toBe(false);
    expect(cs.mo).toEqual(LESSON_MO);
    // Two dives, one habit each: the lamp (or the TV) he puts out, the drawer he takes a thing from.
    for (const night of [1, 2]) {
      cs.night = night;
      const want = LESSON_SCENE[night];
      let scene = null;
      for (let i = 0; !scene || scene.kind !== want; i++) {
        const n = createNight(new Rng(`lesson-${night}-${i}`), cs.killer, { night });
        scene = pickScene(new Rng(`s-${i}`), n.house, { ...cs.mo!, habits: [want] });
        if (scene?.kind === want) {
          const victim = victimBlood(new Rng(`v-${night}`), cs.bloods![k]);
          recordScene(cs, night, n.house, scene, victim);
          // Years later, every trace of his is still there in the lesson (any rng).
          const [res] = sendToLab(cs, night, n.house, scene, victim, [scene.piece], new Rng(`keep-${night}`));
          expect(res.kind).toBe(night === 1 ? 'print' : 'trophy');
          if (night === 1) expect(res.timed).toBe(true);
        }
      }
    }
    // Who: everyone in the case is asked; the archive catches his story in a lie.
    for (const s of cs.suspects) interrogate(r, s.index);
    askArchive(r, k);
    expect((cs.archive ?? []).find((f) => f.who === k)?.lie).toBeDefined();
    expect(askConsent(r, k).agreed).toBe(false);
    // Proof: his sample matches the print; on the table it makes him let slip what he took.
    takeSample(r, k);
    const sample = showable(cs, r, k).find((b) => b.id === `sample-${k}`)!;
    const shown = present(r, k, sample.id);
    expect(shown.ok && shown.slip?.night).toBe(2);
    expect(petition(r, k).answer.signed).toBe(true);
    expect(hasWarrant(cs, k)).toBe(true);
    const found = searchHome(r, k);
    expect(found.ok && found.note?.text).toMatch(/ботинки/);
    expect(cs.seized?.items?.[k]?.length).toBe(1);
    expect(cs.seized?.blood?.[k]).toEqual([1, 2]);
    expect(caseVerdict(cs, r, k)).toMatchObject({ outcome: 'life', proven: 2, total: 2 });
    // No hearing in the lesson, but the ending says what the court would have given.
    const v = settleCase(defaultProgress(), r, k);
    expect(v).toMatchObject({ kind: 'solved', court: 'life', episodes: { proven: 2, total: 2 } });
    expect(v.kind === 'solved' && v.credit?.length).toBeGreaterThan(0);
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
