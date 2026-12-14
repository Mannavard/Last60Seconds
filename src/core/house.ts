import { BALANCE } from '../data/balance';
import { BIG_ROOM_ORDER, type RoomType } from '../data/rooms';
import { FILLERS, FILL_TARGET, FURNITURE, RECIPES, type FurnitureDef } from '../data/furniture';
import { SPOT_TEMPLATES, type SpotTemplate } from '../data/spots';
import { TAG_IDS } from '../data/tags';
import { distanceMap, isWalkable, walkableNeighbours } from './path';
import type { Rng } from './rng';
import { TILE, type House, type Orientation, type PlacedDecor, type PlacedSpot, type Point, type Room, type Side, type Tile } from './types';

export const HOUSE_SIZE: Record<Orientation, { w: number; h: number }> = {
  landscape: { w: 30, h: 18 },
  portrait: { w: 18, h: 28 },
};

const MIN_ROOM = 5; // tiles, both sides
/** A hall is a hall: no bigger than this, or it gets cut down. */
const HALL_MAX_AREA = 36;
const HALL_MAX_SIDE = 8;
const HALL_MIN = 4;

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

  // The hall is the smallest room by the front door, and a hall is small: if it came out
  // as big as a living room, cut it down — the rest becomes another room behind it.
  const landscape = orientation === 'landscape';
  const byDoor = rects
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => (landscape ? r.x === 1 : r.y + r.h === H - 1) && (landscape ? r.h : r.w) >= 3)
    .sort((a, b) => a.r.w * a.r.h - b.r.w * b.r.h);
  if (!byDoor.length) return null;
  const entryRoom = byDoor[0].i;
  for (let k = 0; k < 3; k++) {
    const r = rects[entryRoom];
    if (r.w * r.h <= HALL_MAX_AREA && Math.max(r.w, r.h) <= HALL_MAX_SIDE) break;
    const along = landscape ? r.h : r.w; // along the outer wall with the door
    const across = landscape ? r.w : r.h;
    // Cut across the door wall (a strip of the room by the door) or off the outer wall (a shallow hall).
    // What's left must still be a room: 5 wide, though a room may be 4 tall.
    const restAlong = landscape ? HALL_MIN : MIN_ROOM;
    const restAcross = landscape ? MIN_ROOM : HALL_MIN;
    const canAlong = along >= HALL_MIN + 1 + restAlong;
    const canAcross = across >= HALL_MIN + 1 + restAcross;
    if (!canAlong && !canAcross) break;
    const cutAlong = canAlong && (along >= across || !canAcross);
    const total = cutAlong ? along : across;
    const len = rng.int(HALL_MIN, Math.min(HALL_MIN + 3, total - 1 - (cutAlong ? restAlong : restAcross)));
    // landscape: along = y, across = x; portrait: along = x, across = y (door at the bottom).
    const vertical = landscape ? !cutAlong : cutAlong;
    let hall: Rect;
    let rest: Rect;
    if (vertical) {
      // Portrait cutting along, either end; landscape cutting off the left (door) wall.
      const left = landscape ? true : rng.chance(0.5);
      const at = left ? r.x + len : r.x + r.w - len - 1;
      hall = left ? { x: r.x, y: r.y, w: len, h: r.h } : { x: at + 1, y: r.y, w: len, h: r.h };
      rest = left ? { x: at + 1, y: r.y, w: r.w - len - 1, h: r.h } : { x: r.x, y: r.y, w: r.w - len - 1, h: r.h };
      splits.push({ vertical: true, at, from: r.y, to: r.y + r.h - 1 });
    } else {
      // Landscape cutting along, either end; portrait cutting off the bottom (door) wall.
      const top = landscape ? rng.chance(0.5) : false;
      const at = top ? r.y + len : r.y + r.h - len - 1;
      hall = top ? { x: r.x, y: r.y, w: r.w, h: len } : { x: r.x, y: at + 1, w: r.w, h: len };
      rest = top ? { x: r.x, y: at + 1, w: r.w, h: r.h - len - 1 } : { x: r.x, y: r.y, w: r.w, h: r.h - len - 1 };
      splits.push({ vertical: false, at, from: r.x, to: r.x + r.w - 1 });
    }
    rects[entryRoom] = hall;
    rects.push(rest);
  }
  const hallRect = rects[entryRoom];
  if (rects.length > 9 || hallRect.w * hallRect.h > HALL_MAX_AREA + 12) return null;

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

  // Entry on the outer wall of the hall.
  const er = rects[entryRoom];
  const entry: Point =
    landscape
      ? { x: 0, y: rng.int(er.y + 1, er.y + er.h - 2) }
      : { x: rng.int(er.x + 1, er.x + er.w - 2), y: H - 1 };
  tiles[entry.y][entry.x] = TILE.ENTRY;

  const grid = { w: W, h: H, tiles };
  if (!allReachable(grid, entry)) return null;

  const rooms = assignRoomTypes(rects, entryRoom);
  const placed = furnish(rng, grid, rooms, roomOf, entry, W, H);
  if (!placed) return null;

  const spots = finaliseSpots(grid, placed.filter((p) => p.template), entry, W, H);
  const decor: PlacedDecor[] = placed
    .filter((p) => !p.template)
    .map((p) => ({ id: p.def.id, x: p.x, y: p.y, w: p.w, h: p.h, side: p.side, roomId: p.roomId, blocks: p.def.blocks !== false, solid: !!p.def.spot }));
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

