import type { RoomType } from './rooms';

/**
 * Real-sized furniture, in tiles. `len` runs along the wall it stands against, `depth` goes into the room.
 * `spot` = the hiding-spot template it can become (a bed is "under the bed", a table is "under the table").
 */
export type Placement =
  /** Back against a wall. */
  | 'wall'
  /** Set into the outer wall itself (windows, balcony): its tiles stay wall, the floor in front stays clear. */
  | 'outer'
  /** Free-standing, a tile of air from the walls. */
  | 'center'
  /** Right beside a doorway, against the same wall (a folding screen by the door). */
  | 'door';

export interface FurnitureDef {
  id: string;
  len: number;
  depth: number;
  place: Placement;
  /** false = you can walk over it (rugs). */
  blocks?: boolean;
  spot?: string;
}

export const FURNITURE: Record<string, FurnitureDef> = {
  bed: { id: 'bed', len: 2, depth: 3, place: 'wall', spot: 'underbed' },
  nightstand: { id: 'nightstand', len: 1, depth: 1, place: 'wall' },
  wardrobe: { id: 'wardrobe', len: 2, depth: 1, place: 'wall', spot: 'wardrobe' },
  furs: { id: 'furs', len: 2, depth: 1, place: 'wall', spot: 'furs' },
  closet: { id: 'closet', len: 3, depth: 1, place: 'wall', spot: 'closet' },
  sofa: { id: 'sofa', len: 3, depth: 1, place: 'wall', spot: 'sofa' },
  coffee: { id: 'coffee', len: 2, depth: 1, place: 'center' },
  tv: { id: 'tv', len: 2, depth: 1, place: 'wall' },
  bookshelf: { id: 'bookshelf', len: 2, depth: 1, place: 'wall' },
  table: { id: 'table', len: 2, depth: 2, place: 'center', spot: 'table' },
  chair: { id: 'chair', len: 1, depth: 1, place: 'center' },
  desk: { id: 'desk', len: 2, depth: 1, place: 'wall' },
  counter: { id: 'counter', len: 1, depth: 1, place: 'wall' },
  sink: { id: 'sink', len: 1, depth: 1, place: 'wall' },
  stove: { id: 'stove', len: 1, depth: 1, place: 'wall' },
  fridge: { id: 'fridge', len: 1, depth: 1, place: 'wall' },
  bathtub: { id: 'bathtub', len: 2, depth: 1, place: 'wall', spot: 'bathtub' },
  shower: { id: 'shower', len: 1, depth: 1, place: 'wall', spot: 'shower' },
  toilet: { id: 'toilet', len: 1, depth: 1, place: 'wall' },
  basin: { id: 'basin', len: 1, depth: 1, place: 'wall' },
  laundry: { id: 'laundry', len: 1, depth: 1, place: 'wall', spot: 'laundry' },
  chest: { id: 'chest', len: 2, depth: 1, place: 'wall', spot: 'chest' },
  boxes: { id: 'boxes', len: 2, depth: 1, place: 'wall', spot: 'boxes' },
  pipes: { id: 'pipes', len: 2, depth: 1, place: 'wall', spot: 'pipes' },
  boiler: { id: 'boiler', len: 1, depth: 1, place: 'wall', spot: 'boiler' },
  stairs: { id: 'stairs', len: 1, depth: 3, place: 'wall', spot: 'understairs' },
  ladder: { id: 'ladder', len: 1, depth: 1, place: 'wall', spot: 'hatch' },
  cellar: { id: 'cellar', len: 1, depth: 1, place: 'center', spot: 'cellar' },
  coats: { id: 'coats', len: 1, depth: 1, place: 'wall', spot: 'coats' },
  shoes: { id: 'shoes', len: 2, depth: 1, place: 'wall' },
  curtain: { id: 'curtain', len: 2, depth: 1, place: 'outer', spot: 'curtain' },
  window: { id: 'window', len: 1, depth: 1, place: 'outer', spot: 'window' },
  balcony: { id: 'balcony', len: 2, depth: 1, place: 'outer', spot: 'balcony' },
  screen: { id: 'screen', len: 1, depth: 1, place: 'door', spot: 'screen' },
  plant: { id: 'plant', len: 1, depth: 1, place: 'wall' },
  lamp: { id: 'lamp', len: 1, depth: 1, place: 'wall' },
  rug: { id: 'rug', len: 3, depth: 2, place: 'center', blocks: false },
  armchair: { id: 'armchair', len: 1, depth: 1, place: 'wall' },
  fireplace: { id: 'fireplace', len: 2, depth: 1, place: 'wall' },
  piano: { id: 'piano', len: 2, depth: 1, place: 'wall' },
  dresser: { id: 'dresser', len: 2, depth: 1, place: 'wall' },
  mirror: { id: 'mirror', len: 1, depth: 1, place: 'wall' },
  washer: { id: 'washer', len: 1, depth: 1, place: 'wall' },
  bin: { id: 'bin', len: 1, depth: 1, place: 'wall' },
  umbrella: { id: 'umbrella', len: 1, depth: 1, place: 'wall' },
  aquarium: { id: 'aquarium', len: 2, depth: 1, place: 'wall' },
  toys: { id: 'toys', len: 1, depth: 1, place: 'wall' },
  radiator: { id: 'radiator', len: 2, depth: 1, place: 'wall' },
  bike: { id: 'bike', len: 2, depth: 1, place: 'wall' },
  bucket: { id: 'bucket', len: 1, depth: 1, place: 'wall' },
  jars: { id: 'jars', len: 2, depth: 1, place: 'wall' },
};

