import { BALANCE } from '../data/balance';
import { SUSPECT_NAMES, SUSPECT_TINTS } from '../data/suspects';
import { EVIDENCE_LINES, EVIDENCE_TITLES } from '../data/evidence';
import { BASE_POOL, LAYERS, TRAITS, traitIds, type Killer, type LayerId, type TraitDef, type TraitPool } from '../data/traits';
import { killerKey, randomKiller } from './killer';
import type { Rng } from './rng';

export interface Suspect {
  index: number;
  name: string;
  job: string;
  tint: string;
  traits: Killer;
}

/** A proven fact about one person: they have (`is`) or don't have this trait. */
export interface PersonFact {
  suspect: number;
  layer: LayerId;
  trait: string;
  is: boolean;
}

/** A bundle of papers found in the victim's house: a few facts about the people on the board. */
export interface Evidence {
  id: number;
  title: string;
  facts: PersonFact[];
  /** What the paper says in words, when it is about one person rather than traits (alibi, weapon). */
  text?: string;
  /** Proves this person couldn't have done it (an alibi): the card is crossed out for good. */
  clears?: number;
  /** Ties this person to the murders (the weapon found at his place). */
  proves?: number;
  /** Who `text` is about when it neither clears nor proves (e.g. "no alibi"). */
  about?: number;
}

export interface CaseState {
  killer: Killer;
  killerIndex: number;
  suspects: Suspect[];
  /** Layers the player has confirmed (by surviving). */
  revealed: Partial<Record<LayerId, true>>;
  /** Suspects the player crossed out — player opinion, not truth. */
  struck: number[];
  /** The player's journal marks, "layer:traitId" → seen / ruled out. Opinion, not truth. */
  marks: Record<string, Mark>;
  night: number;
  maxNights: number;
  /** Evidence hidden in the houses, in the order it turns up (one bundle per found ✉). */
  deck: Evidence[];
  /** Ids of the evidence found so far. */
  found: number[];
  /** What the days brought: interrogations, archive, searches (Part 31). */
  notes: Evidence[];
  /** Witnesses he silenced when frightened (always innocents). */
  dead: number[];
  /** Everyone's traits are on the cards from the start (the tutorial). */
  open?: boolean;
  /** Suspects with a proven alibi: out of the case, whatever the journal says. */
  cleared?: number[];
  /** Alibis an interrogation turns up, by suspect (so far only the tutorial has them). */
  alibis?: Record<number, string>;
  /** What a search of the killer's home finds. */
  weapon?: string;
}

/**
 * Killer + a board of suspects with unique trait combos. Innocents share 1–3 layers
 * with the killer so one clue is rarely enough; all 4 layers always single him out.
 */
export interface CaseOptions {
  suspectCount?: number;
  /** Traits the case story fixes (e.g. "Плотник" always has an axe). */
  fixed?: Partial<Killer>;
  /** Layers known from the start (the briefing clue). */
  revealed?: readonly LayerId[];
  /** Traits killers and suspects are built from (more unlock as cases get solved). */
  pool?: TraitPool;
  /** Show everyone's traits from the start (the tutorial). */
  open?: boolean;
}

export function generateCase(rng: Rng, opts: CaseOptions = {}): CaseState {
  const suspectCount = opts.suspectCount ?? BALANCE.suspectCount;
  const pool = opts.pool ?? BASE_POOL;
  const killer: Killer = { ...randomKiller(rng, pool), ...opts.fixed };
  const combos: Killer[] = [killer];
  const seen = new Set([killerKey(killer)]);
  for (let guard = 0; combos.length < suspectCount && guard < 1000; guard++) {
    const share = rng.chance(0.6) ? 2 : rng.chance(0.5) ? 1 : 3;
    const keep = new Set(rng.shuffle(LAYERS).slice(0, share));
    const c = {
      sense: keep.has('sense') ? killer.sense : rng.pick(pool.sense),
      phobia: keep.has('phobia') ? killer.phobia : rng.pick(pool.phobia),
      pattern: keep.has('pattern') ? killer.pattern : rng.pick(pool.pattern),
      tool: keep.has('tool') ? killer.tool : rng.pick(pool.tool),
    };
    const k = killerKey(c);
    if (seen.has(k)) continue;
    seen.add(k);
    combos.push(c);
  }
  const names = rng.shuffle(SUSPECT_NAMES);
  const suspects = rng.shuffle(combos).map((traits, index) => ({
    index,
    name: names[index][0],
    job: names[index][1],
    tint: rng.pick(SUSPECT_TINTS),
    traits,
  }));
  const killerIndex = suspects.findIndex((s) => killerKey(s.traits) === killerKey(killer));
  const revealed: CaseState['revealed'] = {};
  for (const l of opts.revealed ?? []) revealed[l] = true;
  const deck = buildDeck(rng.fork('deck'), suspects, killerIndex, pool);
  const cs: CaseState = { killer, killerIndex, suspects, revealed, struck: [], marks: {}, night: 0, maxNights: BALANCE.maxNights, deck, found: [], notes: [], dead: [] };
  if (opts.open) cs.open = true;
  return cs;
}