interface Piece {
  def: FurnitureDef;
  x: number;
  y: number;
  w: number;
  h: number;
  side: Side;
  roomId: number;
  /** Becomes a numbered hiding spot tonight. */
  template?: SpotTemplate;
}

type G = { w: number; h: number; tiles: Tile[][] };
const SIDES: readonly Side[] = ['N', 'S', 'W', 'E'];
const tilesOf = (p: Rect) => {
  const out: Point[] = [];
  for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) out.push({ x, y });
  return out;
};

/** Walkable tiles touching a piece — where you stand to use it (or where he stands to check it). */
function pieceAdj(g: G, p: Rect): Point[] {
  const seen = new Set<string>();
  const out: Point[] = [];
  for (const t of tilesOf(p)) {
    for (const q of walkableNeighbours(g, t)) {
      const k = `${q.x},${q.y}`;
      if (!seen.has(k)) {
        seen.add(k);
        out.push(q);
      }
    }
  }
  return out;
}

/** Furniture that is only there to hide in: no twin, it's left out unless it's a spot tonight. */
const ONLY_AS_SPOT = new Set(['screen', 'cellar', 'ladder']);

/**
 * Furnish every room by its recipe: real-sized pieces against walls or free-standing,
 * small things attached to big ones, doorways kept clear, every tile still reachable.
 * Then 10 pieces of different kinds become tonight's numbered hiding spots.
 */