/**
 * One step of a room's recipe. `with` = little things placed right next to it
 * (nightstands by the bed head, chairs round the table, a coffee table in front of the sofa).
 */
export interface RecipeStep {
  id: string;
  /** Chance to try placing it at all. */
  chance?: number;
  with?: readonly string[];
  /** A table with chairs round it: at least / at most this many, set the way people sit. */
  seats?: readonly [min: number, max: number];
  /** Part of the kitchen run along one wall (fridge, worktops, sink, stove side by side). */
  run?: boolean;
  /** The TV corner: TV on a wall, the sofa facing it, coffee table between. The value = chance of an armchair. */
  lounge?: number;
}

/** How each kind of room is furnished, most important first. */
export const RECIPES: Record<RoomType, readonly RecipeStep[]> = {
  hall: [
    { id: 'coats' }, { id: 'shoes', chance: 0.7 }, { id: 'stairs', chance: 0.6 }, { id: 'screen', chance: 0.7 },
    { id: 'ladder', chance: 0.5 }, { id: 'furs', chance: 0.5 }, { id: 'wardrobe', chance: 0.4 }, { id: 'cellar', chance: 0.3 },
    { id: 'plant', chance: 0.6 }, { id: 'umbrella', chance: 0.6 }, { id: 'mirror', chance: 0.6 }, { id: 'bike', chance: 0.3 },
    { id: 'radiator', chance: 0.4 },
  ],
  living: [
    { id: 'sofa', lounge: 0.6 }, { id: 'curtain' }, { id: 'rug', chance: 0.8 }, { id: 'bookshelf', chance: 0.7 },
    { id: 'balcony', chance: 0.4 }, { id: 'table', chance: 0.5, seats: [2, 4] }, { id: 'stairs', chance: 0.3 },
    { id: 'window', chance: 0.4 }, { id: 'lamp' }, { id: 'plant', chance: 0.7 },
    { id: 'fireplace', chance: 0.4 }, { id: 'piano', chance: 0.3 }, { id: 'aquarium', chance: 0.3 }, { id: 'radiator', chance: 0.5 },
  ],
  kitchen: [
    { id: 'fridge', run: true }, { id: 'counter', run: true }, { id: 'sink', run: true }, { id: 'counter', chance: 0.6, run: true },
    { id: 'stove', run: true }, { id: 'counter', chance: 0.5, run: true },
    { id: 'table', seats: [2, 4] }, { id: 'boiler', chance: 0.5 }, { id: 'window', chance: 0.6 },
    { id: 'cellar', chance: 0.4 }, { id: 'plant', chance: 0.5 }, { id: 'bin', chance: 0.8 }, { id: 'washer', chance: 0.3 },
    { id: 'radiator', chance: 0.4 },
  ],
  bedroom: [
    { id: 'bed', with: ['nightstand', 'nightstand'] }, { id: 'wardrobe', chance: 0.7 }, { id: 'curtain' }, { id: 'furs', chance: 0.5 },
    { id: 'closet', chance: 0.4 }, { id: 'balcony', chance: 0.3 }, { id: 'screen', chance: 0.5 }, { id: 'rug', chance: 0.6 },
    { id: 'lamp', chance: 0.6 }, { id: 'plant', chance: 0.4 }, { id: 'dresser', chance: 0.6 }, { id: 'mirror', chance: 0.4 },
    { id: 'armchair', chance: 0.3 }, { id: 'radiator', chance: 0.4 },
  ],
  kids: [
    { id: 'bed', with: ['nightstand'] }, { id: 'chest' }, { id: 'wardrobe', chance: 0.6 }, { id: 'laundry', chance: 0.6 },
    { id: 'desk', chance: 0.6, with: ['chair'] }, { id: 'screen', chance: 0.4 }, { id: 'rug', chance: 0.8 }, { id: 'curtain', chance: 0.5 },
    { id: 'toys' }, { id: 'toys', chance: 0.5 }, { id: 'aquarium', chance: 0.3 }, { id: 'bookshelf', chance: 0.4 },
  ],
  study: [
    { id: 'desk', with: ['chair'] }, { id: 'bookshelf' }, { id: 'bookshelf', chance: 0.6 }, { id: 'sofa', chance: 0.5 },
    { id: 'curtain', chance: 0.6 }, { id: 'window', chance: 0.5 }, { id: 'boxes', chance: 0.4 }, { id: 'screen', chance: 0.4 },
    { id: 'lamp', chance: 0.7 }, { id: 'plant', chance: 0.5 }, { id: 'armchair', chance: 0.6 }, { id: 'bin', chance: 0.5 },
    { id: 'piano', chance: 0.2 },
  ],
  bathroom: [
    { id: 'bathtub', chance: 0.8 }, { id: 'toilet' }, { id: 'basin' }, { id: 'shower', chance: 0.6 }, { id: 'laundry', chance: 0.6 },
    { id: 'pipes', chance: 0.3 }, { id: 'washer', chance: 0.6 }, { id: 'mirror', chance: 0.5 }, { id: 'bucket', chance: 0.4 },
  ],
  storage: [
    { id: 'boxes' }, { id: 'pipes', chance: 0.7 }, { id: 'boiler', chance: 0.6 }, { id: 'chest', chance: 0.6 }, { id: 'ladder', chance: 0.5 },
    { id: 'laundry', chance: 0.4 }, { id: 'cellar', chance: 0.4 }, { id: 'lamp', chance: 0.5 }, { id: 'jars', chance: 0.7 },
    { id: 'bucket', chance: 0.6 }, { id: 'bike', chance: 0.4 }, { id: 'washer', chance: 0.3 },
  ],
};

/** Extra things to fill big rooms with after the recipe, until they stop looking empty. */
export const FILLERS: Record<RoomType, readonly string[]> = {
  hall: ['plant', 'umbrella', 'shoes', 'mirror', 'radiator', 'armchair', 'bike', 'dresser', 'coats'],
  living: ['armchair', 'plant', 'lamp', 'bookshelf', 'radiator', 'aquarium', 'dresser'],
  kitchen: ['plant', 'bin', 'radiator', 'jars', 'washer'],
  bedroom: ['dresser', 'plant', 'armchair', 'lamp', 'radiator', 'bookshelf', 'mirror'],
  kids: ['toys', 'plant', 'bookshelf', 'lamp', 'armchair', 'dresser'],
  study: ['bookshelf', 'plant', 'armchair', 'lamp', 'boxes', 'radiator'],
  bathroom: ['bucket', 'basin', 'washer', 'bin'],
  storage: ['jars', 'bucket', 'boxes', 'bike', 'laundry'],
};

/** How much of a room's floor furniture should cover before we stop adding fillers. */
export const FILL_TARGET = 0.24;
