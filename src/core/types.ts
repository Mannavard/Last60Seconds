import type { RoomType } from '../data/rooms';
import type { SpotTemplate } from '../data/spots';
import type { TagId } from '../data/tags';

export interface Point {
  x: number;
  y: number;
}

export const TILE = {
  VOID: 0,
  FLOOR: 1,
  WALL: 2,
  DOOR: 3,
  ENTRY: 4,
  FURNITURE: 5,
} as const;
export type Tile = (typeof TILE)[keyof typeof TILE];

export interface Grid {
  w: number;
  h: number;
  tiles: Tile[][];
}

export type Orientation = 'landscape' | 'portrait';

export interface Room {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  type: RoomType;
}

/** A hiding spot as placed in the house (static for the night). */
export interface PlacedSpot {
  /** 0-based; the player-facing number is index + 1 (clockwise from the entry). */
  index: number;
  template: SpotTemplate;
  x: number;
  y: number;
  roomId: number;
  /** Walkable tiles next to the furniture — where the killer stands. */
  adj: Point[];
  /** Steps from the entry to the nearest adjacent tile. */
  doorDistance: number;
  nearDoor: boolean;
  /** Index of the physically closest other spot (used by the sadist). */
  neighbour: number;
}

export interface House extends Grid {
  orientation: Orientation;
  roomOf: number[][];
  rooms: Room[];
  entry: Point;
  spots: PlacedSpot[];
}

/** A spot during a night: tags can change (decoy), carries random weight and evidence. */
export interface NightSpot extends PlacedSpot {
  tags: Set<TagId>;
  /** Tags added by gadgets this night (UI highlights them). */
  addedTags: Set<TagId>;
  /** Random weight 0..noiseMax. */
  noise: number;
}
