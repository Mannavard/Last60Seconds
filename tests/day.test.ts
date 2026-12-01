import { describe, expect, it } from 'vitest';
import { isCleared } from '../src/core/caseGen';
import { addNoise, alertWord, interrogate, react, searchHome } from '../src/core/day';
import { authority, createRun, type Run } from '../src/core/run';
import { BALANCE } from '../src/data/balance';
import { CASES } from '../src/data/cases';

const fresh = (seed = 'day', stars = 3, panic = 0): Run => createRun(CASES[4], seed, undefined, [], { stars, panic });
const innocent = (r: Run) => (r.cs.killerIndex + 1) % r.cs.suspects.length;

describe('the day between nights (part 31)', () => {
  it('interrogation: an innocent may have an alibi, the killer never does', () => {
    for (let i = 0; i < 30; i++) {
      const r = fresh(`ask-${i}`);
      const who = innocent(r);
      const res = interrogate(r, who);
      expect(res.ok).toBe(true);
      expect(r.dayLeft).toBe(authority(3).actions - 1);
      expect(isCleared(r.cs, who)).toBe(Boolean(r.cs.alibis[who]));
      if (res.ok) expect(res.note?.kind).toBe(r.cs.alibis[who] ? 'alibi' : 'note');
      const him = interrogate(r, r.cs.killerIndex);
      expect(him.ok && him.note?.kind).toBe('note');
      expect(isCleared(r.cs, r.cs.killerIndex)).toBe(false);
    }
  });

  it('actions run out', () => {
    const r = fresh('arch');
    for (let i = 0; i < authority(3).actions; i++) expect(interrogate(r, r.cs.killerIndex).ok).toBe(true);
    expect(interrogate(r, r.cs.killerIndex).ok).toBe(false);
  });

  it('a search needs a warrant and finds the weapon only at his place', () => {
    const r = fresh('search');
    expect(r.warrants).toBe(1);
    const res = searchHome(r, r.cs.killerIndex);
    expect(res.ok && res.note?.kind).toBe('proof');
    expect(searchHome(r, innocent(r)).ok).toBe(false);
  });
});

describe('his alertness (part 32)', () => {
  it('asking him is louder than asking others', () => {
    const a = fresh('n1');
    interrogate(a, a.cs.killerIndex);
    const b = fresh('n1');
    interrogate(b, innocent(b));
    expect(a.alert).toBe(BALANCE.noise.askHim);
    expect(b.alert).toBe(BALANCE.noise.askOther);
  });

  it('each threshold makes him react once; at the top he leaves after tonight', () => {
    const r = fresh('alert');
    r.cs.night = 2;
    expect(addNoise(r, 39)).toHaveLength(0);
    expect(addNoise(r, 1)).toHaveLength(1);
    expect(addNoise(r, 29)).toHaveLength(0);
    expect(addNoise(r, 1)).toHaveLength(1);
    expect(alertWord(r.alert)).toBe('нервничает');
    addNoise(r, 100);
    expect(r.cs.maxNights).toBe(2);
    expect(alertWord(r.alert)).toBe('готов бежать');
  });

  it('the reaction depends on his habit', () => {
    const r = fresh('habit');
    r.cs.night = 2;
    r.cs.killer.pattern = 'pedant';
    react(r);
    expect(r.extraChecks).toBe(1);
    r.cs.killer.pattern = 'brawler';
    react(r);
    expect(r.cs.maxNights).toBe(authority(3).nights - 1);
    r.cs.killer.pattern = 'sadist';
    react(r);
    expect(r.cs.dead).toHaveLength(1);
    expect(r.cs.dead[0]).not.toBe(r.cs.killerIndex);
    r.cs.killer.pattern = 'returner';
    r.cs.revealed = { tool: true };
    react(r);
    expect(r.cs.revealed.tool).toBeUndefined();
  });

  it('a panicking city starts him jumpy', () => {
    expect(fresh('p', 3, 3).alert).toBe(3 * BALANCE.alert.perPanic);
  });
});

describe('trust is authority (part 33)', () => {
  it('fewer stars: fewer actions, no warrants, fewer nights', () => {
    const low = fresh('a', 1);
    expect(low.dayLeft).toBe(1);
    expect(low.warrants).toBe(0);
    expect(low.cs.maxNights).toBe(4);
    const full = fresh('a', 3);
    expect(full.dayLeft).toBe(3);
    expect(full.cs.maxNights).toBe(5);
  });
});
