import { describe, expect, it } from 'vitest';
import { defaultProgress, markReacted, RECENT_LINES, type Progress } from '../src/core/progress';
import { createRun } from '../src/core/run';
import { cycleMark } from '../src/core/caseGen';
import { settleCase } from '../src/core/verdict';
import { buildReport, isWoman, type CaseReport } from '../src/core/report';
import { CASES } from '../src/data/cases';
import { SUSPECTS } from '../src/data/suspects';
import { fillLine, pickReaction, reactionPending, VOICES } from '../src/data/reactions';
import { TRAITS, LAYERS } from '../src/data/traits';

const PEOPLE = Object.keys(VOICES) as (keyof typeof VOICES)[];

function report(over: Partial<CaseReport> = {}): CaseReport {
  return {
    n: 1, caseId: 1, sort: 'story', title: 'Плотник', kind: 'solved',
    killer: { name: 'З. Мельник', job: 'столяр', she: false, sense: 'ear', phobia: 'lame', pattern: 'brawler', tool: 'axe' },
    deaths: 0, night: 2, maxNights: 5, proof: 2, reward: 1750, flawless: true, newTraits: [], guessed: 2, misread: 0,
    interrogated: 0, searched: 0, usedUv: false, inside: false, starsBefore: 3, starsAfter: 3, panicBefore: 0, panicAfter: 0,
    fugitive: false, serviceEnd: null, memories: 1, trophies: 0, goals: 0, alert: 20,
    ...over,
  };
}

function withCase(c: CaseReport): Progress {
  const p = defaultProgress();
  p.lastCase = c;
  return p;
}

describe('case report', () => {
  it('tells women from men by surname or job', () => {
    // Old saves have no `she`: the guess from surname and job must hold for the people they could have (the first 16).
    for (const s of SUSPECTS.slice(0, 16)) expect(isWoman(s.name, s.job)).toBe(s.she);
  });

  it('is built from a real verdict: new traits, journal reading, money', () => {
    const p = defaultProgress();
    const run = createRun(CASES[0], 'report');
    for (const l of LAYERS) if (!run.cs.revealed[l]) cycleMark(run.cs, l, run.cs.killer[l]);
    run.deaths = 2;
    const before = { n: 0, stars: p.stars, panic: p.panic, knew: [] };
    const v = settleCase(p, run, run.cs.killerIndex);
    const c = buildReport(before, p, run, v);
    expect(c).toMatchObject({ n: 1, sort: 'story', kind: 'solved', deaths: 2, flawless: false });
    expect(c.newTraits).toHaveLength(4);
    expect(c.guessed + LAYERS.filter((l) => run.cs.revealed[l]).length).toBe(4);
    expect(c.reward).toBeGreaterThan(0);
  });
});

describe('reactions', () => {
  it('every line fills without leftovers and stays short, for him and for her', () => {
    for (const she of [false, true]) {
      const c = report({ killer: { ...report().killer, she }, wrong: { name: 'А. Воронов', job: 'сторож морга', she }, newTraits: ['tool:axe', 'sense:ear'], deaths: 2 });
      for (const person of PEOPLE) {
        for (const r of VOICES[person].reactions) {
          for (const t of r.texts) {
            const line = fillLine(t, c);
            expect(line, `${r.id}: ${line}`).not.toMatch(/[{}|]/);
            expect(line.length, `${r.id}: ${line}`).toBeLessThanOrEqual(180);
          }
        }
      }
    }
  });

  it('fills gender forms for the killer and the innocent separately', () => {
    const c = report({ killer: { ...report().killer, she: true }, wrong: { name: 'К. Дёмин', job: 'таксист', she: false } });
    expect(fillLine('{Он ушёл|Она ушла}; {w:его|её}; боял{ся|ась}', c)).toBe('Она ушла; его; боялась');
    expect(fillLine('{deathsN} за {nightsN}', report({ deaths: 2, night: 1 }))).toBe('дважды за одну ночь');
  });

  it('everyone has something to say after any outcome, and the same report gives the same line', () => {
    for (const kind of ['solved', 'wrong', 'escaped'] as const) {
      const c = report({ kind, wrong: kind === 'wrong' ? { name: 'К. Дёмин', job: 'таксист', she: false } : undefined });
      for (const person of PEOPLE) {
        const p = withCase(c);
        expect(reactionPending(person, p)).toBe(true);
        expect(pickReaction(person, p)).toEqual(pickReaction(person, p));
      }
    }
  });

  it('picks the strongest occasion: a dismissal beats everything', () => {
    const p = withCase(report({ kind: 'wrong', serviceEnd: 'dismissed', wrong: { name: 'К. Дёмин', job: 'таксист', she: false } }));
    for (const person of PEOPLE) expect(pickReaction(person, p)!.id).toMatch(/-dismissed$/);
  });

  it('after the training only training words', () => {
    const p = withCase(report({ sort: 'training', deaths: 3 }));
    for (const person of PEOPLE) expect(pickReaction(person, p)!.id).toMatch(/-training$/);
  });

  it('once heard, the reaction is not news; lately said lines step aside', () => {
    const c = report({ deaths: 2 });
    const p = withCase(c);
    const first = pickReaction('forensic', p)!;
    expect(first.id).toBe('f-deaths');
    markReacted(p, 'forensic', first.id);
    expect(reactionPending('forensic', p)).toBe(false);
    p.lastCase = { ...c, n: 2 };
    expect(pickReaction('forensic', p)!.id).not.toBe('f-deaths');
    for (let i = 0; i < 20; i++) markReacted(p, 'forensic', `x${i}`);
    expect(p.recentLines.forensic).toHaveLength(RECENT_LINES);
  });

  it('trait names used in templates exist', () => {
    expect(fillLine('„{trait}“', report({ newTraits: ['phobia:hydro'] }))).toBe(`„${TRAITS.phobia.hydro.name}“`);
  });
});
