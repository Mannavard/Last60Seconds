import type { TagId } from './tags';

/** The four independent layers every killer is built from. */
export const LAYERS = ['sense', 'phobia', 'pattern', 'tool'] as const;
export type LayerId = (typeof LAYERS)[number];

export type SenseId = 'ear' | 'night' | 'sharp';
export type PhobiaId = 'lame' | 'claustro' | 'hydro';
export type PatternId = 'pedant' | 'brawler' | 'sadist';
export type ToolId = 'axe' | 'shock' | 'knife';

export interface Killer {
  sense: SenseId;
  phobia: PhobiaId;
  pattern: PatternId;
  tool: ToolId;
}

export interface TraitDef {
  name: string;
  /** Short mechanical description for the dossier/encyclopedia. */
  desc: string;
  /** What you may hear behind the door. */
  rumors: readonly string[];
  /** What you remember after surviving — confirms this trait. */
  clue: string;
  /** Weight change for spots carrying any of these tags. Patterns have no tag effect. */
  effect?: { tags: readonly TagId[]; kind: 'sense' | 'phobia' | 'tool' };
}

export const LAYER_NAMES: Record<LayerId, string> = {
  sense: 'Чутьё',
  phobia: 'Фобия',
  pattern: 'Повадка',
  tool: 'Оружие',
};

export const TRAITS: { [L in LayerId]: Record<Killer[L], TraitDef> } = {
  sense: {
    ear: {
      name: 'Слухач',
      desc: 'идёт на [шумно]',
      rumors: ['Он замер у двери — прислушивается.', 'Кто-то выключил радио, чтобы лучше слышать.'],
      clue: 'Он шёл на звук. Стоило трубе загудеть — он уже был там.',
      effect: { tags: ['noise'], kind: 'sense' },
    },
    night: {
      name: 'Ночное зрение',
      desc: 'идёт на [темно]',
      rumors: ['В подъезде выкручены все лампочки.', 'Он идёт без фонаря и ни разу не споткнулся.'],
      clue: 'Он видел в темноте. Лез в самые чёрные углы.',
      effect: { tags: ['dark'], kind: 'sense' },
    },
    sharp: {
      name: 'Зоркий',
      desc: 'замечает [светло] и [открыто]',
      rumors: ['Он щурится на свет из-под двери.', 'Он заглядывает в каждое окно на лестнице.'],
      clue: 'Он сразу смотрел туда, где светло и всё на виду.',
      effect: { tags: ['light', 'open'], kind: 'sense' },
    },
  },
  phobia: {
    lame: {
      name: 'Хромой',
      desc: 'не лезет [высоко]',
      rumors: ['Шаги неровные: тук... шарк... тук... шарк.', 'На лестнице он долго стоял на первой ступеньке.'],
      clue: 'Он хромал. Наверх даже не посмотрел.',
      effect: { tags: ['high'], kind: 'phobia' },
    },
    claustro: {
      name: 'Клаустрофоб',
      desc: 'обходит [тесно]',
      rumors: ['Он распахнул все двери настежь.', 'Тяжёлое дыхание — ему не хватает воздуха.'],
      clue: 'Тесных мест он боялся — пятился от них.',
      effect: { tags: ['tight'], kind: 'phobia' },
    },
    hydro: {
      name: 'Боится воды',
      desc: 'обходит [вода]',
      rumors: ['Следы на пороге аккуратно обходят лужу.', 'Он брезгливо перешагнул ручей из-под ванной.'],
      clue: 'Воды он боялся. Ванную обошёл стороной.',
      effect: { tags: ['water'], kind: 'phobia' },
    },
  },
  pattern: {
    pedant: {
      name: 'Педант',
      desc: 'обходит точки строго по номерам',
      rumors: ['Он вслух читает номера: «Один. Два. Три...»', 'Он поправил покосившуюся табличку с номером.'],
      clue: 'Он шёл строго по номерам. Ни разу не сбился.',
    },
    brawler: {
      name: 'Мясник у порога',
      desc: 'первыми бьёт 3 точки у входа',
      rumors: ['У порога свежие зарубки — он начинает с входа.', 'Он не любит отходить далеко от двери.'],
      clue: 'Первыми он рубил тех, кто прятался у двери.',
    },
    sadist: {
      name: 'Садист',
      desc: 'бьёт сквозь стену в соседнюю точку',
      rumors: ['Смех. Он колотит кулаком по стенам.', 'Удар прошёл сквозь стену соседней квартиры.'],
      clue: 'Он бил прямо через стены — и попадал.',
    },
  },
  tool: {
    axe: {
      name: 'Топор',
      desc: 'любит [дерево]',
      rumors: ['Глухой стук по дереву за дверью.', 'В щепках на пороге — следы лезвия.'],
      clue: 'У него был топор. Дерево он крушил с удовольствием.',
      effect: { tags: ['wood'], kind: 'tool' },
    },
    shock: {
      name: 'Шокер',
      desc: 'любит [вода]',
      rumors: ['Треск электричества. Пахнет озоном.', 'Лампочка над дверью мигает, когда он рядом.'],
      clue: 'Шокер. Он искал мокрые места — там бьёт сильнее.',
      effect: { tags: ['water'], kind: 'tool' },
    },
    knife: {
      name: 'Нож',
      desc: 'любит [ткань]',
      rumors: ['Тихий скрежет точильного камня.', 'На шторе в прихожей — аккуратный разрез.'],
      clue: 'Нож. Он резал ткань, будто знал, что там кто-то есть.',
      effect: { tags: ['cloth'], kind: 'tool' },
    },
  },
};

export function traitIds<L extends LayerId>(layer: L): Killer[L][] {
  return Object.keys(TRAITS[layer]) as Killer[L][];
}

export function trait<L extends LayerId>(layer: L, id: Killer[L]): TraitDef {
  return TRAITS[layer][id];
}