function furnish(rng: Rng, g: G, rooms: Room[], roomOf: number[][], entry: Point, W: number, H: number): Piece[] | null {
  const { tiles } = g;
  const pieces: Piece[] = [];
  const rugs: Piece[] = [];

  const nearDoorway = (x: number, y: number) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const t = tiles[y + dy]?.[x + dx];
      if (t === TILE.DOOR || t === TILE.ENTRY) return true;
    }
    return false;
  };
  const touchesDoor = (x: number, y: number) =>
    [tiles[y - 1]?.[x], tiles[y + 1]?.[x], tiles[y]?.[x - 1], tiles[y]?.[x + 1]].some((t) => t === TILE.DOOR || t === TILE.ENTRY);
  /** Floor kept clear in front of windows and balconies set into the outer wall. */
  const reserved = new Set<string>();
  /** Outer-wall tiles already holding a window or a balcony. */
  const inWall = new Set<string>();
  const free = (r: Rect, room: Room, door = false) =>
    tilesOf(r).every(({ x, y }) =>
      tiles[y]?.[x] === TILE.FLOOR && roomOf[y][x] === room.id && !reserved.has(`${x},${y}`) && (door ? !touchesDoor(x, y) : !nearDoorway(x, y)));

  /** Put it down if the house still works with it; otherwise take it back. */
  const commit = (def: FurnitureDef, r: Rect, side: Side, room: Room): Piece | null => {
    const piece: Piece = { def, ...r, side, roomId: room.id };
    if (def.blocks === false) {
      if (rugs.some((o) => o.roomId === room.id)) return null;
      rugs.push(piece);
      return piece;
    }
    for (const t of tilesOf(r)) tiles[t.y][t.x] = TILE.DECOR;
    if (allReachable(g, entry) && pieceAdj(g, r).length > 0 && pieces.every((o) => pieceAdj(g, o).length > 0)) {
      pieces.push(piece);
      return piece;
    }
    for (const t of tilesOf(r)) tiles[t.y][t.x] = TILE.FLOOR;
    return null;
  };

  const outer = (room: Room, side: Side) =>
    side === 'N' ? room.y === 1 : side === 'S' ? room.y + room.h === H - 1 : side === 'W' ? room.x === 1 : room.x + room.w === W - 1;

  const wallRect = (room: Room, side: Side, len: number, depth: number, at: number): Rect =>
    side === 'N' ? { x: room.x + at, y: room.y, w: len, h: depth }
      : side === 'S' ? { x: room.x + at, y: room.y + room.h - depth, w: len, h: depth }
        : side === 'W' ? { x: room.x, y: room.y + at, w: depth, h: len }
          : { x: room.x + room.w - depth, y: room.y + at, w: depth, h: len };

  /** The outer-wall tiles right behind a stretch of the room's edge. */
  const outerWallRect = (room: Room, side: Side, len: number, at: number): Rect =>
    side === 'N' ? { x: room.x + at, y: room.y - 1, w: len, h: 1 }
      : side === 'S' ? { x: room.x + at, y: room.y + room.h, w: len, h: 1 }
        : side === 'W' ? { x: room.x - 1, y: room.y + at, w: 1, h: len }
          : { x: room.x + room.w, y: room.y + at, w: 1, h: len };

  /**
   * Windows, balconies and curtained windows are set into the thick outer wall itself:
   * the wall tiles stay wall (nobody walks through), the floor in front of them stays clear.
   */
  const placeInWall = (def: FurnitureDef, room: Room): Piece | null => {
    const cands: { r: Rect; front: Rect; side: Side }[] = [];
    for (const side of SIDES) {
      if (!outer(room, side)) continue;
      const along = side === 'N' || side === 'S' ? room.w : room.h;
      for (let at = 0; at + def.len <= along; at++) cands.push({ r: outerWallRect(room, side, def.len, at), front: wallRect(room, side, def.len, 1, at), side });
    }
    for (const c of rng.shuffle(cands)) {
      if (!tilesOf(c.r).every(({ x, y }) => tiles[y][x] === TILE.WALL && !inWall.has(`${x},${y}`))) continue;
      if (!free(c.front, room)) continue;
      const piece: Piece = { def, ...c.r, side: c.side, roomId: room.id };
      if (pieceAdj(g, piece).length === 0) continue;
      for (const t of tilesOf(c.r)) inWall.add(`${t.x},${t.y}`);
      for (const t of tilesOf(c.front)) reserved.add(`${t.x},${t.y}`);
      pieces.push(piece);
      return piece;
    }
    return null;
  };

  /** Take a piece back out (a set that didn't fit together). */
  const uncommit = (p: Piece) => {
    const list = p.def.blocks === false ? rugs : pieces;
    const i = list.indexOf(p);
    if (i >= 0) list.splice(i, 1);
    if (p.def.blocks !== false) for (const t of tilesOf(p)) tiles[t.y][t.x] = TILE.FLOOR;
  };

  /**
   * Put a piece somewhere in the room. `fit` gets the chance to set its companions round it
   * (chairs, a chair at the desk) and says no if they don't fit — then the piece tries elsewhere.
   */
  const place = (def: FurnitureDef, room: Room, fit?: (p: Piece) => boolean): Piece | null => {
    if (def.place === 'outer') return placeInWall(def, room);
    const cands: { r: Rect; side: Side }[] = [];
    if (def.place === 'wall') {
      for (const side of SIDES) {
        const along = side === 'N' || side === 'S' ? room.w : room.h;
        for (let at = 0; at + def.len <= along; at++) cands.push({ r: wallRect(room, side, def.len, def.depth, at), side });
      }
    } else if (def.place === 'center') {
      const shapes = def.len === def.depth ? [[def.len, def.depth]] : [[def.len, def.depth], [def.depth, def.len]];
      for (const [w, h] of shapes) {
        for (let y = room.y + 1; y + h <= room.y + room.h - 1; y++) {
          for (let x = room.x + 1; x + w <= room.x + room.w - 1; x++) cands.push({ r: { x, y, w, h }, side: w >= h ? 'N' : 'W' });
        }
      }
    } else {
      // By a door (the folding screen): the floor tile beside the doorway, against the same wall.
      const dirs: readonly [number, number, Side][] = [[0, -1, 'N'], [0, 1, 'S'], [-1, 0, 'W'], [1, 0, 'E']];
      for (let y = room.y; y < room.y + room.h; y++) for (let x = room.x; x < room.x + room.w; x++) {
        for (const [dx, dy, side] of dirs) {
          if (tiles[y + dy]?.[x + dx] !== TILE.DOOR) continue;
          const beside = dx === 0 ? [{ x: x - 1, y }, { x: x + 1, y }] : [{ x, y: y - 1 }, { x, y: y + 1 }];
          for (const b of beside) cands.push({ r: { x: b.x, y: b.y, w: 1, h: 1 }, side });
        }
      }
    }
    for (const c of rng.shuffle(cands).slice(0, fit ? 120 : 40)) {
      if (!free(c.r, room, def.place === 'door')) continue;
      const p = commit(def, c.r, c.side, room);
      if (!p) continue;
      if (!fit || fit(p)) return p;
      uncommit(p);
    }
    return null;
  };

  /** All of them go down, or none does. */
  const commitAll = (list: { def: FurnitureDef; r: Rect; side: Side }[], room: Room): Piece[] | null => {
    const done: Piece[] = [];
    for (const c of list) {
      const p = free(c.r, room) ? commit(c.def, c.r, c.side, room) : null;
      if (!p) {
        done.reverse().forEach(uncommit);
        return null;
      }
      done.push(p);
    }
    return done;
  };

  type Seat = { r: Rect; side: Side };
  /**
   * Chairs round a table the way people sit: two face each other across it; three = that pair
   * and one at the end or a second on the long side; four = both long sides full, or one per side.
   * `side` = where the chair's back is: away from the table. Tries the most chairs first.
   */
  const seatTable = (t: Piece, room: Room, min: number, max: number): boolean => {
    const { x, y, w, h } = t;
    const N = (i: number): Seat => ({ r: { x: i, y: y - 1, w: 1, h: 1 }, side: 'N' });
    const S = (i: number): Seat => ({ r: { x: i, y: y + h, w: 1, h: 1 }, side: 'S' });
    const Wt = (j: number): Seat => ({ r: { x: x - 1, y: j, w: 1, h: 1 }, side: 'W' });
    const E = (j: number): Seat => ({ r: { x: x + w, y: j, w: 1, h: 1 }, side: 'E' });
    // Long sides first; a square table turns either way.
    const nsLong = w > h || (w === h && rng.chance(0.5));
    const longA = nsLong ? range(x, w).map(N) : range(y, h).map(Wt);
    const longB = nsLong ? range(x, w).map(S) : range(y, h).map(E);
    const endA = nsLong ? range(y, h).map(Wt) : range(x, w).map(N);
    const endB = nsLong ? range(y, h).map(E) : range(x, w).map(S);
    const mid = (l: Seat[]) => l[Math.floor((l.length - 1) / 2)];
    const facing = range(0, longA.length).map((i) => [longA[i], longB[i]]);
    const sets: Record<number, Seat[][]> = {
      2: [...rng.shuffle(facing), [mid(endA), mid(endB)]],
      3: rng.shuffle([
        ...facing.flatMap((f) => [[...f, mid(endA)], [...f, mid(endB)]]),
        ...(longA.length > 1 ? [[...longA, longB[0]], [...longB, longA[0]], [...longA, longB[longB.length - 1]]] : []),
      ]),
      4: [
        ...(longA.length > 1 ? [[...longA.slice(0, 2), ...longB.slice(0, 2)]] : []),
        ...rng.shuffle(facing).map((f) => [...f, mid(endA), mid(endB)]),
      ],
    };
    for (let n = max; n >= min; n--) {
      for (const set of sets[n] ?? []) {
        if (commitAll(set.map((s) => ({ def: FURNITURE.chair, ...s })), room)) return true;
      }
    }
    return false;
  };

  /** The row of floor `d` tiles out from a wall, `len` long, starting `at` along it. */
  const rowRect = (room: Room, side: Side, at: number, len: number, d: number): Rect =>
    side === 'N' ? { x: room.x + at, y: room.y + d, w: len, h: 1 }
      : side === 'S' ? { x: room.x + at, y: room.y + room.h - 1 - d, w: len, h: 1 }
        : side === 'W' ? { x: room.x + d, y: room.y + at, w: 1, h: len }
          : { x: room.x + room.w - 1 - d, y: room.y + at, w: 1, h: len };
  const across = (room: Room, side: Side) => (side === 'N' || side === 'S' ? room.h : room.w);
  const alongOf = (room: Room, side: Side) => (side === 'N' || side === 'S' ? room.w : room.h);
  const OPPOSITE: Record<Side, Side> = { N: 'S', S: 'N', W: 'E', E: 'W' };

  /**
   * The corner one watches TV in: the set on one wall, the sofa facing it across the room
   * (against the far wall if it's close enough, otherwise free-standing with its back to the room),
   * the coffee table between them, a rug under it, maybe an armchair at the table's end.
   */
  const placeLounge = (room: Room, armchair: boolean): boolean => {
    type C = { side: Side; at: number; sAt: number; d: number; wall: boolean };
    const cands: C[] = [];
    for (const side of SIDES) {
      const along = alongOf(room, side);
      const deep = across(room, side);
      for (let at = 0; at + 2 <= along; at++) {
        for (const sAt of [at - 1, at]) {
          if (sAt < 0 || sAt + 3 > along) continue;
          // d = the sofa's row: screen, a step, the coffee table, a step, the seat.
          for (let d = 4; d <= 6; d++) {
            const wall = d === deep - 1;
            if (wall || (d <= 5 && d <= deep - 3)) cands.push({ side, at, sAt, d, wall });
          }
        }
      }
    }
    // Against the far wall first, the way most rooms are set; then free-standing.
    const order = rng.shuffle(cands).sort((a, b) => Number(b.wall) - Number(a.wall));
    for (const c of order.slice(0, 160)) {
      const set = [
        { def: FURNITURE.tv, r: wallRect(room, c.side, 2, 1, c.at), side: c.side },
        { def: FURNITURE.sofa, r: rowRect(room, c.side, c.sAt, 3, c.d), side: OPPOSITE[c.side] },
        { def: FURNITURE.coffee, r: rowRect(room, c.side, c.at, 2, c.d - 2), side: OPPOSITE[c.side] },
      ];
      const rugRect = (() => {
        const a = rowRect(room, c.side, c.sAt, 3, c.d - 2);
        const b = rowRect(room, c.side, c.sAt, 3, c.d - 1);
        return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: a.w === 1 ? 2 : 3, h: a.h === 1 ? 2 : 3 };
      })();
      const rugFree = free(rugRect, room);
      const done = commitAll(set, room);
      if (!done) continue;
      if (rugFree && rng.chance(0.8)) commit(FURNITURE.rug, rugRect, c.side === 'N' || c.side === 'S' ? 'N' : 'W', room);
      if (armchair) {
        // At one end of the coffee table, turned to it.
        const ends: Seat[] = rng.shuffle([
          { r: rowRect(room, c.side, c.at - 1, 1, c.d - 2), side: c.side === 'N' || c.side === 'S' ? 'W' : 'N' },
          { r: rowRect(room, c.side, c.at + 2, 1, c.d - 2), side: c.side === 'N' || c.side === 'S' ? 'E' : 'S' },
        ]);
        for (const e of ends) if (commitAll([{ def: FURNITURE.armchair, ...e }], room)) break;
      }
      return true;
    }
    return false;
  };

  /**
   * A kitchen run: the fridge at one end, then worktops, sink and stove side by side along one wall.
   * Falls back to fewer worktops, then to the pieces on their own.
   */
  const placeKitchenRun = (room: Room, ids: string[]): boolean => {
    const fridge = ids.includes('fridge');
    const rest = ids.filter((id) => id !== 'fridge');
    for (let drop = 0; drop <= rest.filter((id) => id === 'counter').length; drop++) {
      let left = drop;
      const kept = rest.filter((id) => !(id === 'counter' && left-- > 0));
      const run = [...(fridge ? ['fridge'] : []), ...kept];
      const cands: { side: Side; at: number; flip: boolean }[] = [];
      for (const side of SIDES) for (let at = 0; at + run.length <= alongOf(room, side); at++) for (const flip of [false, true]) cands.push({ side, at, flip });
      for (const c of rng.shuffle(cands)) {
        const line = c.flip ? [...run].reverse() : run;
        const set = line.map((id, k) => ({ def: FURNITURE[id], r: wallRect(room, c.side, 1, 1, c.at + k), side: c.side }));
        if (commitAll(set, room)) return true;
      }
    }
    return false;
  };

  /** Small things that belong next to a big one. */
  const attach = (def: FurnitureDef, parent: Piece, room: Room): boolean => {
    const { x, y, w, h, side } = parent;
    let cands: { r: Rect; side: Side }[] = [];
    if (def.id === 'nightstand') {
      // Either side of the bed head, against the same wall.
      const head =
        side === 'N' ? [{ x: x - 1, y }, { x: x + w, y }]
          : side === 'S' ? [{ x: x - 1, y: y + h - 1 }, { x: x + w, y: y + h - 1 }]
            : side === 'W' ? [{ x, y: y - 1 }, { x, y: y + h }]
              : [{ x: x + w - 1, y: y - 1 }, { x: x + w - 1, y: y + h }];
      cands = rng.shuffle(head).map((p) => ({ r: { ...p, w: 1, h: 1 }, side }));
    } else if (def.id === 'coffee') {
      // A step in front of the sofa.
      const r: Rect =
        side === 'N' ? { x: x + Math.floor((w - 2) / 2), y: y + h + 1, w: 2, h: 1 }
          : side === 'S' ? { x: x + Math.floor((w - 2) / 2), y: y - 2, w: 2, h: 1 }
            : side === 'W' ? { x: x + w + 1, y: y + Math.floor((h - 2) / 2), w: 1, h: 2 }
              : { x: x - 2, y: y + Math.floor((h - 2) / 2), w: 1, h: 2 };
      cands = [{ r, side }];
    } else if (parent.def.id === 'desk') {
      // A chair in front of the desk, facing it (never beside it).
      const front: Rect[] =
        side === 'N' ? range(x, w).map((i) => ({ x: i, y: y + h, w: 1, h: 1 }))
          : side === 'S' ? range(x, w).map((i) => ({ x: i, y: y - 1, w: 1, h: 1 }))
            : side === 'W' ? range(y, h).map((j) => ({ x: x + w, y: j, w: 1, h: 1 }))
              : range(y, h).map((j) => ({ x: x - 1, y: j, w: 1, h: 1 }));
      const back: Side = side === 'N' ? 'S' : side === 'S' ? 'N' : side === 'W' ? 'E' : 'W';
      cands = rng.shuffle(front).map((r) => ({ r, side: back }));
    }
    for (const c of cands) if (free(c.r, room) && commit(def, c.r, c.side, room)) return true;
    return false;
  };

  for (const room of rooms) {
    const recipe = RECIPES[room.type];
    // The kitchen's appliances and worktops stand in one run along a wall.
    const run = recipe.filter((s) => s.run && (s.chance === undefined || rng.chance(s.chance))).map((s) => s.id);
    if (run.length && !placeKitchenRun(room, run)) for (const id of run) place(FURNITURE[id], room);
    for (const step of recipe) {
      if (step.run) continue;
      if (step.chance !== undefined && !rng.chance(step.chance)) continue;
      if (step.lounge) {
        placeLounge(room, rng.chance(step.lounge));
        continue;
      }
      const def = FURNITURE[step.id];
      if (step.seats) {
        const [min, max] = step.seats;
        place(def, room, (t) => seatTable(t, room, min, rng.int(min, max)));
        continue;
      }
      // A desk without its chair is no desk: both go down together, or the desk tries elsewhere.
      const needs = step.with?.filter((id) => id === 'chair') ?? [];
      const parent = place(def, room, needs.length ? (p) => attach(FURNITURE.chair, p, room) : undefined);
      if (parent) for (const id of step.with ?? []) if (id !== 'chair') attach(FURNITURE[id], parent, room);
    }
  }

  // Big rooms shouldn't echo: add everyday things until a quarter of the floor is furnished.
  for (const room of rooms) {
    const area = room.w * room.h;
    const covered = () => pieces.filter((p) => p.roomId === room.id).reduce((n, p) => n + p.w * p.h, 0);
    // One of each, except things a home really has several of.
    const many = new Set(['plant', 'counter', 'bookshelf', 'boxes']);
    for (let tries = 0; tries < 12 && covered() < area * FILL_TARGET; tries++) {
      const id = rng.pick(FILLERS[room.type]);
      if (!many.has(id) && pieces.some((p) => p.roomId === room.id && p.def.id === id)) continue;
      place(FURNITURE[id], room);
    }
  }

  // Tonight's 10 hiding spots: different kinds, from all the furniture one could hide in.
  // Every room gets at least one first, so no room is a dead end to run into.
  const byId = new Map(SPOT_TEMPLATES.map((t) => [t.id, t]));
  const used = new Set<string>();
  let chosen = 0;
  const take = (p: Piece): boolean => {
    if (chosen >= BALANCE.spotsPerHouse || p.template || !p.def.spot || used.has(p.def.spot)) return false;
    const tpl = byId.get(p.def.spot);
    if (!tpl) return false;
    p.template = tpl;
    used.add(p.def.spot);
    chosen++;
    if (p.def.place !== 'outer') for (const t of tilesOf(p)) tiles[t.y][t.x] = TILE.FURNITURE;
    return true;
  };
  const order = rng.shuffle(pieces);
  const tagsOf = (p: Piece) => (p.def.spot ? byId.get(p.def.spot)?.tags ?? [] : []);
  const covered = new Set<string>();
  const cover = (p: Piece) => tagsOf(p).forEach((t) => covered.add(t));
  // Pieces that bring tags we don't have yet come first, so every tag a trait reacts to shows up.
  const fresh = (p: Piece) => tagsOf(p).filter((t) => !covered.has(t)).length;
  const byFresh = (list: Piece[]) => [...list].sort((a, b) => fresh(b) - fresh(a));
  // Rooms with the fewest choices pick first, so a shared kind doesn't leave one of them empty.
  const choices = (room: Room) => new Set(order.filter((p) => p.roomId === room.id && p.def.spot).map((p) => p.def.spot)).size;
  for (const room of [...rooms].sort((a, b) => choices(a) - choices(b))) {
    const p = byFresh(order.filter((q) => q.roomId === room.id)).find(take);
    if (!p) return null;
    cover(p);
  }
  // Then any tag still missing, if the house has furniture that carries it.
  for (const tag of TAG_IDS) {
    if (covered.has(tag)) continue;
    const p = byFresh(order.filter((q) => tagsOf(q).includes(tag))).find(take);
    if (p) cover(p);
  }
  for (const p of order) take(p);
  if (chosen < BALANCE.spotsPerHouse) return null;
  // A door left open, a floor hatch, a ladder up to the attic only exist to hide in: if they aren't
  // tonight's spots, the house simply doesn't have them. The rest stays, drawn as a twin nobody fits in.
  const kept = pieces.filter((p) => {
    if (p.template || !ONLY_AS_SPOT.has(p.def.id)) return true;
    for (const t of tilesOf(p)) tiles[t.y][t.x] = TILE.FLOOR;
    return false;
  });
  return [...rugs, ...kept];
}

