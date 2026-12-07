import { describe, expect, it } from 'vitest';
import { planPurge, randomKiller } from '../src/core/killer';
import { createNight } from '../src/core/night';
import { observe, type Observation } from '../src/core/observe';
import { Rng } from '../src/core/rng';
import { BALANCE } from '../src/data/balance';
import type { TagId } from '../src/data/tags';
import { BASE_POOL, FULL_POOL, LAYER_NAMES, LAYERS, TRAITS, traitIds, type Killer, type LayerId, type TraitDef, type TraitPool } from '../src/data/traits';

const def = (layer: LayerId, id: string): TraitDef => (TRAITS[layer] as Record<string, TraitDef>)[id];
const effectTags = (layer: LayerId, id: string): readonly TagId[] => def(layer, id).effect?.tags ?? [];

function nightsFor(seed: number, n: number, pool: TraitPool = BASE_POOL) {
  const rng = new Rng(seed);
  const killer = randomKiller(rng, pool);
  const nights = Array.from({ length: n }, (_, i) => {
    const night = createNight(rng.fork(`n${i}`), killer);
    const plan = planPurge(night.spots, killer);
    return { night, plan, obs: observe(rng.fork(`o${i}`), night.spots, killer, plan, BALANCE.observationsAlive) };
  });
  return { killer, nights };
}

