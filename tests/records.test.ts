import { describe, expect, it } from 'vitest';
import { createRun, type Run } from '../src/core/run';
import { CASES } from '../src/data/cases';
import { archiveLeft, askArchive, canArchive, interrogate } from '../src/core/day';
import { isCleared } from '../src/core/caseGen';
import { courtCase, courtScore } from '../src/core/court';
import { bases, judge } from '../src/core/warrant';
import { BALANCE } from '../src/data/balance';

const runFor = (seed: string, night = 2): Run => {
  const r = createRun(CASES[1], seed);
  r.cs.night = night;
  return r;
};

/** A seed whose killer told a story (he lies), and one whose killer told none. */
function seedWhere(f: (r: Run) => boolean): Run {
  for (let i = 0; i < 300; i++) {
    const r = runFor(`arch-${i}`);
    if (f(r)) return r;
  }
  throw new Error('no seed');
}

describe('the archive (Арчи)', () => {
  it('is quiet: it never alarms him, and one request waits for the next dive', () => {
    const r = runFor('arch-quiet');
    const before = r.alert;
    const people = r.cs.suspects.map((s) => s.index).filter((i) => i !== r.cs.killerIndex);
    expect(archiveLeft(r)).toBe(BALANCE.archive.perDive);
    expect(askArchive(r, people[0]).ok).toBe(true);
    expect(r.alert).toBe(before);
    expect(archiveLeft(r)).toBe(0);
    expect(askArchive(r, people[1])).toMatchObject({ ok: false, reason: expect.stringContaining('после погружения') });
    r.cs.night += 1;
    expect(askArchive(r, people[1]).ok).toBe(true);
  });

  it('finds an innocent’s alibi in the papers of those years and takes him out of the case', () => {
    const r = seedWhere((x) => Object.keys(x.cs.alibis).length > 0);
    const i = +Object.keys(r.cs.alibis)[0];
    const res = askArchive(r, i);
    expect(res.ok && res.note?.kind).toBe('alibi');
    expect(res.ok && res.note?.text).toMatch(/^по бумагам тех лет/);
    expect(isCleared(r.cs, i)).toBe(true);
  });

  it('never clears the killer; his story, once told, is refuted and weighs as a lie in court and for a warrant', () => {
    const r = seedWhere((x) => Boolean(x.cs.stories?.[x.cs.killerIndex]));
    const k = r.cs.killerIndex;
    // Before he tells it there's nothing to check.
    askArchive(r, k);
    expect(isCleared(r.cs, k)).toBe(false);
    expect(r.cs.archive?.[0].lie).toBeUndefined();
    expect(canArchive(r, k)).toBe(false);
    interrogate(r, k);
    expect(canArchive(r, k)).toBe(true);
    r.cs.night += 1;
    const res = askArchive(r, k);
    expect(res.ok && res.note?.text).toMatch(/^солгал(а)? о ночи (первого|второго|третьего) убийства\. /);
    // The night the archive checked is the one he named at the interrogation.
    expect(r.cs.notes.find((e) => e.title.startsWith('Допрос') && e.about === k)?.text).toContain(`в ночь ${['первого', 'второго', 'третьего'][r.cs.archive!.at(-1)!.lie! - 1]} убийства`);
    expect(isCleared(r.cs, k)).toBe(false);
    expect(canArchive(r, k)).toBe(false);
    const where = courtCase(r.cs, r, k).find((p) => p.id === 'opportunity')!.needs[0].proofs[0];
    expect(where).toMatchObject({ ok: true, weight: BALANCE.court.weights.lie });
    const all = bases(r.cs, r);
    expect(all.some((b) => b.ground === 'lie' && b.about === k)).toBe(true);
    // A bare «no alibi» gives way to the lie.
    expect(all.some((b) => b.id === `ask-${k}`)).toBe(false);
    // A lie alone isn't a tie to the murders: no warrant on it.
    expect(judge(r.cs, all.filter((b) => b.ground === 'lie'), k, BALANCE.court.warrant.need)).toMatchObject({ signed: false, text: expect.stringContaining('врут и от страха') });
  });

  it('an innocent’s story holds when there is something to hold it; one that nothing confirms is often a lie of his own', () => {
    let held = 0;
    let lied = 0;
    let open = 0;
    for (let n = 0; n < 200; n++) {
      const r = runFor(`arch-inn-${n}`);
      for (const [key, st] of Object.entries(r.cs.stories ?? {})) {
        const i = +key;
        if (i === r.cs.killerIndex) continue;
        interrogate(r, i);
        r.alert = 0;
        r.cs.night += 1;
        const res = askArchive(r, i);
        expect(res.ok).toBe(true);
        const lie = r.cs.archive?.at(-1)?.lie;
        if (st.proof) {
          expect(lie).toBeUndefined();
          expect(isCleared(r.cs, i)).toBe(true);
          held++;
        } else if (lie) {
          // A liar is still a suspect, and the lie weighs in court as talk, not a thing.
          expect(isCleared(r.cs, i)).toBe(false);
          lied++;
        } else {
          expect(res.ok && res.note?.text).toMatch(/проверить не по чему/);
          open++;
        }
      }
    }
    expect(held).toBeGreaterThan(20);
    expect(lied).toBeGreaterThan(10);
    expect(open).toBeGreaterThan(10);
  });

  it('the street he lived on: the killer more often than the rest; it adds a little weight, never alone a warrant', () => {
    let killer = 0;
    let other = 0;
    let others = 0;
    const N = 300;
    for (let n = 0; n < N; n++) {
      const r = runFor(`arch-near-${n}`, 3);
      const k = r.cs.killerIndex;
      const before = courtScore(r.cs, r, k);
      askArchive(r, k);
      const near = r.cs.archive?.at(-1)?.near;
      if (near) {
        killer++;
        expect(near).toBeGreaterThanOrEqual(1);
        expect(near).toBeLessThanOrEqual(3);
        expect(courtScore(r.cs, r, k)).toBe(before + BALANCE.court.weights.near);
        const nearOnly = bases(r.cs, r).filter((b) => b.ground === 'near');
        expect(judge(r.cs, nearOnly, k, BALANCE.court.warrant.need).signed).toBe(false);
      }
      const i = r.cs.suspects.find((s) => s.index !== k && !r.cs.alibis[s.index])?.index;
      if (i === undefined) continue;
      r.cs.night += 1;
      askArchive(r, i);
      others++;
      if (r.cs.archive?.at(-1)?.near) other++;
    }
    expect(killer / N).toBeGreaterThan(0.45);
    expect(other / others).toBeLessThan(0.4);
  });

  it('the same person’s past never changes with the order of requests', () => {
    const a = runFor('arch-order');
    const b = runFor('arch-order');
    const k = a.cs.killerIndex;
    const j = a.cs.suspects.find((s) => s.index !== k)!.index;
    askArchive(a, k);
    b.cs.night = 2;
    askArchive(b, j);
    b.cs.night = 3;
    askArchive(b, k);
    expect(b.cs.archive?.at(-1)?.near).toBe(a.cs.archive?.at(-1)?.near);
  });

  it('never keeps the lesson waiting: a request after a request', async () => {
    const { TRAINING_CASE } = await import('../src/data/cases');
    const r = { ...createRun(TRAINING_CASE, 'training'), tutorial: true };
    for (const s of r.cs.suspects) {
      expect(archiveLeft(r)).toBe(1);
      askArchive(r, s.index);
    }
    expect(archiveLeft(r)).toBe(1);
  });
});
