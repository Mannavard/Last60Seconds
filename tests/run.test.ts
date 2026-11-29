import { describe, expect, it } from 'vitest';
import { consistentSuspects, generateCase } from '../src/core/caseGen';
import { Rng } from '../src/core/rng';
import { advanceNight, createRun, isLastNight, nightRng } from '../src/core/run';
import { CASES } from '../src/data/cases';
import { BALANCE } from '../src/data/balance';
import { traitIds, LAYERS } from '../src/data/traits';

describe('authored cases', () => {
  it('have unique ids and valid hints', () => {
    expect(new Set(CASES.map((c) => c.id)).size).toBe(CASES.length);
    for (const c of CASES) {
      if (!c.hint) continue;
      expect(LAYERS).toContain(c.hint.layer);
      expect(traitIds(c.hint.layer) as string[]).toContain(c.hint.trait);
    }
  });
});

describe('createRun', () => {
  it.each(CASES.map((c) => [c.id, c] as const))('case %i: fixes and reveals the hinted trait, randomises the rest', (_, info) => {
    const killers = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const r = createRun(info, `seed-${i}`);
      expect(r.cs.night).toBe(1);
      expect(r.cs.suspects[r.cs.killerIndex].traits).toEqual(r.cs.killer);
      if (info.hint) {
        expect(r.cs.killer[info.hint.layer]).toBe(info.hint.trait);
        expect(r.cs.revealed).toEqual({ [info.hint.layer]: true });
        // The starting clue narrows the board but never solves it.
        expect(consistentSuspects(r.cs).length).toBeGreaterThan(1);
      } else {
        expect(r.cs.revealed).toEqual({});
      }
      killers.add(JSON.stringify(r.cs.killer));
    }
    expect(killers.size).toBeGreaterThan(5);
  });

  it('is reproducible from the seed', () => {
    const a = createRun(CASES[0], 'same');
    const b = createRun(CASES[0], 'same');
    expect(a.cs).toEqual(b.cs);
    expect(nightRng(a).next()).toBe(nightRng(b).next());
  });

  it('advances nights up to the limit', () => {
    let r = createRun(CASES[0], 'x');
    for (let i = 0; i < 10; i++) r = advanceNight(r);
    expect(r.cs.night).toBe(BALANCE.maxNights);
    expect(isLastNight(r)).toBe(true);
  });
});

describe('generateCase options', () => {
  it('respects fixed traits and revealed layers', () => {
    const cs = generateCase(new Rng(1), { fixed: { tool: 'knife', phobia: 'lame' }, revealed: ['tool'] });
    expect(cs.killer.tool).toBe('knife');
    expect(cs.killer.phobia).toBe('lame');
    expect(cs.revealed).toEqual({ tool: true });
  });
});
