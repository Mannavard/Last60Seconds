import { BALANCE } from '../data/balance';
import { SUSPECT_NAMES, SUSPECT_TINTS } from '../data/suspects';
import { ALIBI_LINES, HOUSE_ALIBIS, HOUSE_HINTS, NO_ALIBI_LINES, SEARCH_EMPTY, STORIES, WEAPON_FOUND, type StoryDef } from '../data/evidence';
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

/**
 * A paper about one person (Part 35): found in the victim's house or brought by the day.
 *  - alibi: the person couldn't have done it — out of the case for good;
 *  - hint: points at the person, proves nothing (sometimes a false lead);
 *  - proof: the weapon found at his place;
 *  - note: nothing either way ("no alibi", "the search found nothing").
 */
export type Story = { claim: string; proof?: string };

export type EvidenceKind = 'alibi' | 'hint' | 'proof' | 'note';

export interface Evidence {
  id: number;
  title: string;
  kind: EvidenceKind;
  /** The person it is about. */
  about: number;
  /** What it says, read after the person's name. */
  text: string;
}

export interface CaseState {
  killer: Killer;
  killerIndex: number;
  /** Everyone's traits are open from the start: the bureau's file on each of them. */
  suspects: Suspect[];
  /** Layers the player has confirmed (the briefing, the lesson's papers). */
  revealed: Partial<Record<LayerId, true>>;
  /** Suspects the player crossed out — player opinion, not truth. */
  struck: number[];
  /** The player's journal marks, "layer:traitId" → seen / ruled out. Opinion, not truth. */
  marks: Record<string, Mark>;
  night: number;
  maxNights: number;
  /** Papers hidden in the houses, in the order they turn up (one per found ✉). */
  deck: Evidence[];
  /** Ids of the papers found so far. */
  found: number[];
  /** What the days brought: interrogations and searches. */
  notes: Evidence[];
  /** Suspects with a proven alibi: out of the case, whatever the journal says. */
  cleared: number[];
  /** What an interrogation proves, by suspect: an alibi line (innocents only; not everyone has one). */
  alibis: Record<number, string>;
  /**
   * Stories nobody can check at once, by suspect (the killer's is a lie; an innocent's may have a
   * `proof` at home). Whoever has neither an alibi nor a story has no alibi at all. Old saves lack it.
   */
  stories?: Record<number, Story>;
  /** What a search of the killer's home finds. */
  weapon: string;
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
}

const sharedLayers = (a: Killer, b: Killer) => LAYERS.filter((l) => a[l] === b[l]).length;

export function generateCase(rng: Rng, opts: CaseOptions = {}): CaseState {
  const suspectCount = opts.suspectCount ?? BALANCE.suspectCount;
  const pool = opts.pool ?? BASE_POOL;
  const killer: Killer = { ...randomKiller(rng, pool), ...opts.fixed };
  const combos: Killer[] = [killer];
  const seen = new Set([killerKey(killer)]);
  // Look-alikes (three of his four traits) each need an alibi in the house: never more than the deck holds.
  let lookAlikes = 0;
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
    const look = sharedLayers(c, killer) === 3;
    if (seen.has(k) || (look && lookAlikes >= BALANCE.evidence.alibis)) continue;
    seen.add(k);
    if (look) lookAlikes++;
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
  const deck = buildDeck(rng.fork('deck'), suspects, killerIndex);
  return {
    killer, killerIndex, suspects, revealed, struck: [], marks: {}, night: 0, maxNights: BALANCE.maxNights, deck, found: [], notes: [],
    cleared: [], ...dayStatements(rng.fork('alibis'), suspects, killerIndex), weapon: WEAPON_FOUND[killer.tool] ?? SEARCH_EMPTY,
  };
}

/**
 * What each person says at an interrogation (see BALANCE.day): an alibi that clears him, a story
 * nobody can check yet, or nothing. The killer only ever gets the last two.
 */
function dayStatements(rng: Rng, suspects: readonly Suspect[], killerIndex: number): Pick<CaseState, 'alibis' | 'stories'> {
  const lines = rng.shuffle(ALIBI_LINES);
  const stories = rng.shuffle(STORIES);
  const d = BALANCE.day;
  const alibis: Record<number, string> = {};
  const told: Record<number, Story> = {};
  for (const s of suspects) {
    const story: StoryDef = stories[s.index % stories.length];
    if (s.index === killerIndex) {
      if (rng.chance(d.killerStoryChance)) told[s.index] = { claim: story.claim };
      continue;
    }
    const roll = rng.next();
    if (roll < d.provenChance) alibis[s.index] = lines[s.index % lines.length];
    else if (roll < d.provenChance + d.storyChance) told[s.index] = rng.chance(d.storyProofChance) ? { ...story } : { claim: story.claim };
  }
  return { alibis, stories: told };
}

