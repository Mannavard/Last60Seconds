import { BALANCE } from '../data/balance';
import { BASE_POOL, clashes, LAYERS, TRAITS, type Killer, type TraitDef, type TraitPool } from '../data/traits';
import type { Rng } from './rng';
import { distanceMap } from './path';
import type { Grid, NightSpot, Point } from './types';

/**
 * A killer from the pool, never a contradiction (`clashes`: afraid of water with a shocker).
 * `fixed` traits (the case story) are kept as they are and the rest fit around them.
 * One pick per layer whatever is fixed, so a fixed trait doesn't shift the rest of the case.
 */
export function randomKiller(rng: Rng, pool: TraitPool = BASE_POOL, fixed: Partial<Killer> = {}): Killer {
  const k: Partial<Killer> = {};
  for (const layer of LAYERS) {
    const others = { ...k, ...fixed };
    const ids = pool[layer] as readonly string[];
    const fine = ids.filter((id) => !clashes({ ...others, [layer]: id }));
    const picked = rng.pick(fine.length ? fine : ids);
    (k as Record<string, string>)[layer] = (fixed[layer] as string | undefined) ?? picked;
  }
  return k as Killer;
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
  // A nose finds what your hands touched tonight.
  if (killer.sense === 'smell' && spot.touched) parts.push({ label: 'Нюх: ты здесь рылся', value: BALANCE.senseBonus });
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
  /**
   * Sadist only: his fit of rage. At spot `at` he loses it and smashes `spots` right after —
   * the hiding places standing close by in the same room, wanted or not (even the ones he fears).
   */
  rage: Rage | null;
  /** Highest-ranked spot he did NOT reach ("he'd have been next"). */
  nextInLine: number | null;
}

export interface Rage {
  at: number;
  spots: number[];
}

export interface PurgeOptions {
  /** Checks tonight before his habit adjusts it (BALANCE.clearByNight). */
  clearCount?: number;
  /** With a house the order is a walk through it, room by room; without — by weight. */
  house?: Grid & { entry: Point };
  /** Spots he never checks: his own hiding place when he was inside all along. */
  exclude?: readonly number[];
}

/** How many spots this killer checks when the night calls for `base`. */
export function checksFor(killer: Killer, base: number = BALANCE.clearCount, spots: number = BALANCE.spotsPerHouse): number {
  return Math.max(1, Math.min(spots - 2, base + BALANCE.habitChecks[killer.pattern]));
}

/**
 * WHICH spots he checks comes from his traits (sense, weapon, fear) and his habit;
 * IN WHAT ORDER comes from how he moves through a house:
 *  - pedant (organised): one careful round of the house, clockwise from the entry, room by room,
 *    along the walls of each room — one extra check;
 *  - brawler (blitz attack): everything at the door first, then rushes — one check fewer;
 *  - sadist (plays with the victim): once a night flies into a rage at a spot and smashes the ones
 *    standing close to it in that room as well — even the ones he would otherwise keep away from;
 *  - returner: walks his round, leaves — and comes back for one more spot;
 *  - arson: a quick round (one check fewer) — then sets the house on fire on his way out (fire.ts).
 * Others walk room by room, never zig-zagging across the house.
 */
export function planPurge(spots: readonly NightSpot[], killer: Killer, opts: PurgeOptions = {}): PurgePlan {
  const skip = new Set(opts.exclude ?? []);
  const ranking = rankSpots(spots.filter((s) => !skip.has(s.index)), killer);
  const n = checksFor(killer, opts.clearCount ?? BALANCE.clearCount, spots.length - skip.size);
  let targets: number[];
  let rage: Rage | null = null;

  if (killer.pattern === 'brawler') {
    const door = spots.filter((s) => s.nearDoor && !skip.has(s.index)).map((s) => s.index);
    const rest = ranking.map((r) => r.index).filter((i) => !door.includes(i));
    targets = [...door, ...rest].slice(0, n);
  } else if (killer.pattern === 'sadist') {
    // The rage breaks out where he wants to be most: the highest spot that has others close by.
    const free = spots.filter((s) => !skip.has(s.index));
    const near = (i: number) => rageAround(spots[i], free).slice(0, Math.min(BALANCE.rage.max - 1, n - 1));
    const at = n > 1 ? ranking.find((r) => near(r.index).length) : undefined;
    if (at) rage = { at: at.index, spots: near(at.index) };
    const fury = rage ? [rage.at, ...rage.spots] : [];
    targets = [...fury, ...ranking.map((r) => r.index).filter((i) => !fury.includes(i))].slice(0, n);
  } else {
    targets = ranking.slice(0, n).map((r) => r.index);
  }

  targets = order(spots, killer, targets, rage, opts.house);
  const rest = ranking.find((r) => !targets.includes(r.index));
  return { ranking, targets, rage, nextInLine: rest ? rest.index : null };
}

/** Tiles of empty floor between two pieces of furniture (0 = they touch). */
function gap(a: NightSpot, b: NightSpot): number {
  const gx = Math.max(0, b.x - (a.x + a.w), a.x - (b.x + b.w));
  const gy = Math.max(0, b.y - (a.y + a.h), a.y - (b.y + b.h));
  return Math.max(gx, gy);
}

/** What stands close to a spot in the same room, nearest first: what he smashes along with it. */
function rageAround(spot: NightSpot, spots: readonly NightSpot[]): number[] {
  return spots
    .filter((s) => s.index !== spot.index && s.roomId === spot.roomId && gap(spot, s) <= BALANCE.rage.reach)
    .sort((a, b) => gap(spot, a) - gap(spot, b) || a.index - b.index)
    .map((s) => s.index);
}