/**
 * The papers hidden in this case. Every innocent gets one fact that clears him — but only
 * against the right profile ("not afraid of water" clears him only if the killer is);
 * the killer gets facts that fit his profile; a few true facts prove nothing.
 */
export function buildDeck(rng: Rng, suspects: readonly Suspect[], killerIndex: number, pool: TraitPool): Evidence[] {
  const { factsPerCard, killerFacts, redHerrings } = BALANCE.evidence;
  const killer = suspects[killerIndex].traits;
  const facts: PersonFact[] = [];
  const innocents = suspects.filter((s) => s.index !== killerIndex);
  for (const s of innocents) {
    const layer = rng.pick(LAYERS.filter((l) => s.traits[l] !== killer[l]));
    facts.push(rng.chance(0.5) ? { suspect: s.index, layer, trait: s.traits[layer], is: true } : { suspect: s.index, layer, trait: killer[layer], is: false });
  }
  for (const layer of rng.shuffle(LAYERS).slice(0, killerFacts)) facts.push({ suspect: killerIndex, layer, trait: killer[layer], is: true });
  // True facts that clear nobody: an innocent shares a trait with him, or lacks one he lacks too.
  for (let i = 0, guard = 0; i < redHerrings && guard < 50; guard++) {
    const s = rng.pick(innocents);
    const layer = rng.pick(LAYERS);
    const shared = s.traits[layer] === killer[layer];
    const others = (pool[layer] as readonly string[]).filter((t) => t !== killer[layer] && t !== s.traits[layer]);
    const f: PersonFact | null = shared ? { suspect: s.index, layer, trait: killer[layer], is: true } : others.length ? { suspect: s.index, layer, trait: rng.pick(others), is: false } : null;
    if (!f || facts.some((x) => x.suspect === f.suspect && x.layer === f.layer)) continue;
    facts.push(f);
    i++;
  }
  const shuffled = rng.shuffle(facts);
  const titles = rng.shuffle(EVIDENCE_TITLES);
  const deck: Evidence[] = [];
  for (let i = 0; i < shuffled.length; i += factsPerCard) {
    deck.push({ id: deck.length, title: titles[deck.length % titles.length], facts: shuffled.slice(i, i + factsPerCard) });
  }
  return deck;
}

/** What the paper says about the person, in words. */
export function factText(f: PersonFact): string {
  const line = EVIDENCE_LINES[f.layer][f.trait];
  return line ? (f.is ? line.is : line.not) : '';
}

/** Take the next bundle of papers (null when the deck is spent). */
export function takeEvidence(cs: CaseState): Evidence | null {
  const next = cs.deck.find((e) => !cs.found.includes(e.id));
  if (!next) return null;
  cs.found.push(next.id);
  if (next.clears !== undefined) clearSuspect(cs, next.clears);
  return next;
}

/** A proven alibi: the person is out of the case. */
export function clearSuspect(cs: CaseState, index: number): void {
  cs.cleared = [...(cs.cleared ?? []).filter((i) => i !== index), index];
}

export function isCleared(cs: CaseState, index: number): boolean {
  return Boolean(cs.cleared?.includes(index));
}

/** Every fact found so far. */
export function knownFacts(cs: CaseState): PersonFact[] {
  return [...cs.deck.filter((e) => cs.found.includes(e.id)), ...cs.notes].flatMap((e) => e.facts);
}

/** What the player knows about a person in one layer: the trait itself, or traits ruled out. */
export interface Known {
  trait: string | null;
  not: string[];
}

