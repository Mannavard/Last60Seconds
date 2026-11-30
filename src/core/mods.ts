import { BALANCE } from '../data/balance';
import type { GadgetId, PerkId } from '../data/office';
import type { TalentId } from '../data/cabinet';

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

export function nightMods(perks: readonly PerkId[], loadout: readonly GadgetId[], talents: readonly TalentId[] = []): NightMods {
  const has = (p: PerkId) => perks.includes(p);
  const tal = (t: TalentId) => talents.includes(t);
  const took = (g: GadgetId) => loadout.includes(g);
  return {
    reconSeconds: BALANCE.reconSeconds + (has('longRecon') ? 4 : 0) + (tal('patience') ? 4 : 0),
    hideSeconds: BALANCE.hideSeconds + (has('steadyHands') ? 3 : 0) + (tal('cold') ? 3 : 0),
    searchSeconds: Math.max(1, (has('fastSearch') ? 1.5 : BALANCE.searchSeconds) - (tal('quiet') ? 0.7 : 0)),
    extraRumors: (has('sharpEar') ? 1 : 0) + (tal('whisper') ? 1 : 0),
    sureRumors: (took('recorder') ? 1 : 0) + (tal('beast') ? 1 : 0),
    actions: BALANCE.actionsPerNight + (took('chalk') ? 1 : 0) + (tal('habit') ? 1 : 0),
    uvCharges: took('uv') ? BALANCE.uvChargesPerNight + (tal('foresight') ? 1 : 0) : 0,
    deadSeen: BALANCE.observationsDead + (has('secondLook') ? 1 : 0) + (tal('bodyMemory') ? 1 : 0),
  };
}
