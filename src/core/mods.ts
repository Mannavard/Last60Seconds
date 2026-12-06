import { BALANCE } from '../data/balance';
import type { GadgetId, PerkId } from '../data/office';
import type { TalentId } from '../data/cabinet';
import type { LayerId } from '../data/traits';
import type { DayCosts } from './day';

/** Night numbers after the player's gadgets and perks. */
export interface NightMods {
  reconSeconds: number;
  hideSeconds: number;
  searchSeconds: number;
  /** Signs at the door on top of the night's count. */
  extraRumors: number;
  /** Extra signs that are always right (a random layer). */
  sureRumors: number;
  /** Layers a gadget shows for sure at the door (peephole — the weapon, camera — his fear). */
  sureLayers: LayerId[];
  /** Signs at the door are never misheard (baby monitor). */
  clearSigns: boolean;
  uvCharges: number;
  deadSeen: number;
}

export function nightMods(perks: readonly PerkId[], loadout: readonly GadgetId[], talents: readonly TalentId[] = []): NightMods {
  const has = (p: PerkId) => perks.includes(p);
  // Talents stack: the cabinet and a trophy can give the same bonus twice.
  const tal = (t: TalentId) => talents.filter((x) => x === t).length;
  const took = (g: GadgetId) => loadout.includes(g);
  return {
    reconSeconds: BALANCE.reconSeconds + (has('longRecon') ? 4 : 0) + tal('patience') * 4,
    hideSeconds: BALANCE.hideSeconds + (has('steadyHands') ? 3 : 0) + tal('cold') * 3,
    searchSeconds: Math.max(1, (has('fastSearch') ? 1.5 : BALANCE.searchSeconds) - tal('quiet') * 0.7),
    extraRumors: (has('sharpEar') ? 1 : 0) + tal('whisper'),
    sureRumors: tal('beast'),
    sureLayers: [...(took('peephole') ? (['tool'] as const) : []), ...(took('camera') ? (['phobia'] as const) : [])],
    clearSigns: took('monitor'),
    uvCharges: took('uv') ? BALANCE.uvChargesPerNight + tal('foresight') : 0,
    deadSeen: BALANCE.observationsDead + (has('secondLook') ? 1 : 0) + tal('bodyMemory'),
  };
}

/** What a day action costs in his alertness after perks and talents (Part 40). */
export function dayCosts(perks: readonly PerkId[], talents: readonly TalentId[] = []): DayCosts {
  const tal = (t: TalentId) => talents.filter((x) => x === t).length;
  return {
    watch: perks.includes('quietWatch') ? BALANCE.noise.quietWatch : BALANCE.noise.watch,
    ask: Math.max(5, (perks.includes('quietAsk') ? BALANCE.noise.quietAsk : BALANCE.noise.ask) - 5 * tal('habit')),
    search: perks.includes('friendlyWarrant') ? BALANCE.noise.friendlySearch : BALANCE.noise.search,
    sample: BALANCE.noise.sample,
  };
}
