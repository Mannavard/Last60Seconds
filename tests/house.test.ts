import { describe, expect, it } from 'vitest';
import { generateHouse, HOUSE_SIZE } from '../src/core/house';
import { distanceMap, isWalkable } from '../src/core/path';
import { Rng } from '../src/core/rng';
import { TILE, type Orientation } from '../src/core/types';
import { BALANCE } from '../src/data/balance';
import { SPOT_TEMPLATES } from '../src/data/spots';
import { LAYERS, TRAITS } from '../src/data/traits';

const SEEDS = 300;

describe.each<Orientation>(['landscape', 'portrait'])('generateHouse (%s)', (orientation) => {
  const houses = Array.from({ length: SEEDS }, (_, i) => generateHouse(new Rng(i + 1), orientation));

  it('has the right size and exactly 10 unique hiding spots', () => {
    for (const h of houses) {
      expect(h.w).toBe(HOUSE_SIZE[orientation].w);
      expect(h.h).toBe(HOUSE_SIZE[orientation].h);
      expect(h.spots).toHaveLength(BALANCE.spotsPerHouse);
      expect(new Set(h.spots.map((s) => s.template.id)).size).toBe(BALANCE.spotsPerHouse);
      expect(h.spots.map((s) => s.index)).toEqual([...Array(BALANCE.spotsPerHouse).keys()]);
    }
  });

  it('puts the entry on the expected outer wall', () => {
    for (const h of houses) {
      expect(h.tiles[h.entry.y][h.entry.x]).toBe(TILE.ENTRY);
      if (orientation === 'landscape') expect(h.entry.x).toBe(0);
      else expect(h.entry.y).toBe(h.h - 1);
    }
  });

  it('makes every floor tile reachable and every spot approachable', () => {
    for (const h of houses) {
      const dist = distanceMap(h, h.entry);
      for (let y = 0; y < h.h; y++) for (let x = 0; x < h.w; x++) {
        if (isWalkable(h, x, y)) expect(dist[y][x]).toBeGreaterThanOrEqual(0);
      }
      for (const s of h.spots) {
        expect(h.tiles[s.y][s.x]).toBe(TILE.FURNITURE);
        expect(s.adj.length).toBeGreaterThan(0);
        expect(s.doorDistance).toBeGreaterThan(0);
      }
    }
  });

  it('gives every room a type, one hall containing the entry', () => {
    for (const h of houses) {
      expect(h.rooms.length).toBeGreaterThanOrEqual(5);
      expect(h.rooms.filter((r) => r.type === 'hall')).toHaveLength(1);
      const next = orientation === 'landscape' ? { x: 1, y: h.entry.y } : { x: h.entry.x, y: h.h - 2 };
      expect(h.rooms[h.roomOf[next.y][next.x]].type).toBe('hall');
    }
  });

  it('marks 3 spots near the door and a neighbour for each spot', () => {
    for (const h of houses) {
      expect(h.spots.filter((s) => s.nearDoor)).toHaveLength(BALANCE.nearDoorCount);
      for (const s of h.spots) {
        expect(s.neighbour).not.toBe(s.index);
        expect(s.neighbour).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('furnishes every house without blocking anything', () => {
    for (const h of houses) {
      expect(h.decor.filter((d) => d.blocks).length).toBeGreaterThanOrEqual(5);
      for (const d of h.decor) {
        if (d.blocks) expect(h.tiles[d.y][d.x]).toBe(TILE.DECOR);
        else expect(isWalkable(h, d.x, d.y)).toBe(true);
      }
    }
  });

  it('places most furniture in rooms where it belongs', () => {
    let fitting = 0;
    let total = 0;
    for (const h of houses) for (const s of h.spots) {
      total++;
      if (s.template.rooms.includes(h.rooms[s.roomId].type)) fitting++;
    }
    expect(fitting / total).toBeGreaterThan(0.8);
  });
});

describe('determinism', () => {
  it('same seed gives the same house', () => {
    const a = generateHouse(new Rng('case-1/night-2'));
    const b = generateHouse(new Rng('case-1/night-2'));
    expect(a.tiles).toEqual(b.tiles);
    expect(a.spots.map((s) => s.template.id)).toEqual(b.spots.map((s) => s.template.id));
  });
});

describe('hiding spot templates', () => {
  it('every tag a trait reacts to sits on 3+ realistic spots', () => {
    const traitTags = new Set(LAYERS.flatMap((l) => Object.values(TRAITS[l]).flatMap((t) => [...(t.effect?.tags ?? [])])));
    for (const tag of traitTags) {
      expect(SPOT_TEMPLATES.filter((t) => t.tags.includes(tag)).length, tag).toBeGreaterThanOrEqual(3);
    }
  });

  it('no more fridges, vents or washing machines', () => {
    const ids = SPOT_TEMPLATES.map((t) => t.id);
    for (const gone of ['fridge', 'vent', 'washer', 'clock', 'panel', 'shelf']) expect(ids).not.toContain(gone);
  });
});
