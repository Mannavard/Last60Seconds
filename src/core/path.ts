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

/**
 * What path finding needs to know about a house's floor, worked out once per house:
 * which tiles are walkable, and how crowded each is (blocked tiles among the 8 around it).
 */
interface Terrain {
  walk: Uint8Array;
  crowd: Uint8Array;
}
const terrains = new WeakMap<object, Terrain>();
function terrain(g: Grid): Terrain {
  let t = terrains.get(g.tiles);
  if (!t) {
    const walk = new Uint8Array(g.w * g.h);
    const crowd = new Uint8Array(g.w * g.h);
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
      walk[y * g.w + x] = isWalkable(g, x, y) ? 1 : 0;
      crowd[y * g.w + x] = crowding(g, x, y);
    }
    t = { walk, crowd };
    terrains.set(g.tiles, t);
  }
  return t;
}

/** One step from (x, y) by (dx, dy): onto floor, and a diagonal never squeezes past a corner. */
export function canStep(g: Grid, x: number, y: number, dx: number, dy: number): boolean {
  if (!isWalkable(g, x + dx, y + dy)) return false;
  return !dx || !dy || (isWalkable(g, x + dx, y) && isWalkable(g, x, y + dy));
}

/** canStep over the cached floor (the caller keeps x, y inside the house). */
function stepOk(g: Grid, t: Terrain, x: number, y: number, dx: number, dy: number): boolean {
  const qx = x + dx;
  const qy = y + dy;
  if (qx < 0 || qy < 0 || qx >= g.w || qy >= g.h || !t.walk[qy * g.w + qx]) return false;
  return !dx || !dy || (t.walk[y * g.w + qx] === 1 && t.walk[qy * g.w + x] === 1);
}

/**
 * Shortest path from `from` to the nearest of `goals`, the way a person walks it: any direction,
 * not only along the grid — diagonally, and in straight lines across a room at whatever angle,
 * through the middle of it rather than along its walls, turning as seldom as it can.
 * Each step goes to one of the 8 tiles around (never squeezing between two corners).
 * Returned path excludes `from` and ends on a goal. `[]` if already on a goal, `null` if unreachable.
 */
export function findPath(g: Grid, from: Point, goals: readonly Point[]): Point[] | null {
  const t = terrain(g);
  const grid = gridPath(g, t, from, goals);
  return grid && straighten(g, t, from, grid);
}

/** The shortest 8-way path over the grid, through the middle of rooms and with few turns. */
function gridPath(g: Grid, t: Terrain, from: Point, goals: readonly Point[]): Point[] | null {
  const W = g.w;
  const start = from.y * W + from.x;
  const goal = new Uint8Array(W * g.h);
  for (const p of goals) goal[p.y * W + p.x] = 1;
  if (goal[start]) return [];
  // A state is a tile and the direction he came into it by (8 = where he starts).
  const best = new Float64Array(W * g.h * 9).fill(Infinity);
  const prev = new Int32Array(W * g.h * 9).fill(-1);
  const heap = new Heap();
  best[start * 9 + 8] = 0;
  heap.push(0, start * 9 + 8);
  while (heap.size) {
    const cost = heap.topCost();
    const st = heap.pop();
    if (cost !== best[st]) continue;
    const k = (st / 9) | 0;
    const dIn = st % 9;
    if (goal[k]) {
      const path: Point[] = [];
      for (let cur = st; (cur / 9 | 0) !== start; cur = prev[cur]) {
        const tile = (cur / 9) | 0;
        path.push({ x: tile % W, y: (tile / W) | 0 });
      }
      return path.reverse();
    }
    const x = k % W;
    const y = (k / W) | 0;
    for (let di = 0; di < 8; di++) {
      const d = WAYS[di];
      if (!stepOk(g, t, x, y, d.x, d.y)) continue;
      const q = (y + d.y) * W + x + d.x;
      const swing = dIn === 8 ? 0 : Math.min((di - dIn + 8) % 8, (dIn - di + 8) % 8);
      const next = cost + (d.x && d.y ? DIAG : STEP) + HUG * t.crowd[q] + TURN * swing;
      const ns = q * 9 + di;
      if (best[ns] <= next) continue;
      best[ns] = next;
      prev[ns] = st;
      heap.push(next, ns);
    }
  }
  return null;
}

/** The tiles of a straight line from a to b (excluding a), one step each — or null if it can't be walked. */
function line(g: Grid, t: Terrain, a: Point, b: Point): Point[] | null {
  const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  const out: Point[] = [];
  let p = a;
  for (let i = 1; i <= n; i++) {
    const q = { x: Math.round(a.x + ((b.x - a.x) * i) / n), y: Math.round(a.y + ((b.y - a.y) * i) / n) };
    if (!stepOk(g, t, p.x, p.y, q.x - p.x, q.y - p.y)) return null;
    out.push(q);
    p = q;
  }
  return out;
}

/**
 * Pulls a grid path straight: from each point, a straight line as far along the path as it can be
 * walked — and keeps as far from walls and furniture as the path it replaces.
 * Never makes it longer (a straight line is the fewest steps), never moves its ends.
 */
function straighten(g: Grid, t: Terrain, from: Point, path: Point[]): Point[] {
  const pts = [from, ...path];
  const crowd = (p: Point) => t.crowd[p.y * g.w + p.x];
  const out: Point[] = [];
  let i = 0;
  while (i < pts.length - 1) {
    let next = i + 1;
    let seg: Point[] = [pts[i + 1]];
    let tight = crowd(pts[i + 1]);
    for (let j = i + 2; j < pts.length; j++) {
      tight = Math.max(tight, crowd(pts[j]));
      const l = line(g, t, pts[i], pts[j]);
      // Past a corner the line is blocked: walk to the corner first.
      if (!l) break;
      if (l.length > j - i || l.some((p) => crowd(p) > tight)) continue;
      next = j;
      seg = l;
    }
    out.push(...seg);
    i = next;
  }
  return out;
}

/** A plain binary min-heap of states by cost (two parallel arrays, no allocation per push). */
class Heap {
  private c: number[] = [];
  private v: number[] = [];
  get size(): number {
    return this.c.length;
  }
  topCost(): number {
    return this.c[0];
  }
  push(cost: number, v: number): void {
    const c = this.c;
    const vs = this.v;
    let i = c.length;
    c.push(cost);
    vs.push(v);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (c[p] <= cost) break;
      c[i] = c[p];
      vs[i] = vs[p];
      i = p;
    }
    c[i] = cost;
    vs[i] = v;
  }
  pop(): number {
    const c = this.c;
    const vs = this.v;
    const top = vs[0];
    const lc = c.pop()!;
    const lv = vs.pop()!;
    const n = c.length;
    if (n) {
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        if (l >= n) break;
        const r = l + 1;
        const m = r < n && c[r] < c[l] ? r : l;
        if (c[m] >= lc) break;
        c[i] = c[m];
        vs[i] = vs[m];
        i = m;
      }
      c[i] = lc;
      vs[i] = lv;
    }
    return top;
  }
}
