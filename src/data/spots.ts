import type { RoomType } from './rooms';
import type { TagId } from './tags';

/** A kind of furniture you can hide in. `rooms` says where it may appear. */
export interface SpotTemplate {
  id: string;
  name: string;
  /**
   * How the killer's log names it (it never says numbers: those are on the map): `to` — «повернулся к
   * шкафу», `at` — «постоял у шкафа», `into` — «посветил в шкаф», `from` — «из шкафа», `acc` — «плеснул на шкаф».
   */
  say: { to: string; at: string; into: string; from: string; acc: string };
  sprite: string;
  tags: readonly TagId[];
  rooms: readonly RoomType[];
}

/**
 * Only places a grown-up could really hide in — the ones from every horror film.
 * Every tag a trait reacts to sits on 3+ templates, so any trait can be read from a house.
 */
export const SPOT_TEMPLATES: readonly SpotTemplate[] = [
  { id: 'wardrobe', name: 'Шкаф', say: { to: 'к шкафу', at: 'у шкафа', into: 'в шкаф', from: 'Из шкафа', acc: 'шкаф' }, sprite: 'wardrobe', tags: ['wood', 'tight'], rooms: ['bedroom', 'kids', 'hall'] },
  { id: 'underbed', name: 'Под кроватью', say: { to: 'к кровати', at: 'у кровати', into: 'под кровать', from: 'Из-под кровати', acc: 'кровать' }, sprite: 'bed', tags: ['cloth', 'dark', 'tight'], rooms: ['bedroom', 'kids'] },
  { id: 'bathtub', name: 'Ванна за шторкой', say: { to: 'к ванне', at: 'у ванны', into: 'за шторку ванны', from: 'Из-за шторки ванны', acc: 'ванну' }, sprite: 'bath', tags: ['metal', 'water'], rooms: ['bathroom'] },
  { id: 'shower', name: 'Душевая', say: { to: 'к душевой', at: 'у душевой', into: 'в душевую', from: 'Из душевой', acc: 'душевую' }, sprite: 'shower', tags: ['metal', 'water', 'light'], rooms: ['bathroom'] },
  { id: 'curtain', name: 'За шторой', say: { to: 'к шторе', at: 'у шторы', into: 'за штору', from: 'Из-за шторы', acc: 'штору' }, sprite: 'curtain', tags: ['cloth', 'light', 'open'], rooms: ['living', 'bedroom', 'study'] },
  { id: 'chest', name: 'Сундук', say: { to: 'к сундуку', at: 'у сундука', into: 'на сундук', from: 'Из сундука', acc: 'сундук' }, sprite: 'chest', tags: ['wood', 'tight', 'dark'], rooms: ['storage', 'kids'] },
  { id: 'hatch', name: 'Люк на чердак', say: { to: 'к люку на чердак', at: 'у люка на чердак', into: 'на люк', from: 'С чердака', acc: 'люк' }, sprite: 'hatch', tags: ['wood', 'high', 'dark'], rooms: ['hall', 'storage'] },
  { id: 'understairs', name: 'Под лестницей', say: { to: 'к лестнице', at: 'у лестницы', into: 'под лестницу', from: 'Из-под лестницы', acc: 'лестницу' }, sprite: 'stairs', tags: ['wood', 'dark'], rooms: ['hall', 'living'] },
  { id: 'furs', name: 'Шифоньер с шубами', say: { to: 'к шифоньеру', at: 'у шифоньера', into: 'в шифоньер', from: 'Из шифоньера', acc: 'шифоньер' }, sprite: 'wardrobe', tags: ['cloth', 'wood', 'dark'], rooms: ['bedroom', 'hall'] },
  { id: 'window', name: 'Окно на карниз', say: { to: 'к окну', at: 'у окна', into: 'в окно', from: 'С карниза', acc: 'окно' }, sprite: 'window', tags: ['open', 'high'], rooms: ['living', 'kitchen', 'study'] },
  { id: 'balcony', name: 'Балкон', say: { to: 'к балкону', at: 'у балкона', into: 'на балкон', from: 'С балкона', acc: 'балкон' }, sprite: 'balcony', tags: ['open', 'high', 'light'], rooms: ['living', 'bedroom'] },
  { id: 'sofa', name: 'За диваном', say: { to: 'к дивану', at: 'у дивана', into: 'за диван', from: 'Из-за дивана', acc: 'диван' }, sprite: 'sofa', tags: ['cloth', 'open'], rooms: ['living', 'study'] },
  { id: 'laundry', name: 'Гора белья', say: { to: 'к горе белья', at: 'у горы белья', into: 'на гору белья', from: 'Из-под белья', acc: 'гору белья' }, sprite: 'laundry', tags: ['cloth', 'open'], rooms: ['bathroom', 'storage', 'kids'] },
  { id: 'pipes', name: 'За трубами в подвале', say: { to: 'к трубам', at: 'у труб', into: 'за трубы', from: 'Из-за труб', acc: 'трубы' }, sprite: 'pipes', tags: ['metal', 'water', 'dark'], rooms: ['storage'] },
  { id: 'boiler', name: 'За котлом', say: { to: 'к котлу', at: 'у котла', into: 'за котёл', from: 'Из-за котла', acc: 'котёл' }, sprite: 'boiler', tags: ['metal', 'noise', 'dark'], rooms: ['storage', 'kitchen'] },
  { id: 'table', name: 'Под столом со скатертью', say: { to: 'к столу', at: 'у стола', into: 'под стол', from: 'Из-под стола', acc: 'стол' }, sprite: 'table', tags: ['cloth', 'wood', 'light'], rooms: ['kitchen', 'living'] },
  { id: 'screen', name: 'За ширмой', say: { to: 'к ширме', at: 'у ширмы', into: 'за ширму', from: 'Из-за ширмы', acc: 'ширму' }, sprite: 'screen', tags: ['wood', 'noise', 'open'], rooms: ['hall', 'bedroom', 'study', 'kids'] },
  { id: 'closet', name: 'Гардеробная', say: { to: 'к гардеробной', at: 'у гардеробной', into: 'в гардеробную', from: 'Из гардеробной', acc: 'гардеробную' }, sprite: 'closet', tags: ['cloth', 'wood', 'tight'], rooms: ['bedroom', 'hall'] },
  { id: 'cellar', name: 'Подпол', say: { to: 'к подполу', at: 'у подпола', into: 'на крышку подпола', from: 'Из подпола', acc: 'подпол' }, sprite: 'floorhatch', tags: ['wood', 'noise', 'tight'], rooms: ['kitchen', 'storage', 'hall'] },
  { id: 'coats', name: 'За пальто на вешалке', say: { to: 'к вешалке', at: 'у вешалки', into: 'за пальто', from: 'Из-за пальто', acc: 'вешалку' }, sprite: 'coats', tags: ['cloth', 'open'], rooms: ['hall'] },
  { id: 'boxes', name: 'За коробками', say: { to: 'к коробкам', at: 'у коробок', into: 'за коробки', from: 'Из-за коробок', acc: 'коробки' }, sprite: 'boxes', tags: ['dark', 'tight'], rooms: ['storage', 'study'] },
];
