/**
 * Case-screens lab: one frozen case (№1 «Плотник») with everything the briefing and the verdict show.
 * Victims don't exist in the game data yet: these are written here to see how a victim page reads.
 */
import { spriteUrl, type SpriteName } from '../../src/render/sprites';

export interface Victim {
  name: string;
  age: number;
  who: string;
  addr: string;
  date: string;
  found: string;
  detail: string;
  sprite: SpriteName;
  tint: string;
}

export const CASE = {
  num: '№1',
  title: 'Плотник',
  district: 'Сосновка, частный сектор',
  plot: [
    'Три дома за две недели. Двери целы — он входит, будто его ждали.',
    'Соседи ничего не слышали. Утром — щепки на крыльце и глубокие зарубки на косяках.',
  ],
  known: { text: 'На каждом пороге щепки и следы лезвия. Он рубит дерево.', layer: 'Оружие', trait: 'Топор' },
  suspects: 12,
  nights: 5,
  loadout: 'УФ-лампа ×1',
  opened: '15.11',
};

export const VICTIMS: Victim[] = [
  {
    name: 'Кольцова Анна Сергеевна',
    age: 67,
    who: 'пенсионерка, жила одна',
    addr: 'ул. Лесная, 12',
    date: '02.11',
    found: 'Нашла соседка: калитка стояла открытой с вечера.',
    detail: 'Щепки на крыльце. Зарубка на косяке спальни.',
    sprite: 'plainWomanLow',
    tint: '#c9b8a6',
  },
  {
    name: 'Громов Пётр Ильич',
    age: 54,
    who: 'вдовец, сторож лесопилки',
    addr: 'ул. Садовая, 3',
    date: '08.11',
    found: 'Нашёл почтальон: на стук никто не вышел.',
    detail: 'Засов цел. В сенях разрублен табурет.',
    sprite: 'plainManTall',
    tint: '#b7a99a',
  },
  {
    name: 'Лукина Вера Николаевна',
    age: 41,
    who: 'медсестра, муж на сменах',
    addr: 'ул. Сосновая, 27',
    date: '14.11',
    found: 'Нашёл муж, вернувшись с ночной смены.',
    detail: 'Свет горел до утра. Щепки до самой кухни.',
    sprite: 'plainWoman',
    tint: '#d4c2b0',
  },
];

/** Two more names the night he got away left in another town. */
export const NEW_VICTIMS = [
  { name: 'Неизвестная, ~30 лет', addr: 'Верхнедонск, ул. Мира', date: '21.11' },
  { name: 'Сазонов Г. А., 59 лет', addr: 'Верхнедонск, пер. Речной', date: '23.11' },
];

export const KILLER = {
  name: 'Рябинин Фёдор Глебович',
  short: 'Ф. Рябинин',
  job: 'истопник котельной',
  height: 'среднего роста',
  found: 'При обыске найден топор.',
  sprite: 'plainMan' as SpriteName,
  tint: '#a89a8c',
};

export const WRONG = { name: 'Мельников С. П.', job: 'сторож склада' };

export const REWARD = { total: 525, formula: '$1000 + $250 × 3 сэкономленных ночи', proof: 'Против него ничего: ни совпадения с доской, ни намёка, ни орудия. Взяли по чутью — Отдел заплатил гроши.' };
export const PENALTY = 300;

export type DebriefStatus = 'fact' | 'right' | 'wrong' | 'none';
export const DEBRIEF: { layer: string; real: string; status: DebriefStatus; guess?: string }[] = [
  { layer: 'Чутьё', real: 'Слухач', status: 'none' },
  { layer: 'Фобия', real: 'Боится воды', status: 'right' },
  { layer: 'Повадка', real: 'Педант', status: 'wrong', guess: 'Неряха' },
  { layer: 'Оружие', real: 'Топор', status: 'fact' },
];
export const debriefNote = (d: (typeof DEBRIEF)[number]) =>
  d.status === 'fact' ? 'было известно' : d.status === 'right' ? 'угадал' : d.status === 'wrong' ? `думал: ${d.guess}` : 'догадки не было';

export const PERKS = [
  { name: 'Тихий допрос', desc: 'Допрос настораживает его на 15%, а не на 25%.' },
  { name: 'Тихий шаг', desc: '+4 с на разведку.' },
  { name: 'Последний взгляд', desc: 'Погибнув, запоминаешь 2 наблюдения, а не одно.' },
];

export const SERVICE = { number: 1, cases: 1, of: 6, caught: 1, lost: 0, panic: 0, panicMax: 6 };
export const SERVICE_LOST = { number: 1, cases: 1, of: 6, caught: 0, lost: 1, panic: 2, panicMax: 6 };
export const STARS = { closed: 3, lost: 2, max: 5 };
export const NEXT = '№2 «Тихий сосед»';

export const img = (s: SpriteName, tint?: string) => spriteUrl(s, tint);
export const stars = (n: number, max: number) => '★'.repeat(n) + '☆'.repeat(max - n);
