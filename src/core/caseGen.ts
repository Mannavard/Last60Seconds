import { BALANCE } from '../data/balance';
import { SUSPECT_NAMES, SUSPECT_TINTS } from '../data/suspects';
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
  return { killer, killerIndex, suspects, revealed, struck: [], marks: {}, night: 0, maxNights: BALANCE.maxNights };
}

export type Clue = { kind: 'trait'; layer: LayerId; trait: TraitDef } | { kind: 'surplus' };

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

/** Suspects whose traits match every confirmed layer. */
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

/** Does a suspect contradict the journal (facts, ✓ or ✗)? */
export function contradicts(cs: CaseState, s: Suspect, layer: LayerId): boolean {
  const picked = pickedTrait(cs, layer);
  if (picked) return s.traits[layer] !== picked;
  return markOf(cs, layer, s.traits[layer]) === 'no';
}

export function fitsJournal(cs: CaseState, s: Suspect): boolean {
  return LAYERS.every((l) => !contradicts(cs, s, l));
}

export function isKiller(cs: CaseState, index: number): boolean {
  return index === cs.killerIndex;
}
