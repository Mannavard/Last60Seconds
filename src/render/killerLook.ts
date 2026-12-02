import { Rng } from '../core/rng';
import type { Height } from '../data/suspects';
import type { SpriteName } from './sprites';

/**
 * How the killer looks in the hunt. 'classic' is the original hooded figure with arms and legs,
 * kept so it can be switched back on; the cloaks come in three heights — his own. A plain killer
 * (an amateur, no robe) shows his body: a man in a knit mask or a woman with her hair out.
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

const CLASSIC: LookDef = { sprite: 'maniacBody', rows: 16, eyeY: 4, eyeL: 4.9, eyeR: 6.85 };
const ROWS: Record<Height, number> = { low: 15, mid: 19, tall: 23 };
const SUFFIX = { low: 'Low', mid: '', tall: 'Tall' } as const;

const cloak = (base: 'cloakPointed' | 'cloakBrim', eyeY: number, height: Height): LookDef => ({
  sprite: `${base}${SUFFIX[height]}` as SpriteName,
  rows: ROWS[height],
  eyeY,
  eyeL: 4.4,
  eyeR: 6.35,
});

const plain = (she: boolean, height: Height): LookDef => ({
  sprite: `${she ? 'plainWoman' : 'plainMan'}${SUFFIX[height]}` as SpriteName,
  rows: ROWS[height],
  eyeY: 3,
  eyeL: 4.4,
  eyeR: 6.35,
});

const LOOKS: Record<KillerLook, (h: Height) => LookDef> = {
  classic: () => CLASSIC,
  pointed: (h) => cloak('cloakPointed', 3.5, h),
  brim: (h) => cloak('cloakBrim', 4, h),
};

/** Looks in play: one per case, from its seed. To go back to the original, put ['classic'] here. */
const IN_PLAY: readonly KillerLook[] = ['pointed', 'brim'];

/** Who he is to the eye: height, sex, and whether he hides in a robe. */
export interface Figure { height?: Height; she?: boolean; plain?: boolean }

/** The look for this case and his figure. `?look=classic|pointed|brim|plain` in the address forces one. */
export function lookFor(seed: string, fig: Figure = {}): LookDef {
  const height = fig.height ?? 'mid';
  const forced = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('look') : null;
  if (forced === 'plain' || (!forced && fig.plain)) return plain(Boolean(fig.she), height);
  if (forced && forced in LOOKS) return LOOKS[forced as KillerLook](height);
  return LOOKS[new Rng(seed).fork('look').pick(IN_PLAY)](height);
}
