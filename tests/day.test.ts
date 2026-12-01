import { describe, expect, it } from 'vitest';
import { knownAbout } from '../src/core/caseGen';
import { addNoise, alertWord, archive, interrogate, react, searchHome } from '../src/core/day';
import { authority, createRun, type Run } from '../src/core/run';
import { BALANCE } from '../src/data/balance';
import { CASES } from '../src/data/cases';
import { LAYERS } from '../src/data/traits';

const fresh = (seed = 'day', stars = 3, panic = 0): Run => createRun(CASES[4], seed, undefined, [], { stars, panic });
const innocent = (r: Run) => (r.cs.killerIndex + 1) % r.cs.suspects.length;

describe('the day between nights (part 31)', () => {
  it('interrogation reveals something true about the person and spends an action', () => {
    for (let i = 0; i < 30; i++) {
      const r = fresh(`ask-${i}`);
      const who = innocent(r);
      const res = interrogate(r, who);
      expect(res.ok).toBe(true);
      expect(r.dayLeft).toBe(authority(3).actions - 1);
      const facts = r.cs.notes.flatMap((n) => n.facts);
      expect(facts.some((f) => f.suspect === who && f.is)).toBe(true);
      for (const f of facts) expect(r.cs.suspects[f.suspect].traits[f.layer] === f.trait).toBe(f.is);
    }
  });

  it('actions run out; the archive tells exactly what you ask and is silent', () => {
    const r = fresh('arch');
    const who = innocent(r);
    expect(archive(r, who, 'tool').ok).toBe(true);
    expect(knownAbout(r.cs, r.cs.suspects[who], 'tool').trait).toBe(r.cs.suspects[who].traits.tool);
    expect(r.alert).toBe(0);
    expect(archive(r, who, 'tool').ok).toBe(false);
    archive(r, who, 'sense');
    archive(r, who, 'phobia');
    expect(r.dayLeft).toBe(0);
    expect(interrogate(r, who).ok).toBe(false);
  });

  it('a search needs a warrant and opens the whole card', () => {
    const r = fresh('search');
    expect(r.warrants).toBe(1);
    const who = innocent(r);
    expect(searchHome(r, who).ok).toBe(true);
    for (const l of LAYERS) expect(knownAbout(r.cs, r.cs.suspects[who], l).trait).toBe(r.cs.suspects[who].traits[l]);
    expect(searchHome(r, r.cs.killerIndex).ok).toBe(false);
  });
});

describe('his alertness (part 32)', () => {
  it('asking him is louder than asking others; the archive never makes noise', () => {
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
