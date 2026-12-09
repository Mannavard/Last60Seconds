/**
 * Lab page (dev only, not part of the build): every small thing he may handle (data/lures.ts), on every
 * piece of furniture it can stand on, taken from real generated houses — the bare piece, then the thing in
 * each state it can be in, by light and in the dark (the night's dark layer plus the glow pass).
 * /lab/lures.html?zoom=4&kind=radio&sides=1
 */
import { generateHouse } from '../src/core/house';
import { Rng } from '../src/core/rng';
import type { Lure } from '../src/core/lures';
import type { PlacedDecor } from '../src/core/types';
import { LURE_HOSTS, LURE_KINDS, type LureKind, type LureState } from '../src/data/lures';
import { paintDrips, paintLures } from '../src/render/lures';
import { renderHouse, TILE_PX } from '../src/render/mapRenderer';

const T = TILE_PX;
const q = new URLSearchParams(location.search);
const zoom = Number(q.get('zoom') ?? 4);
const only = q.get('kind');
/** Show the piece against every wall it was found on, not only the first. */
const allSides = q.get('sides') === '1';
const grid = document.getElementById('grid')!;

/** Every state a thing can be in: how the night may start, then what he may leave it as. */
const STATES: Record<LureKind, LureState[]> = {
  radio: ['still', 'off'],
  tap: ['still', 'off'],
  gap: ['still', 'off'],
  alarm: ['still', 'down'],
  photo: ['still', 'down'],
  letters: ['still', 'fanned', 'gone'],
  perfume: ['still', 'moved'],
  flowers: ['still', 'moved'],
  picture: ['still', 'askew', 'straight', 'crooked'],
  chair: ['still', 'askew'],
};

/** A few real pieces of each kind from generated houses, one per wall side. */
const found = new Map<string, { house: ReturnType<typeof generateHouse>; d: PlacedDecor }[]>();
for (let seed = 1; seed < 400; seed++) {
  const house = generateHouse(new Rng(seed), seed % 3 ? 'landscape' : 'portrait');
  for (const d of house.decor) {
    if (!d.blocks) continue;
    const list = found.get(d.id) ?? [];
    if (list.some((e) => e.d.side === d.side)) continue;
    list.push({ house, d });
    found.set(d.id, list);
  }
}

function crop(src: HTMLCanvasElement, d: PlacedDecor): HTMLCanvasElement {
  const x = (d.x - 1) * T, y = (d.y - 1) * T, w = (d.w + 2) * T, h = (d.h + 2) * T;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.drawImage(src, -x, -y);
  c.style.width = `${w * zoom}px`;
  c.style.height = `${h * zoom}px`;
  return c;
}

function cell(label: string, canvas: HTMLCanvasElement): HTMLElement {
  const el = document.createElement('div');
  el.className = 'cell';
  el.append(canvas);
  const s = document.createElement('small');
  s.textContent = label;
  el.append(s);
  return el;
}

for (const kind of LURE_KINDS) {
  if (only && only !== kind) continue;
  const h2 = document.createElement('h2');
  h2.textContent = kind;
  grid.append(h2);
  for (const host of LURE_HOSTS[kind]) {
    const list = found.get(host) ?? [];
    if (!list.length) {
      const miss = document.createElement('p');
      miss.textContent = `${host}: не встречается в домах`;
      grid.append(miss);
      continue;
    }
    for (const { house, d } of allSides ? list : list.slice(0, 1)) {
      const row = document.createElement('div');
      row.className = 'row';
      const b = document.createElement('b');
      b.textContent = `${host} · ${d.side} · ${d.w}×${d.h}`;
      row.append(b);
      const piece = { kind: d.id, x: d.x, y: d.y, w: d.w, h: d.h, side: d.side, roomId: d.roomId };
      const lure: Lure = { kind, piece, adj: [], start: 'still', along: 0.5 };
      const skip = kind === 'chair' ? [piece] : [];
      const base = renderHouse(house, skip);
      const bare = renderHouse(house);
      row.append(cell('место', crop(bare, d)));
      for (const night of [false, true]) {
        for (const s of STATES[kind]) {
          const full = document.createElement('canvas');
          full.width = base.width;
          full.height = base.height;
          const g = full.getContext('2d')!;
          g.imageSmoothingEnabled = false;
          g.drawImage(base, 0, 0);
          const layer = document.createElement('canvas');
          paintLures(layer, house.w, house.h, [lure], [s], null);
          g.drawImage(layer, 0, 0);
          if (night) {
            g.fillStyle = 'rgba(4,3,16,0.9)';
            g.fillRect(0, 0, full.width, full.height);
            const glow = document.createElement('canvas');
            paintLures(glow, house.w, house.h, [lure], [s], null, true);
            g.drawImage(glow, 0, 0);
          }
          row.append(cell(`${night ? 'тьма · ' : ''}${s}`, crop(full, d)));
        }
      }
      // A dripping tap's drop, frame by frame.
      if (kind === 'tap') {
        for (const ms of [40, 130, 220, 330]) {
          const full = document.createElement('canvas');
          full.width = base.width;
          full.height = base.height;
          const g = full.getContext('2d')!;
          g.imageSmoothingEnabled = false;
          g.drawImage(base, 0, 0);
          const a = document.createElement('canvas');
          paintLures(a, house.w, house.h, [lure], ['still'], null);
          g.drawImage(a, 0, 0);
          const b = document.createElement('canvas');
          paintDrips(b, house.w, house.h, [lure], ['still'], [ms]);
          g.drawImage(b, 0, 0);
          row.append(cell(`капля ${ms} мс`, crop(full, d)));
        }
      }
      grid.append(row);
    }
  }
}
