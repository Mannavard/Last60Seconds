import { describe, expect, it } from 'vitest';
import { consistentSuspects, cycleMark, fitsJournal, generateCase, isKiller, markOf, pickedTrait, revealClues, toggleStruck } from '../src/core/caseGen';
import { killerKey } from '../src/core/killer';
import { Rng } from '../src/core/rng';
import { BALANCE } from '../src/data/balance';

const fresh = () => Array.from({ length: 300 }, (_, i) => ({ rng: new Rng(500 + i), cs: generateCase(new Rng(500 + i)) }));
const many = fresh();

describe('generateCase', () => {
  it('makes 8 suspects with unique trait sets and unique names, one of them the killer', () => {
    for (const { cs } of many) {
      expect(cs.suspects).toHaveLength(BALANCE.suspectCount);
      expect(new Set(cs.suspects.map((s) => killerKey(s.traits))).size).toBe(BALANCE.suspectCount);
      expect(new Set(cs.suspects.map((s) => s.name)).size).toBe(BALANCE.suspectCount);
      expect(killerKey(cs.suspects[cs.killerIndex].traits)).toBe(killerKey(cs.killer));
      expect(isKiller(cs, cs.killerIndex)).toBe(true);
    }
  });

  it('every innocent shares at least one trait with the killer', () => {
    for (const { cs } of many) {
      for (const s of cs.suspects) {
        if (s.index === cs.killerIndex) continue;
        const shared = (['sense', 'phobia', 'pattern', 'tool'] as const).filter((l) => s.traits[l] === cs.killer[l]);
        expect(shared.length).toBeGreaterThanOrEqual(1);
        expect(shared.length).toBeLessThanOrEqual(3);
      }
    }
  });
});

describe('clues and deduction', () => {
  it('all 4 clues always leave exactly the killer', () => {
    for (const { rng, cs } of fresh()) {
      expect(consistentSuspects(cs)).toHaveLength(BALANCE.suspectCount);
      revealClues(rng, cs, 4);
      expect(consistentSuspects(cs)).toEqual([cs.killerIndex]);
    }
  });

  it('one clue is rarely enough (keeps the board interesting)', () => {
    let solvedByOne = 0;
    const cases = fresh();
    for (const { cs } of cases) {
      revealClues(new Rng(1), cs, 1);
      if (consistentSuspects(cs).length === 1) solvedByOne++;
    }
    expect(solvedByOne / cases.length).toBeLessThan(0.05);
  });

  it('clues never repeat a layer and turn into surplus after four', () => {
    const { rng, cs } = fresh()[0];
    const clues = revealClues(rng, cs, 6);
    const layers = clues.filter((c) => c.kind === 'trait').map((c) => (c.kind === 'trait' ? c.layer : ''));
    expect(new Set(layers).size).toBe(4);
    expect(clues.filter((c) => c.kind === 'surplus')).toHaveLength(2);
  });

  it('striking is a toggle', () => {
    const { cs } = fresh()[1];
    toggleStruck(cs, 3);
    toggleStruck(cs, 5);
    toggleStruck(cs, 3);
    expect(cs.struck).toEqual([5]);
  });
});

describe('journal marks', () => {
  it('cycles nothing → ✓ → ✗ → nothing, one ✓ per layer', () => {
    const { cs } = fresh()[2];
    cycleMark(cs, 'sense', 'ear');
    expect(markOf(cs, 'sense', 'ear')).toBe('yes');
    cycleMark(cs, 'sense', 'night');
    expect(markOf(cs, 'sense', 'ear')).toBeNull();
    expect(pickedTrait(cs, 'sense')).toBe('night');
    cycleMark(cs, 'sense', 'night');
    expect(markOf(cs, 'sense', 'night')).toBe('no');
    cycleMark(cs, 'sense', 'night');
    expect(markOf(cs, 'sense', 'night')).toBeNull();
  });

  it('facts are locked and the true killer always fits a journal made of facts', () => {
    for (const { rng, cs } of fresh().slice(0, 50)) {
      revealClues(rng, cs, 2);
      for (const l of ['sense', 'phobia', 'pattern', 'tool'] as const) {
        if (!cs.revealed[l]) continue;
        cycleMark(cs, l, cs.killer[l]);
        expect(markOf(cs, l, cs.killer[l])).toBe('yes');
      }
      expect(fitsJournal(cs, cs.suspects[cs.killerIndex])).toBe(true);
      const fit = cs.suspects.filter((s) => fitsJournal(cs, s)).map((s) => s.index);
      expect(fit).toEqual(consistentSuspects(cs));
    }
  });

  it('✗ on a trait switches off everyone who has it', () => {
    const { cs } = fresh()[3];
    cycleMark(cs, 'tool', 'axe');
    cycleMark(cs, 'tool', 'axe');
    for (const s of cs.suspects) expect(fitsJournal(cs, s)).toBe(s.traits.tool !== 'axe');
  });
});
