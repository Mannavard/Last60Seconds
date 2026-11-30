import { BALANCE } from '../data/balance';
import { BIG_ROOM_ORDER, type RoomType } from '../data/rooms';
import { DECOR, ROOM_DECOR } from '../data/decor';
import { SPOT_TEMPLATES, type SpotTemplate } from '../data/spots';
import { distanceMap, isWalkable, walkableNeighbours } from './path';
import type { Rng } from './rng';
import { TILE, type House, type Orientation, type PlacedDecor, type PlacedSpot, type Point, type Room, type Tile } from './types';

export const HOUSE_SIZE: Record<Orientation, { w: number; h: number }> = {
  landscape: { w: 30, h: 18 },
  portrait: { w: 18, h: 28 },
};

const MIN_ROOM = 5; // tiles, both sides
const MAX_SPOTS_PER_ROOM = 3;

/**
 * Procedural house: BSP rooms, doors on every split, one entry on the outer wall
 * (left in landscape, bottom in portrait), room types by size, furniture by room type.
 * Every walkable tile is reachable from the entry and every spot has a tile to stand on.
 */
export function generateHouse(rng: Rng, orientation: Orientation = 'landscape'): House {
  for (let attempt = 0; attempt < 100; attempt++) {
    const house = tryHouse(rng, orientation);
    if (house) return house;
  }
  throw new Error('generateHouse: failed after 100 attempts');
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Split {
  vertical: boolean;
  at: number;
  from: number;
  to: number;
}

function tryHouse(rng: Rng, orientation: Orientation): House | null {
  const { w: W, h: H } = HOUSE_SIZE[orientation];
  const tiles: Tile[][] = Array.from({ length: H }, () => new Array<Tile>(W).fill(TILE.WALL));
  const roomOf = Array.from({ length: H }, () => new Array<number>(W).fill(-1));
  const rects: Rect[] = [];
  const splits: Split[] = [];

  const split = (r: Rect, depth: number) => {
    const canV = r.w >= MIN_ROOM * 2 + 1;
    const canH = r.h >= MIN_ROOM * 2 - 1; // rooms can be 4 tall
    if ((!canV && !canH) || depth >= 3 || (depth >= 2 && rng.chance(0.3))) {
      rects.push(r);
      return;
    }
    const vertical = canV && (!canH || (r.w / r.h > 1.3 ? true : r.h / r.w > 1.1 ? false : rng.chance(0.5)));
    if (vertical) {
      const sx = rng.int(r.x + MIN_ROOM, r.x + r.w - MIN_ROOM - 1);
      splits.push({ vertical, at: sx, from: r.y, to: r.y + r.h - 1 });
      split({ x: r.x, y: r.y, w: sx - r.x, h: r.h }, depth + 1);
      split({ x: sx + 1, y: r.y, w: r.x + r.w - sx - 1, h: r.h }, depth + 1);
    } else {
      const sy = rng.int(r.y + 4, r.y + r.h - 5);
      splits.push({ vertical, at: sy, from: r.x, to: r.x + r.w - 1 });
      split({ x: r.x, y: r.y, w: r.w, h: sy - r.y }, depth + 1);
      split({ x: r.x, y: sy + 1, w: r.w, h: r.y + r.h - sy - 1 }, depth + 1);
    }
  };
  split({ x: 1, y: 1, w: W - 2, h: H - 2 }, 0);
  if (rects.length < 5) return null;

  rects.forEach((r, i) => {
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      tiles[y][x] = TILE.FLOOR;
      roomOf[y][x] = i;
    }
  });

  // One door per split wall (sometimes two, for loops), only where both sides are floor.
  for (const s of splits) {
    const cand: Point[] = [];
    for (let k = s.from; k <= s.to; k++) {
      if (s.vertical ? tiles[k][s.at - 1] === TILE.FLOOR && tiles[k][s.at + 1] === TILE.FLOOR
                     : tiles[s.at - 1][k] === TILE.FLOOR && tiles[s.at + 1][k] === TILE.FLOOR) {
        cand.push(s.vertical ? { x: s.at, y: k } : { x: k, y: s.at });
      }
    }
    if (!cand.length) return null;
    const order = rng.shuffle(cand);
    tiles[order[0].y][order[0].x] = TILE.DOOR;
    if (order.length > 6 && rng.chance(0.3)) {
      const far = order.find((p) => Math.abs(p.x - order[0].x) + Math.abs(p.y - order[0].y) > 4);
      if (far) tiles[far.y][far.x] = TILE.DOOR;
    }
  }

  // Entry on the outer wall.
  const touching = rects
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => (orientation === 'landscape' ? r.x === 1 : r.y + r.h === H - 1) && (orientation === 'landscape' ? r.h : r.w) >= 3);
  if (!touching.length) return null;
  const { r: er, i: entryRoom } = rng.pick(touching);
  const entry: Point =
    orientation === 'landscape'
      ? { x: 0, y: rng.int(er.y + 1, er.y + er.h - 2) }
      : { x: rng.int(er.x + 1, er.x + er.w - 2), y: H - 1 };
  tiles[entry.y][entry.x] = TILE.ENTRY;

  const grid = { w: W, h: H, tiles };
  if (!allReachable(grid, entry)) return null;

  const rooms = assignRoomTypes(rects, entryRoom);
  const placed = placeSpots(rng, grid, rooms, entry);
  if (!placed) return null;

  const decor = placeDecor(rng.fork('decor'), grid, rooms, entry, placed);
  const spots = finaliseSpots(grid, placed, entry, W, H);
  return { ...grid, orientation, roomOf, rooms, entry, spots, decor };
}

