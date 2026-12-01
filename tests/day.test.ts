import { describe, expect, it } from 'vitest';
import { isCleared } from '../src/core/caseGen';
import { actionsLeft, addNoise, alertWord, canAct, fled, interrogate, searchHome, statementOf } from '../src/core/day';
import { createRun, type Run } from '../src/core/run';
import { BALANCE } from '../src/data/balance';
import { CASES } from '../src/data/cases';

const fresh = (seed = 'day', stars = 3, panic = 0): Run => createRun(CASES[4], seed, undefined, [], { stars, panic });
const innocent = (r: Run) => (r.cs.killerIndex + 1) % r.cs.suspects.length;

describe('the day: interrogation and search (part 39)', () => {
  it('interrogation: an innocent may have an alibi, the killer never does; +25% either way', () => {
    for (let i = 0; i < 30; i++) {
      const r = fresh(`ask-${i}`);
      const who = innocent(r);
      const res = interrogate(r, who);
      expect(res.ok).toBe(true);
      expect(r.alert).toBe(BALANCE.noise.ask);
      expect(isCleared(r.cs, who)).toBe(Boolean(r.cs.alibis[who]));
      if (res.ok) expect(res.note?.kind).toBe(r.cs.alibis[who] ? 'alibi' : 'note');
      const him = interrogate(r, r.cs.killerIndex);
      expect(him.ok && him.note?.kind).toBe('note');
      expect(isCleared(r.cs, r.cs.killerIndex)).toBe(false);
      expect(r.alert).toBe(2 * BALANCE.noise.ask);
    }
  });

  it('neither "a story" nor "no alibi" gives him away: innocents say both, and so does he', () => {
    const seen = { killer: new Set<string>(), innocent: new Set<string>() };
    for (let i = 0; i < 80; i++) {
      const r = fresh(`said-${i}`);
      for (const s of r.cs.suspects) {
        interrogate(r, s.index, { ask: 0, search: 0 });
        const said = statementOf(r, s.index)!;
        (s.index === r.cs.killerIndex ? seen.killer : seen.innocent).add(said);
      }
      expect(isCleared(r.cs, r.cs.killerIndex)).toBe(false);
    }
    expect([...seen.killer].sort()).toEqual(['none', 'story']);
    expect([...seen.innocent].sort()).toEqual(['alibi', 'none', 'story']);
  });

  it('asking everyone left does not solve the case: on average fewer than half are cleared', () => {
    let cleared = 0;
    let asked = 0;
    for (let i = 0; i < 100; i++) {
      const r = fresh(`all-${i}`);
      for (const s of r.cs.suspects) if (s.index !== r.cs.killerIndex) {
        asked++;
        interrogate(r, s.index, { ask: 0, search: 0 });
        if (isCleared(r.cs, s.index)) cleared++;
      }
    }
    expect(cleared / asked).toBeLessThan(0.5);
  });

  it("a search backs an innocent's story only when there is something to find", () => {
    let backed = 0;
    for (let i = 0; i < 80; i++) {
      const r = fresh(`story-${i}`);
      for (const s of r.cs.suspects) {
        const story = r.cs.stories?.[s.index];
        if (!story || s.index === r.cs.killerIndex) continue;
        searchHome(r, s.index, { ask: 0, search: 0 });
        expect(isCleared(r.cs, s.index)).toBe(Boolean(story.proof));
        if (story.proof) backed++;
      }
      expect(r.cs.stories?.[r.cs.killerIndex]?.proof).toBeUndefined();
    }
    expect(backed).toBeGreaterThan(10);
  });

  it('nobody is asked twice, no home is searched twice', () => {
    const r = fresh('twice');
    const k = r.cs.killerIndex;
    expect(interrogate(r, k).ok).toBe(true);
    expect(interrogate(r, k).ok).toBe(false);
    expect(searchHome(r, k).ok).toBe(true);
    expect(searchHome(r, k).ok).toBe(false);
  });

  it('a search at his place finds the weapon or something that ties him; elsewhere never a proof', () => {
    let weapons = 0;
    for (let i = 0; i < 60; i++) {
      const r = fresh(`search-${i}`);
      const res = searchHome(r, r.cs.killerIndex);
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(['proof', 'hint']).toContain(res.note?.kind);
        expect(res.note?.about).toBe(r.cs.killerIndex);
        if (res.note?.kind === 'proof') weapons++;
      }
      expect(r.alert).toBe(BALANCE.noise.search);
      const other = searchHome(r, innocent(r));
      expect(other.ok && other.note?.kind).not.toBe('proof');
    }
    expect(weapons).toBeGreaterThan(30);
  });

  it('there is no daily limit — only him: 4 interrogations fit, a 5th and he is gone', () => {
    const r = fresh('limit');
    const people = r.cs.suspects.map((s) => s.index);
    for (const who of people.slice(0, 4)) {
      const res = interrogate(r, who);
      expect(res.ok && res.fled).toBe(false);
    }
    expect(actionsLeft(r).ask).toBe(0);
    const last = interrogate(r, people[4]);
    expect(last.ok && last.fled).toBe(true);
    expect(fled(r)).toBe(true);
    expect(canAct(r)).toBe(false);
    expect(interrogate(r, people[5]).ok).toBe(false);
  });

  it('a search and an interrogation fit; one more interrogation and he is gone', () => {
    const r = fresh('mix');
    expect(actionsLeft(r)).toEqual({ ask: 4, search: 1 });
    searchHome(r, innocent(r));
    expect(interrogate(r, r.cs.killerIndex).ok && fled(r)).toBe(false);
    const res = interrogate(r, (innocent(r) + 1) % r.cs.suspects.length);
    expect(res.ok && res.fled).toBe(true);
  });
});

describe('his alertness', () => {
  it('words follow the thresholds', () => {
    const r = fresh('alert');
    expect(alertWord(r.alert)).toBe('спокоен');
    addNoise(r, BALANCE.alert.thresholds[0]);
    expect(alertWord(r.alert)).toBe('насторожен');
    addNoise(r, BALANCE.alert.thresholds[1] - BALANCE.alert.thresholds[0]);
    expect(alertWord(r.alert)).toBe('нервничает');
    addNoise(r, BALANCE.alert.flee - BALANCE.alert.thresholds[1]);
    expect(alertWord(r.alert)).toBe('на грани');
    expect(addNoise(r, 1)).toBe(true);
    expect(alertWord(r.alert)).toBe('уехал');
  });

  it('the lesson never lets him run', () => {
    const r = { ...fresh('lesson'), tutorial: true };
    expect(addNoise(r, 500)).toBe(false);
    expect(canAct(r)).toBe(true);
  });

  it('a panicking city starts him jumpy', () => {
    expect(fresh('p', 3, 3).alert).toBe(3 * BALANCE.alert.perPanic);
  });
});

describe('trust is authority (part 33)', () => {
  it('fewer stars: fewer nights', () => {
    expect(fresh('a', 1).cs.maxNights).toBe(4);
    expect(fresh('a', 3).cs.maxNights).toBe(5);
  });
});