/** What a person with neither an alibi nor a story says (picked by who he is, so it never changes). */
export function noAlibiLine(index: number): string {
  return NO_ALIBI_LINES[index % NO_ALIBI_LINES.length];
}

/**
 * The papers hidden in this case's houses. Alibis go to the innocents who look most like him
 * (every look-alike gets one), a true hint points at him and a false one at someone the
 * profile rules out anyway. So a profile of two or three traits + the papers single him out.
 */
export function buildDeck(rng: Rng, suspects: readonly Suspect[], killerIndex: number): Evidence[] {
  const { alibis, trueHints, falseHints } = BALANCE.evidence;
  const killer = suspects[killerIndex].traits;
  const innocents = rng.shuffle(suspects.filter((s) => s.index !== killerIndex));
  const close = [...innocents].sort((a, b) => sharedLayers(b.traits, killer) - sharedLayers(a.traits, killer));
  const lookAlikes = close.filter((s) => sharedLayers(s.traits, killer) >= 3).length;
  const alibied = close.slice(0, Math.max(alibis, lookAlikes));
  const far = [...close].reverse().filter((s) => !alibied.includes(s));
  const alibiPapers = rng.shuffle(HOUSE_ALIBIS);
  const hintPapers = rng.shuffle(HOUSE_HINTS);
  const items: Omit<Evidence, 'id'>[] = [
    ...alibied.map((s, i) => ({ ...alibiPapers[i % alibiPapers.length], kind: 'alibi' as const, about: s.index })),
    ...Array.from({ length: trueHints }, (_, i) => ({ ...hintPapers[i % hintPapers.length], kind: 'hint' as const, about: killerIndex })),
    ...far.slice(0, falseHints).map((s, i) => ({ ...hintPapers[(trueHints + i) % hintPapers.length], kind: 'hint' as const, about: s.index })),
  ];
  return rng.shuffle(items).map((e, id) => ({ id, ...e }));
}

/** Take the next paper (null when the deck is spent). */
export function takeEvidence(cs: CaseState): Evidence | null {
  const next = cs.deck.find((e) => !cs.found.includes(e.id));
  if (!next) return null;
  cs.found.push(next.id);
  if (next.kind === 'alibi') clearSuspect(cs, next.about);
  return next;
}

/** A proven alibi: the person is out of the case. */
export function clearSuspect(cs: CaseState, index: number): void {
  cs.cleared = [...cs.cleared.filter((i) => i !== index), index];
}

export function isCleared(cs: CaseState, index: number): boolean {
  return cs.cleared.includes(index);
}

/** Every paper in hand: found in the houses and brought by the days. */
export function papers(cs: CaseState): Evidence[] {
  return [...cs.deck.filter((e) => cs.found.includes(e.id)), ...cs.notes];
}

/** Hints found so far that point at this person. */
export function hintsAt(cs: CaseState, index: number): number {
  return papers(cs).filter((e) => e.kind === 'hint' && e.about === index).length;
}

/** The weapon was found at this person's place. */
export function weaponAt(cs: CaseState, index: number): boolean {
  return papers(cs).some((e) => e.kind === 'proof' && e.about === index);
}

/** How many of the journal's traits this person's file matches. */
export function profileMatch(cs: CaseState, index: number): number {
  const s = cs.suspects[index];
  return LAYERS.filter((l) => pickedTrait(cs, l) === s.traits[l]).length;
}

/**
 * What holds up in court against this person: his file matches the journal (3+ traits),
 * a hint points at him, the weapon was found at his place. 0..3.
 */
export function proofAgainst(cs: CaseState, index: number): number {
  const profile = profileMatch(cs, index) >= 3 ? 1 : 0;
  const hint = hintsAt(cs, index) > 0 ? 1 : 0;
  return profile + hint + (weaponAt(cs, index) ? 1 : 0);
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

/** Does the person's file contradict the journal (facts, ✓ or ✗)? */
export function contradicts(cs: CaseState, s: Suspect, layer: LayerId): boolean {
  const picked = pickedTrait(cs, layer);
  const own = s.traits[layer];
  return picked ? own !== picked : markOf(cs, layer, own) === 'no';
}

export function fitsJournal(cs: CaseState, s: Suspect): boolean {
  return LAYERS.every((l) => !contradicts(cs, s, l));
}

/** Still in the case: fits the journal, no alibi, not crossed out by the player. */
export function inPlay(cs: CaseState, s: Suspect): boolean {
  return fitsJournal(cs, s) && !isCleared(cs, s.index) && !cs.struck.includes(s.index);
}

export function isKiller(cs: CaseState, index: number): boolean {
  return index === cs.killerIndex;
}
