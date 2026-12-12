/**
 * Face constructor (dev only): /lab/face-builder.html — build a face part by part. Left: the face at 32 px and
 * at 64 px. Right: every layer (face shape, eyes, brows, nose, mouth, hair, beard…) with its current value;
 * click a layer to see all its options on this very face and pick one. «✗» on an option marks it as bad
 * (with the layer note) in localStorage 'faces.parts' — for Claude to read and fix that part.
 * The face lives in the URL hash, so a reload or a shared link keeps it.
 */
import { faceCanvas, makeGenome, type Genome } from '../src/render/faceGen';

type Opt = { v: unknown; label: string };
type Layer = { key: keyof Genome; title: string; opts: Opt[] };
const n = (from: number, to: number, label: (i: number) => string): Opt[] =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ v: from + i, label: label(from + i) }));
const yesNo: Opt[] = [{ v: false, label: 'нет' }, { v: true, label: 'есть' }];

const LAYERS: Layer[] = [
  { key: 'sex', title: 'Пол', opts: [{ v: 'm', label: 'мужчина' }, { v: 'f', label: 'женщина' }] },
  { key: 'age', title: 'Возраст', opts: [{ v: 0, label: 'молодой' }, { v: 1, label: 'средний' }, { v: 2, label: 'пожилой' }] },
  { key: 'skin', title: 'Кожа', opts: n(0, 4, (i) => ['очень светлая', 'светлая', 'смуглая', 'тёмная', 'очень тёмная'][i]) },
  { key: 'jaw', title: 'Форма лица', opts: [{ v: 'round', label: 'круглое' }, { v: 'square', label: 'квадратное' }, { v: 'narrow', label: 'узкое' }, { v: 'long', label: 'вытянутое' }] },
  { key: 'hw', title: 'Ширина лица', opts: n(6, 8, (i) => ['узкое', 'среднее', 'широкое'][i - 6]) },
  { key: 'fh', title: 'Высота лица', opts: n(17, 20, (i) => `${i}`) },
  { key: 'chin', title: 'Подбородок', opts: n(2, 4, (i) => ['острый', 'средний', 'широкий'][i - 2]) },
  { key: 'ear', title: 'Уши: размер', opts: n(0, 2, (i) => ['маленькие', 'средние', 'большие'][i]) },
  { key: 'earOut', title: 'Уши: оттопыренные', opts: yesNo },
  { key: 'eyeGap', title: 'Посадка глаз', opts: n(1, 3, (i) => ['близко', 'средне', 'широко'][i - 1]) },
  { key: 'eye', title: 'Глаза', opts: [{ v: 'normal', label: 'обычные' }, { v: 'wide', label: 'широкие' }, { v: 'narrow', label: 'узкие' }, { v: 'heavy', label: 'тяжёлое веко' }] },
  { key: 'iris', title: 'Цвет глаз', opts: n(0, 4, (i) => ['чёрные', 'карие', 'голубые', 'зелёные', 'серые'][i]) },
  { key: 'gaze', title: 'Взгляд', opts: [{ v: -1, label: 'влево' }, { v: 1, label: 'вправо' }] },
  { key: 'brow', title: 'Брови', opts: [{ v: 'thin', label: 'тонкие' }, { v: 'thick', label: 'густые' }, { v: 'angry', label: 'хмурые' }, { v: 'sad', label: 'домиком' }] },
  { key: 'nose', title: 'Нос', opts: [{ v: 'small', label: 'маленький' }, { v: 'long', label: 'длинный' }, { v: 'wide', label: 'широкий' }, { v: 'hook', label: 'с горбинкой' }] },
  { key: 'mouth', title: 'Губы', opts: [{ v: 'thin', label: 'тонкие' }, { v: 'full', label: 'полные' }, { v: 'wide', label: 'широкий рот' }] },
  { key: 'mood', title: 'Выражение', opts: [{ v: 'flat', label: 'ровное' }, { v: 'smile', label: 'улыбка' }, { v: 'down', label: 'недовольное' }] },
  { key: 'lipstick', title: 'Помада', opts: yesNo },
  { key: 'hair', title: 'Причёска', opts: [
    { v: 'buzz', label: 'под машинку' }, { v: 'short', label: 'короткая' }, { v: 'part', label: 'с пробором' }, { v: 'slick', label: 'зачёс назад' },
    { v: 'curly', label: 'кудри' }, { v: 'receding', label: 'залысины' }, { v: 'bald', label: 'лысый' }, { v: 'longM', label: 'длинные (м)' },
    { v: 'quiff', label: 'кок' }, { v: 'long', label: 'длинные' }, { v: 'bob', label: 'каре' }, { v: 'bun', label: 'пучок' },
    { v: 'pixie', label: 'короткая (ж)' }, { v: 'curlyF', label: 'кудри (ж)' }, { v: 'wavy', label: 'волнистые' },
  ] },
  { key: 'hairColor', title: 'Цвет волос', opts: n(0, 8, (i) => ['чёрные', 'тёмные', 'русые', 'каштановые', 'рыжие', 'светлые', 'седые', 'белые', 'с проседью'][i]) },
  { key: 'facial', title: 'Борода, усы', opts: [{ v: 'none', label: 'нет' }, { v: 'stubble', label: 'щетина' }, { v: 'moustache', label: 'усы' }, { v: 'beard', label: 'борода' }, { v: 'goatee', label: 'бородка' }] },
  { key: 'glasses', title: 'Очки', opts: [{ v: 'none', label: 'нет' }, { v: 'round', label: 'круглые' }, { v: 'square', label: 'обычные' }, { v: 'dark', label: 'тёмные' }] },
  { key: 'scar', title: 'Шрам', opts: yesNo },
  { key: 'mole', title: 'Родинка', opts: [{ v: null, label: 'нет' }, { v: [0, 1], label: 'щека' }, { v: [1, 1], label: 'у рта' }, { v: [2, 1], label: 'другая щека' }] },
  { key: 'freckles', title: 'Веснушки', opts: yesNo },
  { key: 'earring', title: 'Серьги', opts: yesNo },
  { key: 'clothes', title: 'Одежда', opts: [{ v: 'shirt', label: 'рубашка' }, { v: 'tie', label: 'галстук' }, { v: 'tee', label: 'футболка' }, { v: 'turtle', label: 'водолазка' }, { v: 'coat', label: 'пиджак' }, { v: 'blouse', label: 'блузка' }] },
  { key: 'cloth', title: 'Цвет одежды', opts: n(0, 8, (i) => `${i + 1}`) },
];

