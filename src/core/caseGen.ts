import { BALANCE } from '../data/balance';
import { SUSPECT_NAMES, SUSPECT_TINTS } from '../data/suspects';
import { LAYERS, TRAITS, traitIds, type Killer, type LayerId, type TraitDef } from '../data/traits';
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
  /** The player's own guess per layer (trait id) — opinion, not truth. */
  guesses: Partial<Record<LayerId, string>>;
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
}

export function generateCase(rng: Rng, opts: CaseOptions = {}): CaseState {
  const suspectCount = opts.suspectCount ?? BALANCE.suspectCount;
  const killer: Killer = { ...randomKiller(rng), ...opts.fixed };
  const combos: Killer[] = [killer];
  const seen = new Set([killerKey(killer)]);
  for (let guard = 0; combos.length < suspectCount && guard < 1000; guard++) {
    const share = rng.chance(0.6) ? 2 : rng.chance(0.5) ? 1 : 3;
    const keep = new Set(rng.shuffle(LAYERS).slice(0, share));
    const c = {
      sense: keep.has('sense') ? killer.sense : rng.pick(traitIds('sense')),
      phobia: keep.has('phobia') ? killer.phobia : rng.pick(traitIds('phobia')),
      pattern: keep.has('pattern') ? killer.pattern : rng.pick(traitIds('pattern')),
      tool: keep.has('tool') ? killer.tool : rng.pick(traitIds('tool')),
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
  return { killer, killerIndex, suspects, revealed, struck: [], guesses: {}, night: 0, maxNights: BALANCE.maxNights };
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

/** Set the player's guess for a layer; picking the same trait again clears it. */
export function toggleGuess(cs: CaseState, layer: LayerId, traitId: string): void {
  if (cs.guesses[layer] === traitId) delete cs.guesses[layer];
  else cs.guesses[layer] = traitId;
}

export function isKiller(cs: CaseState, index: number): boolean {
  return index === cs.killerIndex;
}
