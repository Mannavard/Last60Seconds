import { TILE, type House } from '../core/types';
import type { RoomType } from '../data/rooms';
import { hasSprite, spriteCanvas } from './sprites';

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
export function renderHouse(house: House): HTMLCanvasElement {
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

  // Rugs on the floor first, then the rest of the furniture, then hiding spots on top.
  for (const d of [...house.decor].sort((a, b) => Number(a.blocks) - Number(b.blocks) || a.y - b.y)) {
    if (!hasSprite(d.sprite)) continue;
    if (d.blocks) {
      g.fillStyle = 'rgba(0,0,0,.35)';
      g.fillRect(d.x * T + 2, d.y * T + T - 2, T - 2, 2);
    }
    g.globalAlpha = d.blocks ? 0.85 : 0.55;
    g.drawImage(spriteCanvas(d.sprite), d.x * T, d.y * T);
    g.globalAlpha = 1;
  }

  for (const s of house.spots) {
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fillRect(s.x * T + 2, s.y * T + T - 2, T, 3);
    if (hasSprite(s.template.sprite)) g.drawImage(spriteCanvas(s.template.sprite), s.x * T, s.y * T);
  }

  cache.set(house, c);
  return c;
}
