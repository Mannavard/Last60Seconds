/**
 * Lab page (dev only, not part of the build): killer look variants side by side,
 * close up, at game scale, in motion, and in a real dark house. Open /lab/killers.html on the dev server.
 */
import { generateHouse } from '../src/core/house';
import { Rng } from '../src/core/rng';
import { renderHouse } from '../src/render/mapRenderer';
import { drawLight, lookOf } from '../src/render/light';
import type { House } from '../src/core/types';

const PALETTE: Record<string, string | null> = {
  '.': null,
  k: '#000000',
  d: '#3a3a3a', // the current cloth
  D: '#2c2a33', // folds
  h: '#4a3828', // hair
};

interface Eye { x: number; y: number; w?: number; h?: number }
interface Look {
  name: string;
  note: string;
  rows: string[];
  eyes: Eye[];
}

/** Mirror left halves into full symmetric rows. */
const sym = (half: string[]) => half.map((h) => h + [...h].reverse().join(''));

const CURRENT = ['....kkkk....', '...kddddk...', '..kddddddk..', '.kkkkkkkkkk.', '...kkkkkk...', '...kkkkkk...', '..kddddddk..', '.kddddddddk.', '.kddkddkddk.', 'kdddkddkdddk', 'kdd.kddk.ddk', 'kk..kddk..kk', '....kddk....', '....kk.kk...', '...kkk.kkk..', '..kkkk.kkkk.'];

/** The current eyes, exactly: two light dots in the slit, the same in every variant. */
const eyesAt = (y: number): Eye[] => [{ x: 4.4, y, w: 1.25, h: 1 }, { x: 12 - 4.4 - 1.25, y, w: 1.25, h: 1 }];

/** A cloak: head, shoulders, then the robe stretched to the height, then the hem. Width is always 12. */
interface Cloak { name: string; note: string; head: string[]; top: string[]; mid: string[]; hem: string[]; eyeY: number }
const HEIGHTS = [
  { key: 'низкий', rows: 15 },
  { key: 'средний', rows: 19 },
  { key: 'высокий', rows: 23 },
] as const;

function cloak(c: Cloak, rows: number): string[] {
  const n = rows - c.head.length - c.top.length - c.hem.length;
  const mid = Array.from({ length: n }, (_, i) => c.mid[i % c.mid.length]);
  return sym([...c.head, ...c.top, ...mid, ...c.hem]);
}

const CLOAKS: Cloak[] = [
  {
    name: 'I. Острый',
    note: 'Острый капюшон, лицо — провал, плащ до пола. Ног не видно: кажется, что он плывёт.',
    head: ['.....k', '....kD', '...kdD', '..kdkk', '..kdkk', '..kddk'],
    top: ['.kdddd', '.kddDd'],
    mid: ['kddDdd'],
    hem: ['.kkkkk'],
    eyeY: 3.5,
  },
  {
    name: 'II. Козырёк',
    note: 'Голова как у нынешнего — капюшон с козырьком и щелью, — но вместо рук и ног длинный плащ.',
    head: ['....kk', '...kdd', '..kddd', '.kkkkk', '...kkk', '...kkk'],
    top: ['..kddd', '.kdddd'],
    mid: ['kdddDd'],
    hem: ['.kkkkk'],
    eyeY: 4,
  },
  {
    name: 'III. Глубокий',
    note: 'Широкий глубокий капюшон, лицо уходит в темноту. Длинные рукава висят впереди, кистей не видно; подол рваный.',
    head: ['....kk', '..kkdd', '.kdddd', '.kdkkk', '.kdkkk', '.kdkkk', '..kddk'],
    top: ['.kdddd', 'kddddd', 'kdkDdd', 'kdkDdd', 'kkkkDd'],
    mid: ['kddDdd'],
    hem: ['kk.kdk'],
    eyeY: 4,
  },
];

/**
 * A plain killer — no robe, an amateur: knit mask with the same slit, jacket or coat, legs.
 * Parts stretch to the height: extra rows go to the torso and the legs.
 */
/** A part of the figure: fixed rows, or one row repeated to take a share of the extra height. */
type Part = string[] | { row: string; grow: number };
interface Plain { name: string; note: string; parts: Part[]; eyeY: number }
function plain(p: Plain, rows: number): string[] {
  const fixed = p.parts.reduce((n, part) => n + (Array.isArray(part) ? part.length : 0), 0);
  const growing = p.parts.filter((part) => !Array.isArray(part)) as { row: string; grow: number }[];
  let left = rows - fixed;
  const counts = growing.map((g, i) => {
    const n = i === growing.length - 1 ? left : Math.max(1, Math.round((rows - fixed) * g.grow));
    left -= n;
    return n;
  });
  let gi = 0;
  return p.parts.flatMap((part) => (Array.isArray(part) ? part : Array(counts[gi++]).fill(part.row)));
}
const full = (half: string) => sym([half])[0];

