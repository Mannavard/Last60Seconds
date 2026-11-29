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

export const SPOT_TEMPLATES: readonly SpotTemplate[] = [
  { id: 'wardrobe', name: 'Шкаф', sprite: 'wardrobe', tags: ['wood', 'tight'], rooms: ['bedroom', 'kids', 'hall'] },
  { id: 'underbed', name: 'Под кроватью', sprite: 'bed', tags: ['cloth', 'dark', 'tight'], rooms: ['bedroom', 'kids'] },
  { id: 'bathtub', name: 'Ванна', sprite: 'bath', tags: ['metal', 'water'], rooms: ['bathroom'] },
  { id: 'shelf', name: 'Антресоль', sprite: 'shelf', tags: ['wood', 'high'], rooms: ['hall', 'storage'] },
  { id: 'boiler', name: 'Бойлер', sprite: 'boiler', tags: ['metal', 'noise', 'dark'], rooms: ['storage', 'kitchen'] },
  { id: 'curtain', name: 'За шторой', sprite: 'curtain', tags: ['cloth', 'light', 'open'], rooms: ['living', 'bedroom'] },
  { id: 'chest', name: 'Сундук', sprite: 'chest', tags: ['wood', 'tight', 'dark'], rooms: ['storage', 'kids'] },
  { id: 'hatch', name: 'Люк на чердак', sprite: 'hatch', tags: ['wood', 'high', 'dark'], rooms: ['hall', 'storage'] },
  { id: 'fridge', name: 'Холодильник', sprite: 'fridge', tags: ['metal', 'tight'], rooms: ['kitchen'] },
  { id: 'shower', name: 'Душевая', sprite: 'shower', tags: ['metal', 'water', 'light'], rooms: ['bathroom'] },
  { id: 'washer', name: 'Стиралка', sprite: 'washer', tags: ['metal', 'noise', 'water'], rooms: ['bathroom', 'kitchen'] },
  { id: 'laundry', name: 'Гора белья', sprite: 'laundry', tags: ['cloth', 'open'], rooms: ['bathroom', 'storage', 'kids'] },
  { id: 'vent', name: 'Вентиляция', sprite: 'vent', tags: ['metal', 'tight', 'high'], rooms: ['kitchen', 'bathroom'] },
  { id: 'pipes', name: 'Трубы в подвале', sprite: 'pipes', tags: ['metal', 'water', 'dark'], rooms: ['storage'] },
  { id: 'understairs', name: 'Под лестницей', sprite: 'stairs', tags: ['wood', 'dark'], rooms: ['hall', 'living'] },
  { id: 'clock', name: 'Часы-маятник', sprite: 'clock', tags: ['wood', 'noise', 'tight'], rooms: ['living', 'study'] },
  { id: 'furs', name: 'Шифоньер с шубами', sprite: 'wardrobe', tags: ['cloth', 'wood', 'dark'], rooms: ['bedroom', 'hall'] },
  { id: 'window', name: 'Окно на карниз', sprite: 'window', tags: ['open', 'high', 'light'], rooms: ['living', 'kitchen', 'study'] },
  { id: 'sofa', name: 'Диван', sprite: 'sofa', tags: ['cloth', 'open'], rooms: ['living', 'study'] },
  { id: 'panel', name: 'Гудящий щиток', sprite: 'panel', tags: ['metal', 'noise', 'high'], rooms: ['hall', 'storage'] },
];
