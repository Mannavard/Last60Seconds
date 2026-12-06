import { describe, expect, it } from 'vitest';
import { createRun } from '../src/core/run';
import { CASES } from '../src/data/cases';
import { courtCase, courtOutcome, courtScore } from '../src/core/court';
import { hearing, indictment } from '../src/core/hearing';

const episodes = [
  { n: 1, name: 'Анна Ли', age: 34, address: 'ул. Садовая, 3' },
  { n: 2, name: 'Борис Кох', age: 51, address: 'ул. Речная, 12' },
];
const SHOW = Boolean((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.SHOW);

describe('the hearing', () => {
  it('reads the four questions out loud: the prosecutor what holds, the defence what doesn’t, the judge rules', () => {
    const r = createRun(CASES[1], 'hear');
    const k = r.cs.killerIndex;
    const cases = [
      () => {},
      () => { r.interrogated = [k]; },
      () => { r.cs.seized = { gloves: [], trophies: [], tools: [k] }; r.searched = [k]; r.cs.warrant = { signed: {}, used: { [k]: ['допрос'] }, illegal: [] }; },
    ];
    for (const step of cases) {
      step();
      const score = courtScore(r.cs, r, k);
      const outcome = courtOutcome(score);
      const lines = hearing(r.cs, r, k, outcome, episodes);
      if (SHOW) console.log(`\n— ${outcome} (${score}/4)\n` + lines.map((l) => `${l.who}: ${l.text}`).join('\n'));
      expect(lines[1].text).toContain('Анна Ли и Борис Кох');
      expect(lines.filter((l) => l.who === 'judge' && l.gavel)).toHaveLength(2);
      const pillars = courtCase(r.cs, r, k);
      // One prosecutor line per proven question (after his opening), one defence line per unproven one.
      expect(lines.filter((l) => l.who === 'prosecutor').length).toBeGreaterThanOrEqual(pillars.filter((p) => p.ok).length);
      expect(lines.filter((l) => l.who === 'defence').length).toBeGreaterThanOrEqual(pillars.filter((p) => !p.ok).length);
      for (const l of lines) expect(l.text).not.toMatch(/[{}|]/);
      expect(indictment(r.cs, r, k, episodes).counts.map((c) => c.ok)).toEqual(pillars.map((p) => p.ok));
    }
  });

  it('a search without a warrant: the defence asks to strike it, the judge agrees', () => {
    const r = createRun(CASES[1], 'hear-ill');
    const k = r.cs.killerIndex;
    r.cs.warrant = { signed: {}, used: {}, illegal: [k] };
    const lines = hearing(r.cs, r, k, 'acquitted', episodes);
    expect(lines.some((l) => l.who === 'defence' && l.text.includes('без ордера'))).toBe(true);
    expect(lines.at(-2)!.text).toMatch(/оправдан/);
  });
});
