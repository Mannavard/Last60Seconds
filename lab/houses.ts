/**
 * Lab page (dev only, not part of the build): a wall of generated houses to eyeball the layout.
 * /lab/houses.html?from=1&n=12&o=landscape&zoom=2
 */
import { generateHouse } from '../src/core/house';
import { Rng } from '../src/core/rng';
import type { Orientation } from '../src/core/types';
import { ROOM_NAMES } from '../src/data/rooms';
import { renderHouse, TILE_PX } from '../src/render/mapRenderer';

const q = new URLSearchParams(location.search);
const from = Number(q.get('from') ?? 1);
const n = Number(q.get('n') ?? 12);
const o = (q.get('o') ?? 'landscape') as Orientation;
const zoom = Number(q.get('zoom') ?? 2);
const grid = document.getElementById('grid')!;

for (let seed = from; seed < from + n; seed++) {
  const house = generateHouse(new Rng(seed), o);
  const card = document.createElement('div');
  card.className = 'card';
  const rooms = house.rooms.map((r) => `${ROOM_NAMES[r.type]} ${r.w}×${r.h}`).join(' · ');
  card.innerHTML = `<b>#${seed}</b><span>${rooms}</span>`;
  const src = renderHouse(house);
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  c.style.width = `${src.width * zoom}px`;
  c.style.height = `${src.height * zoom}px`;
  const g = c.getContext('2d')!;
  g.drawImage(src, 0, 0);
  g.font = '9px monospace';
  g.fillStyle = 'rgba(255,255,255,.55)';
  for (const r of house.rooms) g.fillText(ROOM_NAMES[r.type], r.x * TILE_PX + 2, r.y * TILE_PX + 9);
  card.prepend(c);
  grid.append(card);
}
