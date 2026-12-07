import { TILE, type House } from '../core/types';
import { FURNITURE } from '../data/furniture';
import type { RoomType } from '../data/rooms';
import { LIGHTS, paintFurniture } from './furniture';

/** Pixels per tile in the base image (scaled up with pixelated CSS). */
export const TILE_PX = 12;

type Pattern = 'plank' | 'check' | 'carpet' | 'plain';
const FLOORS: Record<RoomType, [base: string, accent: string, pattern: Pattern]> = {
  living: ['#3a2a26', '#2c1f1e', 'plank'],
  hall: ['#2f2a2c', '#252024', 'plank'],
  study: ['#2a2c2a', '#212321', 'plank'],
  bedroom: ['#2b2340', '#3a3054', 'carpet'],
  kids: ['#232f42', '#2f4058', 'carpet'],
  kitchen: ['#31333f', '#262833', 'check'],
  bathroom: ['#283a46', '#20303b', 'check'],
  storage: ['#1d1b26', '#26232f', 'plain'],
};

const WALL = { base: '#4a4566', top: '#6d6794', shade: '#2a2640', seam: '#3d3858' };
const OUTSIDE = '#07061a';

/** Cheap deterministic hash so the floor texture doesn't flicker between renders. */
const hash = (x: number, y: number) => ((x * 73856093) ^ (y * 19349663)) >>> 0;

const cache = new WeakMap<House, HTMLCanvasElement>();