const PLAINS: Plain[] = [
  {
    name: 'IV. Мужчина',
    note: 'Тело нынешнего — руки врозь, стойка буквой А, — но без капюшона: вязаная маска с прорезью.',
    parts: [
      ['....kkkk....', '...kddddk...', '...kddddk...', '...kkkkkk...', '...kddddk...', '....kddk....'],
      ['..kddddddk..', '.kddddddddk.'],
      { row: '.kddkddkddk.', grow: 0.4 },
      ['kdddkddkdddk', 'kdd.kddk.ddk', 'kk..kddk..kk', '....kddk....'],
      { row: '...kk..kk...', grow: 0.6 },
      ['..kkk..kkk..'],
    ],
    eyeY: 3,
  },
  {
    name: 'V. Женщина',
    note: 'Без балахона. Волосы из-под маски до плеч, узкие плечи, талия, пальто расходится к подолу.',
    parts: [
      ['....kk', '...khh', '..khhh', '..hkkk', '..hkdd', '..hhkd', '..hkdd', '..hdkd'].map(full),
      { row: full('..kdkd'), grow: 0.35 },
      ['..kkkd', '...kdd'].map(full),
      { row: full('..kddd'), grow: 0.35 },
      ['.kkkkk'].map(full),
      { row: full('....k.'), grow: 0.3 },
      [full('...kk.')],
    ],
    eyeY: 3,
  },
];

const looks = new Map<string, Look>();
looks.set('now', { name: 'Сейчас', note: 'Нынешний спрайт, для сравнения.', rows: CURRENT, eyes: eyesAt(4) });
for (const c of CLOAKS) {
  for (const h of HEIGHTS) {
    looks.set(`${c.name}|${h.key}`, { name: `${c.name.split(' ')[1]} · ${h.key}`, note: c.note, rows: cloak(c, h.rows), eyes: eyesAt(c.eyeY) });
  }
}
for (const p of PLAINS) {
  for (const h of HEIGHTS) {
    looks.set(`${p.name}|${h.key}`, { name: `${p.name.split(' ')[1]} · ${h.key}`, note: p.note, rows: plain(p, h.rows), eyes: eyesAt(p.eyeY) });
  }
}
const get = (key: string) => looks.get(key)!;

/* ---------- drawing ---------- */

const urls = new Map<string[], string>();
function spriteUrl(rows: string[]): string {
  const hit = urls.get(rows);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = rows[0].length;
  c.height = rows.length;
  const g = c.getContext('2d')!;
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    const col = PALETTE[ch];
    if (!col) return;
    g.fillStyle = col;
    g.fillRect(x, y, 1, 1);
  }));
  const url = c.toDataURL();
  urls.set(rows, url);
  return url;
}

const el = (tag: string, cls = '', style: Partial<CSSStyleDeclaration> = {}) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  Object.assign(e.style, style);
  return e;
};
const text = (tag: string, cls: string, t: string) => Object.assign(el(tag, cls), { textContent: t });

/** The figure with its eyes, `cell` px per sprite cell. */
function figure(look: Look, cell: number, unlit = false): HTMLElement {
  const cols = look.rows[0].length;
  const rows = look.rows.length;
  const f = el('div', `fig${unlit ? ' fig--unlit' : ''}`, { width: `${cols * cell}px`, height: `${rows * cell}px` });
  const img = el('img', 'px') as HTMLImageElement;
  img.src = spriteUrl(look.rows);
  const eyes = el('span', 'eyes');
  for (const e of look.eyes) {
    eyes.append(el('span', 'eye eye--dot', {
      left: `${(e.x / cols) * 100}%`, top: `${(e.y / rows) * 100}%`,
      width: `${((e.w ?? 1.25) / cols) * 100}%`, height: `${((e.h ?? 1) / rows) * 100}%`,
    }));
  }
  f.append(img, eyes);
  return f;
}

const T = 34; // px per tile, about the desktop game (a 30-tile house on a 1080p screen)
const CELL = (1.4 / 12) * T; // a sprite cell at game scale

