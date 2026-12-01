/**
 * The training case ("Первое погружение") and the office tour after it: Dr. Welz explains the game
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
  /** Own buttons instead of "Понятно": the welcome offer at a new game, the offer of the trial case after the tour. */
  choice?: 'welcome' | 'trial';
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
    text: 'Дышите ровно. Это не ваша память — чужая: дом жертвы за минуту до того, как он пришёл. Дело старое, закрытое, здесь уже никто не умрёт. Но время в памяти ограничено: вот номер ночи, стадия — сейчас «Разведка» — и обратный отсчёт. Он закончится, и стадия сменится, как бы вы ни готовились. Пока я говорю, часы стоят.',
    target: '.night-side__clock, .hud',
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
    target: '.night__actions .btn--go',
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
    target: '.spot--hint, .pin--hint',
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
      c.left.length === 2
        ? `А это досье Отдела: черты каждого известны заранее. Топор держат трое, но хромает не каждый — остались ${namesList(c.left)}. По досье они как братья: те же привычки, тот же топор. Глазами их не различить.`
        : `А это досье Отдела: черты каждого известны заранее. Топор держат трое — ${namesList(c.left)}. Отметьте в журнале, что слышали у двери: он хромает. Кто ходит ровно, погаснет сам.`,
    target: '.journal__board',
  },
  'j-next': {
    id: 'j-next',
    text: 'Арестовывать рано: из двоих один ни в чём не виноват. Возвращайтесь в дом — жертва могла что-то оставить.',
    target: '.screen__foot .btn:last-child',
  },

  /* ---------- Night 2: papers in the house ---------- */
  'n2-uv': {
    id: 'n2-uv',
    text: 'Пока тихо — он ещё не пришёл. Жертва что-то прятала в этом доме, бумаги, которые могут оправдать кого-то из двоих. Включите лампу: там, где касались её руки, проступят следы.',
    target: '.night__group--items .btn',
  },
  'n2-search': {
    id: 'n2-search',
    text: 'Комната светится. Подойдите к укрытию в ней и обыщите его. Это небыстро — успейте до того, как он поднимется.',
    target: '.room-uv',
  },

  /* ---------- The day ---------- */
  'j-alibi': {
    id: 'j-alibi',
    text: (c) =>
      `Посмотрите, что нашлось. ${c.cleared ?? 'Один из них'} в ту ночь был за сотни километров — это не догадка, это бумага с печатью телефонной станции. Алиби вычёркивает человека навсегда.`,
    target: '.journal__board',
  },
  'n3-free': {
    id: 'n3-free',
    text: 'Дальше сами. Я рядом: время здесь течёт вдвое медленнее, а ошибка ничего не стоит.',
  },
  'j-arrest': {
    id: 'j-arrest',
    text: (c) =>
      `Остался один — ${c.left[0] ?? 'он'}. Его повадки сходятся с тем, что вы слышали и видели, а алиби у него нет. В настоящем деле днём можно его допросить или обыскать — но каждый такой шаг он почует. Здесь всё ясно: нажмите «Арестовать» и укажите на него.`,
    target: '.screen__foot .btn--danger',
  },

  /* ---------- The office tour, right after the training ---------- */
  'o-hello': {
    id: 'o-hello',
    text: 'Добро пожаловать в Отдел 60. Я доктор Вельц. Вы будете входить в чужую память, прятаться от убийцы и по его повадкам вычислять, кто он. Показать, как всё устроено? Это недолго.',
    choice: 'welcome',
  },
  'o-desk': {
    id: 'o-desk',
    text: 'Это офис — отсюда начинается каждое дело. На столе — дела. Сюжетные открываются по одному; потом появятся подражатели и дело дня.',
    target: office('desk', 'cases'),
  },
  'o-gear': {
    id: 'o-gear',
    text: 'Шкафчик со снаряжением: УФ-лампы, глазок, камера, радионяня. Они расходуются — покупайте на премии. Тут же трофеи пойманных.',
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
  'o-trial': {
    id: 'o-trial',
    text: 'Вот и весь офис. Теперь попробуем на деле: пробное дело — старая закрытая запись, где ошибиться нельзя. Я буду рядом. Идём?',
    target: office('desk', 'cases'),
    choice: 'trial',
  },
};

/** Office tour, in order (it opens with the welcome offer 'o-hello', which isn't part of it). */
export const TOUR = ['o-desk', 'o-gear', 'o-cabinet', 'o-people', 'o-goals', 'o-trial'] as const;