function allReachable(g: { w: number; h: number; tiles: Tile[][] }, entry: Point): boolean {
  const dist = distanceMap(g, entry);
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    if (isWalkable(g, x, y) && dist[y][x] < 0) return false;
  }
  return true;
}

function assignRoomTypes(rects: Rect[], entryRoom: number): Room[] {
  const types = new Array<RoomType>(rects.length);
  types[entryRoom] = 'hall';
  const bySize = rects.map((r, i) => ({ i, area: r.w * r.h })).filter((o) => o.i !== entryRoom).sort((a, b) => a.area - b.area || a.i - b.i);
  types[bySize[0].i] = 'bathroom';
  if (bySize[1]) types[bySize[1].i] = 'storage';
  bySize.slice(2).reverse().forEach((o, k) => (types[o.i] = BIG_ROOM_ORDER[k] ?? 'study'));
  return rects.map((r, i) => ({ id: i, ...r, type: types[i] }));
}

interface RawSpot {
  template: SpotTemplate;
  x: number;
  y: number;
  roomId: number;
}

function placeSpots(rng: Rng, g: { w: number; h: number; tiles: Tile[][] }, rooms: Room[], entry: Point): RawSpot[] | null {
  const { tiles } = g;
  const target = BALANCE.spotsPerHouse;
  const spots: RawSpot[] = [];
  const perRoom = rooms.map(() => 0);
  const used = new Set<string>();

  const nearAny = (x: number, y: number, kinds: Tile[]) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const t = tiles[y + dy]?.[x + dx];
      if (t !== undefined && kinds.includes(t)) return true;
    }
    return false;
  };

  const tryPlace = (tpl: SpotTemplate, room: Room): boolean => {
    const cand: Point[] = [];
    for (let y = room.y; y < room.y + room.h; y++) for (let x = room.x; x < room.x + room.w; x++) {
      if (tiles[y][x] !== TILE.FLOOR) continue;
      const againstWall = tiles[y + 1][x] === TILE.WALL || tiles[y - 1][x] === TILE.WALL || tiles[y][x + 1] === TILE.WALL || tiles[y][x - 1] === TILE.WALL;
      if (!againstWall || nearAny(x, y, [TILE.DOOR, TILE.ENTRY, TILE.FURNITURE])) continue;
      cand.push({ x, y });
    }
    for (const p of rng.shuffle(cand).slice(0, 8)) {
      tiles[p.y][p.x] = TILE.FURNITURE;
      if (allReachable(g, entry)) {
        spots.push({ template: tpl, x: p.x, y: p.y, roomId: room.id });
        perRoom[room.id]++;
        used.add(tpl.id);
        return true;
      }
      tiles[p.y][p.x] = TILE.FLOOR;
    }
    return false;
  };

  // Pass 1: furniture in rooms where it belongs. Pass 2: fill up anywhere.
  for (const strict of [true, false]) {
    for (const tpl of rng.shuffle(SPOT_TEMPLATES)) {
      if (spots.length >= target) break;
      if (used.has(tpl.id)) continue;
      const roomsOk = rng.shuffle(rooms).filter((r) => perRoom[r.id] < MAX_SPOTS_PER_ROOM && (!strict || tpl.rooms.includes(r.type)));
      for (const r of roomsOk) if (tryPlace(tpl, r)) break;
    }
  }
  return spots.length >= target ? spots : null;
}

