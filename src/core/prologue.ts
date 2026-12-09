/**
 * The prologue: the first minute of the game, played as a real victim. One house, always the same; the player
 * only picks where to hide. Then the hunt plays itself and always ends the same way: he goes round the house
 * room by room, hacking the hiding places (one he only looks over). In your room he stops, the torch on your
 * place, thinks — and goes on into the next room. Coming back through yours on his way out, he stops before
 * he leaves it, turns round to your place — and comes for you.
 */
import type { Killer } from '../data/traits';
import { rankSpots, type PurgePlan } from './killer';
import { createNight, type NightOutcome, type NightState, type PurgeStep } from './night';
import { distanceMap, findPath, isWalkable } from './path';
import { Rng } from './rng';
import type { NightSpot, Orientation, Point } from './types';

/** Who comes: plays with his victim (long looks, walks off and comes back), sees well, an axe. */
export const PROLOGUE_KILLER: Killer = { sense: 'sharp', phobia: 'claustro', pattern: 'sadist', tool: 'axe' };

/** The prologue's house: the same every time (one per screen shape). */
export function prologueNight(orientation: Orientation): NightState {
  return createNight(new Rng(`prologue-house-${orientation}`), PROLOGUE_KILLER, { orientation, night: 1, rumorCount: 0, extraRumors: 0 });
}

const spotDist = (dist: number[][], s: NightSpot): number =>
  Math.min(...s.adj.map((p) => (dist[p.y][p.x] < 0 ? Infinity : dist[p.y][p.x])));

