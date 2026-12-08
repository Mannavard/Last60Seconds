import { describe, expect, it } from 'vitest';
import { createRun, type Run } from '../src/core/run';
import { CASES, FINAL_CASE, TRAINING_CASE } from '../src/data/cases';
import { protocols, protocolsOf, lineupAnswer, pickedBy, type Protocol } from '../src/core/witness';
import { showPhotos } from '../src/core/day';
import { caseVerdict, courtCase, courtScore } from '../src/core/court';
import { bases, judge } from '../src/core/warrant';
import { BALANCE } from '../src/data/balance';

const runFor = (seed: string, night = 5): Run => {
  const r = createRun(CASES[1], seed);
  r.cs.night = night;
  return r;
};

const N = 400;

describe('witness protocols of the old files', () => {
  it('are the same every time, open murder by murder, and nobody witnesses twice', () => {
    const a = runFor('wit-a');
    const b = runFor('wit-a');
    expect(protocols(a)).toEqual(protocols(b));
    const who = protocols(a).map((p) => p.who);
    expect(new Set(who).size).toBe(who.length);
    const early = runFor('wit-a', 2);
    expect(protocols(early).every((p) => p.night <= 2)).toBe(true);
    expect(protocols(early)).toEqual(protocols(a).filter((p) => p.night <= 2));
    for (let n = 1; n <= 5; n++) expect(protocolsOf(a, n).length).toBeLessThanOrEqual(2);
  });

  it('the lesson has one, and it is right; the final case has none', () => {
    const r = { ...createRun(TRAINING_CASE, 'training'), tutorial: true };
    r.cs.night = 2;
    const [p, ...more] = protocols(r);
    expect(more).toEqual([]);
    const him = r.cs.suspects[r.cs.killerIndex];
    expect(p).toMatchObject({ night: 1, sure: true, height: him.height, sex: null, limp: true });
    // He knows him again among six photos, and nobody else.
    for (const s of r.cs.suspects) expect(lineupAnswer(r, p, s.index).answer).toBe(s.index === r.cs.killerIndex ? 'yes' : 'no');
    const fin = createRun(FINAL_CASE, 'wit-final');
    fin.cs.night = 3;
    expect(protocols(fin)).toEqual([]);
  });

  it('a sure witness is right about his height far more often than an unsure one; under a cloak a sure one never says «a woman»', () => {
    const tally = { sure: [0, 0], unsure: [0, 0] };
    for (let i = 0; i < N; i++) {
      const r = runFor(`wit-h-${i}`);
      const him = r.cs.suspects[r.cs.killerIndex];
      for (const p of protocols(r)) {
        const t = p.sure ? tally.sure : tally.unsure;
        t[0] += p.height === him.height ? 1 : 0;
        t[1] += 1;
        if (!r.cs.plain && p.sure) expect(p.sex).not.toBe('she');
        expect(p.text).toContain(p.when);
      }
    }
    expect(tally.sure[0] / tally.sure[1]).toBeGreaterThan(0.75);
    expect(tally.unsure[0] / tally.unsure[1]).toBeLessThan(0.6);
  });
});

describe('the photo line-up', () => {
  /** A protocol whose witness got his height and sex right (so the killer isn't turned down outright). */
  function fair(r: Run): Protocol | undefined {
    const him = r.cs.suspects[r.cs.killerIndex];
    return protocols(r).find((p) => p.height === him.height && (p.sex === null || p.sex === (him.she ? 'she' : 'he')));
  }

  it('turns down at once whoever doesn’t fit what the witness told back then', () => {
    for (let i = 0; i < 100; i++) {
      const r = runFor(`wit-no-${i}`);
      const p = protocols(r)[0];
      if (!p) continue;
      for (const s of r.cs.suspects) {
        const res = lineupAnswer(r, p, s.index);
        if (s.height !== p.height) expect(res).toMatchObject({ answer: 'no', why: expect.stringMatching(/taller|shorter/) });
      }
    }
  });

  it('a sure witness picks him out far more often than an innocent; an unsure one «recognises» innocents too', () => {
    const hits = { killer: [0, 0], sure: [0, 0], unsure: [0, 0] };
    for (let i = 0; i < N; i++) {
      const r = runFor(`wit-l-${i}`);
      const p = fair(r);
      if (!p) continue;
      if (p.sure) {
        hits.killer[0] += lineupAnswer(r, p, r.cs.killerIndex).answer === 'yes' ? 1 : 0;
        hits.killer[1]++;
      }
      for (const s of r.cs.suspects) {
        if (s.index === r.cs.killerIndex || s.height !== p.height) continue;
        const t = p.sure ? hits.sure : hits.unsure;
        t[0] += lineupAnswer(r, p, s.index).answer === 'yes' ? 1 : 0;
        t[1]++;
      }
    }
    expect(hits.killer[0] / hits.killer[1]).toBeGreaterThan(0.45);
    expect(hits.sure[0] / hits.sure[1]).toBeLessThan(0.15);
    expect(hits.unsure[0] / hits.unsure[1]).toBeGreaterThan(0.15);
  });

  it('is once per witness, reaches him a little, and an identification is talk: no deal, no warrant on it alone', () => {
    let checked = 0;
    for (let i = 0; i < N && checked < 10; i++) {
      const r = runFor(`wit-c-${i}`);
      const k = r.cs.killerIndex;
      const p = fair(r);
      if (!p || lineupAnswer(r, p, k).answer !== 'yes') continue;
      checked++;
      const before = r.alert;
      const scoreBefore = courtScore(r.cs, r, k);
      const res = showPhotos(r, p, k);
      expect(res.ok).toBe(true);
      expect(r.alert).toBe(before + BALANCE.noise.lineup);
      expect(res.ok && res.note?.text).toMatch(/узнал|показал/);
      expect(showPhotos(r, p, k).ok).toBe(false);
      expect(pickedBy(r.cs, k)).toHaveLength(1);
      expect(courtScore(r.cs, r, k)).toBe(scoreBefore + BALANCE.court.weights.ident);
      const where = courtCase(r.cs, r, k).find((x) => x.id === 'opportunity')!.needs[0];
      expect(where.proofs.some((x) => x.ok && x.group === 'ident' && x.soft)).toBe(true);
      // Nothing but an identification: he walks.
      expect(caseVerdict(r.cs, r, k).outcome).toBe('acquitted');
      const all = bases(r.cs, r).filter((b) => b.ground === 'ident');
      expect(all).toHaveLength(1);
      expect(judge(r.cs, all, k, BALANCE.court.warrant.need)).toMatchObject({ signed: false, text: expect.stringContaining('Опознание по фото') });
    }
    expect(checked).toBe(10);
  });
});
