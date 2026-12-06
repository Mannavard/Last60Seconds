import { describe, expect, it } from 'vitest';
import { beginService, defaultProgress, dueFugitives } from '../src/core/progress';
import { createRun } from '../src/core/run';
import { settleCase } from '../src/core/verdict';
import { BALANCE } from '../src/data/balance';
import { CASES, REVENGE_BASE, revengeCase } from '../src/data/cases';
import { proveInCourt } from './helpers/court';

const proven = (seed: string) => {
  const r = createRun(CASES[0], seed);
  r.cs.found = r.cs.deck.map((e) => e.id);
  return proveInCourt(r);
};

describe('failure hurts (part 33)', () => {
  it('a lost case raises panic and the killer comes back with your notes', () => {
    const p = defaultProgress();
    const r = createRun(CASES[0], 'lost');
    r.cs.marks = { 'sense:ear': 'yes' };
    const v = settleCase(p, r, null);
    expect(v.panic).toBe(1);
    expect(v.fugitive).toBe(true);
    const f = p.fugitives[0];
    expect(f.killer).toEqual(r.cs.killer);
    expect(f.marks).toEqual({ 'sense:ear': 'yes' });
    expect(f.dueIn).toBeGreaterThanOrEqual(BALANCE.revenge.dueMin);
    for (let i = 0; i < BALANCE.revenge.dueMax; i++) settleCase(p, proven(`x${i}`), proven(`x${i}`).cs.killerIndex);
    expect(dueFugitives(p)).toHaveLength(1);
  });

  it('the returning killer is the same man, warier, worth more and calms the city', () => {
    const p = defaultProgress();
    const lost = createRun(CASES[0], 'first');
    settleCase(p, lost, null);
    const f = p.fugitives[0];
    const info = revengeCase(f.n, f.title);
    const r = createRun(info, 'back', undefined, [], { stars: p.stars, panic: p.panic, fugitive: f });
    expect(r.revenge).toBe(true);
    expect(r.cs.killer).toEqual(lost.cs.killer);
    expect(r.extraChecks).toBe(BALANCE.revenge.extraChecks);
    expect(r.alert).toBe(p.panic * BALANCE.alert.perPanic + BALANCE.alert.revenge);
    r.cs.found = r.cs.deck.map((e) => e.id);
    const v = settleCase(p, proveInCourt(r), r.cs.killerIndex);
    expect(v.kind).toBe('solved');
    expect(p.panic).toBe(0);
    expect(p.fugitives).toHaveLength(0);
    expect(info.id).toBe(REVENGE_BASE + f.n);
  });
});

describe('a service is a run (part 34)', () => {
  it('three failures dismiss you: meta stays, the service starts over', () => {
    const p = defaultProgress();
    p.shards = 5;
    p.solvedCases = [1];
    p.budget = 900;
    let v = settleCase(p, createRun(CASES[1], 'f1'), null);
    v = settleCase(p, createRun(CASES[1], 'f2'), null);
    v = settleCase(p, createRun(CASES[1], 'f3'), null);
    expect(v.service?.end).toBe('dismissed');
    beginService(p);
    expect(p.stars).toBe(3);
    expect(p.panic).toBe(0);
    expect(p.fugitives).toHaveLength(0);
    expect(p.budget).toBe(0);
    expect(p.service).toMatchObject({ number: 2, cases: 0, ended: null });
    expect(p.solvedCases).toEqual([1]);
    expect(p.shards).toBeGreaterThanOrEqual(5);
  });

  it('serving the full term pays shards and keeps the budget', () => {
    const p = defaultProgress();
    let v;
    for (let i = 0; i < BALANCE.service.cases; i++) {
      const r = proven(`ok${i}`);
      v = settleCase(p, r, r.cs.killerIndex);
    }
    expect(v!.service).toMatchObject({ end: 'completed', shards: BALANCE.service.completeShards, caught: BALANCE.service.cases });
    const budget = p.budget;
    beginService(p);
    expect(p.budget).toBe(budget);
    expect(p.service.number).toBe(2);
  });

  it('the training case and the case of the day stay outside the service', () => {
    const p = defaultProgress();
    const r = createRun(CASES[0], 'd');
    r.caseId = 20261201;
    settleCase(p, r, null);
    expect(p.service.cases).toBe(0);
    expect(p.stars).toBe(3);
  });
});

describe('difficulty (part 38)', () => {
  it('is normal by default, chosen only before a service starts, and the lesson is always easy', async () => {
    const { defaultProgress, canChooseDifficulty, difficultyOf } = await import('../src/core/progress');
    const p = defaultProgress();
    expect(p.difficulty).toBe('normal');
    expect(canChooseDifficulty(p)).toBe(true);
    p.difficulty = 'hard';
    expect(difficultyOf(p)).toMatchObject({ allRooms: false, seeAfterDeath: false, keepEvidence: false });
    expect(difficultyOf(p, true).id).toBe('easy');
    p.service.cases = 1;
    expect(canChooseDifficulty(p)).toBe(false);
  });
});
