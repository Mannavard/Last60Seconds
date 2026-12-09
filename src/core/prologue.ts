/**
 * The prologue: the first minute of the game, played as a real victim. One house, always the same; the player
 * only picks where to hide. Then the hunt plays itself and always ends the same way: he works through a few
 * other hiding places, walks right past yours, stops a few steps on, turns back — and comes for you.
 */
import type { Killer } from '../data/traits';
import { rankSpots, type PurgePlan } from './killer';
import { buildPurgeScript, createNight, type NightOutcome, type NightState, type PurgeStep } from './night';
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
 * The places he hits before yours — six of them, long enough to believe he has gone past you: the nearest
 * the door first, and last the one closest to you on the far side (so his last walk takes him past you).
 * Never yours.
 */
function decoys(night: NightState, player: number): number[] {
  const { house, spots } = night;
  const fromDoor = distanceMap(house, house.entry);
  const far = (i: number) => spotDist(fromDoor, spots[i]);
  const others = spots.map((s) => s.index).filter((i) => i !== player && Number.isFinite(far(i))).sort((a, b) => far(a) - far(b));
  const picked = others.slice(0, 5);
  const mine = far(player);
  const atMe = distanceMap(house, spots[player].adj[0]);
  const beyond = others.filter((i) => !picked.includes(i) && far(i) > mine).sort((a, b) => spotDist(atMe, spots[a]) - spotDist(atMe, spots[b]));
  const third = beyond[0] ?? others.filter((i) => !picked.includes(i)).pop();
  if (third !== undefined) picked.push(third);
  return picked;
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
export function prologueHunt(night: NightState, killer: Killer, seed: string): PrologueHunt {
  const player = night.playerSpot!;
  const { house, spots } = night;
  const targets = decoys(night, player);
  const plan: PurgePlan = { ranking: rankSpots(spots, killer), targets, rage: null, nextInLine: null };
  const full = buildPurgeScript(new Rng(seed), night, plan, { killer });
  // Up to his last blow: he isn't leaving.
  const last = full.map((s) => s.kind).lastIndexOf('strike');
  const script = full.slice(0, last + 1);
  // Where he stands now.
  let pos: Point = house.entry;
  for (const st of script) if (st.kind === 'walk' && st.path.length) pos = st.path[st.path.length - 1];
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
