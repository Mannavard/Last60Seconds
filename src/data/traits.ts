import type { TagId } from './tags';

/** The four independent layers every killer is built from. */
export const LAYERS = ['sense', 'phobia', 'pattern', 'tool'] as const;
export type LayerId = (typeof LAYERS)[number];

export type SenseId = 'ear' | 'night' | 'sharp' | 'smell';
export type PhobiaId = 'lame' | 'claustro' | 'hydro' | 'nycto';
export type PatternId = 'pedant' | 'brawler' | 'sadist' | 'returner';
export type ToolId = 'axe' | 'shock' | 'knife' | 'hammer';

export interface Killer {
  sense: SenseId;
  phobia: PhobiaId;
  pattern: PatternId;
  tool: ToolId;
}

export interface TraitDef {
  name: string;
  /** Short in-world description (how he behaves, not the formula) for the dossier/encyclopedia. */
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
      desc: 'охотится на звук',
      rumors: ['Он замер у двери — прислушивается.', 'Кто-то выключил радио, чтобы лучше слышать.'],
      clue: 'Он шёл на звук. Стоило трубе загудеть — он уже был там.',
      effect: { tags: ['noise'], kind: 'sense' },
    },
    night: {
      name: 'Ночное зрение',
      desc: 'видит в темноте',
      rumors: ['В подъезде выкручены все лампочки.', 'Он идёт без фонаря и ни разу не споткнулся.'],
      clue: 'Он видел в темноте. Лез в самые чёрные углы.',
      effect: { tags: ['dark'], kind: 'sense' },
    },
    sharp: {
      name: 'Зоркий',
      desc: 'замечает всё, что на свету и на виду',
      rumors: ['Он щурится на свет из-под двери.', 'Он заглядывает в каждое окно на лестнице.'],
      clue: 'Он сразу смотрел туда, где светло и всё на виду.',
      effect: { tags: ['light', 'open'], kind: 'sense' },
    },
    smell: {
      name: 'Нюх',
      desc: 'идёт на запах одежды и белья',
      rumors: ['Он долго втягивает воздух у порога.', 'Он поднёс к лицу чей-то шарф с вешалки.'],
      clue: 'Он шёл по запаху — к одежде, к белью, к шторам.',
      effect: { tags: ['cloth'], kind: 'sense' },
    },
  },
  phobia: {
    lame: {
      name: 'Хромой',
      desc: 'не поднимается наверх',
      rumors: ['Шаги неровные: тук... шарк... тук... шарк.', 'На лестнице он долго стоял на первой ступеньке.'],
      clue: 'Он хромал. Наверх даже не посмотрел.',
      effect: { tags: ['high'], kind: 'phobia' },
    },
    claustro: {
      name: 'Клаустрофоб',
      desc: 'боится тесноты',
      rumors: ['Он распахнул все двери настежь.', 'Тяжёлое дыхание — ему не хватает воздуха.'],
      clue: 'Тесных мест он боялся — пятился от них.',
      effect: { tags: ['tight'], kind: 'phobia' },
    },
    hydro: {
      name: 'Боится воды',
      desc: 'сторонится воды',
      rumors: ['Следы на пороге аккуратно обходят лужу.', 'Он брезгливо перешагнул ручей из-под ванной.'],
      clue: 'Воды он боялся. Ванную обошёл стороной.',
      effect: { tags: ['water'], kind: 'phobia' },
    },
    nycto: {
      name: 'Боится темноты',
      desc: 'не суётся в темноту',
      rumors: ['Он щёлкает каждым выключателем на лестнице.', 'Он светит фонарём в каждый угол, прежде чем шагнуть.'],
      clue: 'Темноты он боялся — в чёрные углы не лез.',
      effect: { tags: ['dark'], kind: 'phobia' },
    },
  },
  pattern: {
    pedant: {
      name: 'Педант',
      desc: 'обходит дом по порядку',
      rumors: ['Он вслух читает номера: «Один. Два. Три...»', 'Он поправил покосившуюся табличку с номером.'],
      clue: 'Он шёл строго по номерам. Ни разу не сбился.',
    },
    brawler: {
      name: 'Мясник у порога',
      desc: 'начинает от порога',
      rumors: ['У порога свежие зарубки — он начинает с входа.', 'Он не любит отходить далеко от двери.'],
      clue: 'Первыми он рубил тех, кто прятался у двери.',
    },
    sadist: {
      name: 'Садист',
      desc: 'бьёт сквозь стены',
      rumors: ['Смех. Он колотит кулаком по стенам.', 'Удар прошёл сквозь стену соседней квартиры.'],
      clue: 'Он бил прямо через стены — и попадал.',
    },
    returner: {
      name: 'Возвращается',
      desc: 'уходит — и возвращается проверить ещё раз',
      rumors: ['Шаги затихли внизу… и снова пошли наверх.', 'Он уходил. И вернулся. Дважды.'],
      clue: 'Он уже уходил — и вдруг вернулся. За последним.',
    },
  },
  tool: {
    axe: {
      name: 'Топор',
      desc: 'рубит дерево',
      rumors: ['Глухой стук по дереву за дверью.', 'В щепках на пороге — следы лезвия.'],
      clue: 'У него был топор. Дерево он крушил с удовольствием.',
      effect: { tags: ['wood'], kind: 'tool' },
    },
    shock: {
      name: 'Шокер',
      desc: 'ищет мокрое',
      rumors: ['Треск электричества. Пахнет озоном.', 'Лампочка над дверью мигает, когда он рядом.'],
      clue: 'Шокер. Он искал мокрые места — там бьёт сильнее.',
      effect: { tags: ['water'], kind: 'tool' },
    },
    knife: {
      name: 'Нож',
      desc: 'режет ткань',
      rumors: ['Тихий скрежет точильного камня.', 'На шторе в прихожей — аккуратный разрез.'],
      clue: 'Нож. Он резал ткань, будто знал, что там кто-то есть.',
      effect: { tags: ['cloth'], kind: 'tool' },
    },
    hammer: {
      name: 'Молоток',
      desc: 'бьёт по железу',
      rumors: ['Звон металла о металл.', 'На перилах — свежие вмятины.'],
      clue: 'Молоток. Он колотил по железу — по трубам, по ванне, по котлу.',
      effect: { tags: ['metal'], kind: 'tool' },
    },
  },
};

