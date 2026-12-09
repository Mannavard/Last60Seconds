import { BALANCE } from '../data/balance';
import { BASE_POOL, LAYERS, TRAITS, type Killer, type LayerId, type TraitDef, type TraitPool } from '../data/traits';
import type { TagId } from '../data/tags';
import { generateHouse } from './house';
import { planPurge, type PurgePlan } from './killer';
import { looksSeen, morningTraces, observe, witness, type KillerLooks, type Observation } from './observe';
import { chooseFires, resolveFire, type FireFate, type FireResult, type Ignition } from './fire';
import { chooseLair, tellFor } from './intruder';
import { AMBUSH_SEEN, LAIR_TRACE } from '../data/intruder';
import { distanceMap, findPath, isWalkable } from './path';
import { SUSPICION } from '../data/gait';
import { shapeSeenClose } from './sight';
import type { Rng } from './rng';
import type { Scene } from './court';
import type { Blood, SceneKind, ScenePiece } from '../data/court';
import { reaction, type Lure } from './lures';
import type { LureAct, LureState } from '../data/lures';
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
  /** The second find: a note about someone's fear (Part 47); null when the case has none left. */
  noteIndex: number | null;
  foundNote: boolean;
  rumors: Rumor[];
  playerSpot: number | null;
  /** How many spots he checks tonight, before his habit adjusts it. */
  clearCount: number;
  /** Observations kept when killed in a spot. */
  deadSeen: number;
  /** A paper found tonight stays yours even if he gets you (easy / normal). */
  keepEvidence: boolean;
  /** He was in the house all along, hiding in this spot (Part 46); null on an ordinary night. */
  lair: number | null;
  /** Spots that something odd points at (lair nights): his own, once you searched next to it. */
  odd: number[];
  /** The "someone else is in the house" tell was already found tonight. */
  houseTold: boolean;
  /** You opened his hiding place. */
  ambushed: boolean;
  /** What he does in the house before leaving (core/court.ts); none in the lesson and on old saves. */
  scene?: Scene | null;
  /** The victim's blood group tonight (what the lab tells a trace of his from). */
  victim?: Blood;
  /** Things about the house that may catch his eye on his way (core/lures.ts); none in the lesson and on old saves. */
  lures?: Lure[];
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
  /** A second find tonight: a note about someone's fear (only while the case has notes left). */
  note?: boolean;
  /** Observations kept when killed in a spot (perk). */
  deadSeen?: number;
  /** Traits a lying rumour may name. */
  pool?: TraitPool;
  /** Chance a rumour is true (threat levels lower it). */
  rumorTruth?: number;
  /** Extra checks per night (threat levels). */
  extraChecks?: number;
  sureRumors?: number;
  /** Layers a gadget shows for sure at the door. */
  sureLayers?: readonly LayerId[];
  /** He's been hiding inside the house all along (Part 46). */
  inside?: boolean;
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
    opts.pool ?? BASE_POOL, opts.rumorTruth ?? BALANCE.rumorTruth, opts.signLayers, opts.sureLayers, opts.inside,
  );
  // A fork of its own, so a lair night's house and signs are the same as an ordinary one's.
  const lair = opts.inside ? chooseLair(rng.fork('lair'), spots, killer, evidenceIndex) : null;
  // Its own fork too: a night with a note keeps the house, the paper and the signs of one without.
  const noteIndex = opts.note
    ? rng.fork('note').pick(spots.map((s) => s.index).filter((i) => i !== evidenceIndex && i !== lair))
    : null;
  return {
    house, spots, evidenceIndex, noteIndex, foundNote: false, rumors, playerSpot: null, clearCount: BALANCE.clearByNight[k] + (opts.extraChecks ?? 0), searched: [], foundEvidence: false,
    deadSeen: opts.deadSeen ?? BALANCE.observationsDead, keepEvidence: opts.keepEvidence ?? true,
    lair, odd: [], houseTold: false, ambushed: false,
  };
}

/**
 * Signs at the door from different layers: only part of him, never the whole profile.
 * Each is heard right with `rumorTruth` chance (a sound can be misheard); "sure" ones always right.
 */
