import { describe, expect, it } from 'vitest';
import { dayCosts, nightMods } from '../src/core/mods';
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

describe('office', () => {
  it('gadgets are consumables: one of each to start, bought one at a time, at most two kinds taken', async () => {
    const { defaultProgress, buyGadget, toggleLoadout, spendGadget, gadgetsAtHand } = await import('../src/core/progress');
    const p = defaultProgress();
    expect(p.stock).toEqual({ uv: 1, peephole: 1, camera: 1, monitor: 1 });
    expect(p.loadout).toEqual(['uv']);
    expect(buyGadget(p, 'uv')).toBe(false);
    p.budget = 2000;
    expect(buyGadget(p, 'uv')).toBe(true);
    expect(buyGadget(p, 'uv')).toBe(true);
    expect(p.stock.uv).toBe(3);
    expect(p.budget).toBe(800);
    toggleLoadout(p, 'camera');
    toggleLoadout(p, 'monitor');
    expect(p.loadout).toEqual(['uv', 'camera']);
    expect(spendGadget(p, 'camera')).toBe(true);
    expect(p.stock.camera).toBe(0);
    expect(p.loadout).toEqual(['uv']);
    expect(spendGadget(p, 'camera')).toBe(false);
    toggleLoadout(p, 'camera');
    expect(p.loadout).toEqual(['uv']);
    expect(gadgetsAtHand(p)).toEqual(['uv']);
  });

  it('old saves with bought gadgets get a small supply; gadgets that are gone are dropped', async () => {
    const { loadProgress } = await import('../src/core/progress');
    const raw = JSON.stringify({ version: 1, gadgets: ['uv', 'recorder'], loadout: ['uv', 'recorder'] });
    const p = loadProgress({ getItem: () => raw, setItem() {}, removeItem() {} });
    expect(p.stock).toEqual({ uv: 2, peephole: 1, camera: 1, monitor: 1 });
    expect(p.loadout).toEqual(['uv']);
  });

  it('offers three new perks and keeps the one taken', async () => {
    const { defaultProgress, offerPerks, takePerk } = await import('../src/core/progress');
    const { Rng } = await import('../src/core/rng');
    const p = defaultProgress();
    offerPerks(p, new Rng(3));
    expect(p.perkOffer).toHaveLength(3);
    const pick = p.perkOffer[1];
    takePerk(p, pick);
    expect(p.perks).toEqual([pick]);
    offerPerks(p, new Rng(4));
    expect(p.perkOffer).not.toContain(pick);
  });
});

describe('flawless case', () => {
  it('a solved case without deaths gives a star back', async () => {
    const { defaultProgress } = await import('../src/core/progress');
    const { createRun } = await import('../src/core/run');
    const { settleCase } = await import('../src/core/verdict');
    const { CASES } = await import('../src/data/cases');
    const p = defaultProgress();
    p.stars = 1;
    const run = createRun(CASES[0], 's1');
    run.cs.found = run.cs.deck.map((e) => e.id);
    const { proveInCourt } = await import('./helpers/court');
    const v = settleCase(p, proveInCourt(run), run.cs.killerIndex);
    expect(v).toMatchObject({ kind: 'solved', flawless: true });
    expect(p.stars).toBe(2);
    expect(p.perkOffer.length).toBeGreaterThan(0);
  });
});

describe('memory shards and the final case', () => {
  it('every shard unlocks the next memory, up to all of them; verdicts bring shards', async () => {
    const { defaultProgress, gainShards, memoriesUnlocked, allMemories } = await import('../src/core/progress');
    const { MEMORIES } = await import('../src/data/memories');
    const p = defaultProgress();
    expect(gainShards(p, 2)).toEqual([MEMORIES[0].text, MEMORIES[1].text]);
    expect(memoriesUnlocked(p)).toBe(2);
    gainShards(p, 100);
    expect(allMemories(p)).toBe(true);
    expect(gainShards(p, 1)).toEqual([]);
    expect(p.shards).toBe(103);
  });

  it('in the final case the killer has the agent’s traits and is called "Ты"', async () => {
    const { createRun } = await import('../src/core/run');
    const { FINAL_CASE } = await import('../src/data/cases');
    const { AGENT } = await import('../src/data/memories');
    const { settleCase } = await import('../src/core/verdict');
    const { defaultProgress } = await import('../src/core/progress');
    const run = createRun(FINAL_CASE, 'mirror');
    expect(run.cs.killer).toEqual(AGENT);
    expect(run.cs.suspects[run.cs.killerIndex].name).toBe('Ты');
    const p = defaultProgress();
    const v = settleCase(p, run, run.cs.killerIndex);
    expect(v).toMatchObject({ kind: 'solved', ending: true });
    expect(v.memories.length).toBeGreaterThanOrEqual(2);
    expect(p.goals).toContain('mirror');
    expect(p.endingSeen).toBe(true);
  });
});

