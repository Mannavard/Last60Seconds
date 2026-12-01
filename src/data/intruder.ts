/**
 * He was in the house all along (Part 46). What a search near his hiding place turns up —
 * small, real things the victim walked past without a second thought.
 */

/** Searching in the room he's hiding in: what gives his spot away (by spot template). */
export const LAIR_TELLS: Record<string, string> = {
  wardrobe: 'Вешалки в шкафу сдвинуты к краю, будто освобождали место. На дне — хлебные крошки.',
  underbed: 'Из-под кровати тянет табаком. Пыль на полу стёрта широкой полосой.',
  chest: 'Крышка сундука прикрыта неплотно. Изнутри торчит край чужого одеяла.',
  hatch: 'Люк на чердак сдвинут на ладонь. Под ним на полу — свежая пыль и окурок.',
  understairs: 'Под лестницей пахнет потом. На ступеньке — пустая банка из-под консервов.',
  furs: 'Шубы в шифоньере сбиты в одну сторону. Одна из них ещё тёплая.',
  closet: 'Дверь гардеробной заперта изнутри. А ключ хозяйки висит в прихожей.',
  cellar: 'Крышка подпола приоткрыта на палец. Снизу тянет теплом и табаком.',
  boxes: 'Коробки переставлены стеной. За ними — примятый картон, как лежанка.',
  pipes: 'У труб — обёртки от хлеба и бутылка с водой. Хозяйка сюда не спускалась.',
  boiler: 'За котлом кто-то сушил носки. Они ещё влажные.',
};

export const LAIR_TELL_DEFAULT = 'Пыль у одного из укрытий здесь стёрта — кто-то недавно тут был.';

/** The first empty search elsewhere: something is wrong in the house, but not where. */
export const HOUSE_TELLS: readonly string[] = [
  'На кухне чужая кружка. Чай в ней ещё тёплый.',
  'Сиденье унитаза поднято. А жертва жила одна.',
  'В пепельнице окурок чужой марки. Хозяйка не курила.',
  'Из холодильника пропала половина колбасы. Жертва жила одна.',
  'В ванной мокрое полотенце, хотя ванну сегодня никто не принимал.',
];

/** The morning after: where he lived. */
export const LAIR_TRACE = (spot: string) => `«${spot}»: лежанка — одеяло, фантики, бутылка. Он жил в этом доме.`;

/** You opened his hiding place. */
export const AMBUSH_SEEN = 'Он сидел там, в двух шагах, и ждал.';
