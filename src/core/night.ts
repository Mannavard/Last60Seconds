import { BALANCE } from '../data/balance';
import { BASE_POOL, LAYERS, TRAITS, type Killer, type LayerId, type TraitDef, type TraitPool } from '../data/traits';
import type { TagId } from '../data/tags';
import { generateHouse } from './house';
import { planPurge, type PurgePlan } from './killer';
import { morningTraces, observe, witness } from './observe';
import { distanceMap, findPath } from './path';
import type { Rng } from './rng';
import type { House, NightSpot, Orientation, Point } from './types';

/** A sign heard behind the door while he comes up (Part 36). */
export interface Rumor {
  layer: LayerId;
  traitId: string;
  text: string;
  /** What it means for where to hide. */
  hint: string;
  /** Hidden from the player: does it describe the real killer? */
  truthful: boolean;
  /** Shown as certain (e.g. from a perk). Always truthful. */
  sure: boolean;
}

export interface NightState {
  house: House;
  spots: NightSpot[];
  /** Hidden until searched: any spot, not tied to danger. */
  evidenceIndex: number;
  /** Spots the player has searched tonight. */
  searched: number[];
  foundEvidence: boolean;
  rumors: Rumor[];
  playerSpot: number | null;
  /** How many spots he checks tonight, before his habit adjusts it. */
  clearCount: number;
  /** Observations kept when killed in a spot. */
  deadSeen: number;
  /** A paper found tonight stays yours even if he gets you (easy / normal). */
  keepEvidence: boolean;
}

export interface NightOptions {
  orientation?: Orientation;
  /** 1-based night of the case: later nights are more dangerous. */
  night?: number;
  /** Signs at the door tonight (default BALANCE.doorSigns). */
  rumorCount?: number;
  /** Signs on top of tonight's count (perks). */
  extraRumors?: number;
  /** Which layers the signs come from, in order (the lesson); random otherwise. */
  signLayers?: readonly LayerId[];
  /** Keep a found paper when killed (default true; lost on hard). */
  keepEvidence?: boolean;
  /** Observations kept when killed in a spot (perk). */
  deadSeen?: number;
  /** Traits a lying rumour may name. */
  pool?: TraitPool;
  /** Chance a rumour is true (threat levels lower it). */
  rumorTruth?: number;
  /** Extra checks per night (threat levels). */
  extraChecks?: number;
  sureRumors?: number;
}

export function createNight(rng: Rng, killer: Killer, opts: NightOptions = {}): NightState {
  const house = generateHouse(rng.fork('house'), opts.orientation ?? 'landscape');
  const r = rng.fork('night');
  const spots: NightSpot[] = house.spots.map((s) => ({
    ...s,
    tags: new Set<TagId>(s.template.tags),
    addedTags: new Set<TagId>(),
    noise: r.int(0, BALANCE.noiseMax),
  }));
  const evidenceIndex = r.int(0, spots.length - 1);
  const k = Math.min(Math.max((opts.night ?? 2) - 1, 0), BALANCE.clearByNight.length - 1);
  const rumors = makeRumors(
    r, killer, opts.rumorCount ?? Math.max(0, BALANCE.doorSigns + (opts.extraRumors ?? 0)), opts.sureRumors ?? 0,
    opts.pool ?? BASE_POOL, opts.rumorTruth ?? BALANCE.rumorTruth, opts.signLayers,
  );
  return {
    house, spots, evidenceIndex, rumors, playerSpot: null, clearCount: BALANCE.clearByNight[k] + (opts.extraChecks ?? 0), searched: [], foundEvidence: false,
    deadSeen: opts.deadSeen ?? BALANCE.observationsDead, keepEvidence: opts.keepEvidence ?? true,
  };
}

/**
 * Signs at the door from different layers: only part of him, never the whole profile.
 * Each is heard right with `rumorTruth` chance (a sound can be misheard); "sure" ones always right.
 */
export function makeRumors(
  rng: Rng, killer: Killer, count: number, sure = 0, pool: TraitPool = BASE_POOL, truth: number = BALANCE.rumorTruth, order?: readonly LayerId[],
): Rumor[] {
  const shuffled = rng.shuffle(LAYERS);
  const layers = order ? [...order, ...shuffled.filter((l) => !order.includes(l))] : shuffled;
  const out: Rumor[] = [];
  for (let i = 0; i < Math.min(count + sure, layers.length); i++) {
    const layer = layers[i];
    const isSure = i >= count;
    const truthful = isSure || rng.chance(truth);
    const ids = pool[layer] as readonly string[];
    const real = killer[layer] as string;
    const traitId = truthful ? real : rng.pick(ids.filter((id) => id !== real));
    const def = (TRAITS[layer] as Record<string, TraitDef>)[traitId];
    out.push({ layer, traitId, text: rng.pick(def.rumors), hint: def.doorHint, truthful, sure: isSure });
  }
  return out;
}