export function knownAbout(cs: CaseState, s: Suspect, layer: LayerId): Known {
  if (cs.open) return { trait: s.traits[layer], not: [] };
  let trait: string | null = null;
  const not: string[] = [];
  for (const f of knownFacts(cs)) {
    if (f.suspect !== s.index || f.layer !== layer) continue;
    if (f.is) trait = f.trait;
    else not.push(f.trait);
  }
  return { trait, not };
}

/** How many of the killer's traits the evidence proves (the arrest holds up in court). */
export function proofAgainst(cs: CaseState, index: number): number {
  const s = cs.suspects[index];
  const weapon = cs.notes.some((n) => n.proves === index) ? 1 : 0;
  return LAYERS.filter((l) => knownAbout(cs, s, l).trait === s.traits[l]).length + weapon;
}

export type Clue = { kind: 'trait'; layer: LayerId; trait: TraitDef } | { kind: 'evidence'; evidence: Evidence } | { kind: 'surplus' };

/** Confirm up to `count` unknown layers. Extra clues beyond all four are 'surplus'. */
export function revealClues(rng: Rng, cs: CaseState, count: number): Clue[] {
  const clues: Clue[] = [];
  for (let i = 0; i < count; i++) {
    const hidden = LAYERS.filter((l) => !cs.revealed[l]);
    if (!hidden.length) {
      clues.push({ kind: 'surplus' });
      continue;
    }
    const layer = rng.pick(hidden);
    cs.revealed[layer] = true;
    clues.push({ kind: 'trait', layer, trait: (TRAITS[layer] as Record<string, TraitDef>)[cs.killer[layer]] });
  }
  return clues;
}

/** Suspects whose real traits match every confirmed layer (truth, not what the player knows). */
export function consistentSuspects(cs: CaseState): number[] {
  return cs.suspects
    .filter((s) => LAYERS.every((l) => !cs.revealed[l] || s.traits[l] === cs.killer[l]))
    .map((s) => s.index);
}

export function toggleStruck(cs: CaseState, index: number): void {
  const at = cs.struck.indexOf(index);
  if (at >= 0) cs.struck.splice(at, 1);
  else cs.struck.push(index);
}

/* ---------- Journal: ✓ seen / ✗ ruled out, like a ghost-hunting journal ---------- */

export type Mark = 'yes' | 'no';
const markKey = (layer: LayerId, traitId: string) => `${layer}:${traitId}`;

/** Facts (briefing, evidence) are locked: the real trait ✓, the others ✗. */
export function markOf(cs: CaseState, layer: LayerId, traitId: string): Mark | null {
  if (cs.revealed[layer]) return cs.killer[layer] === traitId ? 'yes' : 'no';
  return cs.marks[markKey(layer, traitId)] ?? null;
}

export function isLocked(cs: CaseState, layer: LayerId): boolean {
  return Boolean(cs.revealed[layer]);
}

/** Tap: nothing → ✓ → ✗ → nothing. A ✓ clears any other ✓ in the same layer (he has one of each). */
export function cycleMark(cs: CaseState, layer: LayerId, traitId: string): void {
  if (isLocked(cs, layer)) return;
  const key = markKey(layer, traitId);
  const cur = cs.marks[key];
  if (!cur) {
    for (const id of traitIds(layer) as string[]) if (cs.marks[markKey(layer, id)] === 'yes') delete cs.marks[markKey(layer, id)];
    cs.marks[key] = 'yes';
  } else if (cur === 'yes') cs.marks[key] = 'no';
  else delete cs.marks[key];
}

/** What the journal says the killer has in this layer: a fact or the player's ✓. */
export function pickedTrait(cs: CaseState, layer: LayerId): string | null {
  if (cs.revealed[layer]) return cs.killer[layer];
  return (traitIds(layer) as string[]).find((id) => cs.marks[markKey(layer, id)] === 'yes') ?? null;
}

/** Does what we know about a suspect contradict the journal (facts, ✓ or ✗)? Unknown never does. */
export function contradicts(cs: CaseState, s: Suspect, layer: LayerId): boolean {
  const picked = pickedTrait(cs, layer);
  const k = knownAbout(cs, s, layer);
  if (k.trait !== null) return picked ? k.trait !== picked : markOf(cs, layer, k.trait) === 'no';
  return picked !== null && k.not.includes(picked);
}

export function fitsJournal(cs: CaseState, s: Suspect): boolean {
  return LAYERS.every((l) => !contradicts(cs, s, l));
}

export function isKiller(cs: CaseState, index: number): boolean {
  return index === cs.killerIndex;
}
