import { BALANCE } from '../data/balance';
import { LAYERS, TRAITS, traitIds, type Killer, type TraitDef } from '../data/traits';
import type { Rng } from './rng';
import type { NightSpot } from './types';

export function randomKiller(rng: Rng): Killer {
  return {
    sense: rng.pick(traitIds('sense')),
    phobia: rng.pick(traitIds('phobia')),
    pattern: rng.pick(traitIds('pattern')),
    tool: rng.pick(traitIds('tool')),
  };
}

export function killerKey(k: Killer): string {
  return LAYERS.map((l) => k[l]).join('|');
}

export interface WeightPart {
  label: string;
  value: number;
}

/** Why a spot has its weight — shown to the ghost after death. */
export function weightBreakdown(spot: NightSpot, killer: Killer): WeightPart[] {
  const parts: WeightPart[] = [{ label: 'случайность', value: spot.noise }];
  for (const layer of ['sense', 'phobia', 'tool'] as const) {
    const def: TraitDef = (TRAITS[layer] as Record<string, TraitDef>)[killer[layer]];
    const eff = def.effect;
    if (!eff || !eff.tags.some((t) => spot.tags.has(t))) continue;
    const value = eff.kind === 'sense' ? BALANCE.senseBonus : eff.kind === 'phobia' ? BALANCE.phobiaPenalty : BALANCE.toolBonus;
    parts.push({ label: def.name, value });
  }
  if (killer.pattern === 'brawler' && spot.nearDoor) {
    parts.push({ label: TRAITS.pattern.brawler.name, value: BALANCE.nearDoorBonus });
  }
  return parts;
}

export function spotWeight(spot: NightSpot, killer: Killer): number {
  return weightBreakdown(spot, killer).reduce((sum, p) => sum + p.value, 0);
}

export interface RankedSpot {
  index: number;
  weight: number;
}

/** Most dangerous first; ties broken by lower number. */
export function rankSpots(spots: readonly NightSpot[], killer: Killer): RankedSpot[] {
  return spots
    .map((s) => ({ index: s.index, weight: spotWeight(s, killer) }))
    .sort((a, b) => b.weight - a.weight || a.index - b.index);
}

export interface PurgePlan {
  ranking: RankedSpot[];
  /** Spot indices in the order the killer strikes them. */
  targets: number[];
  /** Sadist only: the spot hit through the wall. */
  throughWall: number | null;
  /** Highest-ranked spot he did NOT reach ("he'd have been next"). */
  nextInLine: number | null;
}

export function planPurge(spots: readonly NightSpot[], killer: Killer, clearCount: number = BALANCE.clearCount): PurgePlan {
  const ranking = rankSpots(spots, killer);
  let targets: number[];
  let throughWall: number | null = null;

  if (killer.pattern === 'sadist') {
    targets = ranking.slice(0, clearCount - 1).map((r) => r.index);
    let wall = spots[targets[0]].neighbour;
    if (targets.includes(wall)) wall = ranking.find((r) => !targets.includes(r.index))!.index;
    targets.splice(1, 0, wall);
    throughWall = wall;
  } else {
    targets = ranking.slice(0, clearCount).map((r) => r.index);
  }

  if (killer.pattern === 'pedant') targets.sort((a, b) => a - b);
  if (killer.pattern === 'brawler') {
    const near = targets.filter((i) => spots[i].nearDoor);
    targets = [...near, ...targets.filter((i) => !spots[i].nearDoor)];
  }

  const rest = ranking.find((r) => !targets.includes(r.index));
  return { ranking, targets, throughWall, nextInLine: rest ? rest.index : null };
}