export function hide(night: NightState, spotIndex: number): void {
  if (spotIndex < 0 || spotIndex >= night.spots.length) throw new Error(`hide: bad spot ${spotIndex}`);
  night.playerSpot = spotIndex;
}

/** Decoy gadget: all [noise] moves to one spot. */
export function applyDecoy(night: NightState, spotIndex: number): void {
  for (const s of night.spots) {
    s.tags.delete('noise');
    s.addedTags.delete('noise');
  }
  night.spots[spotIndex].tags.add('noise');
  night.spots[spotIndex].addedTags.add('noise');
}

/** Things you can do to a spot during recon, to steer where he goes. */
export type ReconAction = 'radio' | 'light' | 'window' | 'water';

export const RECON_ACTIONS: Record<ReconAction, { label: string; done: string }> = {
  radio: { label: 'РАДИО', done: 'Включил радио — теперь шумно только здесь.' },
  light: { label: 'СВЕТ', done: 'Щёлкнул светом.' },
  window: { label: 'ОКНО', done: 'Распахнул окно — тут всё на виду.' },
  water: { label: 'ВОДА', done: 'Разлил воду — тут мокро.' },
};

function addTag(spot: NightSpot, tag: TagId): void {
  spot.tags.add(tag);
  spot.addedTags.add(tag);
}

/** Change a spot's tags: radio steals all [noise], light swaps [dark]↔[light], window adds [open], water adds [water]. */
export function applyAction(night: NightState, kind: ReconAction, spotIndex: number): void {
  const spot = night.spots[spotIndex];
  if (!spot) throw new Error(`applyAction: bad spot ${spotIndex}`);
  if (kind === 'radio') applyDecoy(night, spotIndex);
  else if (kind === 'light') {
    if (spot.tags.has('light')) {
      spot.tags.delete('light');
      spot.addedTags.delete('light');
      addTag(spot, 'dark');
    } else {
      spot.tags.delete('dark');
      spot.addedTags.delete('dark');
      addTag(spot, 'light');
    }
  } else if (kind === 'window') addTag(spot, 'open');
  else addTag(spot, 'water');
}

/** Search a spot for evidence. Returns true if the evidence was there. */
export function search(night: NightState, spotIndex: number): boolean {
  if (spotIndex < 0 || spotIndex >= night.spots.length) throw new Error(`search: bad spot ${spotIndex}`);
  if (!night.searched.includes(spotIndex)) night.searched.push(spotIndex);
  night.spots[spotIndex].touched = true;
  if (spotIndex === night.evidenceIndex) night.foundEvidence = true;
  return spotIndex === night.evidenceIndex;
}

/** UV gadget: the room with traces — the evidence is somewhere in it. */
export function tracesRoom(night: NightState): number {
  return night.spots[night.evidenceIndex].roomId;
}

/* ---------- Purge script: what the animation plays ---------- */

export type PurgeStep =
  | { kind: 'enter'; at: Point }
  | { kind: 'walk'; path: Point[]; toward: number | 'exit' }
  | { kind: 'sniff'; spot: number }
  | { kind: 'strike'; spot: number; order: number; throughWall: boolean }
  | { kind: 'leave' };

/**
 * Turns a plan into concrete movement: walks between spots, fake-out stops ("sniff")
 * at spots he won't clear (biased toward the player's spot for suspense), strikes, exit.
 */
