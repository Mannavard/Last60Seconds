import { describe, expect, it } from 'vitest';
import { planPurge, rankSpots, spotWeight, weightBreakdown } from '../src/core/killer';
import { createNight } from '../src/core/night';
import { Rng } from '../src/core/rng';
import { BALANCE } from '../src/data/balance';
import { LAYERS, TRAITS, traitIds, type Killer } from '../src/data/traits';

/** Every one of the 81 killers, each on a few different nights. */
function* scenarios() {
  let seed = 1;
  for (const sense of traitIds('sense'))
    for (const phobia of traitIds('phobia'))
      for (const pattern of traitIds('pattern'))
        for (const tool of traitIds('tool')) {
          const killer: Killer = { sense, phobia, pattern, tool };
          for (let n = 0; n < 4; n++) yield { killer, night: createNight(new Rng(seed++), killer) };
        }
}

describe('weights', () => {
  it('phobia always subtracts 100 from spots with the feared tag', () => {
    for (const { killer, night } of scenarios()) {
      const feared = TRAITS.phobia[killer.phobia].effect!.tags[0];
      for (const s of night.spots) {
        const parts = weightBreakdown(s, killer);
        const phobia = parts.find((p) => p.value === BALANCE.phobiaPenalty);
        expect(Boolean(phobia)).toBe(s.tags.has(feared));
      }
    }
  });

  it('weight is the sum of its breakdown and includes the random part', () => {
    for (const { killer, night } of scenarios()) {
      for (const s of night.spots) {
        const parts = weightBreakdown(s, killer);
        expect(spotWeight(s, killer)).toBe(parts.reduce((a, p) => a + p.value, 0));
        expect(parts[0].value).toBe(s.noise);
      }
    }
  });
});

describe('planPurge', () => {
  it('clears exactly clearCount distinct spots', () => {
    for (const { killer, night } of scenarios()) {
      const plan = planPurge(night.spots, killer);
      expect(plan.targets).toHaveLength(BALANCE.clearCount);
      expect(new Set(plan.targets).size).toBe(BALANCE.clearCount);
    }
  });

  it('targets the heaviest spots (except the sadist wall hit)', () => {
    for (const { killer, night } of scenarios()) {
      const plan = planPurge(night.spots, killer);
      const w = new Map(plan.ranking.map((r) => [r.index, r.weight]));
      const chosen = plan.targets.filter((t) => t !== plan.throughWall);
      const skipped = plan.ranking.map((r) => r.index).filter((i) => !plan.targets.includes(i));
      const minChosen = Math.min(...chosen.map((i) => w.get(i)!));
      for (const i of skipped) expect(w.get(i)!).toBeLessThanOrEqual(minChosen);
    }
  });

  it('pedant strikes in number order', () => {
    for (const { killer, night } of scenarios()) {
      if (killer.pattern !== 'pedant') continue;
      const { targets } = planPurge(night.spots, killer);
      expect(targets).toEqual([...targets].sort((a, b) => a - b));
    }
  });

  it('brawler strikes spots near the door first', () => {
    for (const { killer, night } of scenarios()) {
      if (killer.pattern !== 'brawler') continue;
      const { targets } = planPurge(night.spots, killer);
      const flags = targets.map((i) => night.spots[i].nearDoor);
      const firstFar = flags.indexOf(false);
      if (firstFar >= 0) expect(flags.slice(firstFar)).not.toContain(true);
    }
  });

  it('sadist hits through the wall second, at the first target’s neighbour when possible', () => {
    for (const { killer, night } of scenarios()) {
      const plan = planPurge(night.spots, killer);
      if (killer.pattern !== 'sadist') {
        expect(plan.throughWall).toBeNull();
        continue;
      }
      expect(plan.targets[1]).toBe(plan.throughWall);
      const nb = night.spots[plan.targets[0]].neighbour;
      const topRest = rankSpots(night.spots, killer).slice(0, BALANCE.clearCount - 1).map((r) => r.index);
      if (!topRest.includes(nb)) expect(plan.throughWall).toBe(nb);
    }
  });

  it('nextInLine is the best spot he did not reach', () => {
    for (const { killer, night } of scenarios()) {
      const plan = planPurge(night.spots, killer);
      expect(plan.nextInLine).not.toBeNull();
      expect(plan.targets).not.toContain(plan.nextInLine);
    }
  });
});

describe('layers', () => {
  it('every trait has a name, description, two rumours and a clue', () => {
    for (const l of LAYERS) for (const id of traitIds(l)) {
      const t = (TRAITS[l] as Record<string, (typeof TRAITS)['sense']['ear']>)[id];
      expect(t.name && t.desc && t.clue).toBeTruthy();
      expect(t.rumors.length).toBeGreaterThanOrEqual(2);
    }
  });
});
