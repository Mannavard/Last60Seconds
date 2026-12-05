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
  /** Furniture you can't hide in or walk through (stove, bookshelf…). */
  DECOR: 6,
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
  /** Top-left tile of the furniture; it covers w×h tiles. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Which wall it stands against (how it is drawn). */
  side: Side;
  /** Furniture kind it is drawn as (bed, sofa…). */
  furniture: string;
  roomId: number;
  /** Walkable tiles next to the furniture — where the killer stands. */
  adj: Point[];
  /** Steps from the entry to the nearest adjacent tile. */
  doorDistance: number;
  nearDoor: boolean;
}

export type Side = 'N' | 'S' | 'W' | 'E';

/** Furniture that isn't one of tonight's numbered hiding spots. */
export interface PlacedDecor {
  /** Furniture kind (see FURNITURE). */
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  side: Side;
  roomId: number;
  /** false for rugs: drawn under everything, walkable. */
  blocks: boolean;
  /**
   * Furniture one could hide in, but not tonight: drawn as its "solid" twin
   * (bare table, bed on a platform, open shelves) so the house never shows a hiding place it doesn't have.
   */
  solid?: boolean;
}

export interface House extends Grid {
  orientation: Orientation;
  roomOf: number[][];
  rooms: Room[];
  entry: Point;
  spots: PlacedSpot[];
  decor: PlacedDecor[];
}

/** A spot during a night: tags can change (decoy), carries random weight and evidence. */
export interface NightSpot extends PlacedSpot {
  tags: Set<TagId>;
  /** Tags added by gadgets this night (UI highlights them). */
  addedTags: Set<TagId>;
  /** Random weight 0..noiseMax. */
  noise: number;
  /** The player searched it tonight: a nose finds it (Part 37). */
  touched?: boolean;
}