describe('observe', () => {
  const runs = Array.from({ length: 300 }, (_, i) => nightsFor(7000 + i, 1));

  it('survivors get 2–4 observations, the dead get 1, nobody gets a trait name', () => {
    const names = LAYERS.flatMap((l) => traitIds(l).map((id) => def(l, id).name.toLowerCase()));
    for (const { killer, nights } of runs) {
      const { night, plan, obs } = nights[0];
      expect(obs.length).toBeGreaterThanOrEqual(2);
      expect(obs.length).toBeLessThanOrEqual(BALANCE.observationsAlive);
      expect(observe(new Rng(1), night.spots, killer, plan, BALANCE.observationsDead)).toHaveLength(1);
      expect(observe(new Rng(1), night.spots, killer, plan, 0)).toHaveLength(0);
      for (const o of obs) {
        for (const n of names) expect(o.text.toLowerCase()).not.toContain(n);
        for (const l of LAYERS) expect(o.text).not.toContain(LAYER_NAMES[l]);
      }
    }
  });

  it('every observation is true about the purge', () => {
    for (const { killer, nights } of runs) {
      const { night, plan, obs } = nights[0];
      const targeted = (num: number) => plan.targets.includes(num - 1);
      for (const o of obs) {
        if (o.kind === 'drawn') {
          expect(targeted(o.spot!.num)).toBe(true);
          const pulls = (['sense', 'tool'] as const).some((l) => effectTags(l, killer[l]).some((t) => o.spot!.tags.includes(t)));
          expect(pulls).toBe(true);
        }
        if (o.kind === 'avoided') {
          expect(targeted(o.spot!.num)).toBe(false);
          expect(effectTags('phobia', killer.phobia).some((t) => o.spot!.tags.includes(t))).toBe(true);
        }
        if (o.kind === 'fearless') {
          for (const t of o.tags!) {
            expect(effectTags('phobia', killer.phobia)).not.toContain(t);
            expect(night.spots.some((s) => s.tags.has(t))).toBe(true);
          }
        }
        if (o.kind === 'pattern') expect(o.pattern).toBe(killer.pattern);
        if (o.kind === 'untouched') expect(o.spots!.map((x) => x.num - 1).sort()).toEqual(night.spots.map((x) => x.index).filter((i) => !plan.targets.includes(i)).sort());
        if (o.kind === 'aimless') {
          for (const s of night.spots) {
            for (const l of ['sense', 'tool'] as const) expect(effectTags(l, killer[l]).some((t) => s.tags.has(t))).toBe(false);
          }
        }
      }
    }
  });

  it('"straight to" is only said of his real first stop; the dead hear nothing past their own', () => {
    for (const { killer, nights } of runs) {
      const { night, plan, obs } = nights[0];
      const first = `№${plan.targets[0] + 1} `;
      for (const o of obs) if (o.text.includes('сразу пошёл к')) expect(o.text).toContain(`сразу пошёл к ${first}`);
      for (let at = 1; at <= plan.targets.length; at++) {
        const seenSpots = new Set(plan.targets.slice(0, at).map((i) => i + 1));
        for (const count of [1, 2]) {
          for (const o of observe(new Rng(at), night.spots, killer, plan, count, at)) {
            expect(['drawn', 'pattern']).toContain(o.kind);
            if (o.spot) expect(seenSpots.has(o.spot.num)).toBe(true);
            if (o.text.includes('сразу пошёл к')) expect(o.text).toContain(`сразу пошёл к ${first}`);
            for (const m of o.text.matchAll(/№(\d+)/g)) expect(seenSpots.has(Number(m[1]))).toBe(true);
          }
        }
      }
    }
  });

  /**
   * A reasoner that tries every possible killer against what was seen: hard facts must hold,
   * "left a spot he'd want alone" counts against. A layer is guessed when all best fits agree on it.
   */
  function solve(all: Observation[], pool: TraitPool = BASE_POOL): Partial<Killer> {
    const has = (tags: readonly TagId[], spotTags: readonly TagId[]) => tags.some((t) => spotTags.includes(t));
    let best: Killer[] = [];
    let bestScore = -Infinity;
    for (const sense of pool.sense)
      for (const phobia of pool.phobia)
        for (const tool of pool.tool)
          for (const pattern of pool.pattern) {
            const want = [...effectTags('sense', sense), ...effectTags('tool', tool)];
            const fear = effectTags('phobia', phobia);
            let ok = true;
            let score = 0;
            for (const o of all) {
              if (o.kind === 'drawn' && !has(want, o.spot!.tags)) ok = false;
              if (o.kind === 'avoided' && !has(fear, o.spot!.tags)) ok = false;
              if (o.kind === 'fearless' && has(fear, o.tags!)) ok = false;
              if (o.kind === 'pattern' && o.pattern !== pattern) ok = false;
              if (o.kind === 'untouched') {
                for (const x of o.spots!) if (has(want, x.tags) && !has(fear, x.tags)) score--;
              }
            }
            if (!ok) continue;
            const k: Killer = { sense, phobia, tool, pattern };
            if (score > bestScore) [best, bestScore] = [[k], score];
            else if (score === bestScore) best.push(k);
          }
    const guess: Partial<Killer> = {};
    for (const l of LAYERS) {
      const ids = new Set(best.map((k) => k[l]));
      if (ids.size === 1) (guess as Record<string, string>)[l] = [...ids][0];
    }
    return guess;
  }

  function accuracy(nights: number, trials = 400, pool: TraitPool = BASE_POOL) {
    const right: Record<LayerId, number> = { sense: 0, phobia: 0, pattern: 0, tool: 0 };
    let whole = 0;
    for (let i = 0; i < trials; i++) {
      const run = nightsFor(9000 + i, nights, pool);
      const g = solve(run.nights.flatMap((n) => n.obs), pool);
      let all = true;
      for (const l of LAYERS) {
        if (g[l] === run.killer[l]) right[l]++;
        else all = false;
      }
      if (all) whole++;
    }
    return { layers: LAYERS.map((l) => [l, right[l] / trials] as const), whole: whole / trials };
  }

  it('three survived nights are usually enough to work him out', () => {
    const { layers, whole } = accuracy(3);
    for (const [l, share] of layers) expect(share, l).toBeGreaterThan(0.8);
    expect(whole).toBeGreaterThan(0.65);
  });

  it('with all 16 traits (copycats) it takes longer but stays solvable', () => {
    const three = accuracy(3, 200, FULL_POOL).whole;
    const five = accuracy(5, 200, FULL_POOL).whole;
    // Observations alone; evidence, rumours and interrogation add the rest.
    expect(five).toBeGreaterThan(0.4);
    expect(five).toBeGreaterThan(three);
  }, 30_000);

  it('one night is never enough — the player has to come back', () => {
    expect(accuracy(1).whole).toBeLessThan(0.25);
  });
});

describe('limited view (experiment)', () => {
  it('sees its own room, more from an open spot, and keeps only what was visible', async () => {
    const { visibleRooms, seenFrom } = await import('../src/core/observe');
    let wider = 0;
    for (let i = 0; i < 100; i++) {
      const { nights } = nightsFor(12000 + i, 1);
      const { night, obs } = nights[0];
      for (const s of night.spots) {
        const rooms = visibleRooms(night.house, s);
        expect(rooms.has(s.roomId)).toBe(true);
        if (!s.tags.has('open')) expect(rooms.size).toBe(1);
        else if (rooms.size > 1) wider++;
        const kept = seenFrom(obs, night.spots, rooms);
        for (const o of kept) {
          if (o.spot) expect(rooms.has(night.spots[o.spot.num - 1].roomId)).toBe(true);
          for (const x of o.spots ?? []) expect(rooms.has(night.spots[x.num - 1].roomId)).toBe(true);
        }
      }
    }
    expect(wider).toBeGreaterThan(50);
  });
});

