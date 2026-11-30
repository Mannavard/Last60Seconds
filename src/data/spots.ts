import type { RoomType } from './rooms';
import type { TagId } from './tags';

/** A kind of furniture you can hide in. `rooms` says where it may appear. */
export interface SpotTemplate {
  id: string;
  name: string;
  sprite: string;
  tags: readonly TagId[];
  rooms: readonly RoomType[];
}

/**
 * Only places a grown-up could really hide in — the ones from every horror film.
 * Every tag a trait reacts to sits on 3+ templates, so any trait can be read from a house.
 */
export const SPOT_TEMPLATES: readonly SpotTemplate[] = [
  { id: 'wardrobe', name: 'Шкаф', sprite: 'wardrobe', tags: ['wood', 'tight'], rooms: ['bedroom', 'kids', 'hall'] },
  { id: 'underbed', name: 'Под кроватью', sprite: 'bed', tags: ['cloth', 'dark', 'tight'], rooms: ['bedroom', 'kids'] },
  { id: 'bathtub', name: 'Ванна за шторкой', sprite: 'bath', tags: ['metal', 'water'], rooms: ['bathroom'] },
  { id: 'shower', name: 'Душевая', sprite: 'shower', tags: ['metal', 'water', 'light'], rooms: ['bathroom'] },
  { id: 'curtain', name: 'За шторой', sprite: 'curtain', tags: ['cloth', 'light', 'open'], rooms: ['living', 'bedroom', 'study'] },
  { id: 'chest', name: 'Сундук', sprite: 'chest', tags: ['wood', 'tight', 'dark'], rooms: ['storage', 'kids'] },
  { id: 'hatch', name: 'Люк на чердак', sprite: 'hatch', tags: ['wood', 'high', 'dark'], rooms: ['hall', 'storage'] },
  { id: 'understairs', name: 'Под лестницей', sprite: 'stairs', tags: ['wood', 'dark'], rooms: ['hall', 'living'] },
  { id: 'furs', name: 'Шифоньер с шубами', sprite: 'wardrobe', tags: ['cloth', 'wood', 'dark'], rooms: ['bedroom', 'hall'] },
  { id: 'window', name: 'Окно на карниз', sprite: 'window', tags: ['open', 'high'], rooms: ['living', 'kitchen', 'study'] },
  { id: 'balcony', name: 'Балкон', sprite: 'balcony', tags: ['open', 'high', 'light'], rooms: ['living', 'bedroom'] },
  { id: 'sofa', name: 'За диваном', sprite: 'sofa', tags: ['cloth', 'open'], rooms: ['living', 'study'] },
  { id: 'laundry', name: 'Гора белья', sprite: 'laundry', tags: ['cloth', 'open'], rooms: ['bathroom', 'storage', 'kids'] },
  { id: 'pipes', name: 'За трубами в подвале', sprite: 'pipes', tags: ['metal', 'water', 'dark'], rooms: ['storage'] },
  { id: 'boiler', name: 'За котлом', sprite: 'boiler', tags: ['metal', 'noise', 'dark'], rooms: ['storage', 'kitchen'] },
  { id: 'table', name: 'Под столом со скатертью', sprite: 'table', tags: ['cloth', 'wood', 'light'], rooms: ['kitchen', 'living'] },
  { id: 'door', name: 'За дверью', sprite: 'door', tags: ['wood', 'noise', 'open'], rooms: ['hall', 'bedroom', 'study', 'kids'] },
  { id: 'closet', name: 'Гардеробная', sprite: 'closet', tags: ['cloth', 'wood', 'tight'], rooms: ['bedroom', 'hall'] },
  { id: 'cellar', name: 'Подпол', sprite: 'floorhatch', tags: ['wood', 'noise', 'tight'], rooms: ['kitchen', 'storage', 'hall'] },
  { id: 'coats', name: 'За пальто на вешалке', sprite: 'coats', tags: ['cloth', 'open'], rooms: ['hall'] },
  { id: 'boxes', name: 'За коробками', sprite: 'boxes', tags: ['dark', 'tight'], rooms: ['storage', 'study'] },
];
