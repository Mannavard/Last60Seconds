import { describe, expect, it } from 'vitest';
import { createRun } from '../src/core/run';
import { CASES } from '../src/data/cases';
import { caseVerdict, courtCase, courtScore } from '../src/core/court';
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
      const { outcome } = caseVerdict(r.cs, r, k);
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

  it('a full case: every question argued, the accused answers the charge and has the last word', () => {
    for (const seed of ['full-a', 'full-b', 'full-c']) {
      const r = createRun(CASES[1], seed);
      const k = r.cs.killerIndex;
      const cs = r.cs;
      cs.night = 2;
      r.interrogated = [k];
      r.searched = [k];
      cs.samples = [k];
      cs.lab = { scenes: [], results: [{ id: 1, night: 1, object: 'Стакан', room: 'Кухня', kind: 'saliva', blood: cs.bloods![k], text: '' }, { id: 2, night: 2, object: 'Окно', room: 'Спальня', kind: 'saliva', blood: cs.bloods![k], text: '' }] };
      cs.seized = { gloves: [], trophies: [], tools: [k] };
      cs.room = { [k]: { shown: [], slip: { night: 1, said: '', fact: 'в доме жертвы 1 унесли: гребень' } } };
      cs.notes.push({ id: 'w', kind: 'proof', about: k, title: 'Обыск', text: '' } as never);
      cs.warrant = { signed: {}, used: { [k]: ['образец', 'допрос', 'допрос'] }, illegal: [] };
      const lines = hearing(cs, r, k, 'life', episodes);
      if (SHOW) console.log(`\n— life (${seed})\n` + lines.map((l) => `${l.name ?? l.who}: ${l.text}`).join('\n'));
      expect(courtCase(cs, r, k).every((p) => p.ok)).toBe(true);
      expect(lines.filter((l) => l.who === 'accused')).toHaveLength(2);
      expect(lines.filter((l) => l.who === 'defence').length).toBeGreaterThanOrEqual(4);
      for (const l of lines) expect(l.text).not.toMatch(/[{}|]|undefined/);
      expect(lines.some((l) => l.text.includes('допрос, допрос'))).toBe(false);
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
