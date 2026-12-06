import { describe, expect, it } from 'vitest';
import { createRun } from '../src/core/run';
import { CASES } from '../src/data/cases';
import { courtCase } from '../src/core/court';
import { interrogate } from '../src/core/day';
import { askConsent, present, showable } from '../src/core/interrogation';
import { bases } from '../src/core/warrant';
import { BALANCE } from '../src/data/balance';

const withScenes = (seed: string) => {
  const r = createRun(CASES[1], seed);
  r.cs.lab = {
    scenes: [
      { night: 1, kind: 'book', object: 'Книжная полка', room: 'Кабинет', victim: 'I' },
      { night: 2, kind: 'trophy', object: 'Комод', room: 'Спальня', item: 'карманные часы на цепочке', victim: 'II' },
    ],
    results: [{ id: 0, night: 1, object: 'Книжная полка', room: 'Кабинет', kind: 'print', text: '' }],
  };
  return r;
};

describe('the interrogation room', () => {
  it('he never lets you in; innocents often do, and their yes is a lawful search', () => {
    let yes = 0;
    for (let i = 0; i < 40; i++) {
      const r = createRun(CASES[1], `c-${i}`);
      const k = r.cs.killerIndex;
      expect(askConsent(r, k).agreed).toBe(false);
      const o = (k + 1) % r.cs.suspects.length;
      if (askConsent(r, o).agreed) {
        yes++;
        expect(r.cs.warrant!.signed[o]).toEqual(['согласие']);
      }
      // Asking again gets the same answer.
      expect(askConsent(r, o).agreed).toBe(r.cs.room![o].consent);
    }
    expect(yes).toBeGreaterThan(8);
    expect(yes).toBeLessThan(32);
  });

  it('a paper on the table costs a little, two at most; an innocent never slips', () => {
    const r = withScenes('show');
    const o = (r.cs.killerIndex + 1) % r.cs.suspects.length;
    interrogate(r, o);
    const before = r.alert;
    const ids = showable(r.cs, r, o).map((b) => b.id);
    expect(ids).toContain('lab-0');
    const res = present(r, o, 'lab-0');
    expect(res).toMatchObject({ ok: true, slip: null });
    expect(r.alert).toBe(before + BALANCE.court.room.press);
    expect(present(r, o, 'lab-0').ok).toBe(false);
  });

  it('he may let slip what no paper said — never the thing just shown — and the court takes it as a link', () => {
    let slips = 0;
    for (let i = 0; i < 40; i++) {
      const r = withScenes(`slip-${i}`);
      const k = r.cs.killerIndex;
      interrogate(r, k);
      const res = present(r, k, 'lab-0');
      if (!res.ok || !res.slip) continue;
      slips++;
      // The book was on the table: what slips out is the other house.
      expect(res.slip.night).toBe(2);
      expect(res.slip.fact).toContain('карманные часы');
      const link = courtCase(r.cs, r, k).find((p) => p.id === 'link')!;
      expect(link.ok).toBe(true);
      expect(bases(r.cs, r).some((b) => b.id === `slip-${k}` && b.weight === 'hard')).toBe(true);
    }
    expect(slips).toBeGreaterThan(3);
  });
});
