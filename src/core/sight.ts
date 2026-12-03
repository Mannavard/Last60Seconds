import { BALANCE } from '../data/balance';
import type { Killer } from '../data/traits';
import type { PurgeStep } from './night';
import type { House, NightSpot, Point } from './types';

/**
 * Where his shape can be made out. The house is dark during the hunt: in the dark he is a shadow
 * with eyes, any height; only light shows how tall he is (and, without the robe, man or woman).
 * Light is a lamp, the TV or the aquarium nearby (while the power is on), the fire, the moon
 * through a window — or a room where he switched the light on (afraid of the dark).
 * The map draws him by it, and the morning writes his shape down by it.
 */

/** What gives light, and how far around it a figure can be made out (tiles from its middle). */
const SOURCES: Record<string, { reach: number; mains: boolean }> = {
  lamp: { reach: 2.6, mains: true },
  tv: { reach: 1.9, mains: true },
  aquarium: { reach: 1.9, mains: true },
  fireplace: { reach: 2.6, mains: false },
  window: { reach: 1.8, mains: false },
  curtain: { reach: 1.6, mains: false },
  balcony: { reach: 1.9, mains: false },
};

/** The power is on: the night-sighted one cuts it at the breaker. */
export const mainsOn = (k: Pick<Killer, 'sense'> | undefined) => k?.sense !== 'night';

/** Is he in light on this tile? `lit`: rooms with the light switched on. */
export function lightAt(house: House, k: Pick<Killer, 'sense'> | undefined, lit: ReadonlySet<number> | readonly number[], p: Point): boolean {
  const room = house.roomOf[p.y]?.[p.x] ?? -1;
  if (room >= 0 && (Array.isArray(lit) ? lit.includes(room) : (lit as ReadonlySet<number>).has(room))) return true;
  const mains = mainsOn(k);
  const pieces = [...house.decor.map((d) => ({ kind: d.id, x: d.x, y: d.y, w: d.w, h: d.h })), ...house.spots.map((s) => ({ kind: s.furniture, x: s.x, y: s.y, w: s.w, h: s.h }))];
  return pieces.some((q) => {
    const src = SOURCES[q.kind];
    if (!src || (src.mains && !mains)) return false;
    return Math.hypot(p.x + 0.5 - (q.x + q.w / 2), p.y + 0.5 - (q.y + q.h / 2)) <= src.reach;
  });
}

/** Close enough to your spot to make him out for sure: his shape, the thing in his hand. */
export function nearSpot(me: NightSpot, p: Point): boolean {
  const dx = Math.max(0, me.x - p.x, p.x - (me.x + me.w - 1));
  const dy = Math.max(0, me.y - p.y, p.y - (me.y + me.h - 1));
  return dx + dy <= BALANCE.sightRange;
}

/**
 * Every tile he stands on, in order, up to step `upTo` of the script, and whether he is in light
 * there (the rooms he switched on so far count). Stops early when `visit` says so.
 */
function walkLit(house: House, k: Killer, script: readonly PurgeStep[], upTo: number, visit: (p: Point, lit: boolean) => boolean | void): void {
  const lit = new Set<number>();
  const roomAt = (p: Point) => house.roomOf[p.y]?.[p.x] ?? -1;
  for (const st of script.slice(0, upTo)) {
    if (st.kind === 'enter' || st.kind === 'emerge' || st.kind === 'back') {
      if (k.phobia === 'nycto' && st.kind !== 'back' && roomAt(st.at) >= 0) lit.add(roomAt(st.at));
      if (visit(st.at, lightAt(house, k, lit, st.at))) return;
    } else if (st.kind === 'walk') {
      for (let i = 0; i < st.path.length; i++) {
        for (const b of st.beats ?? []) if (b.at === i && b.what === 'light' && b.room !== undefined) lit.add(b.room);
        if (visit(st.path[i], lightAt(house, k, lit, st.path[i]))) return;
      }
    }
  }
}

/**
 * He passed close to your spot, in light, before `upTo` (the step he killed you at, if he did):
 * then his shape is something you saw for sure.
 */
export function shapeSeenClose(house: House, spots: readonly NightSpot[], k: Killer, script: readonly PurgeStep[], playerSpot: number | null, upTo = script.length): boolean {
  if (playerSpot === null) return false;
  const me = spots[playerSpot];
  let seen = false;
  walkLit(house, k, script, upTo, (p, lit) => (seen = lit && nearSpot(me, p)));
  return seen;
}

/** Where he stands at step `step` of the script, and whether it is in light. */
export function standingAt(house: House, k: Killer, script: readonly PurgeStep[], step: number): { at: Point; lit: boolean } | null {
  let last: { at: Point; lit: boolean } | null = null;
  walkLit(house, k, script, step, (at, lit) => void (last = { at, lit }));
  return last;
}
