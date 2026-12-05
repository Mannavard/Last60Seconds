import type { Killer, LayerId } from './traits';
import type { PactId } from './meta';
import { ARCHIVE_BASE, ARCHIVE_CASES, isArchiveCase } from './archive';

/**
 * What the briefing tells outright: only the weapon (like an autopsy: "killed with an axe") or nothing.
 * Phobias, senses and habits would show where to hide at once, so a case may still fix them in
 * secret (the story's theme) but they're never handed over as facts. The one exception is the
 * arsonist: the case exists to teach that he sets fires, so that stays told.
 */
export const knownHint = (info: { hint?: CaseHint }): CaseHint | undefined =>
  info.hint?.layer === 'tool' || info.hint?.trait === 'arson' ? info.hint : undefined;

/** One authored hint: a trait fixed for this case and shown in the briefing as the first clue. */
export interface CaseHint<L extends LayerId = LayerId> {
  layer: L;
  trait: Killer[L];
  /** What the police found — how this killer leaves his mark. */
  text: string;
}

export interface CaseInfo {
  id: number;
  title: string;
  district: string;
  victims: number;
  teaser: string;
  plot: readonly string[];
  /** Absent = no starting clue (harder case). */
  hint?: CaseHint;
  /** Crop of the key art used as the case "photo". */
  photo: { x: number; y: number; zoom: number };
  /** He hides inside the houses before the victims come home (Part 46). Unset: decided per run. */
  inside?: boolean;
  /** Traits fixed for this case besides the hinted one (not shown in the briefing). */
  fixed?: Partial<Killer>;
  /** People on the board (default BALANCE.suspectCount). */
  suspects?: number;
  /** Harder cases (none in the story: story cases introduce one new thing each, gently): more checks every night… */
  extraChecks?: number;
  /** …and the night itself is against you (the same conditions as the copycats' pact). */
  pact?: readonly PactId[];
  /** What police bagged at the scene: only things the plot already tells, never a hidden trait. */
  bag?: CaseBag;
}

/** How a bag's contents are drawn. */
export type BagLook = 'chips' | 'cord' | 'cast' | 'clock' | 'matches' | 'wrappers';
/** One evidence bag from the scene. */
export interface CaseBag { title: string; note: string; from: string; look: BagLook }

/**
 * Authored shell of every case. The killer himself is generated each run:
 * only the hinted layer is fixed, the other three are random.
 */