export function makeRumors(
  rng: Rng, killer: Killer, count: number, sure = 0, pool: TraitPool = BASE_POOL, truth: number = BALANCE.rumorTruth, order?: readonly LayerId[],
  sureLayers: readonly LayerId[] = [], inside = false,
): Rumor[] {
  const shuffled = rng.shuffle(LAYERS);
  const first = [...sureLayers, ...(order ?? []).filter((l) => !sureLayers.includes(l))];
  const layers = [...first, ...shuffled.filter((l) => !first.includes(l))];
  const out: Rumor[] = [];
  for (let i = 0; i < Math.min(count + sure + sureLayers.length, layers.length); i++) {
    const layer = layers[i];
    const gadget = i < sureLayers.length;
    // A sound that can't be misheard tonight (the lesson, a perk) is shown as sure, not «не уверен».
    const isSure = gadget || i >= count + sureLayers.length || truth >= 1;
    const truthful = isSure || rng.chance(truth);
    const ids = pool[layer] as readonly string[];
    const real = killer[layer] as string;
    const traitId = truthful ? real : rng.pick(ids.filter((id) => id !== real));
    const def = (TRAITS[layer] as Record<string, TraitDef>)[traitId];
    out.push({ layer, traitId, text: inside ? rng.pick(def.inside) : gadget ? gadgetSign(layer, traitId, def) : rng.pick(def.rumors), hint: def.doorHint, truthful, sure: isSure });
  }
  return out;
}

/** What a gadget shows at the door: the weapon through the peephole, his fear on the entrance camera. */
const CAMERA: Record<string, string> = {
  lame: 'хромает, тяжело опирается на перила.',
  claustro: 'у лифта постоял — и пошёл пешком.',
  hydro: 'обошёл лужу у подъезда по самому краю.',
  nycto: 'прежде чем войти, включил свет в подъезде.',
};
function gadgetSign(layer: LayerId, traitId: string, def: TraitDef): string {
  if (layer === 'tool') return `В глазок: ${def.seen}`;
  if (layer === 'phobia') return `Камера у подъезда, 23:47: ${CAMERA[traitId] ?? def.rumors[0]}`;
  return def.rumors[0];
}

export function hide(night: NightState, spotIndex: number): void {
  if (spotIndex < 0 || spotIndex >= night.spots.length) throw new Error(`hide: bad spot ${spotIndex}`);
  night.playerSpot = spotIndex;
}

/**
 * Search a spot for evidence. Returns true if the evidence was there.
 * On a lair night, opening his hiding place sets `ambushed` — he was in there.
 */
export function search(night: NightState, spotIndex: number): boolean {
  if (spotIndex < 0 || spotIndex >= night.spots.length) throw new Error(`search: bad spot ${spotIndex}`);
  if (spotIndex === night.lair) {
    night.ambushed = true;
    return false;
  }
  if (!night.searched.includes(spotIndex)) night.searched.push(spotIndex);
  night.spots[spotIndex].touched = true;
  if (spotIndex === night.evidenceIndex) night.foundEvidence = true;
  if (spotIndex === night.noteIndex) night.foundNote = true;
  return spotIndex === night.evidenceIndex;
}

/** What lies in a spot: the paper, the note or nothing. */
export function findAt(night: NightState, spotIndex: number): 'evidence' | 'note' | null {
  return spotIndex === night.evidenceIndex ? 'evidence' : spotIndex === night.noteIndex ? 'note' : null;
}

/** Everything hidden in the house tonight is found: nothing left to search for. */
export function allFound(night: NightState): boolean {
  return night.foundEvidence && (night.noteIndex === null || night.foundNote);
}

/**
 * An empty search on a lair night: something about him (Part 46), or null.
 * Remembers it, so the map can mark the spot and the house tell is found only once.
 */
export function noticeOdd(rng: Rng, night: NightState, spotIndex: number): { text: string; strong: boolean } | null {
  if (night.lair === null || spotIndex === night.lair) return null;
  const tell = tellFor(rng, night.spots, night.lair, spotIndex, night.houseTold);
  if (!tell) return null;
  if (!tell.strong) night.houseTold = true;
  // What you noticed is about his spot, not the one you searched: that's the one the map marks.
  else if (!night.odd.includes(night.lair)) night.odd.push(night.lair);
  return tell;
}

