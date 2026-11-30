import { BALANCE } from '../data/balance';
import type { GadgetId, PerkId } from '../data/office';

/** Night numbers after the player's gadgets and perks. */
export interface NightMods {
  reconSeconds: number;
  hideSeconds: number;
  searchSeconds: number;
  extraRumors: number;
  sureRumors: number;
  actions: number;
  uvCharges: number;
  deadSeen: number;
}

export function nightMods(perks: readonly PerkId[], loadout: readonly GadgetId[]): NightMods {
  const has = (p: PerkId) => perks.includes(p);
  const took = (g: GadgetId) => loadout.includes(g);
  return {
    reconSeconds: BALANCE.reconSeconds + (has('longRecon') ? 4 : 0),
    hideSeconds: BALANCE.hideSeconds + (has('steadyHands') ? 3 : 0),
    searchSeconds: has('fastSearch') ? 1.5 : BALANCE.searchSeconds,
    extraRumors: has('sharpEar') ? 1 : 0,
    sureRumors: took('recorder') ? 1 : 0,
    actions: BALANCE.actionsPerNight + (took('chalk') ? 1 : 0),
    uvCharges: took('uv') ? BALANCE.uvChargesPerNight : 0,
    deadSeen: BALANCE.observationsDead + (has('secondLook') ? 1 : 0),
  };
}
