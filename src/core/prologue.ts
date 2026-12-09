/**
 * The prologue: the first minute of the game, played as a real victim. One house, always the same; the player
 * only picks where to hide. Then the hunt plays itself and always ends the same way: he hacks through the other
 * hiding places one after another (one he only looks over), walks off past yours as if leaving, stops, looks back — and comes for you.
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

/**
 * The places he hits before yours: six of them, each time the nearest one left — no detours, no coming
 * back. Never yours.
 */
function decoys(night: NightState, player: number): number[] {
  const { house, spots } = night;
  const left = new Set(spots.map((s) => s.index).filter((i) => i !== player));
  const route: number[] = [];
  let at = house.entry;
  while (route.length < 6 && left.size) {
    const d = distanceMap(house, at);
    let next = -1;
    for (const i of left) if (Number.isFinite(spotDist(d, spots[i])) && (next < 0 || spotDist(d, spots[i]) < spotDist(d, spots[next]))) next = i;
    if (next < 0) break;
    left.delete(next);
    route.push(next);
    const path = findPath(house, at, spots[next].adj);
    if (path?.length) at = path[path.length - 1];
  }
  return route;
}

/** Your room (the rooms in front of your hiding place) and how many steps a tile is from it. */
function yourRoom(night: NightState, player: number) {
  const { house, spots } = night;
  const roomAt = (p: Point) => house.roomOf[p.y]?.[p.x] ?? -1;
  const rooms = new Set(spots[player].adj.map(roomAt).filter((r) => r >= 0));
  const near = spots[player].adj.map((p) => distanceMap(house, p));
  return {
    /** In your room: from here the torch can fall on your place (never through a wall). */
    inside: (p: Point) => rooms.has(roomAt(p)),
    dMe: (p: Point) => Math.min(...near.map((d) => (d[p.y][p.x] < 0 ? Infinity : d[p.y][p.x]))),
  };
}

/**
 * Where he stops on his way out: past your hiding place at a distance, heading for the door — as if he
 * were leaving — and always still in your room, before he steps out of it, so that when he turns round
 * the torch falls on your place and not on a wall. The path there, from `from`.
 */
function wayOut(night: NightState, from: Point, player: number): Point[] | null {
  const { house } = night;
  const { inside, dMe } = yourRoom(night, player);
  const dOut = distanceMap(house, house.entry);
  const dFrom = distanceMap(house, from);
  // The tile he passes you at: in your room, ideally 3–5 steps off, on the way from where he is to the door.
  let pass: Point | null = null;
  let best = Infinity;
  for (let y = 0; y < house.h; y++) {
    for (let x = 0; x < house.w; x++) {
      const p = { x, y };
      if (!isWalkable(house, x, y) || dFrom[y][x] < 0 || dOut[y][x] < 0 || !inside(p)) continue;
      const m = dMe(p);
      if (m < 2) continue;
      const score = dFrom[y][x] + dOut[y][x] + (m < 3 || m > 5 ? 20 : 0) + Math.abs(m - 4) * 2;
      if (score < best) {
        best = score;
        pass = p;
      }
    }
  }
  if (!pass) return null;
  const toPass = findPath(house, from, [pass]) ?? [];
  const toDoor = findPath(house, pass, [house.entry]) ?? [];
  // On past it a few steps, getting farther from you — and he stops before he leaves your room.
  const on: Point[] = [];
  for (const p of toDoor) {
    // Never closer than three steps: he is walking away from it, not up to it.
    if (on.length >= 4 || !inside(p) || dMe(p) > 6 || dMe(p) < 3) break;
    on.push(p);
  }
  return [...toPass, ...on];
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
  const targets = decoys(night, player);
  // He breaks in…
  const script: PurgeStep[] = [{ kind: 'enter', at: house.entry }];
  // …and goes from one hiding place to the next. Most he hacks at once; some he checks first — leans in,
  // narrows his eyes, listens — and hacks anyway. One he looks over and leaves alone; at another he
  // raises the axe and holds it a moment, as if thinking it over.
  const HOW: readonly ('stand' | 'sure' | 'check' | 'turn' | 'spare' | 'hold')[] = ['stand', 'sure', 'turn', 'spare', 'check', 'hold'];
  let pos: Point = house.entry;
  const hit: number[] = [];
  const nth = (t: number) => (hit.push(t), hit.length);
  // On his first pass, going through your room, he stops 3–6 steps from your place, turns to it, the torch
  // on it, stands and thinks — and goes on. He comes back for it only at the very end. If his way never
  // takes him into your room, he doesn't look: never through a wall.
  const { inside, dMe } = yourRoom(night, player);
  let looked = false;
  targets.forEach((t, k) => {
    const path = findPath(house, pos, spots[t].adj) ?? [];
    const i = looked || k === targets.length - 1 ? -1 : path.findIndex((p) => inside(p) && dMe(p) >= 3 && dMe(p) <= 6);
    if (i >= 0) {
      looked = true;
      script.push({ kind: 'walk', path: path.slice(0, i + 1), toward: t });
      script.push({ kind: 'notice', spot: player, startle: false });
      script.push({ kind: 'idle', ms: 1800 });
      if (i + 1 < path.length) script.push({ kind: 'walk', path: path.slice(i + 1), toward: t });
    } else if (path.length) script.push({ kind: 'walk', path, toward: t });
    if (path.length) pos = path[path.length - 1];
    const how = HOW[k % HOW.length];
    if (how === 'turn') {
      // Stops, turns to it slowly, a short look — then the blow.
      script.push({ kind: 'notice', spot: t, startle: false });
      script.push({ kind: 'strike', spot: t, order: nth(t), doubt: 0.25 });
    } else if (how === 'spare') script.push({ kind: 'sniff', spot: t, doubt: 0.5 });
    else if (how === 'hold') {
      // He stops dead in front of it… a moment… and hacks.
      script.push({ kind: 'idle', ms: 1100 });
      script.push({ kind: 'strike', spot: t, order: nth(t), sure: true });
    } else if (how === 'check') script.push({ kind: 'strike', spot: t, order: nth(t), doubt: 0.5 });
    else script.push({ kind: 'strike', spot: t, order: nth(t), sure: how === 'sure' });
  });
  const order = hit.length + 1;
  // As if leaving: past your place at a distance, a few steps on — he stops, slowly turns to look at it,
  // narrows his eyes… and comes at it fast.
  const out = wayOut(night, pos, player);
  const stop = out && out.length ? out[out.length - 1] : pos;
  if (out && out.length) script.push({ kind: 'walk', path: out, toward: 'exit' });
  script.push({ kind: 'lookback', spot: player, slow: true });
  const back = findPath(house, stop, spots[player].adj) ?? [];
  if (back.length) script.push({ kind: 'walk', path: back, toward: player, dash: true });
  script.push({ kind: 'strike', spot: player, order, sure: true });
  const outcome: NightOutcome = { survived: false, caughtInOpen: false, killedAtOrder: order, foundEvidence: false, clues: 0, notes: 0, seen: 0 };
  const plan: PurgePlan = { ranking: rankSpots(spots, killer), targets: [...hit, player], rage: null, nextInLine: null };
  return { plan, script, outcome };
}