export function buildPurgeScript(rng: Rng, night: NightState, plan: PurgePlan): PurgeStep[] {
  const { house, spots } = night;
  const steps: PurgeStep[] = [{ kind: 'enter', at: house.entry }];
  let pos: Point = house.entry;
  const visited = new Set<number>();
  let detours = 0;

  const walkTo = (goals: Point[], toward: number | 'exit') => {
    const path = findPath(house, pos, goals);
    if (path === null) throw new Error(`buildPurgeScript: unreachable ${String(toward)}`);
    if (path.length) {
      steps.push({ kind: 'walk', path, toward });
      pos = path[path.length - 1];
    }
  };

  plan.targets.forEach((t, k) => {
    const throughWall = t === plan.throughWall;
    if (!throughWall) {
      const { max, chance, playerBias, maxExtra } = BALANCE.detour;
      if (detours < max && rng.chance(chance)) {
        // Only a spot on his way (or one that's making noise — he heard it) is worth a look;
        // he never crosses the house just to glance at a spot and walk back.
        const here = distanceMap(house, pos);
        const toT = spotDist(here, spots[t]);
        const cand = spots
          .map((s) => s.index)
          .filter((i) => !plan.targets.includes(i) && !visited.has(i))
          .filter((i) => {
            const s = spots[i];
            if (s.tags.has('noise')) return true;
            const there = findPath(house, pos, s.adj);
            if (there === null) return false;
            const end = there.length ? there[there.length - 1] : pos;
            return there.length + spotDist(distanceMap(house, end), spots[t]) - toT <= maxExtra;
          });
        if (cand.length) {
          const player = night.playerSpot;
          const d = player !== null && cand.includes(player) && rng.chance(playerBias) ? player : rng.pick(cand);
          visited.add(d);
          detours++;
          walkTo(spots[d].adj, d);
          steps.push({ kind: 'sniff', spot: d });
        }
      }
      walkTo(spots[t].adj, t);
    }
    steps.push({ kind: 'strike', spot: t, order: k + 1, throughWall });
  });

  walkTo([house.entry], 'exit');
  steps.push({ kind: 'leave' });
  return steps;
}

/** Steps from the distance map's origin to the nearest tile next to a spot. */
function spotDist(dist: number[][], s: NightSpot): number {
  return Math.min(...s.adj.map((p) => (dist[p.y][p.x] < 0 ? Infinity : dist[p.y][p.x])));
}

/* ---------- Outcome ---------- */

export interface NightOutcome {
  survived: boolean;
  /** Didn't pick a spot before he came in. */
  caughtInOpen: boolean;
  /** 1-based strike order that killed the player, if any. */
  killedAtOrder: number | null;
  foundEvidence: boolean;
  /** Papers earned tonight: the ✉ found in a search (lost on death when `keepEvidence` is off). */
  clues: number;
  /** How many observations the player keeps: the whole purge if alive, his first move if killed in a spot. */
  seen: number;
}

export function resolveNight(night: NightState, plan: PurgePlan): NightOutcome {
  const p = night.playerSpot;
  // A paper found during the search is yours even if he gets you afterwards — except on hard.
  const foundEvidence = night.foundEvidence;
  const clues = foundEvidence ? 1 : 0;
  const deadClues = night.keepEvidence ? clues : 0;
  if (p === null) return { survived: false, caughtInOpen: true, killedAtOrder: null, foundEvidence, clues: deadClues, seen: 0 };
  const at = plan.targets.indexOf(p);
  if (at >= 0) {
    return { survived: false, caughtInOpen: false, killedAtOrder: at + 1, foundEvidence, clues: deadClues, seen: night.deadSeen };
  }
  return { survived: true, caughtInOpen: false, killedAtOrder: null, foundEvidence, clues, seen: BALANCE.observationsAlive };
}

/**
 * Convenience: plan + script + outcome + what the player saw, for the current hiding choice.
 * Survivors keep what he did with the spots, what he was seen doing inside and the morning
 * inspection; the dead keep one thing — the weapon, if it was the last thing they saw.
 */
export function runPurge(rng: Rng, night: NightState, killer: Killer) {
  const plan = planPurge(night.spots, killer, { clearCount: night.clearCount, house: night.house });
  const script = buildPurgeScript(rng, night, plan);
  const outcome = resolveNight(night, plan);
  const seen = witness(rng.fork('witness'), night.spots, killer, plan, script, night.playerSpot);
  let observations = observe(rng.fork('observe'), night.spots, killer, plan, outcome.seen);
  if (outcome.survived) observations = [...observations, ...seen, ...morningTraces(rng.fork('traces'), killer)];
  else if (!outcome.caughtInOpen && outcome.seen > 0) {
    const last = seen.find((o) => o.kind === 'weapon' && o.spot?.num === (night.playerSpot ?? -1) + 1);
    if (last) observations = [last, ...observations].slice(0, outcome.seen);
  }
  return { plan, script, outcome, observations };
}