/**
 * Lived-in furniture: by room type, never in a doorway, never cutting the house in two,
 * never walling a hiding spot in. Rugs go under everything and don't block.
 */
function placeDecor(rng: Rng, g: { w: number; h: number; tiles: Tile[][] }, rooms: Room[], entry: Point, spots: RawSpot[]): PlacedDecor[] {
  const { tiles } = g;
  const out: PlacedDecor[] = [];
  const rugAt = new Set<string>();
  const near = (x: number, y: number, kinds: Tile[]) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const t = tiles[y + dy]?.[x + dx];
      if (t !== undefined && kinds.includes(t)) return true;
    }
    return false;
  };
  const spotsOk = () => spots.every((s) => walkableNeighbours(g, s).length > 0);

  for (const room of rooms) {
    for (const id of ROOM_DECOR[room.type]) {
      const d = DECOR[id];
      const cand: Point[] = [];
      for (let y = room.y; y < room.y + room.h; y++) for (let x = room.x; x < room.x + room.w; x++) {
        if (tiles[y][x] !== TILE.FLOOR) continue;
        if (!d.blocks) {
          // Rugs: inside the room, off the walls.
          if (x > room.x && x < room.x + room.w - 1 && y > room.y && y < room.y + room.h - 1 && !rugAt.has(`${x},${y}`)) cand.push({ x, y });
          continue;
        }
        const againstWall = tiles[y + 1][x] === TILE.WALL || tiles[y - 1][x] === TILE.WALL || tiles[y][x + 1] === TILE.WALL || tiles[y][x - 1] === TILE.WALL;
        if (d.wall && !againstWall) continue;
        if (near(x, y, [TILE.DOOR, TILE.ENTRY]) || rugAt.has(`${x},${y}`)) continue;
        cand.push({ x, y });
      }
      for (const p of rng.shuffle(cand).slice(0, 10)) {
        if (!d.blocks) {
          rugAt.add(`${p.x},${p.y}`);
          out.push({ id, sprite: d.sprite, x: p.x, y: p.y, roomId: room.id, blocks: false });
          break;
        }
        tiles[p.y][p.x] = TILE.DECOR;
        if (allReachable(g, entry) && spotsOk()) {
          out.push({ id, sprite: d.sprite, x: p.x, y: p.y, roomId: room.id, blocks: true });
          break;
        }
        tiles[p.y][p.x] = TILE.FLOOR;
      }
    }
  }
  return out;
}

function finaliseSpots(g: { w: number; h: number; tiles: Tile[][] }, raw: RawSpot[], entry: Point, W: number, H: number): PlacedSpot[] {
  // Number clockwise around the house centre, starting from the entry.
  const cx = W / 2;
  const cy = H / 2;
  const a0 = Math.atan2(entry.y - cy, entry.x - cx);
  const TAU = Math.PI * 2;
  const sorted = raw
    .map((s) => ({ s, a: (((Math.atan2(s.y - cy, s.x - cx) - a0) % TAU) + TAU) % TAU }))
    .sort((p, q) => p.a - q.a)
    .map((p) => p.s);

  const dist = distanceMap(g, entry);
  const spots: PlacedSpot[] = sorted.map((s, index) => {
    const adj = walkableNeighbours(g, s);
    return {
      index,
      template: s.template,
      x: s.x,
      y: s.y,
      roomId: s.roomId,
      adj,
      doorDistance: Math.min(...adj.map((p) => dist[p.y][p.x])),
      nearDoor: false,
      neighbour: -1,
    };
  });

  [...spots]
    .sort((a, b) => a.doorDistance - b.doorDistance || a.index - b.index)
    .slice(0, BALANCE.nearDoorCount)
    .forEach((s) => (s.nearDoor = true));

  for (const s of spots) {
    let best = -1;
    let bestD = Infinity;
    for (const o of spots) {
      if (o === s) continue;
      const d = Math.hypot(o.x - s.x, o.y - s.y);
      if (d < bestD) {
        bestD = d;
        best = o.index;
      }
    }
    s.neighbour = best;
  }
  return spots;
}