export const CASES: readonly CaseInfo[] = [
  {
    id: 1,
    title: 'Плотник',
    district: 'Сосновка, частный сектор',
    victims: 3,
    teaser: 'Частные дома. На порогах — свежие щепки.',
    plot: [
      'Три дома за две недели. Двери целы — он входит, будто его ждали.',
      'Соседи ничего не слышали. Утром — щепки на крыльце и глубокие зарубки на косяках.',
    ],
    hint: { layer: 'tool', trait: 'axe', text: 'На каждом пороге щепки и следы лезвия. Он рубит дерево.' },
    bag: { title: 'Щепки', note: 'с трёх порогов, сосна', from: 'Полиция', look: 'chips' },
    photo: { x: 56, y: 56, zoom: 2.1 },
  },
  {
    id: 2,
    title: 'Тихий сосед',
    district: 'Многоэтажки на Заводской',
    victims: 4,
    teaser: 'Квартиры, где всегда работал телевизор.',
    plot: [
      'Все жертвы жили одни и засыпали под телевизор.',
      'В каждой квартире шнур выдернут из розетки. Он выключает звук, чтобы слышать.',
    ],
    hint: { layer: 'sense', trait: 'ear', text: 'Выдернутые шнуры и выключенное радио. Он охотится на звук.' },
    bag: { title: 'Шнур телевизора', note: 'выдернут из розетки', from: 'Полиция', look: 'cord' },
    photo: { x: 64, y: 36, zoom: 2.4 },
  },
  {
    id: 3,
    title: 'Водяной',
    district: 'Бараки у реки',
    victims: 3,
    teaser: 'Газеты прозвали его Водяным. Зря.',
    plot: [
      'Бараки у реки, в подвалах вечно стоит вода.',
      'Газеты решили, что он топит жертв. Но следы на полу аккуратно обходят каждую лужу.',
    ],
    hint: { layer: 'phobia', trait: 'hydro', text: 'Следы обходят все лужи и мокрые полы. Воды он боится.' },
    bag: { title: 'Слепок следа', note: 'гипс, пол барака', from: 'Экспертиза', look: 'cast' },
    photo: { x: 46, y: 70, zoom: 2.2 },
  },
  {
    id: 4,
    title: 'Часовщик',
    district: 'Центр, доходные дома',
    victims: 5,
    teaser: 'Все часы в доме остановлены на трёх.',
    plot: [
      'В каждом доме остановлены часы — ровно на трёх.',
      'Двери комнат помечены мелом: 1, 2, 3… Он обходит их по порядку.',
    ],
    hint: { layer: 'pattern', trait: 'pedant', text: 'Меловые номера на дверях. Он обходит комнаты строго по порядку.' },
    bag: { title: 'Настенные часы', note: 'стоят на трёх', from: 'Полиция', look: 'clock' },
    photo: { x: 70, y: 40, zoom: 1.9 },
  },
  {
    id: 5,
    title: 'Последний гость',
    district: 'Дачный посёлок',
    victims: 6,
    teaser: 'Ни одной зацепки.',
    plot: [
      'Он не оставляет следов. Совсем.',
      'Это дело раскроет только тот, кто научился читать убийцу без подсказок.',
    ],
    photo: { x: 48, y: 60, zoom: 3 },
  },
  {
    id: 6,
    title: 'Поджигатель',
    district: 'Слобода у кладбища',
    victims: 3,
    teaser: 'Уходя, он поджигает дом.',
    plot: [
      'Три сгоревших дома. Пожарные говорят: горело сразу в двух местах, и всегда в дальних комнатах.',
      'Жертв находили не там, где он бил, — а у запертых окон в дальних комнатах. Огонь отрезал им выход.',
    ],
    hint: { layer: 'pattern', trait: 'arson', text: 'Два очага в каждом доме, в дальних комнатах. Уходя, он поджигает.' },
    bag: { title: 'Спички', note: 'с очага, дальняя комната', from: 'Пожарные', look: 'matches' },
    photo: { x: 52, y: 64, zoom: 2.4 },
  },
  {
    id: 7,
    title: 'Жилец',
    district: 'Коттеджи за кольцевой',
    victims: 2,
    teaser: 'Он уже в доме, когда жертва возвращается.',
    plot: [
      'Двери не взломаны, окна целы. Соседи за неделю до видели свет на чердаке пустого дома.',
      'В каждом доме нашли лежанку: одеяло, фантики, бутылку. Он жил там, пока хозяева спали.',
    ],
    hint: { layer: 'tool', trait: 'knife', text: 'Одеяла и шторы в домах распороты длинными аккуратными разрезами. У него нож.' },
    bag: { title: 'Фантики', note: 'с лежанки на чердаке', from: 'Полиция', look: 'wrappers' },
    inside: true,
    photo: { x: 74, y: 38, zoom: 2.3 },
  },
];

/* ---------- After the story: copycats and the case of the day ---------- */

export const COPYCAT_BASE = 100;
/** Daily case ids are the date as a number: 20261130. */
export const DAILY_MIN = 20_000_000;

const DISTRICTS = ['Промзона за вокзалом', 'Старый фонд на Набережной', 'Посёлок у карьера', 'Общежития у порта', 'Коттеджи за кольцевой', 'Слобода у кладбища', 'Микрорайон Северный'];
const NICKS = ['Тень', 'Сосед снизу', 'Гость в дождь', 'Почтальон', 'Ночной сторож', 'Звонарь', 'Человек без лица', 'Мастер на час'];
const LINES = [
  'Почерк знакомый — но это не он. Кто-то начитался газет.',
  'Дома открыты изнутри. Свидетелей нет. Отдел снова зовёт тебя.',
  'Он подражает тем, кого ты уже поймал. Но у него свои привычки.',
  'Город затих после твоих дел. И вот — снова.',
];

function pick<T>(list: readonly T[], n: number): T {
  return list[((n % list.length) + list.length) % list.length];
}

/** Endless procedural cases after the story: no starting clue, any trait. */
export function copycatCase(n: number): CaseInfo {
  return {
    id: COPYCAT_BASE + n,
    title: `${pick(NICKS, n * 3 + 1)} (подражатель №${n})`,
    district: pick(DISTRICTS, n * 5 + 2),
    victims: 2 + (n % 4),
    teaser: 'Подражатель. Без зацепок.',
    plot: [pick(LINES, n), 'Ни одной зацепки в брифинге. Только ты, его привычки и пять чужих воспоминаний.'],
    photo: { x: 40 + ((n * 17) % 40), y: 35 + ((n * 11) % 40), zoom: 1.8 + (n % 3) * 0.4 },
  };
}

/** A killer who got away and came back (Part 33): ids REVENGE_BASE + fugitive number. */
export const REVENGE_BASE = 10_000;

export function revengeCase(n: number, title = 'Упущенный'): CaseInfo {
  return {
    id: REVENGE_BASE + n,
    title: `${title}: возвращение`,
    district: pick(DISTRICTS, n * 7 + 3),
    victims: 2 + (n % 3),
    teaser: 'Ты его упустил. Он вернулся — осторожнее, чем был.',
    plot: [
      'Тот же почерк. Тот же человек — ты отпустил его однажды, и газеты это помнят.',
      'Твои старые записи на доске. Но теперь он ждёт тебя: проверяет больше укрытий и пугается быстрее.',
    ],
    photo: { x: 30 + ((n * 13) % 50), y: 40 + ((n * 7) % 30), zoom: 2.3 },
  };
}