function order(spots: readonly NightSpot[], killer: Killer, set: number[], rage: Rage | null, house?: PurgeOptions['house']): number[] {
  if (killer.pattern === 'pedant') return round(spots, set, house);
  // The fury is one stop on his way: he walks to where it breaks out, the rest follows right away.
  const walked = set.filter((i) => !rage?.spots.includes(i));
  let out: number[];
  if (killer.pattern === 'returner') {
    // The least wanted spot of his set is the one he comes back for, at the very end.
    const back = [...walked].sort((a, b) => spotWeight(spots[a], killer) - spotWeight(spots[b], killer) || b - a)[0];
    out = [...walk(spots, walked.filter((i) => i !== back), house), back];
  } else if (killer.pattern === 'brawler') {
    const door = walked.filter((i) => spots[i].nearDoor);
    out = [...walk(spots, door, house), ...walk(spots, walked.filter((i) => !door.includes(i)), house, door)];
  } else {
    out = walk(spots, walked, house);
  }
  if (rage) out.splice(out.indexOf(rage.at) + 1, 0, ...rage.spots);
  return out;
}

/**
 * The pedant's round: rooms clockwise around the house starting from the one he comes in by,
 * and inside each room clockwise along the walls, starting from where he walked in.
 * Readable from the plan of the house, not from the numbers on it. Without a house: by weight.
 */
function round(spots: readonly NightSpot[], todo: number[], house?: PurgeOptions['house']): number[] {
  if (!house) return todo;
  const centre = (ids: number[]) => {
    const pts = ids.map((i) => spots[i]);
    return { x: pts.reduce((a, s) => a + s.x + s.w / 2, 0) / pts.length, y: pts.reduce((a, s) => a + s.y + s.h / 2, 0) / pts.length };
  };
  // Clockwise on screen (y grows downward): the angle grows.
  const turn = (from: number, to: number) => (((to - from) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const angle = (o: Point, p: Point) => Math.atan2(p.y - o.y, p.x - o.x);
  const mid = { x: house.w / 2, y: house.h / 2 };
  const rooms = [...new Set(todo.map((i) => spots[i].roomId))];
  const roomMid = new Map(rooms.map((r) => [r, centre(spots.filter((s) => s.roomId === r).map((s) => s.index))]));
  // The room he comes in by goes first: the one nearest to the entry.
  const dist = distanceMap(house, house.entry);
  const reach = (r: number) => Math.min(...todo.filter((i) => spots[i].roomId === r).flatMap((i) => spots[i].adj.map((p) => (dist[p.y][p.x] < 0 ? Infinity : dist[p.y][p.x]))));
  const first = [...rooms].sort((a, b) => reach(a) - reach(b) || a - b)[0];
  const start = angle(mid, roomMid.get(first)!);
  const ordered = [...rooms].sort((a, b) => turn(start, angle(mid, roomMid.get(a)!)) - turn(start, angle(mid, roomMid.get(b)!)) || a - b);
  const out: number[] = [];
  let pos: Point = house.entry;
  for (const r of ordered) {
    const c = roomMid.get(r)!;
    const from = angle(c, pos);
    const inRoom = todo.filter((i) => spots[i].roomId === r);
    const at = (i: number) => angle(c, { x: spots[i].x + spots[i].w / 2, y: spots[i].y + spots[i].h / 2 });
    inRoom.sort((a, b) => turn(from, at(a)) - turn(from, at(b)) || a - b);
    out.push(...inRoom);
    pos = spots[inRoom[inRoom.length - 1]].adj[0];
  }
  return out;
}

/**
 * A believable route: start at the entry (or after `after`), finish the nearest room
 * before moving on, inside a room take the nearest spot next. Without a house: by weight.
 */
function walk(spots: readonly NightSpot[], todo: number[], house?: PurgeOptions['house'], after: number[] = []): number[] {
  if (!house) return todo;
  const left = new Set(todo);
  const out: number[] = [];
  const last = after.length ? spots[after[after.length - 1]] : null;
  let pos: Point = last ? last.adj[0] : house.entry;
  let room: number | null = last ? last.roomId : null;
  while (left.size) {
    const dist = distanceMap(house, pos);
    const d = (i: number) => Math.min(...spots[i].adj.map((p) => (dist[p.y][p.x] < 0 ? Infinity : dist[p.y][p.x])));
    const pool = [...left];
    const sameRoom = pool.filter((i) => spots[i].roomId === room);
    const next = (sameRoom.length ? sameRoom : pool).sort((a, b) => d(a) - d(b) || a - b)[0];
    out.push(next);
    left.delete(next);
    room = spots[next].roomId;
    pos = spots[next].adj.reduce((best, p) => (dist[p.y][p.x] >= 0 && dist[p.y][p.x] < dist[best.y][best.x] ? p : best), spots[next].adj[0]);
  }
  return out;
}

/**
 * A spot he won't check tonight because his fear keeps him away (the lame leg → somewhere high),
 * least wanted first; null if there's none. The lesson lights it up — it's the one the tip can explain.
 */
export function fearedSafeSpot(night: { spots: readonly NightSpot[]; clearCount: number; house: Grid & { entry: Point } }, killer: Killer): number | null {
  const plan = planPurge(night.spots, killer, { clearCount: night.clearCount, house: night.house });
  const fear = TRAITS.phobia[killer.phobia].effect?.tags ?? [];
  const hit = [...plan.ranking].reverse().find((x) => !plan.targets.includes(x.index) && fear.some((t) => night.spots[x.index].tags.has(t)));
  return hit ? hit.index : null;
}