function scene(house: House, base: HTMLCanvasElement, look: Look, at: { x: number; y: number }, night: boolean): HTMLElement {
  const W = 400;
  const H = 170;
  const box = el('div', 'scene');
  const map = el('div', 'map', {
    width: `${house.w * T}px`, height: `${house.h * T}px`,
    left: `${W * 0.62 - (at.x + 0.5) * T}px`, top: `${H * 0.55 - (at.y + 0.5) * T}px`,
  });
  const floor = base.cloneNode() as HTMLCanvasElement;
  floor.getContext('2d')!.drawImage(base, 0, 0);
  floor.className = 'px';
  const dark = el('canvas') as HTMLCanvasElement;
  const warm = el('canvas', 'warm') as HTMLCanvasElement;
  const lookL = lookOf(night ? ({ sense: 'night', phobia: 'none' } as never) : undefined);
  drawLight(dark, warm, document.createElement('canvas'), {
    house, look: lookL, power: lookL.mains ? 1 : 0, at: { x: at.x + 0.5, y: at.y + 0.5 }, facing: 165, lit: new Map(), flicker: 1,
  });
  map.append(floor, dark, warm);
  const cols = look.rows[0].length;
  const rows = look.rows.length;
  const fig = figure(look, CELL, night);
  // Feet where the current sprite's feet are; centred on the tile.
  fig.style.left = `${(at.x + 0.5) * T - (cols * CELL) / 2}px`;
  fig.style.top = `${(at.y + 0.967) * T - rows * CELL}px`;
  map.append(fig);
  box.append(map, text('span', 'scene__tag', night ? 'в темноте' : 'с фонарём'));
  return box;
}

function card(look: Look, house: House, base: HTMLCanvasElement, at: { x: number; y: number }): HTMLElement {
  const c = el('div', 'card');
  const t = el('div', 'card__text');
  t.append(text('h2', '', look.name), text('p', 'note', look.note));
  const close = el('div', 'close');
  close.append(figure(look, 8));
  const scenes = el('div', 'scenes');
  scenes.append(scene(house, base, look, at, false), scene(house, base, look, at, true));
  c.append(t, close, scenes);
  return c;
}

const slot = (look: Look, cell: number, unlit = false) => {
  const s = el('div', 'lineup__slot');
  s.append(figure(look, cell, unlit), text('span', '', look.name));
  return s;
};

/** All of them side by side: close up, then at game scale in the light and in the dark. */
function lineup(list: Look[]): HTMLElement {
  const wrap = el('div', 'lineup');
  const close = el('div', 'lineup__row');
  for (const l of list) close.append(slot(l, 5));
  wrap.append(close);
  for (const dark of [false, true]) {
    const floor = el('div', `floor${dark ? ' floor--dark' : ''}`);
    for (const l of list) floor.append(slot(l, CELL, dark));
    wrap.append(floor);
  }
  return wrap;
}

/** The poses the hunt plays (night.css), live. */
const POSES = [
  ['st-walk', 'идёт, смотрит по сторонам'],
  ['st-stop', 'стоит у укрытия'],
  ['st-squint', 'прищур (иногда)'],
  ['st-look', 'прислушивается'],
  ['st-twitch', 'вспыльчивый: дёргается'],
  ['st-raise', 'замах'],
] as const;

function poses(list: Look[]): HTMLElement {
  const wrap = el('div', 'anim');
  for (const [cls, label] of POSES) {
    const row = el('div', `anim__row ${cls}`);
    row.append(text('span', 'anim__label', label));
    for (const l of list) row.append(slot(l, CELL * 2));
    wrap.append(row);
  }
  return wrap;
}

const SHOWN = [...CLOAKS.slice(0, 2), ...PLAINS];
const all = [get('now'), ...SHOWN.flatMap((c) => HEIGHTS.map((h) => get(`${c.name}|${h.key}`)))];
document.getElementById('lineup')!.append(lineup(all));
document.getElementById('anim')!.append(poses([get('now'), ...SHOWN.map((c) => get(`${c.name}|средний`))]));

const house = generateHouse(new Rng(new URLSearchParams(location.search).get('seed') ?? 'lab-7'), 'landscape');
const base = renderHouse(house);
const room = [...house.rooms].sort((a, b) => b.w * b.h - a.w * a.h)[0];
const at = { x: room.x + Math.floor(room.w * 0.6), y: room.y + Math.floor(room.h / 2) };
const bodies = document.getElementById('bodies')!;
for (const l of [get('now'), ...SHOWN.map((c) => get(`${c.name}|средний`))]) bodies.append(card(l, house, base, at));