/** UV gadget: the room with traces — the evidence is somewhere in it. */
export function tracesRoom(night: NightState): number {
  return night.spots[night.evidenceIndex].roomId;
}

/* ---------- Purge script: what the animation plays ---------- */

export type PurgeStep =
  | { kind: 'enter'; at: Point }
  /** He comes out of his hiding place (a lair night). */
  | { kind: 'emerge'; spot: number; at: Point }
  /** The arsonist splashes a spot and sets it alight; `tick` on the fire clock (fire.ts). */
  | { kind: 'ignite'; spot: number; tick: number }
  /**
   * `rush`: he runs the last tiles (the brawler). `beats`: where he stops on the way and why —
   * presentation only, the outcome never depends on them.
   */
  | { kind: 'walk'; path: Point[]; toward: number | 'exit'; rush?: boolean; creep?: boolean; beats?: WalkBeat[]; dash?: boolean }
  /**
   * «Подозрение»: he stops dead, the torch on a spot; `startle` — a jolt (not the pedant's calm turn).
   * A `creep` walk up to it follows, then he leans in and thinks (`doubt` on the sniff / doubt / strike).
   */
  | { kind: 'notice'; spot: number; startle: boolean }
  /** A stop at a spot he won't hit. `doubt` 0..1: he leaned in and thought — longer the nearer it came to his list. */
  | { kind: 'sniff'; spot: number; doubt?: number }
  /** He leans in at a spot he WILL hit — and walks off, as if he let it go (a lookback and the blow follow). */
  | { kind: 'doubt'; spot: number; doubt: number }
  /** The double take: a few steps off he turns back, the torch on it again. */
  | { kind: 'lookback'; spot: number; slow?: boolean }
  /** The brawler stands in the hall first, between you and the door. */
  | { kind: 'block' }
  /** The returner walks out of the house… */
  | { kind: 'out' }
  /** …and comes back in. */
  | { kind: 'back'; at: Point }
  /**
   * `rage`: the sadist's fit — this blow follows the one before it without a pause.
   * `doubt`: he leaned in and thought first; `sure`: back from a double take, he doesn't think again.
   */
  | { kind: 'strike'; spot: number; order: number; rage?: boolean; doubt?: number; sure?: boolean }
  /**
   * On his way something about the house caught him (core/lures.ts): `touch` — he stops and handles it;
   * `brush` — knocks it in passing; `look` — stops and only looks it over. `after`: how it is now.
   */
  | { kind: 'lure'; lure: number; act: LureAct; after?: LureState }
  /** Before leaving he does his thing at a piece of furniture (core/court.ts): the hunt is over. */
  | { kind: 'scene'; what: SceneKind; piece: ScenePiece }
  /** He stands still where he is for `ms` (the prologue's quiet stretches). */
  | { kind: 'idle'; ms: number }
  /** `tick`: on the fire clock, when there is a fire. */
  | { kind: 'leave'; tick?: number };

/**
 * A stop on his way (before tile `at` of the path):
 *  - threshold: first time into a room — he stands in the doorway and looks around;
 *  - light: afraid of the dark — he switches the room's light on first;
 *  - balk: the room holds what he fears (tight places, water) — he hesitates, half a step back;
 *  - listen: he freezes mid-step (the listener longest; the sadist in short twitches);
 *  - glance: he looks back over his shoulder (the returner).
 */
export type BeatKind = 'threshold' | 'light' | 'balk' | 'listen' | 'glance';
export interface WalkBeat {
  at: number;
  what: BeatKind;
  /** The room he is stepping into (threshold / light / balk). */
  room?: number;
}

export interface ScriptOptions {
  /** He sets the house on fire on his way out. */
  arson?: boolean;
  /** Who walks: his habits, senses and fears shape the stops on his way. */
  killer?: Killer;
}

/** Fears that make him balk at a room's threshold, by the spot tags in it. */
const BALK_TAGS: Partial<Record<Killer['phobia'], TagId>> = { claustro: 'tight', hydro: 'water' };

/**
 * Turns a plan into concrete movement: walks between spots, fake-out stops ("sniff")
 * at spots he won't clear (biased toward the player's spot for suspense), strikes, exit.
 */
