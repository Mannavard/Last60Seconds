/**
 * The training case ("Первый транс") and the office tour after it: Dr. Welz explains the game
 * one thing at a time. Each step is a bubble with her portrait pointing at a part of the screen;
 * night clocks stop while it's open.
 */
import type { TagId } from './tags';

/** What a tip may name: the people still in the case right now, and the last one cleared. */
export interface CoachCtx {
  left: string[];
  cleared: string | null;
}

export interface CoachStep {
  id: string;
  /** `{wood}` and the like are drawn as tag chips, so the words match what's on the spots. */
  text: string | ((c: CoachCtx) => string);
  /** Tags to light up on the spot cards while the tip is open: red — he goes there, green — he doesn't. */
  tags?: Partial<Record<TagId, 'bad' | 'good'>>;
  /** CSS selector of what to point at (the first match on screen). */
  target?: string;
  /** Doesn't stop anything: a note that stays until tapped (used while he walks the house). */
  passive?: boolean;
}

export const TUTORIAL_TIME = 2;

/** Office zone on desktop or its tab on phones — whichever is on screen. */
const office = (spot: string, tab: string) => `.hotspot[data-spot="${spot}"], .hub-tab[data-tab="${tab}"]`;

/** "Грач", "Грач и Лосев", "Грач, Лосев и Мельник". */
export function namesList(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} и ${names[names.length - 1]}`;
}

/*
 * Dr. Welz talks the agent through someone else's memory. She speaks as a guide in the room,
 * not a manual: what he is, what that means for you — and only then which button.
 */
export const COACH: Record<string, CoachStep> = {
  /* ---------- Night 1: listen, look, hide ---------- */
  'n1-intro': {
    id: 'n1-intro',
    text: 'Дышите ровно. Это не ваша память — чужая: дом жертвы за минуту до того, как он пришёл. Дело старое, закрытое, здесь уже никто не умрёт. Пока я говорю, время стоит — видите часы?',
    target: '.hud__timer',
  },
  'n1-tags': {
    id: 'n1-tags',
    text: 'Оглядитесь. В этом доме каждый угол какой-то: {wood} старого шкафа, {cloth} штор, {dark} под кроватью, {high} чердачного люка. Он не ищет наугад. Его ведут руки и страхи — и они всегда ведут в одни и те же места.',
    target: '.spots',
  },
  'n1-axe': {
    id: 'n1-axe',
    text: 'В деле записано: он пришёл с топором. Человек с топором первым делом рубит {wood} — шкафы, сундуки, дверцы. Видите, где вспыхнуло? Туда я бы не лезла.',
    target: '.spots',
    tags: { wood: 'bad' },
  },
  'n1-next': {
    id: 'n1-next',
    text: 'Пройдитесь по дому: коснитесь укрытия — и вы рядом с ним. Когда налюбуетесь, нажмите «Дальше». Он уже на лестнице.',
    target: '.night__actions .btn--danger',
  },
  'n1-rumor': {
    id: 'n1-rumor',
    text: 'Тише. Слышите? Шарк… тук… Он волочит ногу — с такой ногой на чердак не полезешь, так что {high} для вас спасение. А теперь он замер у двери и слушает. Значит, любой {noise} угол позовёт его первым.',
    target: '.night__rumor, .bubble--on',
    tags: { high: 'good', noise: 'bad' },
  },
  'n1-hide': {
    id: 'n1-hide',
    text: 'Он берётся за ручку. Сложите, что знаете: топор тянет его к {wood}, чуткое ухо — к {noise}, а больная нога не пустит туда, где {high}. Два места я подсветила — там он вас не найдёт. Посмотрите, почему, выберите одно и нажмите «Я готов».',
    target: '.spot--hint',
    tags: { wood: 'bad', noise: 'bad', high: 'good' },
  },
  'n1-purge': {
    id: 'n1-purge',
    text: 'Не дышите. Смотрите, куда он идёт первым и мимо чего проходит. Каждый его шаг — показание.',
    target: '.map',
    passive: true,
  },
  'n1-result': {
    id: 'n1-result',
    text: 'Вот что вы унесли с собой. Имён здесь нет — только то, что видели глаза. Что это значит, решаете вы.',
    target: '.obs',
  },

  /* ---------- The journal ---------- */
  'j-signs': {
    id: 'j-signs',
    text: 'Ваш журнал. Запишите, каким вы его запомнили: коснитесь строки — «видел», ещё раз — «точно нет». Топор уже вписан: его видели и до вас.',
    target: '.journal__signs',
  },
  'j-board': {
    id: 'j-board',
    text: (c) =>
      c.left.length === 3
        ? `А это люди, на которых показал город. Топор держат в руках трое — ${namesList(c.left)}, остальные уже погасли. По повадкам эти трое похожи как братья. Дальше решают не глаза, а бумаги и разговоры.`
        : 'А это люди, на которых показал город. Кто не сходится с вашими записями, гаснет сам. Чем точнее журнал, тем меньше лиц остаётся.',
    target: '.journal__board',
  },
  'j-next': {
    id: 'j-next',
    text: 'Арестовывать рано: из троих двое ни в чём не виноваты. Возвращайтесь в дом — жертва могла что-то оставить.',
    target: '.screen__foot .btn:last-child',
  },

  /* ---------- Night 2: papers in the house ---------- */
  'n2-uv': {
    id: 'n2-uv',
    text: 'Жертва что-то прятала в этом доме — бумаги, которые могут оправдать кого-то из троих. Включите лампу: там, где касались её руки, проступят следы.',
    target: '.night__actions .btn:first-child',
  },
  'n2-search': {
    id: 'n2-search',
    text: 'Комната светится. Подойдите к укрытию в ней и обыщите его. Это небыстро, а он уже поднимается — успейте спрятаться.',
    target: '.room-uv',
  },

  /* ---------- The day ---------- */
  'j-alibi': {
    id: 'j-alibi',
    text: (c) =>
      `Посмотрите, что нашлось. ${c.cleared ?? 'Один из них'} в ту ночь был за сотни километров — это не догадка, это бумага с печатью телефонной станции. Его можно забыть.`,
    target: '.journal__board',
  },
  'd-ask': {
    id: 'd-ask',
    text: (c) =>
      `Наступил день. Под подозрением ${c.left.length === 2 ? 'двое' : c.left.length === 3 ? 'трое' : 'несколько человек'}: ${namesList(c.left)}. Бумаг больше нет — значит, разговор. Нажмите «Допрос» и выберите любого: невиновному есть что рассказать о той ночи. Только помните — каждый вопрос доходит и до него.`,
    target: '.day__actions .btn:first-child',
  },
  'd-search': {
    id: 'd-search',
    text: (c) =>
      `Остался один — ${c.left[0] ?? 'он'}. Арестовать можно уже сейчас. Но «больше некому» — плохой довод для суда. Обыск у него может дать настоящую улику. Это громко: ошибётесь домом — он почует и уедет.`,
    target: '.day__actions .btn:nth-child(2)',
  },
  'n3-free': {
    id: 'n3-free',
    text: 'Дальше сами. Я рядом: время здесь течёт вдвое медленнее, а ошибка ничего не стоит.',
  },
  'j-arrest': {
    id: 'j-arrest',
    text: 'Теперь у вас есть всё: его повадки, алиби остальных и вещь, которую не объяснить. Нажмите «Арестовать» и укажите на него.',
    target: '.screen__foot .btn--danger',
  },

  /* ---------- The office tour, right after the training ---------- */
  'o-welcome': {
    id: 'o-welcome',
    text: 'Вы вернулись. Это Отдел 60 — отсюда начинается каждое дело. Покажу, что где.',
  },
  'o-desk': {
    id: 'o-desk',
    text: 'На столе — дела. Сюжетные открываются по одному; потом появятся подражатели и дело дня.',
    target: office('desk', 'cases'),
  },
  'o-gear': {
    id: 'o-gear',
    text: 'Шкафчик со снаряжением: УФ-лампы, кассеты, мел. Они расходуются — покупайте на премии. Тут же трофеи пойманных.',
    target: office('locker', 'gear'),
  },
  'o-cabinet': {
    id: 'o-cabinet',
    text: 'Картотека с фиолетовым ящиком — кабинет памяти. Осколки приходят даже за провалы; на них открываются постоянные таланты.',
    target: office('cabinet', 'cabinet'),
  },
  'o-people': {
    id: 'o-people',
    text: 'Люди Отдела. После каждого дела у нас есть что сказать — заходите. Значок «!» значит, что новое.',
    target: office('doctor', 'people'),
  },
  'o-goals': {
    id: 'o-goals',
    text: 'Листок на стене — дело всей жизни: цели, за которые платят осколками. А радио — это звук, музыка и настройки.',
    target: office('goals', 'more'),
  },
  'o-done': {
    id: 'o-done',
    text: 'Первое настоящее дело — «Плотник» — уже на столе. Удачи. Я буду ждать вас с отчётом.',
    target: office('desk', 'cases'),
  },
};

/** Office tour, in order. */
export const TOUR = ['o-welcome', 'o-desk', 'o-gear', 'o-cabinet', 'o-people', 'o-goals', 'o-done'] as const;
