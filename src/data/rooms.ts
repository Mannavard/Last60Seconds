export const ROOM_TYPES = ['hall', 'living', 'kitchen', 'bedroom', 'kids', 'study', 'bathroom', 'storage'] as const;
export type RoomType = (typeof ROOM_TYPES)[number];

export const ROOM_NAMES: Record<RoomType, string> = {
  hall: 'Прихожая',
  living: 'Гостиная',
  kitchen: 'Кухня',
  bedroom: 'Спальня',
  kids: 'Детская',
  study: 'Кабинет',
  bathroom: 'Ванная',
  storage: 'Кладовка',
};

/** Larger rooms (after hall, bathroom, storage) get these types, biggest first. */
export const BIG_ROOM_ORDER: readonly RoomType[] = ['living', 'kitchen', 'bedroom', 'kids', 'study'];
