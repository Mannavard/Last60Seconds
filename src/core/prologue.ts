/**
 * The prologue: the first minute of the game, played as a real victim. One house, always the same; the player
 * only picks where to hide. Then the hunt plays itself and always ends the same way: he hacks through six
 * other hiding places one after another, walks off past yours as if leaving, stops, looks back — and comes for you.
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

/**
 * Where he stops on his way out: past your hiding place at a distance (4–6 steps from it), heading for the
 * door — as if he were leaving. The path there, from `from`.
 */
function wayOut(night: NightState, from: Point, player: number): Point[] | null {
  const { house, spots } = night;
  const near = spots[player].adj.map((p) => distanceMap(house, p));
  const dMe = (p: Point) => Math.min(...near.map((d) => (d[p.y][p.x] < 0 ? Infinity : d[p.y][p.x])));
  const dOut = distanceMap(house, house.entry);
  const dFrom = distanceMap(house, from);
  // The tile he passes you at: 3–5 steps off, on the way from where he is to the door.
  let pass: Point | null = null;
  let best = Infinity;
  for (let y = 0; y < house.h; y++) {
    for (let x = 0; x < house.w; x++) {
      if (!isWalkable(house, x, y) || dFrom[y][x] < 0 || dOut[y][x] < 0) continue;
      const m = dMe({ x, y });
      if (m < 3 || m > 5) continue;
      const score = dFrom[y][x] + dOut[y][x] + Math.abs(m - 4) * 2;
      if (score < best) {
        best = score;
        pass = { x, y };
      }
    }
  }
  if (!pass) return null;
  const toPass = findPath(house, from, [pass]) ?? [];
  const toDoor = findPath(house, pass, [house.entry]) ?? [];
  // On past it a few steps, getting farther from you — then he stops.
  const on: Point[] = [];
  for (const p of toDoor) {
    // Never closer than three steps: he is walking away from it, not up to it.
    if (on.length >= 4 || dMe(p) > 6 || dMe(p) < 3) break;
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
  const plan: PurgePlan = { ranking: rankSpots(spots, killer), targets, rage: null, nextInLine: null };
  // He breaks in…
  const script: PurgeStep[] = [{ kind: 'enter', at: house.entry }];
  // …and goes from one hiding place to the next. Most he hacks at once; some he checks first — leans in,
  // narrows his eyes, listens — and hacks anyway.
  const HOW: readonly ('stand' | 'sure' | 'check' | 'turn')[] = ['stand', 'sure', 'turn', 'sure', 'check', 'sure'];
  let pos: Point = house.entry;
  targets.forEach((t, k) => {
    const path = findPath(house, pos, spots[t].adj) ?? [];
    if (path.length) {
      script.push({ kind: 'walk', path, toward: t });
      pos = path[path.length - 1];
    }
    const how = HOW[k % HOW.length];
    if (how === 'turn') {
      // Stops, turns to it slowly, a short look — then the blow.
      script.push({ kind: 'notice', spot: t, startle: false });
      script.push({ kind: 'strike', spot: t, order: k + 1, doubt: 0.25 });
    } else if (how === 'check') script.push({ kind: 'strike', spot: t, order: k + 1, doubt: 0.5 });
    else script.push({ kind: 'strike', spot: t, order: k + 1, sure: how === 'sure' });
  });
  const order = targets.length + 1;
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
  return { plan: { ...plan, targets: [...targets, player] }, script, outcome };
}