describe('memory cabinet', () => {
  it('opens slots for shards, switches for free, and talents change the night', async () => {
    const { defaultProgress, openSlot, switchSlot, talents, gadgetPrice } = await import('../src/core/progress');
    const p = defaultProgress();
    expect(openSlot(p, 0)).toBe(false);
    p.shards = 30;
    expect(openSlot(p, 0)).toBe(true);
    expect(openSlot(p, 0)).toBe(false);
    expect(p.shards).toBe(27);
    expect(talents(p)).toEqual(['habit']);
    expect(dayCosts([], talents(p)).ask).toBe(dayCosts([]).ask - 5);
    switchSlot(p, 0);
    expect(talents(p)).toEqual(['quiet']);
    expect(p.shards).toBe(27);
    openSlot(p, 4);
    switchSlot(p, 4);
    expect(gadgetPrice(p, 'monitor')).toBe(175);
  });
});

describe('people of the bureau', () => {
  it('each person says one new thing per closed case, chosen by what happened', async () => {
    const { defaultProgress, markHeard, addFlag } = await import('../src/core/progress');
    const { PEOPLE, nextLine } = await import('../src/data/people');
    const chief = PEOPLE.find((x) => x.id === 'chief')!;
    const p = defaultProgress();
    const first = nextLine(chief, p);
    expect(first.line?.id).toBe('c-hello');
    markHeard(p, 'chief', first.line!.id);
    expect(nextLine(chief, p).line).toBeNull();
    expect(nextLine(chief, p).text).toBe(chief.idle);
    addFlag(p, 'wrong');
    p.closed += 1;
    expect(nextLine(chief, p).line?.id).toBe('c-wrong');
  });

  it('the doctor follows the memories', async () => {
    const { defaultProgress, gainShards, markHeard } = await import('../src/core/progress');
    const { PEOPLE, nextLine } = await import('../src/data/people');
    const doc = PEOPLE.find((x) => x.id === 'doctor')!;
    const p = defaultProgress();
    markHeard(p, 'doctor', 'd-hello');
    p.closed = 1;
    expect(nextLine(doc, p).line).toBeNull();
    gainShards(p, 10);
    expect(nextLine(doc, p).line?.id).toBe('d-m3');
  });
});

describe('trophies, goals and the pact', () => {
  it('a solved case gives his trophies and meets goals that pay shards', async () => {
    const { defaultProgress, carryTrophy, talents } = await import('../src/core/progress');
    const { createRun } = await import('../src/core/run');
    const { settleCase } = await import('../src/core/verdict');
    const { CASES } = await import('../src/data/cases');
    const p = defaultProgress();
    const run = createRun(CASES[0], 'troph');
    const v = settleCase(p, run, run.cs.killerIndex);
    expect(p.trophies).toContain(`tool:${run.cs.killer.tool}`);
    expect(p.trophies).toContain(`pattern:${run.cs.killer.pattern}`);
    expect(v.trophies?.length).toBe(2);
    expect(p.goals).toEqual(expect.arrayContaining(['first', 'flawless', 'fast']));
    // 2 for solving + 2 + 3 + 3 for the goals.
    expect(p.shardsTotal).toBeGreaterThanOrEqual(10);
    carryTrophy(p, 'tool:axe');
    expect(talents(p)).toEqual(['habit']);
  });

  it('pact conditions make copycats harder and pay more', async () => {
    const { defaultProgress, togglePact } = await import('../src/core/progress');
    const { createRun } = await import('../src/core/run');
    const { settleCase } = await import('../src/core/verdict');
    const { copycatCase } = await import('../src/data/cases');
    const { createNight } = await import('../src/core/night');
    const { Rng } = await import('../src/core/rng');
    const p = defaultProgress();
    togglePact(p, 'liars');
    togglePact(p, 'thorough');
    expect(p.pact).toEqual(['liars', 'thorough']);
    const plain = settleCase(defaultProgress(), createRun(copycatCase(1), 'pa'), createRun(copycatCase(1), 'pa').cs.killerIndex);
    const r = createRun(copycatCase(1), 'pa', undefined, ['liars', 'thorough']);
    const hard = settleCase(defaultProgress(), r, r.cs.killerIndex);
    expect(hard.kind === 'solved' && plain.kind === 'solved' && hard.reward > plain.reward).toBe(true);
    const night = createNight(new Rng(1), r.cs.killer, { night: 2, extraChecks: 1 });
    expect(night.clearCount).toBe(8);
  });
});

describe('perks for the day (part 40)', () => {
  it('a quiet interrogation makes less noise; a friendly judge does not change the search', () => {
    expect(dayCosts([])).toEqual({ watch: 15, ask: 25, search: 45, sample: 10 });
    expect(dayCosts(['quietWatch'])).toEqual({ watch: 5, ask: 25, search: 45, sample: 10 });
    expect(dayCosts(['quietAsk', 'friendlyWarrant'])).toEqual({ watch: 15, ask: 15, search: 45, sample: 10 });
  });

  it('gadgets turn into sure signs at the door', () => {
    const m = nightMods([], ['peephole', 'camera']);
    expect(m.sureLayers).toEqual(['tool', 'phobia']);
    expect(nightMods([], ['monitor']).clearSigns).toBe(true);
  });
});