export function buildPurgeScript(rng: Rng, night: NightState, plan: PurgePlan, opts: ScriptOptions = {}): PurgeStep[] {
  const { house, spots } = night;
  const lair = night.lair;
  // On a lair night he doesn't come in: he climbs out of his hiding place.
  let pos: Point = lair !== null ? spots[lair].adj[0] : house.entry;
  const steps: PurgeStep[] = [lair !== null ? { kind: 'emerge', spot: lair, at: pos } : { kind: 'enter', at: pos }];
  const visited = new Set<number>(lair !== null ? [lair] : []);
  let detours = 0;
  // The fire clock starts at the first fire; until then it doesn't run.
  let clock: number | null = null;
  const killer = opts.killer;
  const pattern = killer?.pattern;
  // Its own stream: the stops on his way never change where he goes.
  const g = rng.fork('gait');
  const entered = new Set<number>();
  const roomAt = (p: Point) => house.roomOf[p.y]?.[p.x] ?? -1;
  if (roomAt(pos) >= 0) entered.add(roomAt(pos));
  if (killer && lair === null && pattern === 'brawler') steps.push({ kind: 'block' });

  /**
   * Where a stop mid-walk looks natural: he's walking straight (no turn right here) with open floor
   * ahead — not freezing nose to a wall or in the corner he turns at. He stands on path[i - 1].
   */
  const clear = (path: Point[], i: number): boolean => {
    if (i < 2 || i >= path.length) return false;
    const a = path[i - 1];
    const d = { x: path[i].x - a.x, y: path[i].y - a.y };
    // Walking (near enough) straight: the step before swings at most 45° from this one.
    const turn = Math.abs(a.x - path[i - 2].x - d.x) + Math.abs(a.y - path[i - 2].y - d.y);
    return turn <= 1 && isWalkable(house, a.x + d.x, a.y + d.y) && isWalkable(house, a.x + 2 * d.x, a.y + 2 * d.y);
  };

  /** `out`: on his way out of the house, done with it — no more looking the rooms over. */
  const beatsOn = (path: Point[], out = false): WalkBeat[] => {
    if (!killer) return [];
    const beats: WalkBeat[] = [];
    const listen = out ? 0 : killer.sense === 'ear' ? 0.07 : pattern === 'sadist' ? 0.06 : pattern === 'pedant' ? 0 : 0.025;
    let room = roomAt(pos);
    path.forEach((p, i) => {
      const r = roomAt(p);
      if (r >= 0 && r !== room && !entered.has(r)) {
        entered.add(r);
        const fear = BALK_TAGS[killer.phobia];
        const what: BeatKind | null = killer.phobia === 'nycto' ? 'light'
          : fear && spots.some((s) => s.roomId === r && s.tags.has(fear)) ? 'balk'
          // Night vision needs no look around: he already sees the room.
          : killer.sense === 'night' ? null
          : out ? null
          : 'threshold';
        // The switch and the fear are at the door; to look the room over he steps into it first
        // (up to two tiles in), so the torch goes over the room — not back into the doorway.
        let at = i;
        if (what === 'threshold') for (let k = 2; k >= 1; k--) {
          if (i + k < path.length && path.slice(i, i + k).every((q) => roomAt(q) === r)) {
            at = i + k;
            break;
          }
        }
        if (what) beats.push({ at, what, room: r });
      } else if (i > 1 && i < path.length - 2 && !beats.some((b) => b.at === i) && g.chance(listen) && clear(path, i)) beats.push({ at: i, what: 'listen' });
      if (r >= 0) room = r;
    });
    if (pattern === 'returner' && path.length > 6 && g.chance(0.45)) {
      const at = g.int(2, path.length - 3);
      if (clear(path, at) && !beats.some((b) => b.at === at)) beats.push({ at, what: 'glance' });
    }
    return beats.sort((a, b) => a.at - b.at);
  };

  /* Things about the house (core/lures.ts): its own stream too — he still goes where he was going. */
  const lr = rng.fork('lures');
  const lures = killer ? night.lures ?? [] : [];
  const tried = new Set<number>();
  let touches = 0;
  let looks = 0;
  const near = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  /**
   * The first thing on this path that he reacts to: where on it (he stands on path[at], or steps aside to
   * `aside` first), what and how. Each thing is weighed once a night, the first time he passes it.
   */
  const lureOn = (path: Point[], rush: boolean): { at: number; lure: number; aside: Point[] | null; act: LureAct; after?: LureState } | null => {
    const L = BALANCE.lures;
    for (let i = 1; i < path.length - 1; i++) {
      for (const [li, lure] of lures.entries()) {
        if (tried.has(li)) continue;
        const touchAt = lure.adj.find((a) => near(a, path[i]) === 0);
        // A step or two aside to reach it — never more: he doesn't cross the room for it.
        const close = touchAt ? null : lure.adj.find((a) => near(a, path[i]) <= 2);
        const aside = close ? findPath(house, path[i], [close]) : null;
        if (!touchAt && !(aside && aside.length && aside.length <= 2)) continue;
        const re = reaction(killer!, lure);
        if (re?.act === 'brush') {
          // Knocked in passing: what's at his shoulder, or a step off his line — he swerves into it, never stops.
          if (!touchAt && !(aside && aside.length === 1)) continue;
          tried.add(li);
          if (touches < L.touches && lr.chance(L.touch)) {
            touches++;
            return { at: i, lure: li, aside: touchAt ? null : aside, act: 'brush', after: re.after };
          }
          continue;
        }
        // Running, he doesn't stop for anything.
        if (rush) continue;
        tried.add(li);
        if (re) {
          if (touches < L.touches && lr.chance(L.touch)) {
            touches++;
            return { at: i, lure: li, aside: touchAt ? null : aside, act: 'touch', after: re.after };
          }
        } else if (looks < L.looks && lr.chance(L.look)) {
          // Not his: a look now and then — and nothing changes.
          looks++;
          return { at: i, lure: li, aside: null, act: 'look' };
        }
      }
    }
    return null;
  };

  const go = (path: Point[], toward: number | 'exit', how: { creep?: boolean; rush?: boolean } = {}) => {
    if (!path.length) return;
    if (lures.length && !how.creep && toward !== 'exit') {
      const hit = lureOn(path, Boolean(how.rush));
      if (hit) {
        const end = path[path.length - 1];
        walk(path.slice(0, hit.at + 1), toward, how);
        if (hit.aside) walk(hit.aside, toward, {});
        steps.push({ kind: 'lure', lure: hit.lure, act: hit.act, ...(hit.after ? { after: hit.after } : {}) });
        const rest = findPath(house, pos, [end]);
        if (rest && rest.length) go(rest, toward, how);
        return;
      }
    }
    walk(path, toward, how);
  };
  const walk = (path: Point[], toward: number | 'exit', how: { creep?: boolean; rush?: boolean }) => {
    if (!path.length) return;
    const beats = how.creep || how.rush ? [] : beatsOn(path, toward === 'exit');
    const rush = how.rush || (!how.creep && pattern === 'brawler' && toward !== 'exit' && path.length > 2 && g.chance(0.65));
    steps.push({ kind: 'walk', path, toward, ...(rush ? { rush } : {}), ...(how.creep ? { creep: true } : {}), ...(beats.length ? { beats } : {}) });
    pos = path[path.length - 1];
    if (clock !== null) clock += path.length;
  };
  const route = (goals: Point[], toward: number | 'exit'): Point[] => {
    const path = findPath(house, pos, goals);
    if (path === null) throw new Error(`buildPurgeScript: unreachable ${String(toward)}`);
    return path;
  };
  const walkTo = (goals: Point[], toward: number | 'exit') => go(route(goals, toward), toward);

  /* «Подозрение» (data/gait.ts): its own stream too — never changes where he goes or whom he hits. */
  const sus = pattern ? SUSPICION[pattern] : null;
  let suspicions = 0;
  const others = plan.ranking.filter((r) => !plan.targets.includes(r.index)).map((r) => r.index);
  /** How much he doubts at a spot: at one he'll pass, the nearer it came to his list the longer; at a target — any. */
  const doubtAt = (spot: number): number => {
    const i = others.indexOf(spot);
    const base = i < 0 ? 0.35 + g.next() * 0.65 : 1 - (0.8 * i) / Math.max(1, others.length - 1);
    return Math.round(Math.max(0.05, Math.min(1, base + (g.next() - 0.5) * 0.2)) * 100) / 100;
  };
  const wants = (chance: number) => Boolean(sus) && suspicions < BALANCE.suspect.max && g.chance(chance);
  /** He walks up to a spot — passing by, he stops dead, then creeps the last tiles to it. */
  const approach = (spot: number, suspicious: boolean) => {
    const path = route(spots[spot].adj, spot);
    if (!suspicious || !sus) return go(path, spot);
    suspicions++;
    const k = Math.min(BALANCE.suspect.creep, path.length);
    go(path.slice(0, path.length - k), spot);
    steps.push({ kind: 'notice', spot, startle: sus.startle });
    go(path.slice(path.length - k), spot, sus.creep === 'rush' ? { rush: true } : { creep: true });
  };
  /** The first tiles of his way on from here (to `goals`): far enough to look back from. */
  const offTo = (goals: Point[]): Point[] | null => {
    const path = findPath(house, pos, goals);
    return path && path.length >= 4 ? path.slice(0, 2) : null;
  };

  plan.targets.forEach((t, k) => {
    const rage = plan.rage?.spots.includes(t) ?? false;
    // The returner walks his round, leaves the house — and comes back for the last one.
    const comeback = pattern === 'returner' && k === plan.targets.length - 1 && k > 0 && !rage;
    if (comeback) {
      walkTo([house.entry], 'exit');
      steps.push({ kind: 'out' }, { kind: 'back', at: pos });
    }
    if (rage) {
      // In his fury he goes straight from one to the next: no looking around, no stops.
      const path = findPath(house, pos, spots[t].adj);
      if (path === null) throw new Error(`buildPurgeScript: unreachable ${t}`);
      if (path.length) {
        steps.push({ kind: 'walk', path, toward: t, rush: true });
        pos = path[path.length - 1];
        if (clock !== null) clock += path.length;
      }
    } else {
      const { max, chance: base, sadist, playerBias, maxExtra } = BALANCE.detour;
      // The sadist plays: he stops at more spots he isn't going to hit.
      const chance = pattern === 'sadist' ? sadist : base;
      // Coming back in, he goes straight for it.
      if (!comeback && detours < max && rng.chance(chance)) {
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
          // What draws him is what he wants: the spots nearest to his list, more often.
          const d = player !== null && cand.includes(player) && rng.chance(playerBias) ? player : pickByRank(rng, cand, others);
          visited.add(d);
          detours++;
          const suspicious = wants(sus?.onDetour ?? 0);
          approach(d, suspicious);
          steps.push(suspicious ? { kind: 'sniff', spot: d, doubt: doubtAt(d) } : { kind: 'sniff', spot: d });
          // The double take: a few steps on toward where he's going, he turns back to it.
          const off = suspicious && sus && g.chance(sus.release) ? offTo(spots[t].adj) : null;
          if (off) {
            go(off, t);
            steps.push({ kind: 'lookback', spot: d });
          }
        }
      }
      const suspicious = !comeback && wants(sus?.onTarget ?? 0);
      approach(t, suspicious);
      if (suspicious && sus && g.chance(sus.release)) {
        // He leans in, thinks — walks off as if letting it go, turns back… and comes for it.
        const next = plan.targets[k + 1];
        const off = offTo(next !== undefined && !(plan.rage?.spots.includes(next)) ? spots[next].adj : [house.entry]);
        if (off) {
          steps.push({ kind: 'doubt', spot: t, doubt: doubtAt(t) });
          go(off, t);
          steps.push({ kind: 'lookback', spot: t });
          go(route(spots[t].adj, t), t, sus.creep === 'rush' ? { rush: true } : { creep: true });
          steps.push({ kind: 'strike', spot: t, order: k + 1, sure: true });
          return;
        }
      }
      if (suspicious) {
        steps.push({ kind: 'strike', spot: t, order: k + 1, doubt: doubtAt(t) });
        return;
      }
    }
    steps.push({ kind: 'strike', spot: t, order: k + 1, ...(rage ? { rage } : {}) });
  });

  if (opts.arson) {
    for (const f of chooseFires(house, spots, pos)) {
      // Once the first match is struck he runs: no stops, nothing about the house catches him now.
      if (clock === null) walkTo(spots[f].adj, f);
      else walk(route(spots[f].adj, f), f, { rush: true });
      const tick: number = clock ?? 0;
      steps.push({ kind: 'ignite', spot: f, tick });
      clock = tick + BALANCE.fire.ignite;
    }
  }

  // His thing before he goes (never with a fire behind him: he's out at once).
  const scene = night.scene;
  if (scene && !opts.arson && findPath(house, pos, scene.adj)) {
    walkTo(scene.adj, 'exit');
    steps.push({ kind: 'scene', what: scene.kind, piece: scene.piece });
  }
  if (clock !== null) walk(route([house.entry], 'exit'), 'exit', { rush: true });
  else walkTo([house.entry], 'exit');
  steps.push(clock !== null ? { kind: 'leave', tick: clock } : { kind: 'leave' });
  return steps;
}

