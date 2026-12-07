/*
 * «Знать ≠ доказать» (branch witness). The dive tells the agent who did it; a court hears none of it.
 * What a court hears: where the man was that night, what ties him to the victims, a trace of his body
 * on the scene, the weapon. The dive's part is to show where to look: how he came in, what he touched
 * on his way out, what he took.
 */
import type { Side } from '../core/types';

/** ABO blood groups, as a 1980s lab types them from saliva on a glass or a cigarette end. */
export type Blood = 'I' | 'II' | 'III' | 'IV';
export const BLOODS: readonly Blood[] = ['I', 'II', 'III', 'IV'];
/** The rhesus factor: one in seven is negative (the lab tells it only with the upgrade, data/lab.ts). */
export type Rh = '+' | '−';
/** How common each group is (the order of BLOODS): a match on IV says more than a match on II. */
export const BLOOD_SHARE: readonly number[] = [0.33, 0.37, 0.22, 0.08];
/** How common a group is, as a lab report puts it (the order of BLOODS). */
export const BLOOD_HOW: Record<Blood, string> = { I: 'у каждого третьего', II: 'у каждого третьего', III: 'у каждого пятого', IV: 'редкая' };

/** How he gets in: always the same man, always the same way. */
export type Entry = 'key' | 'pick' | 'force';

/**
 * What he does in the house once the hunt is over, before he leaves (one thing a night). Most of it is
 * small and quiet — a book off the shelf, a look in the mirror — and leaves nothing to see in the morning:
 * it's heard at night, or seen from the hiding place, and the lab finds it.
 */
export type SceneKind = 'switch' | 'drink' | 'smoke' | 'trophy' | 'book' | 'mirror' | 'piano' | 'fridge';
export const SCENE_KINDS: readonly SceneKind[] = ['switch', 'drink', 'smoke', 'trophy', 'book', 'mirror', 'piano', 'fridge'];

/** Furniture each thing can happen at (decor only: never someone's hiding place). */
export const SCENE_PIECES: Record<SceneKind, readonly string[]> = {
  switch: ['tv', 'lamp'],
  drink: ['sink', 'basin'],
  smoke: ['window', 'curtain', 'balcony'],
  trophy: ['dresser', 'nightstand', 'desk'],
  book: ['bookshelf'],
  mirror: ['mirror'],
  piano: ['piano'],
  fridge: ['fridge'],
};

/** A piece of furniture as the scene remembers it (enough to find and draw it again). */
export interface ScenePiece {
  kind: string;
  x: number;
  y: number;
  w: number;
  h: number;
  side: Side;
  roomId: number;
}

/** What he takes from a victim's house (accusative: «он унёс …»). */
export const TROPHY_ITEMS: readonly string[] = [
  'шкатулку с брошью',
  'гребень с перламутровой ручкой',
  'фотографию в латунной рамке',
  'карманные часы на цепочке',
  'записную книжку в кожаной обложке',
  'фарфоровую статуэтку',
];

/** The same things as they're listed (nominative: «изъяты: …»). */
export const TROPHY_NAME: Record<string, string> = {
  'шкатулку с брошью': 'шкатулка с брошью',
  'гребень с перламутровой ручкой': 'гребень с перламутровой ручкой',
  'фотографию в латунной рамке': 'фотография в латунной рамке',
  'карманные часы на цепочке': 'карманные часы на цепочке',
  'записную книжку в кожаной обложке': 'записная книжка в кожаной обложке',
  'фарфоровую статуэтку': 'фарфоровая статуэтка',
};
export const trophyName = (item: string) => TROPHY_NAME[item] ?? item;

/** Names of furniture on the morning inspection and in lab reports. */
export const PIECE_NAMES: Record<string, string> = {
  bed: 'Кровать', nightstand: 'Тумбочка', wardrobe: 'Шкаф', furs: 'Шкаф с шубами', closet: 'Стенной шкаф', sofa: 'Диван',
  coffee: 'Журнальный столик', tv: 'Телевизор', bookshelf: 'Книжная полка', table: 'Стол', chair: 'Стул', desk: 'Письменный стол',
  counter: 'Столешница', sink: 'Мойка', stove: 'Плита', fridge: 'Холодильник', bathtub: 'Ванна', shower: 'Душ', toilet: 'Унитаз',
  basin: 'Раковина', laundry: 'Корзина с бельём', chest: 'Сундук', boxes: 'Коробки', pipes: 'Трубы', boiler: 'Котёл',
  stairs: 'Лестница', ladder: 'Лаз на чердак', cellar: 'Люк в подвал', coats: 'Вешалка', shoes: 'Обувная полка',
  curtain: 'Окно', window: 'Окно', balcony: 'Балконная дверь', plant: 'Цветок', lamp: 'Торшер', armchair: 'Кресло',
  fireplace: 'Камин', piano: 'Пианино', dresser: 'Комод', mirror: 'Зеркало', washer: 'Стиральная машина', bin: 'Мусорное ведро',
  umbrella: 'Зонты', aquarium: 'Аквариум', toys: 'Игрушки', radiator: 'Батарея', bike: 'Велосипед', bucket: 'Ведро', jars: 'Полка с банками',
};

/** Soft things: they keep fibres and hair, not prints. */
export const CLOTH_PIECES: ReadonlySet<string> = new Set(['bed', 'sofa', 'armchair', 'laundry', 'coats', 'furs', 'curtain']);

/** What the hidden victim hears when he comes in. */
export const ENTRY_HEARD: Record<Entry, string> = {
  key: 'В замке тихо повернулся ключ. Дверь не ломали — у него был ключ.',
  pick: 'В замке долго скреблось железо — потом щёлкнуло. Замок открыли отмычкой.',
  force: 'Удар ногой — и дверь распахнулась. Косяк в щепках, на полотне — след ботинка.',
};
/** What the agent hears in the log as he comes in. */
export const ENTRY_LOG: Record<Entry, string> = {
  key: 'Ключ поворачивается в замке…',
  pick: 'Скрежет в замке… щелчок.',
  force: 'Удар ногой — дверь распахивается!',
};

/** The court's four questions. */
export type PillarId = 'opportunity' | 'link' | 'physical' | 'weapon';
export const PILLARS: readonly { id: PillarId; name: string; ask: string }[] = [
  { id: 'opportunity', name: 'Возможность', ask: 'Мог{|ла} ли {он|она} быть там в ночь убийства?' },
  { id: 'link', name: 'Связь с жертвами', ask: 'Что связывает {его|её} с убитыми?' },
  { id: 'physical', name: 'След на месте', ask: 'Что {он|она} оставил{|а} на месте преступления?' },
  { id: 'weapon', name: 'Орудие', ask: 'Чем {он|она} убивал{|а} и где орудие?' },
];
