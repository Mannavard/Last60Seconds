import type { RoomType } from './rooms';

/** Furniture you can't hide in — it makes the house feel lived in. */
export interface DecorTemplate {
  id: string;
  sprite: string;
  /** Blocks walking (a rug doesn't). */
  blocks: boolean;
  /** Placed against a wall (a chair or a rug doesn't have to be). */
  wall: boolean;
}

export const DECOR: Record<string, DecorTemplate> = {
  chair: { id: 'chair', sprite: 'chair', blocks: true, wall: false },
  stove: { id: 'stove', sprite: 'stove', blocks: true, wall: true },
  sink: { id: 'sink', sprite: 'sink', blocks: true, wall: true },
  plant: { id: 'plant', sprite: 'plant', blocks: true, wall: true },
  lamp: { id: 'lamp', sprite: 'lamp', blocks: true, wall: true },
  nightstand: { id: 'nightstand', sprite: 'nightstand', blocks: true, wall: true },
  bookshelf: { id: 'bookshelf', sprite: 'bookshelf', blocks: true, wall: true },
  tv: { id: 'tv', sprite: 'tv', blocks: true, wall: true },
  toilet: { id: 'toilet', sprite: 'toilet', blocks: true, wall: true },
  desk: { id: 'desk', sprite: 'desk', blocks: true, wall: true },
  rug: { id: 'rug', sprite: 'rug', blocks: false, wall: false },
};

/** What each room gets, in order of importance (placed while there is room). */
export const ROOM_DECOR: Record<RoomType, readonly string[]> = {
  hall: ['rug', 'plant', 'nightstand'],
  living: ['rug', 'tv', 'lamp', 'bookshelf', 'plant', 'chair'],
  kitchen: ['stove', 'sink', 'chair', 'chair', 'plant'],
  bedroom: ['rug', 'nightstand', 'lamp', 'plant'],
  kids: ['rug', 'chair', 'lamp'],
  study: ['desk', 'chair', 'bookshelf', 'lamp'],
  bathroom: ['toilet', 'sink'],
  storage: ['lamp'],
};
