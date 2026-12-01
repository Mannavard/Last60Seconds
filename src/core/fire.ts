import { BALANCE } from '../data/balance';
import { distanceMap, walkableNeighbours } from './path';
import { TILE, type House, type NightSpot, type Point } from './types';

/**
 * The arsonist's fire. Time is counted in ticks: one tick = one tile he walks, so the fire
 * the animation shows keeps pace with him. Stone walls don't burn: fire only creeps over the
 * floor and furniture of a room and, slowly, through its doorways.
 */

/** Spots that burn when he splashes them: cloth and wood. */
export const flammable = (s: NightSpot) => s.tags.has('cloth') || s.tags.has('wood');

/** Window and balcony: you're already outside, on the cornice — the fire can't get you there. */
export const outsideSpot = (s: NightSpot) => s.tags.has('open') && s.tags.has('high');

export interface Ignition {
  spot: number;
  /** Tick it caught (the first fire is tick 0). */
  tick: number;
}

export type FireFate =
  /** Not hidden, or he found you first: the fire doesn't matter. */
  | 'none'
  /** On the cornice or the balcony: smoke, but you're outside. */
  | 'outside'
  /** Ran out through the door or a window before the fire cut you off. */
  | 'escaped'
  /** Cut off, but found a corner the fire never reached before the firemen came. */
  | 'saved'
  /** The fire got to you first. */
  | 'burned';

export interface FireResult {
  ignitions: Ignition[];
  /** Tick each tile catches; -1 = never (put out first). */
  times: number[][];
  /** Tick he walks out of the front door. */
  leaveTick: number;
  /** Tick the firemen put it out. */
  outTick: number;
  fate: FireFate;
  /** Your run from the hiding spot: tiles in order, the first one at tick `from`. */
  escape: { path: Point[]; from: number; via: 'door' | 'window' | 'corner' } | null;
  /** The tick the fire reached you (burned only). */
  burnedAt: number | null;
  /** Spots the fire reached. */
  burnedSpots: number[];
}

/** The room the front door opens into: he never sets fire to his own way out. */
export function entryRoom(house: House): number {
  const at = house.roomOf[house.entry.y]?.[house.entry.x] ?? -1;
  if (at >= 0) return at;
  for (const q of walkableNeighbours(house, house.entry)) {
    const r = house.roomOf[q.y]?.[q.x] ?? -1;
    if (r >= 0) return r;
  }
  return -1;
}

const spotDist = (dist: number[][], s: NightSpot) =>
  Math.min(...s.adj.map((p) => (dist[p.y][p.x] < 0 ? Infinity : dist[p.y][p.x])));

/**
 * Where he sets fire on his way out, in order. He finished his round deep in the house:
 * the first fire goes there (the furthest flammable spot near him), the second into another
 * room he passes on his way to the door — which is what cuts the far rooms off.
 * Never the room with the front door: that's his own way out.
 */
export function chooseFires(house: House, spots: readonly NightSpot[], from: Point, max: number = BALANCE.fire.maxFires): number[] {
  const hall = entryRoom(house);
  const cand = spots.filter((s) => flammable(s) && s.roomId !== hall);
  if (!cand.length || max <= 0) return [];
  const here = distanceMap(house, from);
  const near = cand.filter((s) => spotDist(here, s) <= 8);
  const first = (near.length ? near : cand).sort((a, b) => (near.length ? b.doorDistance - a.doorDistance : spotDist(here, a) - spotDist(here, b)) || a.index - b.index)[0];
  const out = [first.index];
  if (max < 2) return out;
  // The second fire: another room, on his way to the door (a short detour at most).
  const pos = first.adj[0];
  const fromFirst = distanceMap(house, pos);
  const fromEntry = distanceMap(house, house.entry);
  const direct = fromFirst[house.entry.y][house.entry.x];
  const second = cand
    .filter((s) => s.roomId !== first.roomId)
    .map((s) => ({ s, extra: spotDist(fromFirst, s) + spotDist(fromEntry, s) - direct }))
    .filter((x) => x.extra <= 6)
    .sort((a, b) => a.extra - b.extra || b.s.doorDistance - a.s.doorDistance || a.s.index - b.s.index)[0];
  if (second) out.push(second.s.index);
  return out;
}

const burns = (t: number) => t !== TILE.WALL && t !== TILE.VOID;

