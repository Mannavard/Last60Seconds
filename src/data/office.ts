/** Gadgets bought in the office and taken into a case (2 at a time). */
export type GadgetId = 'uv' | 'recorder' | 'chalk';

export interface GadgetDef {
  id: GadgetId;
  name: string;
  desc: string;
  price: number;
}

export const GADGETS: Record<GadgetId, GadgetDef> = {
  uv: { id: 'uv', name: 'УФ-фонарь', desc: 'Раз за ночь подсвечивает комнату со следами улики.', price: 0 },
  recorder: { id: 'recorder', name: 'Диктофон', desc: 'Каждую ночь один слух из-за двери — точно правда.', price: 800 },
  chalk: { id: 'chalk', name: 'Мел и спички', desc: '+1 действие в разведке за ночь.', price: 500 },
};

export const LOADOUT_SIZE = 2;

/** "Flashes of intuition": one of three after each solved case, kept for good. */
export type PerkId = 'longRecon' | 'fastSearch' | 'steadyHands' | 'sharpEar' | 'secondLook';

export interface PerkDef {
  id: PerkId;
  name: string;
  desc: string;
}

export const PERKS: Record<PerkId, PerkDef> = {
  longRecon: { id: 'longRecon', name: 'Тихий шаг', desc: '+4 с на разведку.' },
  fastSearch: { id: 'fastSearch', name: 'Намётанный глаз', desc: 'Обыск укрытия — 1.5 с вместо 2.5.' },
  steadyHands: { id: 'steadyHands', name: 'Холодная голова', desc: '+3 с, чтобы спрятаться.' },
  sharpEar: { id: 'sharpEar', name: 'Чуткое ухо', desc: '+1 слух за ночь.' },
  secondLook: { id: 'secondLook', name: 'Последний взгляд', desc: 'Погибнув, запоминаешь 2 наблюдения, а не одно.' },
};

/** Interrogation: an innocent's alibi holds this often; the killer never has one. */
export const ALIBI_HOLDS = 0.7;
