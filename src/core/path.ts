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

/**
 * Shortest path from `from` to the nearest of `goals`.
 * Returned path excludes `from` and ends on a goal. `[]` if already on a goal, `null` if unreachable.
 */
export function findPath(g: Grid, from: Point, goals: readonly Point[]): Point[] | null {
  const key = (p: Point) => p.y * g.w + p.x;
  const goalSet = new Set(goals.map(key));
  if (goalSet.has(key(from))) return [];
  const prev = new Map<number, Point>();
  const seen = new Set([key(from)]);
  const queue: Point[] = [from];
  for (let head = 0; head < queue.length; head++) {
    const p = queue[head];
    for (const q of walkableNeighbours(g, p)) {
      const k = key(q);
      if (seen.has(k)) continue;
      seen.add(k);
      prev.set(k, p);
      if (goalSet.has(k)) {
        const path: Point[] = [q];
        let cur = p;
        while (key(cur) !== key(from)) {
          path.unshift(cur);
          cur = prev.get(key(cur))!;
        }
        return path;
      }
      queue.push(q);
    }
  }
  return null;
}
