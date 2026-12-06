/**
 * Gadgets are consumables: one of each to start with, then bought in the office.
 * You take up to 2 kinds into a case; each use (UV) or each night (the others) spends one.
 */
export type GadgetId = 'uv' | 'peephole' | 'camera' | 'monitor';

export interface GadgetDef {
  id: GadgetId;
  name: string;
  desc: string;
  price: number;
}

export const GADGETS: Record<GadgetId, GadgetDef> = {
  uv: { id: 'uv', name: 'УФ-лампа', desc: 'Одна вспышка: до прихода убийцы подсвечивает комнату со следами улики.', price: 600 },
  peephole: { id: 'peephole', name: 'Широкий глазок', desc: 'На одно погружение: у двери видно, что у него в руке, — точный признак оружия.', price: 350 },
  camera: { id: 'camera', name: 'Камера у подъезда', desc: 'На одно погружение: запись того, как он входит, — точный признак его слабости.', price: 400 },
  monitor: { id: 'monitor', name: 'Радионяня на площадке', desc: 'На одно погружение: всё, что слышно у двери, — без ошибок.', price: 250 },
};

export const LOADOUT_SIZE = 2;
/** How many of each gadget a new game starts with. */
export const START_STOCK = 1;

/** "Flashes of intuition": one of three after each solved case, kept for good. */
export type PerkId = 'longRecon' | 'fastSearch' | 'steadyHands' | 'sharpEar' | 'secondLook' | 'quietWatch' | 'quietAsk' | 'friendlyWarrant';

export interface PerkDef {
  id: PerkId;
  name: string;
  desc: string;
}

export const PERKS: Record<PerkId, PerkDef> = {
  longRecon: { id: 'longRecon', name: 'Тихий шаг', desc: '+4 с на разведку.' },
  fastSearch: { id: 'fastSearch', name: 'Намётанный глаз', desc: 'Обыск укрытия — 1.5 с вместо 2.5.' },
  steadyHands: { id: 'steadyHands', name: 'Холодная голова', desc: '+3 с, чтобы спрятаться.' },
  sharpEar: { id: 'sharpEar', name: 'Чуткий сон', desc: '+1 признак у двери в каждом погружении.' },
  secondLook: { id: 'secondLook', name: 'Последний взгляд', desc: 'Погибнув, запоминаешь 2 наблюдения, а не одно.' },
  quietWatch: { id: 'quietWatch', name: 'Незаметный взгляд', desc: 'Наблюдение настораживает его на 5%, а не на 15%.' },
  quietAsk: { id: 'quietAsk', name: 'Тихий допрос', desc: 'Допрос настораживает его на 15%, а не на 25%.' },
  friendlyWarrant: { id: 'friendlyWarrant', name: 'Ордер по знакомству', desc: 'Знакомый судья: для ордера хватает одной бумаги.' },
};

