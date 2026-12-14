import { describe, expect, it } from 'vitest';
import { generateHouse, HOUSE_SIZE } from '../src/core/house';
import { distanceMap, isWalkable } from '../src/core/path';
import { Rng } from '../src/core/rng';
import { TILE, type Orientation } from '../src/core/types';
import { BALANCE } from '../src/data/balance';
import { FURNITURE } from '../src/data/furniture';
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

  it('gives every room at least one hiding spot', () => {
    for (const h of houses) {
      for (const r of h.rooms) expect(h.spots.some((s) => s.roomId === r.id)).toBe(true);
    }
  });

  it('has a spot for every tag its furniture offers (water when there is a bath)', () => {
    const tagsOf = new Map(SPOT_TEMPLATES.map((t) => [t.id, t.tags]));
    const spotOf = new Map(Object.values(FURNITURE).filter((f) => f.spot).map((f) => [f.id, f.spot!]));
    for (const h of houses) {
      const have = new Set(h.spots.flatMap((s) => s.template.tags));
      for (const d of h.decor) {
        const spot = spotOf.get(d.id);
        for (const tag of spot ? tagsOf.get(spot)! : []) expect(have.has(tag)).toBe(true);
      }
    }
  });

  it('draws furniture one could hide in as a solid twin when it is not a spot; no spare doors, hatches, ladders', () => {
    for (const h of houses) {
      for (const d of h.decor) {
        expect(['screen', 'cellar', 'ladder']).not.toContain(d.id);
        expect(!!d.solid).toBe(!!FURNITURE[d.id]?.spot);
      }
    }
  });

  it('sets windows and balconies into the outer wall, the floor in front of them clear', () => {
    for (const h of houses) {
      const inWall = [...h.decor.filter((d) => FURNITURE[d.id]?.place === 'outer'), ...h.spots.filter((s) => FURNITURE[s.furniture].place === 'outer')];
      for (const p of inWall) {
        for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) {
          expect(x === 0 || y === 0 || x === h.w - 1 || y === h.h - 1).toBe(true);
          const dx = p.side === 'W' ? 1 : p.side === 'E' ? -1 : 0;
          const dy = p.side === 'N' ? 1 : p.side === 'S' ? -1 : 0;
          expect(isWalkable(h, x + dx, y + dy)).toBe(true);
        }
      }
    }
  });

  it('keeps the hall a hall: small, never half the house', () => {
    for (const h of houses) {
      const hall = h.rooms.find((r) => r.type === 'hall')!;
      expect(hall.w * hall.h).toBeLessThanOrEqual(48);
    }
  });

  it('sets the TV facing the sofa across the coffee table', () => {
    const all = (h: (typeof houses)[number]) => [...h.decor.map((d) => ({ ...d, kind: d.id })), ...h.spots.map((s) => ({ ...s, kind: s.furniture }))];
    const opp = { N: 'S', S: 'N', W: 'E', E: 'W' } as const;
    for (const h of houses) {
      const items = all(h);
      for (const tv of items.filter((i) => i.kind === 'tv')) {
        const sofa = items.find((i) => i.kind === 'sofa' && i.roomId === tv.roomId && i.side === opp[tv.side]);
        expect(sofa).toBeDefined();
        const horiz = tv.side === 'N' || tv.side === 'S';
        // On the same axis: the screen's middle within the sofa's length.
        const mid = horiz ? tv.x + tv.w / 2 : tv.y + tv.h / 2;
        const [a, b] = horiz ? [sofa!.x, sofa!.x + sofa!.w] : [sofa!.y, sofa!.y + sofa!.h];
        expect(mid > a && mid < b).toBe(true);
        expect(items.some((i) => i.kind === 'coffee' && i.roomId === tv.roomId)).toBe(true);
      }
      for (const r of h.rooms.filter((q) => q.type === 'living')) expect(items.some((i) => i.kind === 'tv' && i.roomId === r.id)).toBe(true);
    }
  });

  it('seats 2–4 at every table and lines the kitchen up along one wall', () => {
    for (const h of houses) {
      const items = [...h.decor.map((d) => ({ ...d, kind: d.id })), ...h.spots.map((s) => ({ ...s, kind: s.furniture }))];
      for (const t of items.filter((i) => i.kind === 'table')) {
        const n = items.filter((c) => c.kind === 'chair' && c.x >= t.x - 1 && c.x <= t.x + t.w && c.y >= t.y - 1 && c.y <= t.y + t.h).length;
        expect(n).toBeGreaterThanOrEqual(2);
        expect(n).toBeLessThanOrEqual(4);
      }
      for (const k of h.rooms.filter((r) => r.type === 'kitchen')) {
        const run = items.filter((i) => i.roomId === k.id && ['fridge', 'sink', 'stove'].includes(i.kind));
        if (run.length < 3) continue;
        // Same wall, and no further apart than the worktops between them.
        expect(new Set(run.map((i) => i.side)).size).toBe(1);
        const pos = run.map((i) => (i.side === 'N' || i.side === 'S' ? i.x : i.y));
        expect(Math.max(...pos) - Math.min(...pos)).toBeLessThanOrEqual(5);
      }
    }
  });

  it('puts every chair at a table or a desk, never alone in a corner', () => {
    type R = { x: number; y: number; w: number; h: number };
    const touches = (a: R, b: R) =>
      (a.x + a.w === b.x || b.x + b.w === a.x) ? a.y < b.y + b.h && b.y < a.y + a.h
        : (a.y + a.h === b.y || b.y + b.h === a.y) ? a.x < b.x + b.w && b.x < a.x + a.w : false;
    for (const h of houses) {
      const seats = [...h.decor.filter((d) => d.id === 'table' || d.id === 'desk'), ...h.spots.filter((s) => s.furniture === 'table' || s.furniture === 'desk')];
      for (const c of h.decor.filter((d) => d.id === 'chair')) expect(seats.some((t) => touches(c, t))).toBe(true);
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
        expect(h.tiles[s.y][s.x]).toBe(FURNITURE[s.furniture].place === 'outer' ? TILE.WALL : TILE.FURNITURE);
        expect(s.w * s.h).toBeGreaterThanOrEqual(1);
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

  it('marks 3 spots near the door', () => {
    for (const h of houses) expect(h.spots.filter((s) => s.nearDoor)).toHaveLength(BALANCE.nearDoorCount);
  });

  it('furnishes every house without blocking anything', () => {
    for (const h of houses) {
      expect(h.decor.filter((d) => d.blocks).length).toBeGreaterThanOrEqual(15);
      expect(new Set(h.decor.map((d) => d.id)).size).toBeGreaterThanOrEqual(10);
      const taken = new Set<string>();
      for (const d of [...h.decor, ...h.spots]) {
        const blocks = 'blocks' in d ? d.blocks : true;
        if (!blocks) continue;
        for (let y = d.y; y < d.y + d.h; y++) for (let x = d.x; x < d.x + d.w; x++) {
          expect(taken.has(`${x},${y}`)).toBe(false);
          taken.add(`${x},${y}`);
          const kind = 'template' in d ? d.furniture : d.id;
          expect(h.tiles[y][x]).toBe(FURNITURE[kind].place === 'outer' ? TILE.WALL : 'template' in d ? TILE.FURNITURE : TILE.DECOR);
        }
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

describe('realistic furniture', () => {
  it('a bed is 2x3 with its head against a wall; a sofa is 3 long; the kitchen has a stove and a sink', () => {
    let beds = 0;
    let kitchens = 0;
    for (let i = 0; i < 200; i++) {
      const h = generateHouse(new Rng(5000 + i), i % 2 ? 'portrait' : 'landscape');
      const all = [...h.decor.map((d) => ({ ...d, kind: d.id })), ...h.spots.map((s) => ({ ...s, kind: s.furniture }))];
      for (const p of all) {
        if (p.kind === 'bed') {
          beds++;
          expect(p.w * p.h).toBe(6);
        }
        if (p.kind === 'sofa') expect(Math.max(p.w, p.h)).toBe(3);
      }
      const kitchen = h.rooms.find((r) => r.type === 'kitchen');
      if (kitchen && all.some((p) => p.roomId === kitchen.id && p.kind === 'stove') && all.some((p) => p.roomId === kitchen.id && p.kind === 'sink')) kitchens++;
    }
    expect(beds).toBeGreaterThan(150);
    expect(kitchens).toBeGreaterThan(150);
  });
});