/** One of `cand`, the higher in his ranking (`order`, most wanted first) the likelier. */
function pickByRank(rng: Rng, cand: readonly number[], order: readonly number[]): number {
  const w = cand.map((i) => {
    const at = order.indexOf(i);
    return at < 0 ? 1 : order.length - at + 1;
  });
  let r = rng.next() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < cand.length; i++) if ((r -= w[i]) < 0) return cand[i];
  return cand[cand.length - 1];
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
  /** Notes about someone's fear earned tonight (kept or lost like the paper). */
  notes: number;
  /** How many observations the player keeps: the whole purge if alive, his first move if killed in a spot. */
  seen: number;
  /** You opened (or hid in) his hiding place on a lair night. */
  ambushed?: boolean;
  /** The arsonist's fire: what became of you once he left. */
  fire?: FireFate;
}

/** You opened his hiding place, or climbed into it. */
export function isAmbush(night: NightState): boolean {
  return night.lair !== null && (night.ambushed || night.playerSpot === night.lair);
}

export function resolveNight(night: NightState, plan: PurgePlan, fire: FireResult | null = null): NightOutcome {
  const p = night.playerSpot;
  // A paper found during the search is yours even if he gets you afterwards — except on hard.
  const foundEvidence = night.foundEvidence;
  const clues = foundEvidence ? 1 : 0;
  const notes = night.foundNote ? 1 : 0;
  const deadClues = night.keepEvidence ? clues : 0;
  const kept = { clues: deadClues, notes: night.keepEvidence ? notes : 0 };
  if (isAmbush(night)) {
    return { survived: false, caughtInOpen: false, killedAtOrder: 1, foundEvidence, ...kept, seen: night.deadSeen, ambushed: true };
  }
  if (p === null) return { survived: false, caughtInOpen: true, killedAtOrder: null, foundEvidence, ...kept, seen: 0 };
  const at = plan.targets.indexOf(p);
  if (at >= 0) {
    return { survived: false, caughtInOpen: false, killedAtOrder: at + 1, foundEvidence, ...kept, seen: night.deadSeen };
  }
  if (fire?.fate === 'burned') {
    return { survived: false, caughtInOpen: false, killedAtOrder: null, foundEvidence, ...kept, seen: night.deadSeen, fire: 'burned' };
  }
  return { survived: true, caughtInOpen: false, killedAtOrder: null, foundEvidence, clues, notes, seen: BALANCE.observationsAlive, ...(fire ? { fire: fire.fate } : {}) };
}

