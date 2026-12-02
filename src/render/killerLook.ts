import { Rng } from '../core/rng';
import type { SpriteName } from './sprites';

/**
 * How the killer looks in the hunt. 'classic' is the original hooded figure with arms and legs,
 * kept so it can be switched back on; the cloaks are being tried out.
 */
export type KillerLook = 'classic' | 'pointed' | 'brim';

export interface LookDef {
  sprite: SpriteName;
  /** Sprite height in cells (width is always 12). */
  rows: number;
  /** The eyes: row of the slit, left edge of each eye, in cells. Always the same two dots. */
  eyeY: number;
  eyeL: number;
  eyeR: number;
}

export const LOOKS: Record<KillerLook, LookDef> = {
  classic: { sprite: 'maniacBody', rows: 16, eyeY: 4, eyeL: 4.9, eyeR: 6.85 },
  pointed: { sprite: 'cloakPointed', rows: 19, eyeY: 3.5, eyeL: 4.4, eyeR: 6.35 },
  brim: { sprite: 'cloakBrim', rows: 19, eyeY: 4, eyeL: 4.4, eyeR: 6.35 },
};

/** Looks in play: one per case, from its seed. To go back to the original, put ['classic'] here. */
const IN_PLAY: readonly KillerLook[] = ['pointed', 'brim'];

/** The look for this case. `?look=classic|pointed|brim` in the address forces one. */
export function lookFor(seed: string): LookDef {
  const forced = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('look') : null;
  if (forced && forced in LOOKS) return LOOKS[forced as KillerLook];
  return LOOKS[new Rng(seed).fork('look').pick(IN_PLAY)];
}