describe("he's inside: what you see him do (part 37)", () => {
  const names = LAYERS.flatMap((l) => traitIds(l).map((id) => def(l, id).name.toLowerCase()));

  it('survivors also get behaviour and a morning inspection; nothing names a trait', async () => {
    const { runPurge, hide } = await import('../src/core/night');
    for (let i = 0; i < 200; i++) {
      const rng = new Rng(9100 + i);
      const killer = randomKiller(rng, FULL_POOL);
      // The arsonist's fire can get you in a spot he never checked (fire.test.ts).
      if (killer.pattern === 'arson') continue;
      const night = createNight(rng.fork('n'), killer, { night: 2 });
      const plan = planPurge(night.spots, killer, { clearCount: night.clearCount, house: night.house });
      const safe = night.spots.find((s) => !plan.targets.includes(s.index))!;
      hide(night, safe.index);
      const { outcome, observations } = runPurge(rng.fork('p'), night, killer);
      expect(outcome.survived).toBe(true);
      expect(observations.filter((o) => o.kind === 'trace')).toHaveLength(BALANCE.morningTraces);
      if (killer.phobia === 'lame' || killer.phobia === 'nycto') expect(observations.some((o) => o.kind === 'behavior')).toBe(true);
      for (const o of observations) for (const n of names) if (o.kind !== 'untouched') expect(o.text.toLowerCase()).not.toContain(`«${n}»`);
    }
  });

  it('the weapon is seen only near your spot and in light (a shocker sparks in the dark)', async () => {
    const { witness } = await import('../src/core/observe');
    const { buildPurgeScript, hide } = await import('../src/core/night');
    const { nearSpot, standingAt } = await import('../src/core/sight');
    let seenOnce = 0;
    for (let i = 0; i < 300; i++) {
      const rng = new Rng(9500 + i);
      const killer = randomKiller(rng, FULL_POOL);
      const night = createNight(rng.fork('n'), killer, { night: 3 });
      hide(night, i % night.spots.length);
      const plan = planPurge(night.spots, killer, { clearCount: night.clearCount, house: night.house });
      const script = buildPurgeScript(rng.fork('s'), night, plan);
      const me = night.spots[night.playerSpot!];
      for (const o of witness(rng, night.house, night.spots, killer, plan, script, night.playerSpot)) {
        if (o.kind !== 'weapon') continue;
        seenOnce++;
        // Where he stood to strike: close to you, and in light (unless the shocker lit him itself).
        const stood = standingAt(night.house, killer, script, o.moment!)!;
        expect(nearSpot(me, stood.at)).toBe(true);
        if (killer.tool !== 'shock') expect(stood.lit).toBe(true);
      }
      expect(witness(rng, night.house, night.spots, killer, plan, script, null).some((o) => o.kind === 'weapon')).toBe(false);
    }
    expect(seenOnce).toBeGreaterThan(20);
  });

  it('his fear of a spot is told only when his walk takes him right past it, and at that walk', async () => {
    const { witness } = await import('../src/core/observe');
    const { buildPurgeScript } = await import('../src/core/night');
    let told = 0;
    for (let i = 0; i < 300; i++) {
      const rng = new Rng(7300 + i);
      const killer = randomKiller(rng, FULL_POOL);
      if (killer.phobia !== 'hydro' && killer.phobia !== 'claustro') continue;
      const night = createNight(rng.fork('n'), killer, { night: 3 });
      const plan = planPurge(night.spots, killer, { clearCount: night.clearCount, house: night.house });
      const script = buildPurgeScript(rng.fork('s'), night, plan);
      for (const o of witness(rng, night.house, night.spots, killer, plan, script, null)) {
        if (o.kind !== 'behavior' || !o.spot || !/ни шагу|обошёл\.$/.test(o.text)) continue;
        told++;
        const st = script[o.moment!];
        expect(st.kind).toBe('walk');
        const sp = night.spots[o.spot.num - 1];
        const path = st.kind === 'walk' ? st.path : [];
        expect(path.some((p) => sp.adj.some((a) => Math.abs(a.x - p.x) + Math.abs(a.y - p.y) <= 2))).toBe(true);
      }
    }
    expect(told).toBeGreaterThan(5);
  });

  it('a nose goes for what you touched', async () => {
    const { spotWeight } = await import('../src/core/killer');
    const { search } = await import('../src/core/night');
    const rng = new Rng(4242);
    const killer: Killer = { sense: 'smell', phobia: 'lame', pattern: 'pedant', tool: 'axe' };
    const night = createNight(rng, killer);
    const before = spotWeight(night.spots[3], killer);
    search(night, 3);
    expect(spotWeight(night.spots[3], killer)).toBe(before + BALANCE.senseBonus);
  });
});