/**
 * Convenience: plan + script + outcome + what the player saw, for the current hiding choice.
 * Survivors keep what he did with the spots, what he was seen doing inside and the morning
 * inspection; the dead keep one thing — the weapon, if it was the last thing they saw.
 */
export function runPurge(rng: Rng, night: NightState, killer: Killer, looks?: KillerLooks) {
  const result = purgeOf(rng, night, killer);
  // His shape goes down for sure only if he passed close to you, in light — before the blow, if he struck you.
  // Anything else the player saw on the map with his own eyes, and marks in the journal himself.
  const { outcome, script } = result;
  const upTo = outcome.killedAtOrder !== null ? script.findIndex((st) => st.kind === 'strike' && st.order === outcome.killedAtOrder) : script.length;
  if (looks && !outcome.caughtInOpen && shapeSeenClose(night.house, night.spots, killer, script, night.playerSpot, upTo < 0 ? script.length : upTo)) {
    result.observations = [looksSeen(looks), ...result.observations];
  }
  return result;
}

function purgeOf(rng: Rng, night: NightState, killer: Killer) {
  if (isAmbush(night)) return ambush(night, killer);
  const lair = night.lair;
  // From his hiding place, his round starts there — not at the front door.
  const start = lair !== null ? { ...night.house, entry: night.spots[lair].adj[0] } : night.house;
  const plan = planPurge(night.spots, killer, { clearCount: night.clearCount, house: start, exclude: lair !== null ? [lair] : [] });
  const arson = killer.pattern === 'arson';
  const script = buildPurgeScript(rng, night, plan, { arson, killer });
  const fire = arson ? fireOf(night, plan, script) : null;
  const outcome = resolveNight(night, plan, fire);
  const seen = witness(rng.fork('witness'), night.house, night.spots, killer, plan, script, night.playerSpot);
  // The dead saw his stops up to their own, and nothing after the strike.
  const deathAt = outcome.killedAtOrder !== null
    ? script.findIndex((st) => st.kind === 'strike' && st.order === outcome.killedAtOrder)
    : script.length;
  let observations = observe(rng.fork('observe'), night.spots, killer, plan, outcome.seen, outcome.killedAtOrder ?? undefined);
  // Where he slept, on a lair night. A fire leaves less to find.
  const traces = morningTraces(rng.fork('traces'), killer, fire ? BALANCE.morningTraces - 1 : BALANCE.morningTraces);
  const den: Observation[] = lair !== null ? [{ kind: 'trace', text: LAIR_TRACE(night.spots[lair].template.name) }] : [];
  if (outcome.survived) observations = [...observations, ...seen, ...traces, ...den];
  else if (outcome.caughtInOpen || outcome.seen <= 0) observations = [];
  else {
    // Most likely the weapon in his hand (if there was light), then what he did, then a habit seen
    // before the strike — or nothing at all.
    const before = (o: Observation) => (o.moment ?? 0) <= deathAt;
    const weapon = seen.filter((o) => o.kind === 'weapon' && before(o));
    const behavior = seen.filter((o) => o.kind === 'behavior' && (o.moment ?? 0) < deathAt);
    observations = [...weapon, ...observations, ...behavior].slice(0, outcome.seen);
  }
  return { plan, script, outcome, observations, fire };
}

