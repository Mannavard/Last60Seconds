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
const DIAG = 1_414_214;

/** The 8 ways to step, clockwise from east: a turn costs by how far it swings. */
const WAYS: readonly Point[] = [
  { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: -1, y: 1 },
  { x: -1, y: 0 }, { x: -1, y: -1 }, { x: 0, y: -1 }, { x: 1, y: -1 },
];

/** One step from (x, y) by (dx, dy): onto floor, and a diagonal never squeezes past a corner. */
export function canStep(g: Grid, x: number, y: number, dx: number, dy: number): boolean {
  if (!isWalkable(g, x + dx, y + dy)) return false;
  return !dx || !dy || (isWalkable(g, x + dx, y) && isWalkable(g, x, y + dy));
}

/**
 * Shortest path from `from` to the nearest of `goals`, the way a person walks it: any direction,
 * not only along the grid — diagonally, and in straight lines across a room at whatever angle,
 * through the middle of it rather than along its walls, turning as seldom as it can.
 * Each step goes to one of the 8 tiles around (never squeezing between two corners).
 * Returned path excludes `from` and ends on a goal. `[]` if already on a goal, `null` if unreachable.
 */
export function findPath(g: Grid, from: Point, goals: readonly Point[]): Point[] | null {
  const grid = gridPath(g, from, goals);
  return grid && straighten(g, from, grid);
}

/** The shortest 8-way path over the grid, through the middle of rooms and with few turns. */
function gridPath(g: Grid, from: Point, goals: readonly Point[]): Point[] | null {
  const key = (p: Point) => p.y * g.w + p.x;
  const goalSet = new Set(goals.map(key));
  if (goalSet.has(key(from))) return [];
  // A state is a tile and the direction he came into it by (8 = where he starts).
  const S = (k: number, d: number) => k * 9 + d;
  const best = new Map<number, number>([[S(key(from), 8), 0]]);
  const prev = new Map<number, number>();
  const heap = new Heap();
  heap.push(0, S(key(from), 8));
  while (heap.size) {
    const [cost, st] = heap.pop();
    if (cost !== best.get(st)) continue;
    const k = Math.floor(st / 9);
    const dIn = st % 9;
    if (goalSet.has(k)) {
      const path: Point[] = [];
      for (let cur: number | undefined = st; cur !== undefined && Math.floor(cur / 9) !== key(from); cur = prev.get(cur)) {
        const t = Math.floor(cur / 9);
        path.unshift({ x: t % g.w, y: Math.floor(t / g.w) });
      }
      return path;
    }
    const x = k % g.w;
    const y = Math.floor(k / g.w);
    WAYS.forEach((d, di) => {
      if (!canStep(g, x, y, d.x, d.y)) return;
      const qx = x + d.x;
      const qy = y + d.y;
      const swing = dIn === 8 ? 0 : Math.min((di - dIn + 8) % 8, (dIn - di + 8) % 8);
      const next = cost + (d.x && d.y ? DIAG : STEP) + HUG * crowding(g, qx, qy) + TURN * swing;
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

/** The tiles of a straight line from a to b (excluding a), one step each — or null if it can't be walked. */
function line(g: Grid, a: Point, b: Point): Point[] | null {
  const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  const out: Point[] = [];
  let p = a;
  for (let i = 1; i <= n; i++) {
    const q = { x: Math.round(a.x + ((b.x - a.x) * i) / n), y: Math.round(a.y + ((b.y - a.y) * i) / n) };
    if (!canStep(g, p.x, p.y, q.x - p.x, q.y - p.y)) return null;
    out.push(q);
    p = q;
  }
  return out;
}

/**
 * Pulls a grid path straight: from each point, a straight line to the farthest point further on
 * that can be walked — and that keeps as far from walls and furniture as the path it replaces.
 * Never makes it longer (a straight line is the fewest steps), never moves its ends.
 */
function straighten(g: Grid, from: Point, path: Point[]): Point[] {
  const pts = [from, ...path];
  const out: Point[] = [];
  let i = 0;
  while (i < pts.length - 1) {
    let next = i + 1;
    let seg: Point[] = [pts[i + 1]];
    for (let j = pts.length - 1; j > i + 1; j--) {
      const l = line(g, pts[i], pts[j]);
      if (!l || l.length > j - i) continue;
      const tight = Math.max(...pts.slice(i + 1, j + 1).map((p) => crowding(g, p.x, p.y)));
      if (l.some((p) => crowding(g, p.x, p.y) > tight)) continue;
      next = j;
      seg = l;
      break;
    }
    out.push(...seg);
    i = next;
  }
  return out;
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