const BG = '#2a2440';
const BAD = 'faces.parts';
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const labelOf = (l: Layer, g: Genome) => l.opts.find((o) => same(o.v, g[l.key]))?.label ?? String(g[l.key]);

let g: Genome = readHash() ?? makeGenome(`b${Math.floor(Math.random() * 1e6)}`);
let layer: Layer = LAYERS[3];
let size: 32 | 64 = 32;

function readHash(): Genome | null {
  try { return location.hash.length > 1 ? JSON.parse(decodeURIComponent(location.hash.slice(1))) : null; } catch { return null; }
}
function canvas(gen: Genome, large: boolean, px: number): HTMLCanvasElement {
  const c = faceCanvas(gen, BG, large);
  c.style.width = `${px}px`;
  c.style.height = `${px}px`;
  return c;
}

interface Bad { layer: string; value: unknown; label: string; note: string; genome: Genome }
const loadBad = (): Record<string, Bad> => JSON.parse(localStorage.getItem(BAD) ?? '{}');
const badKey = (l: Layer, v: unknown) => `${String(l.key)}=${JSON.stringify(v)}`;

function draw() {
  history.replaceState(null, '', `#${encodeURIComponent(JSON.stringify(g))}`);
  const pics = document.getElementById('pics')!;
  pics.innerHTML = '';
  for (const [large, cap] of [[false, '32 px — доска, списки'], [true, '64 px — дело, досье']] as const) {
    const f = document.createElement('figure');
    f.append(canvas(g, large, 256));
    f.insertAdjacentHTML('beforeend', `<figcaption>${cap}</figcaption>`);
    pics.append(f);
  }

  const box = document.getElementById('layers')!;
  box.innerHTML = '';
  const bad = loadBad();
  for (const l of LAYERS) {
    const d = document.createElement('div');
    const marked = Object.values(bad).filter((b) => b.layer === l.key).length;
    d.className = `layer${l === layer ? ' on' : ''}`;
    d.innerHTML = `<b>${l.title}${marked ? ` · ✗${marked}` : ''}</b><span>${labelOf(l, g)}</span>`;
    d.onclick = () => { layer = l; draw(); };
    box.append(d);
  }

  document.getElementById('optTitle')!.textContent = `${layer.title}: все варианты на этом лице`;
  const opts = document.getElementById('opts')!;
  opts.innerHTML = '';
  for (const o of layer.opts) {
    const variant = { ...g, [layer.key]: o.v } as Genome;
    const k = badKey(layer, o.v);
    const d = document.createElement('div');
    d.className = `opt${same(o.v, g[layer.key]) ? ' on' : ''}${bad[k] ? ' bad' : ''}`;
    d.append(canvas(variant, size === 64, size === 64 ? 128 : 96));
    d.insertAdjacentHTML('beforeend', `<small>${o.label}</small>`);
    const x = document.createElement('button');
    x.className = 'x';
    x.textContent = '✗';
    x.title = 'этот вариант выглядит плохо';
    x.onclick = (e) => {
      e.stopPropagation();
      const all = loadBad();
      if (all[k]) delete all[k];
      else all[k] = { layer: String(layer.key), value: o.v, label: `${layer.title}: ${o.label}`, note: noteOf(layer), genome: variant };
      localStorage.setItem(BAD, JSON.stringify(all));
      draw();
    };
    d.append(x);
    d.onclick = () => { g = variant; draw(); };
    opts.append(d);
  }

  const note = document.getElementById('note') as HTMLTextAreaElement;
  note.value = noteOf(layer);
  note.oninput = () => {
    const notes = JSON.parse(localStorage.getItem('faces.partNotes') ?? '{}');
    notes[layer.key] = note.value;
    localStorage.setItem('faces.partNotes', JSON.stringify(notes));
    const all = loadBad();
    for (const b of Object.values(all)) if (b.layer === layer.key) b.note = note.value;
    localStorage.setItem(BAD, JSON.stringify(all));
  };
  const list = Object.values(bad).map((b) => b.label);
  document.getElementById('notes')!.textContent = list.length ? `Отмечено плохим: ${list.join(' · ')}` : '';
}

function noteOf(l: Layer): string {
  return JSON.parse(localStorage.getItem('faces.partNotes') ?? '{}')[l.key] ?? '';
}

document.getElementById('rand')!.onclick = () => { g = makeGenome(`b${Math.floor(Math.random() * 1e6)}`); draw(); };
document.getElementById('load')!.onclick = () => {
  const s = (document.getElementById('seed') as HTMLInputElement).value.trim();
  if (s) { g = makeGenome(s); draw(); }
};
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-size]')) {
  b.onclick = () => {
    size = Number(b.dataset.size) as 32 | 64;
    document.querySelectorAll('[data-size]').forEach((x) => x.classList.toggle('on', x === b));
    draw();
  };
}
window.addEventListener('hashchange', () => { const h = readHash(); if (h) { g = h; draw(); } });
draw();