/** The room a hiding place is in: the room most of the tiles in front of it belong to. */
function roomOfSpot(night: NightState, s: NightSpot): number {
  const count = new Map<number, number>();
  for (const p of s.adj) {
    const r = night.house.roomOf[p.y]?.[p.x] ?? -1;
    if (r >= 0) count.set(r, (count.get(r) ?? 0) + 1);
  }
  return [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? -1;
}

/**
 * The rooms in the order he goes round them: the one by the front door first, then the rest round the
 * house counter-clockwise. If yours would come last, he goes round the other way, so that there is always
 * a room after yours.
 */
export function roomOrder(night: NightState, player: number, keep = false): number[] {
  const { house } = night;
  const roomAt = (p: Point) => house.roomOf[p.y]?.[p.x] ?? -1;
  const { x: ex, y: ey } = house.entry;
  const first = [{ x: ex + 1, y: ey }, { x: ex - 1, y: ey }, { x: ex, y: ey + 1 }, { x: ex, y: ey - 1 }].map(roomAt).find((r) => r >= 0) ?? 0;
  const cx = house.w / 2;
  const cy = house.h / 2;
  const angle = (x: number, y: number) => (Math.atan2(y - cy, x - cx) * 180) / Math.PI;
  const start = angle(ex, ey);
  // On screen (y down) a falling angle goes counter-clockwise.
  const ccw = (r: { x: number; y: number; w: number; h: number }) => (((start - angle(r.x + r.w / 2, r.y + r.h / 2)) % 360) + 360) % 360;
  const rest = house.rooms.filter((r) => r.id !== first).sort((a, b) => ccw(a) - ccw(b)).map((r) => r.id);
  const mine = roomOfSpot(night, night.spots[player]);
  const order = [first, ...rest];
  return !keep && order[order.length - 1] === mine ? [first, ...rest.reverse()] : order;
}

/** Your room and how many steps a tile is from your place. */
function yourRoom(night: NightState, player: number) {
  const { house, spots } = night;
  const roomAt = (p: Point) => house.roomOf[p.y]?.[p.x] ?? -1;
  const room = roomOfSpot(night, spots[player]);
  const near = spots[player].adj.map((p) => distanceMap(house, p));
  return {
    room,
    /** In your room: from here the torch can fall on your place (never through a wall). */
    inside: (p: Point) => roomAt(p) === room,
    dMe: (p: Point) => Math.min(...near.map((d) => (d[p.y][p.x] < 0 ? Infinity : d[p.y][p.x]))),
  };
}

/** The walkable tiles of a room. */
function tilesOf(night: NightState, room: number): Point[] {
  const { house } = night;
  const out: Point[] = [];
  for (let y = 0; y < house.h; y++) for (let x = 0; x < house.w; x++) if (house.roomOf[y][x] === room && isWalkable(house, x, y)) out.push({ x, y });
  return out;
}

export interface PrologueHunt {
  plan: PurgePlan;
  script: PurgeStep[];
  outcome: NightOutcome;
}

/** The hunt for the spot the player picked (night.playerSpot). */
export function prologueHunt(night: NightState, killer: Killer): PrologueHunt {
  const player = night.playerSpot!;
  const { house, spots } = night;
  const { room: mine, inside, dMe } = yourRoom(night, player);
  // Your room is the last of his round (the kitchen at the far end, say): then he goes round the whole
  // house the usual way, clears your room last, gives your place no look — and on his way out, a step
  // short of the room's door, snaps round to it.
  const natural = roomOrder(night, player, true);
  const lastOfRound = natural[natural.length - 1] === mine;
  const order = lastOfRound ? natural : roomOrder(night, player);
  // Round the house up to your room, then on past it — never fewer than four rooms in all. The last room
  // he goes into is, if the house has one, a room whose way out to the front door runs through yours.
  /** From here he can see into your room: he is in it, or in its doorway. */
  const sees = (p: Point) => inside(p) || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => inside({ x: p.x + dx, y: p.y + dy }) && isWalkable(house, p.x + dx, p.y + dy));
  const idx = order.indexOf(mine);
  const rooms = order.slice(0, idx + 1);
  const after = lastOfRound ? [] : order.slice(idx + 1);
  const viaYours = (room: number) => {
    const tiles = tilesOf(night, room);
    if (!tiles.length) return false;
    const way = findPath(house, tiles[Math.floor(tiles.length / 2)], [house.entry]) ?? [];
    return way.some((p) => sees(p));
  };
  // (Your room's own doorway on his way counts: from there he can look in.)
  const lastRoom = lastOfRound ? undefined : after.find(viaYours) ?? order.slice(0, idx).reverse().find(viaYours) ?? after[0];
  for (const r of after) if (r !== lastRoom && rooms.length + 1 < 4) rooms.push(r);
  if (lastRoom !== undefined) rooms.push(lastRoom);
  // He breaks in…
  const script: PurgeStep[] = [{ kind: 'enter', at: house.entry }];
  let pos: Point = house.entry;
  /** Has he looked your place over yet (the first time he passes it)? Never, when yours is the last room. */
  let looked = lastOfRound;
  /** Your room, the first time he is in it: he stops a few steps from your place, turns to it, the torch
   *  on it, stands and thinks — and goes on. */
  const lookOver = () => {
    looked = true;
    script.push({ kind: 'notice', spot: player, startle: false });
    script.push({ kind: 'idle', ms: 1800 });
  };
  const walkTo = (goal: Point[], toward: number | 'exit', dash = false): boolean => {
    const path = findPath(house, pos, goal);
    if (!path) return false;
    if (path.length) {
      // Passing through your room for the first time: he stops on the way, looks your place over, walks on.
      const at = looked || dash ? -1 : path.findIndex((p) => inside(p) && dMe(p) >= 2 && dMe(p) <= 6);
      if (at >= 0) {
        // The spot along his way in your room nearest your place (but never right at it).
        let best = at;
        for (let i = at; i < path.length && inside(path[i]); i++) if (dMe(path[i]) >= 3 && dMe(path[i]) < dMe(path[best])) best = i;
        if (dMe(path[best]) < 3) best = at;
        script.push({ kind: 'walk', path: path.slice(0, best + 1), toward });
        lookOver();
        const rest = path.slice(best + 1);
        if (rest.length) script.push({ kind: 'walk', path: rest, toward, ...(dash ? { dash } : {}) });
      } else script.push({ kind: 'walk', path, toward, ...(dash ? { dash } : {}) });
      pos = path[path.length - 1];
    }
    return true;
  };
  // …and goes from one hiding place to the next. Most he hacks at once; some he checks first — leans in,
  // narrows his eyes, listens — and hacks anyway. One he looks over and leaves alone; at another he
  // stops dead a moment before the blow.
  const HOW: readonly ('stand' | 'sure' | 'check' | 'turn' | 'spare' | 'hold')[] = ['stand', 'sure', 'turn', 'spare', 'check', 'hold'];
  const hit: number[] = [];
  let k = 0;
  const visit = (t: number) => {
    if (!walkTo(spots[t].adj, t)) return;
    const how = HOW[k++ % HOW.length];
    if (how === 'spare') {
      script.push({ kind: 'sniff', spot: t, doubt: 0.5 });
      return;
    }
    hit.push(t);
    const order = hit.length;
    if (how === 'turn') {
      // Stops, turns to it slowly, a short look — then the blow.
      script.push({ kind: 'notice', spot: t, startle: false });
      script.push({ kind: 'strike', spot: t, order, doubt: 0.25 });
    } else if (how === 'hold') {
      script.push({ kind: 'idle', ms: 1100 });
      script.push({ kind: 'strike', spot: t, order, sure: true });
    } else if (how === 'check') script.push({ kind: 'strike', spot: t, order, doubt: 0.5 });
    else script.push({ kind: 'strike', spot: t, order, sure: how === 'sure' });
  };
  /** A room's hiding places, each time the nearest one left; an empty room he only walks into. */
  const clear = (room: number) => {
    const left = new Set(spots.filter((s) => s.index !== player && roomOfSpot(night, s) === room).map((s) => s.index));
    if (!left.size) {
      const tiles = tilesOf(night, room);
      if (tiles.length) walkTo([tiles[Math.floor(tiles.length / 2)]], 'exit');
      return;
    }
    while (left.size) {
      const d = distanceMap(house, pos);
      const next = [...left].reduce((a, b) => (spotDist(d, spots[b]) < spotDist(d, spots[a]) ? b : a));
      left.delete(next);
      visit(next);
    }
  };
  const inYours = tilesOf(night, mine).filter((p) => dMe(p) >= 2);
  /** The best tile in your room to stand at: 3–6 steps from your place if it can be, the cheapest otherwise. */
  const standAt = (cost: (p: Point) => number): Point | null =>
    inYours.reduce<Point | null>((best, p) => {
      const c = cost(p) + (dMe(p) < 3 || dMe(p) > 6 ? 40 : 0);
      return best === null || c < cost(best) + (dMe(best) < 3 || dMe(best) > 6 ? 40 : 0) ? p : best;
    }, null);
  for (const room of rooms) {
    // The last room with nothing else to hack: he doesn't wander into it — he walks through it on his
    // way out, below.
    const empty = !spots.some((sp) => sp.index !== player && roomOfSpot(night, sp) === room);
    if (lastOfRound && room === mine && empty) continue;
    clear(room);
    if (room !== mine || looked) continue;
    // In your room and he hasn't passed close yet: he goes to a spot a few steps from your place to look.
    const next = rooms[rooms.indexOf(room) + 1] ?? room;
    const toNext = tilesOf(night, next);
    const dNext = toNext.length ? distanceMap(house, toNext[0]) : null;
    const dPos = distanceMap(house, pos);
    const look = standAt((p) => (dPos[p.y][p.x] < 0 ? 999 : dPos[p.y][p.x]) + (dNext && dNext[p.y][p.x] >= 0 ? dNext[p.y][p.x] : 0));
    if (look) {
      looked = true;
      if (walkTo([look], 'exit')) lookOver();
    }
  }
  // On his way out he walks the plain way to the front door — through your room — and stops at its door,
  // still inside, before he leaves it. Then he turns round to your place. His way is never bent for this.
  const lastIn = (path: Point[]) => [...path].reverse().find((p) => inside(p) && dMe(p) >= 1);
  const home = findPath(house, pos, [house.entry]) ?? [];
  let stop = lastIn(home);
  if (lastOfRound && stop) {
    // A step short of the room's door.
    const k = home.findIndex((p) => p.x === stop!.x && p.y === stop!.y);
    if (k > 0 && inside(home[k - 1])) stop = home[k - 1];
  }
  if (!stop) {
    // Your room is off his way out (a room with one door): he walks past its doorway and stops there,
    // looking in.
    const door = home.filter((p) => dMe(p) <= 8 && house.roomOf[p.y]?.[p.x] !== undefined).reduce<Point | undefined>((b, p) => (b === undefined || dMe(p) < dMe(b) ? p : b), undefined);
    if (door && sees(door)) stop = door;
  }
  if (!stop) {
    // Your room is not on his way out: he leaves by way of it all the same — to its door on the way out.
    stop = lastIn(findPath(house, spots[player].adj[0], [house.entry]) ?? []);
  }
  if (stop) {
    const k = home.findIndex((p) => p.x === stop!.x && p.y === stop!.y);
    if (k >= 0) {
      script.push({ kind: 'walk', path: home.slice(0, k + 1), toward: 'exit' });
      pos = stop;
    } else walkTo([stop], 'exit');
  }
  // The last room: a quick turn, the short way round. Otherwise the slow one.
  script.push({ kind: 'lookback', spot: player, slow: !lastOfRound });
  walkTo(spots[player].adj, player, true);
  const killedAt = hit.length + 1;
  script.push({ kind: 'strike', spot: player, order: killedAt, sure: true });
  const outcome: NightOutcome = { survived: false, caughtInOpen: false, killedAtOrder: killedAt, foundEvidence: false, clues: 0, notes: 0, seen: 0 };
  const plan: PurgePlan = { ranking: rankSpots(spots, killer), targets: [...hit, player], rage: null, nextInLine: null };
  return { plan, script, outcome };
}
