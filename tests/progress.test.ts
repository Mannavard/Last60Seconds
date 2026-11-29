import { describe, expect, it } from 'vitest';
import { defaultProgress, hasSave, loadProgress, loseStar, markSolved, markTraitSeen, saveProgress, type KeyValueStore } from '../src/core/progress';
import { Rng } from '../src/core/rng';

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe('progress', () => {
  it('round-trips through storage', () => {
    const store = memoryStore();
    const p = defaultProgress();
    markSolved(p, 1);
    markTraitSeen(p, 'tool', 'axe');
    markTraitSeen(p, 'tool', 'axe');
    saveProgress(store, p);
    const back = loadProgress(store);
    expect(back.unlockedCase).toBe(2);
    expect(back.solvedCases).toEqual([1]);
    expect(back.seenTraits).toEqual(['tool:axe']);
    expect(hasSave(back)).toBe(true);
  });

  it('falls back to defaults on missing, corrupted or throwing storage', () => {
    expect(loadProgress(null)).toEqual(defaultProgress());
    const bad = memoryStore();
    bad.data.set('last60.progress', '{not json');
    expect(loadProgress(bad)).toEqual(defaultProgress());
    const throwing: KeyValueStore = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('blocked'); },
      removeItem: () => { throw new Error('blocked'); },
    };
    expect(loadProgress(throwing)).toEqual(defaultProgress());
    expect(() => saveProgress(throwing, defaultProgress())).not.toThrow();
  });

  it('losing the last star reports game over', () => {
    const p = defaultProgress();
    expect(loseStar(p)).toBe(false);
    expect(loseStar(p)).toBe(false);
    expect(loseStar(p)).toBe(true);
    expect(loseStar(p)).toBe(true);
    expect(p.stars).toBe(0);
  });
});

describe('rng', () => {
  it('is deterministic per seed and forks independently', () => {
    const a = new Rng(42);
    const b = new Rng(42);
    expect([a.next(), a.int(1, 6), a.pick(['x', 'y', 'z'])]).toEqual([b.next(), b.int(1, 6), b.pick(['x', 'y', 'z'])]);
    expect(new Rng('s').fork('house').next()).toBe(new Rng('s').fork('house').next());
    expect(new Rng('s').fork('house').next()).not.toBe(new Rng('s').fork('night').next());
  });

  it('int stays within bounds', () => {
    const r = new Rng(3);
    for (let i = 0; i < 2000; i++) {
      const v = r.int(-2, 2);
      expect(v).toBeGreaterThanOrEqual(-2);
      expect(v).toBeLessThanOrEqual(2);
    }
  });
});