export const isRevengeCase = (id: number) => id >= REVENGE_BASE && id < DAILY_MIN;

export function dailyId(date: Date = new Date()): number {
  return date.getFullYear() * 10_000 + (date.getMonth() + 1) * 100 + date.getDate();
}

/** The same case for everyone on a given day. */
export function dailyCase(id: number = dailyId()): CaseInfo {
  const y = Math.floor(id / 10_000);
  const m = Math.floor(id / 100) % 100;
  const d = id % 100;
  return {
    id,
    title: `Дело дня · ${String(d).padStart(2, '0')}.${String(m).padStart(2, '0')}.${y}`,
    district: pick(DISTRICTS, id),
    victims: 1 + (id % 5),
    teaser: 'Одно дело на всех. Чем меньше погружений — тем лучше.',
    plot: ['Сегодня у всех агентов Отдела 60 одно и то же дело. Один и тот же убийца, одни и те же дома.', pick(LINES, id)],
    photo: { x: 40 + (id % 40), y: 35 + ((id >> 3) % 40), zoom: 2 },
  };
}

/**
 * The training case: a recorded dive from an old, closed file, run by Dr. Welz.
 * Nothing in it can go wrong for real; it walks through every part of the game.
 */
export const TRAINING_CASE: CaseInfo = {
  id: 0,
  title: 'Первое погружение',
  district: 'Отдел 60 · кабинет доктора Вельц',
  victims: 1,
  teaser: 'Учебное дело. Доктор Вельц покажет, как всё устроено.',
  plot: [
    'Старое закрытое дело — запись чужих последних шестидесяти секунд. Убийца давно пойман, здесь он никому не навредит.',
    'Доктор Вельц будет рядом всё погружение и подскажет каждый шаг. Ошибиться тут нельзя — можно только научиться.',
  ],
  hint: { layer: 'tool', trait: 'axe', text: 'В деле записано: он рубил двери топором.' },
  bag: { title: 'Щепки', note: 'с выломанной двери', from: 'Архив', look: 'chips' },
  photo: { x: 62, y: 58, zoom: 2.2 },
};

/** The last case: opens once every memory is back. His traits are the agent's own. */
export const FINAL_CASE: CaseInfo = {
  id: 99,
  title: 'Зеркало',
  district: 'Отдел 60, подвал',
  victims: 11,
  teaser: 'Последнее дело. Ты знаешь его почерк.',
  plot: [
    'Одиннадцать старых дел, которые никто не раскрыл. Один почерк. Его архив лежал в подвале Отдела все эти годы.',
    'Психотерапевт отдала папку молча. На последней странице — пустая графа «подозреваемый».',
  ],
  photo: { x: 86, y: 40, zoom: 2.6 },
};

/* ---------- Test cases: one new mechanic on its own, before it joins the story (dev builds only) ---------- */

export const TEST_BASE = 9_000;
export const isTestCase = (id: number) => id > TEST_BASE && id < REVENGE_BASE;

/** Empty while every mechanic has its own story case (the arsonist — №6, the lair — №7). */
export const TEST_CASES: readonly CaseInfo[] = [];

export function caseById(id: number): CaseInfo {
  if (id === TRAINING_CASE.id) return TRAINING_CASE;
  const old = ARCHIVE_CASES.find((c) => c.id === id);
  if (old) return old;
  const test = TEST_CASES.find((c) => c.id === id);
  if (test) return test;
  if (id === FINAL_CASE.id) return FINAL_CASE;
  if (id >= DAILY_MIN) return dailyCase(id);
  if (isRevengeCase(id)) return revengeCase(id - REVENGE_BASE);
  if (id > COPYCAT_BASE) return copycatCase(id - COPYCAT_BASE);
  const c = CASES.find((x) => x.id === id);
  if (!c) throw new Error(`Unknown case ${id}`);
  return c;
}

export const isStoryCase = (id: number) => id < COPYCAT_BASE;

/** Short case number for stamps and titles: 3, П-2, ДЕНЬ. */
export function caseLabel(id: number): string {
  if (id >= DAILY_MIN) return 'ДЕНЬ';
  if (isTestCase(id)) return `Т-${id - TEST_BASE}`;
  if (isArchiveCase(id)) return `А-${id - ARCHIVE_BASE}`;
  if (isRevengeCase(id)) return `Р-${id - REVENGE_BASE}`;
  if (id > COPYCAT_BASE) return `П-${id - COPYCAT_BASE}`;
  return `№${id}`;
}


