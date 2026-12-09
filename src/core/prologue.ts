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

/** A tile a few steps past `at`, going on away from `from`: where he stops after passing you. */
function pastPoint(night: NightState, at: Point, from: Point): Point | null {
  const { house } = night;
  const dAt = distanceMap(house, at);
  const dFrom = distanceMap(house, from);
  const base = dFrom[at.y][at.x];
  let best: Point | null = null;
  let bestScore = Infinity;
  for (let y = 0; y < house.h; y++) {
    for (let x = 0; x < house.w; x++) {
      if (!isWalkable(house, x, y)) continue;
      const d = dAt[y][x];
      if (d < 2 || d > 3 || dFrom[y][x] <= base + 1) continue;
      // Straight on, not round a corner: the farther from where he came, the better.
      const score = d - dFrom[y][x] * 0.5;
      if (score < bestScore) {
        bestScore = score;
        best = { x, y };
      }
    }
  }
  return best;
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
  const toMe = findPath(house, pos, spots[player].adj) ?? [];
  const beside = toMe.length ? toMe[toMe.length - 1] : pos;
  const past = pastPoint(night, beside, pos);
  const on = past ? findPath(house, beside, [past]) : null;
  if (on && on.length) {
    // Right past you, a couple of steps on — he stops, slowly turns back, narrows his eyes… and in two
    // quick steps he is there.
    script.push({ kind: 'walk', path: [...toMe, ...on], toward: player });
    script.push({ kind: 'lookback', spot: player, slow: true });
    const back = findPath(house, on[on.length - 1], spots[player].adj) ?? [];
    if (back.length) script.push({ kind: 'walk', path: back, toward: player, rush: true });
  } else if (toMe.length >= 4) {
    // A dead end — nothing to walk past: he comes in, stops two steps short with his back half to it…
    // turns, slowly — and two quick steps.
    const stop = toMe.length - 3;
    script.push({ kind: 'walk', path: toMe.slice(0, stop + 1), toward: player });
    script.push({ kind: 'lookback', spot: player, slow: true });
    script.push({ kind: 'walk', path: toMe.slice(stop + 1), toward: player, rush: true });
  } else if (toMe.length) {
    script.push({ kind: 'walk', path: toMe, toward: player, rush: true });
  }
  script.push({ kind: 'strike', spot: player, order, sure: true });
  const outcome: NightOutcome = { survived: false, caughtInOpen: false, killedAtOrder: order, foundEvidence: false, clues: 0, notes: 0, seen: 0 };
  return { plan: { ...plan, targets: [...targets, player] }, script, outcome };
}
