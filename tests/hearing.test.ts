import { describe, expect, it } from 'vitest';
import { createRun } from '../src/core/run';
import { CASES } from '../src/data/cases';
import { caseVerdict, courtCase, courtScore } from '../src/core/court';
import { defenceIn, hearing, indictment } from '../src/core/hearing';
import { defenceOf } from '../src/core/defence';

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
      // The charge and the ruling bring the gavel down; so may a hush or taking him out.
      expect(lines[1].gavel).toBe(true);
      expect(lines.filter((l) => l.who === 'judge' && l.gavel).at(-1)!.text).toMatch(/Суд|Обвинение не доказано/);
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
      // The plea, then either the last word and the reaction, or the escort taking him out.
      expect(lines.filter((l) => l.who === 'accused').length).toBeGreaterThanOrEqual(2);
      expect(lines.filter((l) => l.who === 'defence').length).toBeGreaterThanOrEqual(1);
      for (const l of lines) expect(l.text).not.toMatch(/[{}|]|undefined/);
      expect(lines.some((l) => l.text.includes('допрос, допрос'))).toBe(false);
    }
  });

  it('one who owned the murders is never defended as innocent, nor denies them from the dock', () => {
    const denial = /Что связывает|даже не спросили|ничего не докажете|Это ложь|подбросили|не моё|Знакомство — не убийство|Отпечаток мог остаться|продаются|Алиби нет у половины|Почерк — не улика|не сходятся/;
    let owned = 0;
    let partial = 0;
    for (let i = 0; i < 120; i++) {
      const r = createRun(CASES[1 + (i % 3)], `own-${i}`);
      const k = r.cs.killerIndex;
      if (i % 2) r.interrogated = [k];
      // Some cases with traces and a weapon: episodes proven (a partial plea is possible), a question or two not.
      if (i % 3 === 0) {
        r.cs.night = 2;
        r.cs.samples = [k];
        r.searched = [k];
        r.cs.lab = { scenes: [], results: [{ id: 1, night: 1, object: 'Стакан', room: 'Кухня', kind: 'saliva', blood: r.cs.bloods![k], text: '' }, { id: 2, night: 2, object: 'Окно', room: 'Спальня', kind: 'saliva', blood: r.cs.bloods![k], text: '' }] };
        r.cs.seized = { gloves: [], trophies: [], tools: [k] };
        r.cs.room = { [k]: { shown: [], slip: { night: 1, said: '', fact: 'в доме жертвы 1 унесли: гребень' } } };
        r.cs.warrant = { signed: {}, used: { [k]: ['образец', 'допрос'] }, illegal: [] };
        r.interrogated = [k];
      }
      for (const outcome of ['life', 'convicted'] as const) {
        const d = defenceIn(r.cs, r, k, outcome, episodes);
        // After the plea: what the defence and the dock say once he has answered the charge.
        const lines = hearing(r.cs, r, k, outcome, episodes).slice(4);
        if (d.owned) {
          owned++;
          for (const l of lines) if (l.who === 'defence' || l.who === 'accused') expect(l.text).not.toMatch(denial);
        }
        if (d.tactic === 'partial') {
          partial++;
          for (const l of lines) if (l.who === 'defence') expect(l.text).not.toMatch(/Что связывает .* с убитыми\?|Отпечаток мог остаться/);
        }
      }
    }
    expect(owned).toBeGreaterThan(5);
    expect(partial).toBeGreaterThan(0);
  });

  it('a search without a warrant: the defence asks to strike it, the judge agrees', () => {
    const r = createRun(CASES[1], 'hear-ill');
    const k = r.cs.killerIndex;
    r.cs.warrant = { signed: {}, used: {}, illegal: [k] };
    const lines = hearing(r.cs, r, k, 'acquitted', episodes);
    expect(lines.some((l) => l.who === 'defence' && l.text.includes('без ордера'))).toBe(true);
    expect(lines.filter((l) => l.gavel).at(-1)!.text).toMatch(/оправдан/);
  });

  it('the accused is not always the same: lines, outbursts and motives vary across cases and habits', () => {
    const pleas = new Set<string>();
    const tactics = new Set<string>();
    const motives = new Set<string>();
    let removed = 0;
    for (let i = 0; i < 60; i++) {
      const r = createRun(CASES[1 + (i % 3)], `vary-${i}`);
      const k = r.cs.killerIndex;
      for (const outcome of ['life', 'convicted', 'plea', 'acquitted'] as const) {
        const d = defenceIn(r.cs, r, k, outcome, episodes);
        if (defenceOf(r.cs, k, outcome, ['Анна Ли'], 4).removed) removed++;
        tactics.add(d.tactic);
        motives.add(d.motive.id);
        pleas.add(d.plea);
        // A thin case is never owned; a crushing one never ends in a deal.
        if (outcome === 'acquitted') expect(['deny', 'silent']).toContain(d.tactic);
        if (outcome === 'plea') expect(d.tactic).toBe('deal');
        expect(d.quote ?? '').not.toMatch(/[(){}|]/);
        const lines = hearing(r.cs, r, k, outcome, episodes);
        for (const l of lines) expect(l.text).not.toMatch(/[{}|]|undefined/);
        if (SHOW && i < 6) console.log(`\n— ${outcome} · ${r.cs.killer.pattern} · ${d.tactic} · ${d.motive.id}\n` + lines.map((l) => `${l.name ?? l.who}: ${l.text}`).join('\n'));
      }
      // The motive is the killer's, not the outcome's.
      expect(new Set((['life', 'acquitted'] as const).map((o) => defenceIn(r.cs, r, k, o, episodes).motive.id)).size).toBe(1);
    }
    expect(tactics.size).toBeGreaterThanOrEqual(6);
    expect(motives.size).toBeGreaterThanOrEqual(5);
    expect(pleas.size).toBeGreaterThanOrEqual(15);
    expect(removed).toBeGreaterThan(0);
  });
});