/** When each tile catches: fire spreads from the splashed furniture, slowly through doorways. */
export function spreadFire(house: House, spots: readonly NightSpot[], ignitions: readonly Ignition[], until: number): number[][] {
  const { step, door } = BALANCE.fire;
  const time = Array.from({ length: house.h }, () => new Array<number>(house.w).fill(Infinity));
  // A small bucket queue: costs are small integers.
  const buckets: Point[][] = [];
  const push = (p: Point, t: number) => {
    if (t >= time[p.y][p.x] || t > until) return;
    time[p.y][p.x] = t;
    (buckets[t] ??= []).push(p);
  };
  for (const ig of ignitions) {
    const s = spots[ig.spot];
    for (let y = s.y; y < s.y + s.h; y++) for (let x = s.x; x < s.x + s.w; x++) push({ x, y }, ig.tick);
  }
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  for (let t = 0; t < buckets.length; t++) {
    for (const p of buckets[t] ?? []) {
      if (time[p.y][p.x] !== t) continue;
      for (const [dx, dy] of DIRS) {
        const x = p.x + dx;
        const y = p.y + dy;
        if (x < 0 || y < 0 || x >= house.w || y >= house.h) continue;
        const tile = house.tiles[y][x];
        if (!burns(tile)) continue;
        push({ x, y }, t + (tile === TILE.DOOR || tile === TILE.ENTRY ? door : step));
      }
    }
  }
  return time.map((row) => row.map((t) => (t === Infinity ? -1 : t)));
}

/** First tick any tile of a spot catches, or -1. */
export function spotBurnTime(times: number[][], s: NightSpot): number {
  let best = -1;
  for (let y = s.y; y < s.y + s.h; y++) {
    for (let x = s.x; x < s.x + s.w; x++) {
      const t = times[y][x];
      if (t >= 0 && (best < 0 || t < best)) best = t;
    }
  }
  return best;
}

/**
 * After he's gone you wait a moment, then run — one tile a tick — for the front door or a window.
 * A tile is passable only if you're through it before it catches. Cut off: you hide in the corner
 * the fire reaches last; if it doesn't reach it before the firemen, you live.
 */
export function resolveFire(
  house: House, spots: readonly NightSpot[], ignitions: readonly Ignition[], leaveTick: number, playerSpot: number | null, struck: boolean,
): FireResult {
  const { wait, climb, firemen } = BALANCE.fire;
  const outTick = leaveTick + firemen;
  const times = spreadFire(house, spots, ignitions, outTick);
  const burnedSpots = spots.filter((s) => spotBurnTime(times, s) >= 0).map((s) => s.index);
  const base = { ignitions: [...ignitions], times, leaveTick, outTick, burnedSpots };
  if (playerSpot === null || struck) return { ...base, fate: 'none', escape: null, burnedAt: null };
  const me = spots[playerSpot];
  if (outsideSpot(me)) return { ...base, fate: 'outside', escape: null, burnedAt: null };
  const start = leaveTick + wait;
  const caught = spotBurnTime(times, me);
  if (caught >= 0 && caught <= start) return { ...base, fate: 'burned', escape: null, burnedAt: caught };

  // Run: BFS in time from the tiles next to your spot.
  const safe = (p: Point, t: number) => times[p.y][p.x] < 0 || t < times[p.y][p.x];
  const key = (p: Point) => p.y * house.w + p.x;
  const arrive = new Map<number, number>();
  const prev = new Map<number, Point | null>();
  const queue: Point[] = [];
  for (const p of me.adj) {
    if (!safe(p, start + 1) || arrive.has(key(p))) continue;
    arrive.set(key(p), start + 1);
    prev.set(key(p), null);
    queue.push(p);
  }
  const windows = new Map<number, number>();
  for (const s of spots) if (outsideSpot(s)) for (const p of s.adj) windows.set(key(p), s.index);
  const pathTo = (end: Point) => {
    const path: Point[] = [];
    for (let c: Point | null = end; c; c = prev.get(key(c)) ?? null) path.unshift(c);
    return path;
  };
  for (let head = 0; head < queue.length; head++) {
    const p = queue[head];
    const t = arrive.get(key(p))!;
    if (p.x === house.entry.x && p.y === house.entry.y) {
      return { ...base, fate: 'escaped', escape: { path: pathTo(p), from: start + 1, via: 'door' }, burnedAt: null };
    }
    if (windows.has(key(p)) && safe(p, t + climb)) {
      return { ...base, fate: 'escaped', escape: { path: pathTo(p), from: start + 1, via: 'window' }, burnedAt: null };
    }
    for (const q of walkableNeighbours(house, p)) {
      if (arrive.has(key(q)) || !safe(q, t + 1)) continue;
      arrive.set(key(q), t + 1);
      prev.set(key(q), p);
      queue.push(q);
    }
  }
  // Cut off. The corner that never burns — or, failing that, stay put and hope.
  const corner = queue.find((p) => times[p.y][p.x] < 0);
  if (corner) return { ...base, fate: 'saved', escape: { path: pathTo(corner), from: start + 1, via: 'corner' }, burnedAt: null };
  if (caught < 0) return { ...base, fate: 'saved', escape: null, burnedAt: null };
  return { ...base, fate: 'burned', escape: null, burnedAt: caught };
}