/** Static image of the house: floors, walls, doors, entry, furniture. Cached per house. */
export function renderHouse(house: House, skip: readonly { x: number; y: number }[] = []): HTMLCanvasElement {
  const hit = cache.get(house);
  if (hit) return hit;

  const c = document.createElement('canvas');
  c.width = house.w * TILE_PX;
  c.height = house.h * TILE_PX;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  const T = TILE_PX;

  g.fillStyle = OUTSIDE;
  g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 260; i++) {
    const h = hash(i, 7);
    g.fillStyle = h % 3 ? '#0f0d24' : '#151233';
    g.fillRect(h % c.width, (h >>> 9) % c.height, 2, 2);
  }

  for (let ty = 0; ty < house.h; ty++) {
    for (let tx = 0; tx < house.w; tx++) {
      const v = house.tiles[ty][tx];
      const px = tx * T;
      const py = ty * T;
      if (v === TILE.FLOOR || v === TILE.FURNITURE || v === TILE.DECOR) {
        const [base, accent, pattern] = FLOORS[house.rooms[house.roomOf[ty][tx]].type];
        g.fillStyle = base;
        g.fillRect(px, py, T, T);
        g.fillStyle = accent;
        const h = hash(tx, ty);
        if (pattern === 'plank') {
          g.fillRect(px, py + 3, T, 1);
          g.fillRect(px, py + 9, T, 1);
          g.fillRect(px + (h % T), py, 1, 3);
          g.fillRect(px + ((h >>> 4) % T), py + 4, 1, 5);
        } else if (pattern === 'check') {
          if ((tx + ty) % 2) g.fillRect(px, py, T, T);
          g.fillStyle = 'rgba(0,0,0,.25)';
          g.fillRect(px, py, T, 1);
          g.fillRect(px, py, 1, T);
        } else if (pattern === 'carpet') {
          g.fillRect(px + 2, py + 2, 2, 2);
          g.fillRect(px + 8, py + 8, 2, 2);
          g.fillRect(px + 8, py + 2, 1, 1);
          g.fillRect(px + 2, py + 8, 1, 1);
        } else {
          g.fillRect(px + (h % 10), py + ((h >>> 5) % 10), 2, 1);
        }
      } else if (v === TILE.WALL) {
        g.fillStyle = WALL.base;
        g.fillRect(px, py, T, T);
        g.fillStyle = WALL.top;
        g.fillRect(px, py, T, 3);
        g.fillStyle = WALL.shade;
        g.fillRect(px, py + T - 2, T, 2);
        g.fillStyle = WALL.seam;
        g.fillRect(px + (ty % 2 ? 3 : 8), py + 3, 1, T - 5);
      } else if (v === TILE.DOOR) {
        g.fillStyle = '#3e2618';
        g.fillRect(px, py, T, T);
        g.fillStyle = '#6b4524';
        g.fillRect(px + 2, py + 2, T - 4, T - 4);
        g.fillStyle = '#f0c050';
        g.fillRect(px + T - 4, py + T / 2, 1, 1);
      } else if (v === TILE.ENTRY) {
        g.fillStyle = '#3a0618';
        g.fillRect(px, py, T, T);
        g.fillStyle = '#ff3d55';
        if (house.orientation === 'landscape') {
          g.fillRect(px, py, 2, T);
          g.fillRect(px + T - 2, py, 2, T);
        } else {
          g.fillRect(px, py, T, 2);
          g.fillRect(px, py + T - 2, T, 2);
        }
      }
    }
  }

  // Depth: walls cast a shadow onto the floor below them and darken the floor beside them.
  const isFloor = (x: number, y: number) => {
    const t = house.tiles[y]?.[x];
    return t === TILE.FLOOR || t === TILE.FURNITURE || t === TILE.DECOR;
  };
  for (let ty = 0; ty < house.h; ty++) {
    for (let tx = 0; tx < house.w; tx++) {
      if (!isFloor(tx, ty)) continue;
      const px = tx * T;
      const py = ty * T;
      if (house.tiles[ty - 1]?.[tx] === TILE.WALL) {
        g.fillStyle = 'rgba(0,0,0,.45)';
        g.fillRect(px, py, T, 3);
        g.fillStyle = 'rgba(0,0,0,.2)';
        g.fillRect(px, py + 3, T, 3);
      }
      if (house.tiles[ty]?.[tx - 1] === TILE.WALL) {
        g.fillStyle = 'rgba(0,0,0,.25)';
        g.fillRect(px, py, 2, T);
      }
      if (house.tiles[ty]?.[tx + 1] === TILE.WALL) {
        g.fillStyle = 'rgba(0,0,0,.18)';
        g.fillRect(px + T - 2, py, 2, T);
      }
    }
  }

  // Everything standing in the house. Furniture one could hide in but can't tonight is drawn as its solid twin.
  const pieces = [
    ...house.decor.filter((d) => !skip.some((p) => p.x === d.x && p.y === d.y)).map((d) => ({ kind: d.id, x: d.x, y: d.y, w: d.w, h: d.h, side: d.side, blocks: d.blocks, solid: !!d.solid })),
    ...house.spots.map((s) => ({ kind: s.furniture, x: s.x, y: s.y, w: s.w, h: s.h, side: s.side, blocks: true, solid: false })),
  ];

  // Rugs on the floor first, then furniture top to bottom, each with a soft shadow.
  for (const p of [...pieces].sort((a, b) => Number(a.blocks) - Number(b.blocks) || a.y - b.y)) {
    // Windows and balconies are part of the wall: no shadow of their own.
    if (p.blocks && FURNITURE[p.kind]?.place !== 'outer') {
      g.fillStyle = 'rgba(0,0,0,.35)';
      g.fillRect(p.x * T + 2, p.y * T + 2, p.w * T, p.h * T);
    }
    paintFurniture(g, p.kind, p.x * T, p.y * T, p.w * T, p.h * T, p.side, p.solid);
  }

  // Pools of light: warm lamps and fire, cold windows and screens. The rest of the house stays dim.
  g.globalCompositeOperation = 'lighter';
  for (const p of pieces) {
    const light = LIGHTS[p.kind];
    if (!light) continue;
    const cx = (p.x + p.w / 2) * T;
    const cy = (p.y + p.h / 2) * T;
    const r = (p.kind === 'lamp' || p.kind === 'fireplace' ? 3.2 : 2.4) * T;
    const grad = g.createRadialGradient(cx, cy, 1, cx, cy, r);
    grad.addColorStop(0, light);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  g.globalCompositeOperation = 'source-over';

  cache.set(house, c);
  return c;
}
