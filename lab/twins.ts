/**
 * Lab page (dev only, not part of the build): every piece of furniture one can hide in,
 * as a spot (left) and as the solid twin drawn when it isn't one tonight (right). Open /lab/twins.html.
 */
import { FURNITURE } from '../src/data/furniture';
import { paintFurniture } from '../src/render/furniture';
import { TILE_PX } from '../src/render/mapRenderer';

const ZOOM = 4;
const T = TILE_PX;
const grid = document.getElementById('grid')!;

// Door, floor hatch and attic ladder have no twin: when they aren't a spot the house leaves them out.
const NO_TWIN = new Set(['screen', 'cellar', 'ladder']);
for (const def of Object.values(FURNITURE).filter((f) => f.spot && !NO_TWIN.has(f.id))) {
  const card = document.createElement('div');
  card.className = 'card';
  card.innerHTML = `<b>${def.id}</b><div class="pair"></div>`;
  const pair = card.querySelector('.pair')!;
  for (const solid of [false, true]) {
    const w = def.len * T;
    const h = def.depth * T;
    const c = document.createElement('canvas');
    c.width = w + 4;
    c.height = def.place === 'outer' ? h + T / 2 : h + 4;
    c.style.width = `${c.width * ZOOM}px`;
    c.style.height = `${c.height * ZOOM}px`;
    const g = c.getContext('2d')!;
    g.fillStyle = '#2a2236';
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#4a4466';
    if (def.place === 'outer') {
      // Set into the outer wall: wall on both sides, floor below.
      g.fillRect(0, 0, c.width, T);
      paintFurniture(g, def.id, 2, 0, w, h, 'N', solid);
    } else {
      g.fillRect(0, 0, c.width, 2); // the wall it stands against
      paintFurniture(g, def.id, 2, 2, w, h, 'N', solid);
    }
    const box = document.createElement('div');
    box.append(c);
    box.insertAdjacentHTML('beforeend', `<span>${solid ? 'двойник' : 'укрытие'}</span>`);
    pair.append(box);
  }
  grid.append(card);
}