/** The fire, from where and when the script says he lit it. */
function fireOf(night: NightState, plan: PurgePlan, script: readonly PurgeStep[]): FireResult {
  const ignitions: Ignition[] = script.flatMap((st) => (st.kind === 'ignite' ? [{ spot: st.spot, tick: st.tick }] : []));
  const leave = script[script.length - 1];
  const leaveTick = leave.kind === 'leave' && leave.tick !== undefined ? leave.tick : 0;
  const p = night.playerSpot;
  return resolveFire(night.house, night.spots, ignitions, leaveTick, p, p !== null && plan.targets.includes(p));
}

/**
 * You opened his hiding place (or hid in it): he was right there. The one thing you take back
 * is what was in his hand.
 */
function ambush(night: NightState, killer: Killer) {
  const lair = night.lair!;
  const s = night.spots[lair];
  const plan: PurgePlan = { ranking: [], targets: [lair], rage: null, nextInLine: null };
  night.playerSpot = lair;
  const steps: PurgeStep[] = [
    { kind: 'emerge', spot: lair, at: s.adj[0] },
    { kind: 'strike', spot: lair, order: 1 },
  ];
  const back = findPath(night.house, s.adj[0], [night.house.entry]);
  if (back?.length) steps.push({ kind: 'walk', path: back, toward: 'exit' });
  steps.push({ kind: 'leave' });
  const outcome = resolveNight(night, plan);
  const tool = TRAITS.tool[killer.tool];
  const observations: Observation[] = outcome.seen > 0
    ? [{ kind: 'weapon', text: `${AMBUSH_SEEN} ${tool.seen}`, moment: 0, spot: { num: lair + 1, name: s.template.name, tags: [...s.tags] } }]
    : [];
  return { plan, script: steps, outcome, observations, fire: null as FireResult | null };
}
