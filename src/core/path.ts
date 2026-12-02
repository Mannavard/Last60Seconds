import type { Grid, Point } from './types';
import { TILE } from './types';

export function isWalkable(g: Grid, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= g.w || y >= g.h) return false;
  const t = g.tiles[y][x];
  return t === TILE.FLOOR || t === TILE.DOOR || t === TILE.ENTRY;
}

const DIRS: readonly Point[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

/** Walkable 4-neighbours of a tile. */
export function walkableNeighbours(g: Grid, p: Point): Point[] {
  return DIRS.map((d) => ({ x: p.x + d.x, y: p.y + d.y })).filter((q) => isWalkable(g, q.x, q.y));
}

/** Distance (in steps) from `from` to every tile; -1 = unreachable. */
export function distanceMap(g: Grid, from: Point): number[][] {
  const dist = Array.from({ length: g.h }, () => new Array<number>(g.w).fill(-1));
  dist[from.y][from.x] = 0;
  const queue: Point[] = [from];
  for (let head = 0; head < queue.length; head++) {
    const p = queue[head];
    for (const q of walkableNeighbours(g, p)) {
      if (dist[q.y][q.x] >= 0) continue;
      dist[q.y][q.x] = dist[p.y][p.x] + 1;
      queue.push(q);
    }
  }
  return dist;
}

/** Blocked tiles (walls, furniture, outside) among the 8 around a tile: how close it is to an edge. */
function crowding(g: Grid, x: number, y: number): number {
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && !isWalkable(g, x + dx, y + dy)) n++;
  return n;
}

/** Cost of one step beyond its length: brushing a wall, turning. Never makes a path longer. */
const HUG = 1;
const TURN = 2;
const STEP = 1_000_000;

/**
 * Shortest path from `from` to the nearest of `goals`: among the shortest ones, the one a person
 * would walk — through the middle of a room rather than along its walls, and turning as few times
 * as it can (no walking into a corner to turn there).
 * Returned path excludes `from` and ends on a goal. `[]` if already on a goal, `null` if unreachable.
 */
export function findPath(g: Grid, from: Point, goals: readonly Point[]): Point[] | null {
  const key = (p: Point) => p.y * g.w + p.x;
  const goalSet = new Set(goals.map(key));
  if (goalSet.has(key(from))) return [];
  // A state is a tile and the direction he came into it by (4 = where he starts).
  const S = (k: number, d: number) => k * 5 + d;
  const best = new Map<number, number>([[S(key(from), 4), 0]]);
  const prev = new Map<number, number>();
  const heap = new Heap();
  heap.push(0, S(key(from), 4));
  while (heap.size) {
    const [cost, st] = heap.pop();
    if (cost !== best.get(st)) continue;
    const k = Math.floor(st / 5);
    const dIn = st % 5;
    if (goalSet.has(k)) {
      const path: Point[] = [];
      for (let cur: number | undefined = st; cur !== undefined && Math.floor(cur / 5) !== key(from); cur = prev.get(cur)) {
        const t = Math.floor(cur / 5);
        path.unshift({ x: t % g.w, y: Math.floor(t / g.w) });
      }
      return path;
    }
    const x = k % g.w;
    const y = Math.floor(k / g.w);
    DIRS.forEach((d, di) => {
      const qx = x + d.x;
      const qy = y + d.y;
      if (!isWalkable(g, qx, qy)) return;
      const next = cost + STEP + HUG * crowding(g, qx, qy) + (dIn !== 4 && dIn !== di ? TURN : 0);
      const ns = S(qy * g.w + qx, di);
      const known = best.get(ns);
      if (known !== undefined && known <= next) return;
      best.set(ns, next);
      prev.set(ns, st);
      heap.push(next, ns);
    });
  }
  return null;
}

/** A plain binary min-heap of [cost, state]. */
class Heap {
  private a: [number, number][] = [];
  get size(): number {
    return this.a.length;
  }
  push(cost: number, v: number): void {
    const a = this.a;
    a.push([cost, v]);
    for (let i = a.length - 1; i > 0; ) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop(): [number, number] {
    const a = this.a;
    const top = a[0];
    const last = a.pop()!;
    if (a.length) {
      a[0] = last;
      for (let i = 0; ; ) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}
