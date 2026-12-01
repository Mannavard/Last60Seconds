import { HOUSE_TELLS, LAIR_TELL_DEFAULT, LAIR_TELLS } from '../data/intruder';
import { TRAITS, type Killer } from '../data/traits';
import type { Rng } from './rng';
import type { NightSpot } from './types';

/**
 * He was in the house all along (Part 46): he hides in one of tonight's spots — a dark or
 * tight one, never one he's afraid of (a lame man doesn't climb into the attic) and never
 * the one with the victim's paper in it. The route starts from there, not the front door.
 */
export function chooseLair(rng: Rng, spots: readonly NightSpot[], killer: Killer, evidence: number): number {
  const fear = new Set(TRAITS.phobia[killer.phobia].effect?.tags ?? []);
  const fine = spots.filter((s) => s.index !== evidence && ![...s.tags].some((t) => fear.has(t)));
  // Nobody lives on a cornice or behind a curtain: out of sight first, then anything closed.
  const closed = fine.filter((s) => !s.tags.has('open'));
  const hidden = closed.filter((s) => s.tags.has('dark') || s.tags.has('tight'));
  const pool = hidden.length ? hidden : closed.length ? closed : fine.length ? fine : spots.filter((s) => s.index !== evidence);
  return rng.pick(pool).index;
}

/**
 * What an empty search tells you about him: in his room — the thing that gives his spot away;
 * anywhere else, once a night — that someone else is in the house.
 */
export function tellFor(rng: Rng, spots: readonly NightSpot[], lair: number, searched: number, houseTold: boolean): { text: string; strong: boolean } | null {
  const den = spots[lair];
  if (spots[searched].roomId === den.roomId) return { text: LAIR_TELLS[den.template.id] ?? LAIR_TELL_DEFAULT, strong: true };
  if (houseTold) return null;
  return { text: rng.pick(HOUSE_TELLS), strong: false };
}