function finaliseSpots(g: G, raw: Piece[], entry: Point, W: number, H: number): PlacedSpot[] {
  // Number clockwise around the house centre, starting from the entry.
  const cx = W / 2;
  const cy = H / 2;
  const a0 = Math.atan2(entry.y - cy, entry.x - cx);
  const TAU = Math.PI * 2;
  const mid = (p: Rect) => ({ x: p.x + p.w / 2, y: p.y + p.h / 2 });
  const sorted = raw
    .map((s) => ({ s, a: (((Math.atan2(mid(s).y - cy, mid(s).x - cx) - a0) % TAU) + TAU) % TAU }))
    .sort((p, q) => p.a - q.a)
    .map((p) => p.s);

  const dist = distanceMap(g, entry);
  const spots: PlacedSpot[] = sorted.map((s, index) => {
    const adj = pieceAdj(g, s);
    return {
      index,
      template: s.template!,
      x: s.x,
      y: s.y,
      w: s.w,
      h: s.h,
      side: s.side,
      furniture: s.def.id,
      roomId: s.roomId,
      adj,
      doorDistance: Math.min(...adj.map((p) => dist[p.y][p.x])),
      nearDoor: false,
    };
  });

  [...spots]
    .sort((a, b) => a.doorDistance - b.doorDistance || a.index - b.index)
    .slice(0, BALANCE.nearDoorCount)
    .forEach((s) => (s.nearDoor = true));

  return spots;
}

/** from, from+1, …, from+count-1 */
function range(from: number, count: number): number[] {
  return Array.from({ length: count }, (_, i) => from + i);
}