/** Which traits killers can be built from. */
export type TraitPool = { [L in LayerId]: readonly Killer[L][] };

/** The first three of every layer — what the story starts with. */
export const BASE_POOL: TraitPool = {
  sense: ['ear', 'night', 'sharp'],
  phobia: ['lame', 'claustro', 'hydro'],
  pattern: ['pedant', 'brawler', 'sadist'],
  tool: ['axe', 'shock', 'knife'],
};

/** New traits join the pool one by one as cases get solved (index = solved cases needed - 1). */
export const EXTRA_TRAITS: readonly { layer: LayerId; id: string }[] = [
  { layer: 'sense', id: 'smell' },
  { layer: 'tool', id: 'hammer' },
  { layer: 'phobia', id: 'nycto' },
  { layer: 'pattern', id: 'returner' },
];

export function poolFor(solvedCases: number): TraitPool {
  const pool = { sense: [...BASE_POOL.sense], phobia: [...BASE_POOL.phobia], pattern: [...BASE_POOL.pattern], tool: [...BASE_POOL.tool] };
  EXTRA_TRAITS.slice(0, solvedCases).forEach(({ layer, id }) => (pool[layer] as string[]).push(id));
  return pool as TraitPool;
}

export const FULL_POOL: TraitPool = poolFor(EXTRA_TRAITS.length);

export function traitIds<L extends LayerId>(layer: L): Killer[L][] {
  return Object.keys(TRAITS[layer]) as Killer[L][];
}

export function trait<L extends LayerId>(layer: L, id: Killer[L]): TraitDef {
  return TRAITS[layer][id];
}
