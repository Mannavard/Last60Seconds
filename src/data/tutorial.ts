/**
 * The training case ("Первое погружение") and the office tour: Dr. Welz explains the game one thing
 * at a time, in a note pinned beside what she talks about (an arrow at it). The case goes all the way to
 * the file for the court — find him, then prove it — and stops before the courtroom. A step either explains
 * (pages, "Дальше") or asks for something: then its last page carries a task slip and no button, and
 * the slip ticks itself the moment the player has done it (UNTIL in state/tutorial.ts). Never both.
 * The three styles tried before this one are in docs/archive/COACH_STYLES.md.
 */
import type { TagId } from './tags';

/** What a tip may name: what's on screen right now. */
export interface CoachCtx {
  /** Desktop interface (lists on the right, tools along the bottom) or the phone one. */
  desk?: boolean;
  /** People still in the case, the last one cleared. */
  left: string[];
  cleared: string | null;
  /** Who is a woman, by name (for the verbs). */
  she?: Record<string, boolean>;
  /** Of those still in the case: who told a story nobody can check, who has no alibi at all. */
  story?: string | null;
  silent?: string | null;
  /** Gone from the case by the habit the second dive's door gave away. */
  habitOut?: string | null;
  /** The first one watched, if he limps like him; those watching put out (they walk straight). */
  limper?: string | null;
  walkers?: string[];
  /** Of those still in the case, how many show «Слабость: ?». */
  toWatch?: number;
  /** Whose fear the last found note gave away. */
  noted?: string | null;
  /** The journal has his height (the player's ✓); whose card his looks put out. */
  sawHeight?: boolean;
  eyed?: string | null;
  /** The player saw him in light (the lesson's freeze-frame, or he passed close by a lamp). */
  lit?: boolean;
  /** The spot the player stands at, and the one the lesson lights up as safe. */
  spot?: { name: string; tags: TagId[] } | null;
  hint?: { name: string; tags: TagId[] } | null;
  /** His height as the agent saw it in light, in the journal's words. */
  height?: string | null;
  /** Whose home the weapon was found in. */
  armed?: string | null;
  /** The day: how many of those in the case are questioned, of how many. */
  toAsk?: number;
  /** What he did before leaving tonight: the thing («торшер», as in «отметьте торшер») and the deed («Погасил торшер»). */
  ritual?: { name: string; done: string } | null;
  /** What he handled on his way tonight (core/lures.ts): the thing and how. */
  lure?: { kind: string; act: string } | null;
  /** The lab: where a print tied to the murder night was found; a mark that came back empty after the years; what the family missed («из комода унесли гребень…»). */
  print?: string | null;
  labLost?: boolean;
  trophy?: string | null;
  /** The interrogation room: who sits across the table, and whether he let you in. */
  roomName?: string | null;
  consent?: boolean | null;
  /** The archive caught the story-teller lying. */
  lie?: boolean;
  /** The old file's witness, and whom he picked out of six photos (null — nobody yet). */
  witness?: string | null;
  picked?: string | null;
  lineup?: 'yes' | 'like' | 'no' | null;
  /** Whose sample matched a trace, and whose didn't. */
  matched?: string | null;
  missed?: string | null;
  /** The court's forecast for the story-teller's case, and its episodes («доказано 2 эпизода из 2»). */
  forecast?: string | null;
  episodes?: string | null;
  /** What the search of his home turned up; it was done without a warrant; the victim's blood on the weapon. */
  haul?: string | null;
  lawless?: boolean;
  blood?: number;
}

type Line = string | ((c: CoachCtx) => string | null | undefined);
/** A page that points somewhere else than the step's target — or, with `at: null`, at nothing: it sits in the middle. */
interface AtPage { say: Line; at: string | null }
type Page = Line | AtPage;
/** One page, or several (a page that comes out empty is skipped). */
export type Lines = Page | Page[];
/** A page filled in: its words, and what it points at (null — nothing, the middle of the screen). */
export interface PageOut { text: string; at: string | null | undefined }

export interface CoachStep {
  id: string;
  text: Lines;
  /** A task: a slip on the last page, no button; it ticks itself once done. */
  task?: (c: CoachCtx) => string;
  /** Tags to light up on the spot cards while the tip is open ('bad' — he goes there, 'good' — he doesn't). */
  tags?: Partial<Record<TagId, 'bad' | 'good'>>;
  /** CSS selector of what to point at (every match on screen). The first match is what the note pins to. */
  target?: string;
  /** Doesn't stop anything: a note that stays until tapped (used while he walks the house). */
  passive?: boolean;
  /** The night clock keeps running while it's open (a search has to finish, recon runs out by itself). */
  run?: boolean;
  /** Freezes the hunt while open (the lesson's look at him in light). */
  freeze?: boolean;
  /** On this page (from 0) the note draws his three possible heights at the map's scale, to compare with him. */
  ruler?: number;
  /** A task note that sits low in the middle of the screen, not beside a huge target (the whole map). */
  low?: boolean;
  /** Own buttons instead of "Понятно": the welcome offer at a new game, the offer of the trial case after the tour. */
  choice?: 'welcome' | 'trial';
}

/** On top of the easy difficulty's own ×2: the lesson is for looking around, not for hurrying. */
export const TUTORIAL_TIME = 1.5;

/** Office zone on desktop or its tab on phones — whichever is on screen. */
const office = (spot: string, tab: string) => `.hotspot[data-spot="${spot}"], .hub-tab[data-tab="${tab}"]`;

/** "Грач", "Грач и Лосев", "Грач, Лосев и Мельник". */
export function namesList(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} и ${names[names.length - 1]}`;
}

/** The verb for a named person: "говорил" / "говорила". */
const g = (c: CoachCtx, name: string | null | undefined, m: string, f: string) => (name && c.she?.[name] ? f : m);
/** "Двое", "трое"… for the people left. */
const COUNT = ['никого', 'один', 'двое', 'трое', 'четверо', 'пятеро', 'шестеро', 'семеро', 'восемь'];
const count = (n: number) => COUNT[n] ?? String(n);
const chips = (tags: readonly TagId[] | undefined) => (tags ?? []).map((t) => `{${t}}`).join(' ');
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** Its name on the tab that holds the case for the court: the phone's tab is shorter. */
const courtTab = (c: CoachCtx) => (c.desk ? '«Дело для суда»' : '«Суд»');
/** What he did to a thing on his way, as she'd put it. */
const LURE_SAID: Record<string, string> = {
  'radio:touch': 'Радио смолкло. Тому, кто охотится на слух, шум мешает — он его глушит.',
  'tap:touch': 'Кран перестал капать. Тому, кто охотится на слух, шум мешает — он его глушит.',
  'chair:brush': 'Грохот: он снёс стул — и даже не остановился.',
  'picture:brush': 'Он задел картину плечом — и даже не остановился.',
  'photo:brush': 'Он смахнул рамку с фотографией — и даже не остановился.',
};

/*
 * Dr. Welz talks the agent through someone else's memory: a calm voice in the room, not a manual.
 * Short sentences, plain words, the odd dry remark. One thought a page; what to do, last.
 */
export const COACH: Record<string, CoachStep> = {
  /* ---------- Night 1: listen, look, hide ---------- */
  'n1-intro': {
    id: 'n1-intro',
    target: '.night-side__clock, .hud',
    text: [
      { at: null, say: 'Дышите ровно. Вы сейчас в чужой памяти — в последних минутах жертвы, у неё дома. Скоро сюда придёт убийца.' },
      { at: null, say: 'Ваше дело — спрятаться так, чтобы он прошёл мимо, и рассмотреть его, пока он ищет. Дело старое и закрытое: здесь никто не умрёт по-настоящему.' },
      {
        at: null,
        say: 'Каждое погружение идёт в три стадии:\n1. **Подготовка** — осмотр дома и укрытий.\n2. **Тревога** — убийца рядом: разбор шума и выбор укрытия.\n3. **Охота** — убийца ищет вас: подмечайте как можно больше деталей.',
      },
      'Сейчас подготовка. Таймер наверху показывает, сколько она продлится. Осмотрите дом и укрытия. Когда таймер дойдёт до нуля, начнётся тревога: убийца будет рядом. Пока я говорю, таймер стоит.',
    ],
  },
  'n1-touch': {
    id: 'n1-touch',
    target: '.map, .spots',
    low: true,
    task: () => 'Подойдите к любому укрытию',
    text: (c) => `Пройдитесь по дому. Укрытия на карте в пунктирных рамках, ${c.desk ? 'справа' : 'внизу'} — тем же списком.`,
  },
  'n1-tags': {
    id: 'n1-tags',
    target: '.row--me, .spot--me',
    text: [
      (c) => `«${c.spot?.name}»: ${chips(c.spot?.tags)}. Такие значки есть у каждого укрытия — они говорят, что это за место.`,
      'По этим значкам убийца и выбирает, где искать: в одни места его тянет, другие он обходит. Узнаете, какой он, — поймёте, куда он не заглянет.',
    ],
  },
  'n1-axe': {
    id: 'n1-axe',
    target: '.spots',
    tags: { wood: 'bad' },
    text: [
      'Кое-что о нём уже известно: в деле записано, что он рубил двери топором.',
      'А топором рубят {wood} — шкафы, сундуки, дверцы. Такие места я подсветила. Туда я бы не лезла.',
    ],
  },
  'n1-next': {
    id: 'n1-next',
    target: '.night__actions .btn--go',
    run: true,
    task: () => 'Нажмите «Дальше», когда осмотритесь',
    text: 'Время пошло. Осмотритесь. Не нажмёте сами — он придёт, когда время выйдет.',
  },
  'n1-limp': {
    id: 'n1-limp',
    target: '.snd--new, .night__rumor',
    tags: { high: 'good' },
    text: [
      'Это шум: всё, что слышно в доме. Что-то — точно, что-то — «не уверен»: могло и почудиться. В этот раз вы всё расслышите верно.',
      'Шаги неровные, он волочит ногу. С такой ногой наверх не лезут.',
      'Значит, туда, где {high}, он вряд ли полезет — отсюда {safe}. Такой же значок теперь у подходящих укрытий: там надёжнее, но не наверняка.',
    ],
  },
  'n1-ear': {
    id: 'n1-ear',
    target: '.snd--new, .night__rumor',
    tags: { noise: 'bad' },
    text: [
      'Шаги стихли у самой двери. Он стоит и слушает.',
      'Кто охотится на слух, первым идёт туда, где {noise}: скрипит, звенит, гудит. Отсюда {danger}. Таким же значком я пометила опасные укрытия.',
    ],
  },
  'n1-hide': {
    id: 'n1-hide',
    target: '.spot--hint, .pin--hint, .row--hint',
    tags: { wood: 'bad', noise: 'bad', high: 'good' },
    task: () => 'Встаньте в зелёное место и нажмите «Я готов»',
    text: [
      { at: null, say: 'Он у двери, времени мало. Сложим, что знаем: топор тянет к {wood}, слух — к {noise}, а нога не пустит туда, где {high}.' },
      (c) =>
        `Одно место я отметила зелёным.${
          c.hint?.tags.includes('wood') ? ' Да, там {wood}, и топор туда тянет. Но нога сильнее руки: наверх он не полезет.' : ' Посмотрите на его значки — поймёте, почему он туда не сунется.'
        }`,
    ],
  },
  'n1-purge': {
    id: 'n1-purge',
    target: '.map',
    passive: true,
    text: 'Он вошёл. Смотрите, куда он идёт первым и что обходит стороной — всё это окажется на доске.',
  },
  'n1-light': {
    id: 'n1-light',
    target: '.hunter',
    freeze: true,
    ruler: 1,
    text: [
      'Стоп. Он вышел на свет — теперь его можно рассмотреть. В темноте он тень, а тут виден рост.',
      'Рост бывает трёх видов. Сравните его с ними и запомните, на какой он похож.',
    ],
  },
  'n1-scene': {
    id: 'n1-scene',
    target: '.hunter',
    freeze: true,
    text: [
      'Стоп. Он закончил — но не уходит. Смотрите, у чего он стоит.',
      (c) => `${c.ritual ? `${c.ritual.done}. ` : ''}Перед уходом многие делают что-то своё: гасят свет, пьют воду, берут вещь на память. Это привычка — в другом доме он сделает то же.`,
      'А где он брал рукой, мог остаться след. Запомните это место.',
    ],
  },
  'n1-result': {
    id: 'n1-result',
    target: '.night-result',
    text: [
      'Ушёл. Вы живы. Здесь всё, что вы увидели и услышали, и что он оставил после себя.',
      'Соберём это и перенесём на доску расследования. Там и решим, кто он.',
    ],
  },
  'n1-experts': {
    id: 'n1-experts',
    target: '.ev--scene',
    task: (c) => (c.ritual ? `Отметьте на карте ${c.ritual.name}` : 'Отметьте на карте место, где он задержался'),
    text: [
      { at: null, say: 'Погружение — это прошлое: дом таким, каким он был в ту ночь. С тех пор что-то там могло измениться, а что-то — уцелеть. Вещи из старого дела можно перепроверить — если знать, какие.' },
      'Начнём с места, где он задержался. Нажмите на него прямо на карте.',
    ],
  },
  'n1-tray': {
    id: 'n1-tray',
    target: '.xp',
    text: 'Отмечено — это место уходит на экспертизу. Эмма Корн проверит его сегодня. Мест два: второе на ваш выбор, можно оставить пустым.',
  },

  /* ---------- The journal, first time: who's on the board → what he was like → what you saw → who's left ---------- */
  'j-tabs': {
    id: 'j-tabs',
    target: '.journal__board',
    text: [
      'Доска расследования. Это досье Отдела: восемь человек, кто мог это сделать. У каждого записаны рост, пол, чутьё и повадка.',
      'Пока под подозрением все — вы о нём ещё ничего не записали. Запишем.',
    ],
  },
  'j-signs': {
    id: 'j-signs',
    target: '[data-tab="signs"]',
    task: () => 'Откройте вкладку «Признаки»',
    text: 'Каким он был — пишут здесь.',
  },
  'j-mark': {
    id: 'j-mark',
    target: '[data-layer="sense"], [data-layer="phobia"]',
    task: () => 'Отметьте «Охотится на звук» и «Не поднимается наверх»',
    text: [
      'Тут вы записываете его. Нажмите на строку — ✓ «видел». Ещё раз — ✗ «точно нет». Третий раз стирает.',
      'Мы слышали, как он прислушивался у двери и как волочил ногу. Давайте это отметим.',
    ],
  },
  'j-height': {
    id: 'j-height',
    target: '.jd-ss--looks, [data-layer="height"]',
    task: () => 'Отметьте рост, который видели',
    text: [
      'Рост и пол за дверью не услышишь, их можно только увидеть.',
      (c) => `Он выходил на свет. Отметьте рост, который видели сами.${c.height ? ` На мой взгляд, он был ${c.height}.` : ''}`,
    ],
  },
  'j-dark': {
    id: 'j-dark',
    target: '.jd-ss--looks, [data-layer="height"]',
    text: [
      'Рост и пол за дверью не услышишь, их можно только увидеть.',
      'На свет он вам не попался, а в темноте все одного роста. Оставьте пустым: пробел лучше ошибки.',
    ],
  },
  'j-fact': {
    id: 'j-fact',
    target: '[data-layer="tool"]',
    text: [
      'Топор вписан без вас: его знали ещё до погружения. Такие строки помечены «факт», их не изменить.',
      {
        at: '[data-layer="pattern"], .jd-ss--looks',
        say: 'А это оставьте пустым. Повадку он в этот раз не показал, пол под балахоном не разглядеть. Пустая строка никого не гасит, а ошибка погасит не того.',
      },
    ],
  },
  'j-notes': {
    id: 'j-notes',
    target: '[data-tab="notes"]',
    task: () => 'Откройте вкладку «Заметки»',
    text: 'Что-то забыли — не беда. Всё, что было в погружении, записано.',
  },
  'j-notes2': {
    id: 'j-notes2',
    target: '.jd-notes, .journal__notes',
    text: [
      'Каждая карточка — одна сторона погружения. «Видел из укрытия» — куда он шёл и что обошёл. «Слышал» — звуки, точные и не очень. «Осталось после него» — следы.',
      'Здесь только то, что было. Сомневаетесь в отметке — загляните сюда и вспомните, как всё прошло.',
    ],
  },
  'j-lab': {
    id: 'j-lab',
    target: '.jd-lab, .notes-lab',
    text: [
      'А это ответ Эммы: что нашли на отмеченном.',
      (c) => (c.print ? `${cap(c.print)} — чужой отпечаток. И деталь: выключали уже после, когда жертва была мертва. Значит, след оставлен в ночь убийства, а не когда-то в гостях.` : null),
      (c) => (c.labLost ? 'Где-то пусто: с тех пор следов не сохранилось. Так бывает — потому мест и два.' : null),
      (c) => (c.print ? 'Чей отпечаток — пока неизвестно: в картотеке его нет. Понадобится образец. До этого дойдём.' : 'Следов, которые указали бы на человека, пока нет. Погружений впереди достаточно.'),
    ],
  },
  'j-board': {
    id: 'j-board',
    target: '[data-tab="board"]',
    task: () => 'Вернитесь к «Подозреваемым»',
    text: 'Теперь посмотрим, кто под это подходит.',
  },
  'j-board2': {
    id: 'j-board2',
    target: '.journal__board',
    text: [
      (c) => `Ваши отметки сверились с досье сами. Кто не сходится — погас. Осталось ${c.left.length}.`,
      (c) => (c.eyed ? `${c.eyed} ${g(c, c.eyed, 'погас', 'погасла')} из-за роста — это сделали ваши глаза.` : null),
      'А «Слабость: ?» — пробел. Слабостей в досье нет: хромоту на бумаге не увидишь. Её выдают чужие записки, а в городе — сам человек, если на него посмотреть.',
    ],
  },
  'j-next': {
    id: 'j-next',
    target: '.screen__foot > .btn:last-child',
    task: () => 'Нажмите «Погрузиться»',
    text: (c) => `Арестовывать рано: ${count(c.left.length)}, и по досье их не различить. Может, следующая жертва что-то оставила.`,
  },

  /* ---------- Night 2: items, actions, papers in the house ---------- */
  'n2-intro': {
    id: 'n2-intro',
    target: '.night-side__clock, .hud',
    text: { at: null, say: 'Другой дом, другая жертва. Убийца тот же. В этот раз я придержу время: пока не найдём то, что здесь спрятано, он не придёт. Осмотримся спокойно.' },
  },
  'n2-papers': {
    id: 'n2-papers',
    target: '.spots',
    text: [
      'Что ищем. Люди хранят бумаги: счета за межгород, квитанции, кассеты.',
      'Бумага с датой может доказать, что кого-то той ночью здесь не было. Это алиби: такого человека вычёркивают насовсем.',
    ],
  },
  'n2-uv': {
    id: 'n2-uv',
    target: '.night__group--items .btn',
    run: true,
    task: () => 'Включите УФ-лампу',
    text: [
      'Обыскивать всё подряд долго. Для этого у вас УФ-лампа.',
      'Там, где жертва часто бывала, в ультрафиолете проступят следы пальцев.',
    ],
  },
  'n2-pick': {
    id: 'n2-pick',
    target: '.room-uv, .room--uv',
    run: true,
    task: () => 'Подойдите к укрытию в светящейся комнате',
    text: 'Видите, засветилось? Сюда часто ходили, и в списке эта комната тоже помечена. Бумага в одном из её укрытий.',
  },
  'n2-search': {
    id: 'n2-search',
    target: '.spot-card, .night__group--acts .btn, .pin-act',
    run: true,
    task: () => 'Обыщите укрытие',
    text: 'Теперь руками. Сейчас ищем без спешки. В настоящем деле так не выйдет: пока вы ищете, время идёт.',
  },
  'n2-again': {
    id: 'n2-again',
    target: '.room-uv, .room--uv',
    run: true,
    task: () => 'Обыщите соседнее укрытие',
    text: 'Пусто. Бывает: укрытий в комнате не одно. Соседнее.',
  },
  'n2-paper': {
    id: 'n2-paper',
    target: '.room-uv, .room--uv',
    run: true,
    task: () => 'Обыщите соседнее укрытие',
    text: [
      'Бумага ваша. Но рядом лежит ещё кое-что — чужое, личное.',
      'Записки, рецепты, письма. Об убийстве там ни слова, зато видно, кто чего боится и на что жалуется. А слабостей в досье нет.',
    ],
  },
  'n2-note': {
    id: 'n2-note',
    target: '.room-uv, .room--uv',
    run: true,
    task: () => 'Найдите бумагу — она где-то рядом',
    text: 'Не то, но не выбрасывайте: в таких записках видно, кто чего боится. Прочтём на доске. А бумага где-то рядом.',
  },
  'n2-found': {
    id: 'n2-found',
    target: '.night__actions .btn--go',
    task: () => 'Нажмите «Дальше»',
    text: 'Обе у вас, прочтём на доске. Время снова пошло.',
  },
  'n2-alone': {
    id: 'n2-alone',
    target: '.snd--new, .night__rumor',
    text: [
      'Слышите? Он не ждёт: дёргает дверь, налегает на неё. Это повадка — нетерпеливый. Такой начинает с прихожей, с тех, кто ближе к двери.',
      'Повадки в досье есть, запишем её на доске. А сейчас прячьтесь подальше от входа.',
      'Безопасное место в этот раз не подскажу. Но топор, нога и уши по-прежнему работают.',
    ],
  },
  'n2-lure': {
    id: 'n2-lure',
    target: '.hunter',
    freeze: true,
    text: [
      (c) => LURE_SAID[`${c.lure?.kind}:${c.lure?.act}`] ?? 'Видели? Он что-то тронул по пути.',
      'Пока он ищет, дом меняется: смолкло радио, упал стул, картина висит иначе. Смотрите на карту — это тоже следы.',
      'Где он брал рукой — может остаться отпечаток. Что задел плечом на ходу — вряд ли.',
    ],
  },
  'n2-scene': {
    id: 'n2-scene',
    target: '.hunter',
    freeze: true,
    text: [
      'Опять задержался перед уходом. В прошлый раз погасил свет — теперь другое. Привычек у него две, и он их повторяет из дома в дом.',
      'Что он там делает, скажут эксперты — если отметить место.',
    ],
  },
  'n2-experts': {
    id: 'n2-experts',
    target: '.xp',
    task: () => 'Отметьте места для экспертов',
    text: 'Места для экспертов — снова ваши. Я больше не подсказываю, что важно: что видели, то и отмечайте.',
  },
  'n3-free': {
    id: 'n3-free',
    text: 'Дальше сами. Я рядом: время здесь течёт медленнее, а ошибка ничего не стоит.',
  },

  /* ---------- The journal after night 2: the habit, the papers — every sign but the sex ---------- */
  'j-habit': {
    id: 'j-habit',
    target: '[data-layer="pattern"]',
    task: () => 'Отметьте «Нетерпеливый»',
    text: 'У двери он не стал ждать — дёргал ручку. Это повадка, и она в досье есть. Отметим.',
  },
  'j-habit2': {
    id: 'j-habit2',
    target: '.journal__board',
    text: [
      (c) => `${c.habitOut ?? 'Один из них'} ${g(c, c.habitOut, 'погас', 'погасла')}: в досье у ${g(c, c.habitOut, 'него', 'неё')} другая повадка. Вот зачем слушать дверь.`,
      'Теперь отмечено всё, кроме пола: под балахоном его не разглядеть.',
    ],
  },
  'j-alibi': {
    id: 'j-alibi',
    target: '.journal__board',
    text: [
      (c) => `Смотрите, что нашлось. ${c.cleared ?? 'Один из них'} в ту ночь ${g(c, c.cleared, 'говорил', 'говорила')} по межгороду из другого города. Распечатка со станции, со временем.`,
      'Это алиби. Карточка погасла насовсем, что бы вы потом ни отметили.',
    ],
  },
  'j-note': {
    id: 'j-note',
    target: '.journal__board',
    text: [
      (c) => `А это рецепт. Об убийстве ни слова, но врач пишет, что ${c.noted ?? 'этот человек'} хромает.`,
      'На карточке вместо «?» теперь хромота. Обвинением это не считается: хромают и невиновные.',
    ],
  },
  'j-lab2': {
    id: 'j-lab2',
    target: '.jd-lab, .notes-lab',
    text: [
      (c) => `Эмма снова ответила: ${c.trophy}. Родные хватились пропажи ещё тогда.`,
      'Он уносит вещи на память. Найдётся такая вещь у кого-то дома — это уже не догадка, а улика.',
    ],
  },
  /* ---------- The day: watching — who of them limps ---------- */
  'd-day': {
    id: 'd-day',
    target: '.journal__board',
    text: [
      (c) => `Остались ${namesList(c.left)}. Рост, чутьё, повадка — у всех как у него. В чужой памяти их больше не различить.`,
      'Разница одна — «Слабость: ?». Её человек покажет сам. Дальше — в городе.',
    ],
  },
  'd-meter': {
    id: 'd-meter',
    target: '.jd-alert, .day',
    text: [
      'Это его нервы. Каждый ваш шаг в городе до него доходит: город маленький.',
      'Дойдёт до ста — он уедет, и дело провалено. Здесь шаги вдвое тише и он не уедет, но считать привыкайте.',
    ],
  },
  'd-watch': {
    id: 'd-watch',
    target: '[data-act="watch"]',
    task: () => 'Понаблюдайте за тем, у кого «Слабость: ?»: «Наблюдать», потом карточка',
    text: [
      'Тише всего — наблюдение. День у человека на хвосте, издалека: он вас не видит, а вы видите, как он ходит и чего сторонится.',
      'Так узнают слабость. Убийца хромает: кто не хромает — не он. Но об убийстве так не узнать ни слова.',
    ],
  },
  'd-watched': {
    id: 'd-watched',
    target: '.journal__board',
    text: (c) => `${c.limper ?? 'Этот человек'} хромает. Это ещё не вина: хромают и невиновные. Карточка остаётся.`,
  },
  'd-walker': {
    id: 'd-walker',
    target: '.journal__board',
    text: (c) => {
      const w = c.walkers ?? [];
      const one = w.length <= 1;
      return one
        ? `${w[0] ?? 'Этот человек'} не хромает: слабость у ${g(c, w[0], 'него', 'неё')} другая, а она у человека одна. Значит, это не ${g(c, w[0], 'он', 'она')}. Карточка погасла.`
        : `${namesList(w)} не хромают: слабость у каждого другая, а она у человека одна. Значит, это не они. Карточки погасли.`;
    },
  },
  'd-watch2': {
    id: 'd-watch2',
    target: '[data-act="watch"]',
    task: (c) => `Понаблюдайте за остальными с «?» (осталось: ${c.toWatch ?? 0})`,
    text: 'Остальных тоже — всех, у кого вместо слабости «?».',
  },
  'd-statements': {
    id: 'd-statements',
    target: '.journal__board',
    text: [
      (c) => `${c.silent ?? 'Один'} без алиби: не помнит, и подтвердить некому. Так бывает и с невиновными.`,
      (c) => `${c.story ?? 'Другой'} ${g(c, c.story, 'рассказал', 'рассказала')} гладкую историю, которую нечем проверить. Так врёт убийца — но так говорят и честные.`,
    ],
  },
  /* ---------- Who: the archive and the old file's witness ---------- */
  'd-archive': {
    id: 'd-archive',
    target: '[data-act="archive"]',
    task: (c) => `Отправьте запрос в архив: «Архив», потом ${c.story ?? 'карточка'}`,
    text: [
      (c) => `Историю, которую ${g(c, c.story, 'рассказал', 'рассказала')} ${c.story ?? 'этот человек'}, проверить нечем — пока. Через столько лет люди не помнят, где были. Зато остались бумаги: расписания поездов, журналы смен, договоры.`,
      'Арчи поднимет архив тех лет и сверит историю. Это тихо — до убийцы не дойдёт. Но долго: в настоящем деле — один запрос между погружениями.',
    ],
  },
  'd-lie': {
    id: 'd-lie',
    target: '.journal__board',
    text: (c) => `${c.story ?? 'Он'} ${g(c, c.story, 'солгал', 'солгала')}: последний поезд в ту ночь отменили. Это ещё не вина — врут и от страха, и из-за своих тайн. Но это уже кое-что.`,
  },
  'd-witness': {
    id: 'd-witness',
    target: '[data-tab="notes"]',
    task: () => 'Откройте «Заметки»',
    text: 'Ещё одно. В старом деле лежат протоколы свидетелей — их записала полиция той ночью.',
  },
  'd-photo': {
    id: 'd-photo',
    target: '.jd-proto, .proto',
    task: () => 'Покажите свидетелю фото одного из двоих: «Фото», потом карточка',
    text: [
      { at: '.jd-proto, .proto', say: (c) => `${cap(c.witness ?? 'свидетель')} видел человека у дома. Это слова, не факт: темнота, давность. Но смотрите, кто говорит: сторож на посту трезв и смотрит в оба — это не сосед из бара.` },
      'Ему можно показать фото: шесть лиц, среди них одно — того, кого подозреваете. Один раз на свидетеля: во второй раз он узнает лицо с первого показа.',
    ],
  },
  'd-photo2': {
    id: 'd-photo2',
    target: '.journal__board',
    text: (c) =>
      c.lineup === 'yes'
        ? `Узнал: ${c.picked}. Но и это слова: память дорисовывает лицо, которое ей показали. Суд это взвесит, а вот в дом с одним опознанием не входят.`
        : 'Не узнал. Это тоже ответ — но не приговор: память со временем подводит.',
  },

  /* ---------- Proof: the case for the court ---------- */
  'c-why': {
    id: 'c-why',
    target: '.journal__board',
    text: [
      (c) => `Осталось ${count(c.left.length)}: ${namesList(c.left)}. Оба хромают, оба слушают, оба нетерпеливы. Чутьём между ними не выбрать.`,
      { at: null, say: 'Да и чутьё суду не покажешь: суд не был в погружениях. Ему нужны вещи, бумаги, следы — то, что можно положить на стол.' },
    ],
  },
  'c-court': {
    id: 'c-court',
    target: '[data-tab="court"]',
    task: (c) => `Откройте ${courtTab(c)}`,
    text: 'Всё, что годится для суда, собирается здесь.',
  },
  'c-court2': {
    id: 'c-court2',
    target: '.jd-court__sheet',
    text: [
      { at: '.jd-court__who', say: 'Дело ведут на одного человека — его выбирают сверху.' },
      { at: '.jd-court__pillars', say: 'Четыре вопроса суда: где был, что связывает с жертвами, его ли след на месте, где орудие. ✓ — доказано, точка — ещё нет.' },
      { at: '.jd-court__eps', say: 'Каждое убийство суд разбирает отдельно — это эпизод. Доказан один — двадцать лет. Два — пожизненное.' },
      { at: '.jd-court__stamp', say: (c) => `А это прогноз: что решит суд, если арестовать сейчас. Сейчас — «${c.forecast}».` },
    ],
  },
  'c-sample': {
    id: 'c-sample',
    target: '[data-act="sample"]',
    task: () => 'Возьмите образец у одного из двоих: «Образец», потом карточка',
    text: [
      (c) => (c.print ? 'Чужой отпечаток из дома жертвы — чей? Сравнить его не с чем, пока нет образца.' : 'Следы с мест ни с чем не сравнить, пока нет образца.'),
      'Образец — стакан, из которого человек пил в кафе: группа крови и отпечатки пальцев. Тише допроса, но и это до него доходит.',
    ],
  },
  'c-sample2': {
    id: 'c-sample2',
    target: '[data-act="sample"]',
    task: () => 'Возьмите образец у второго',
    text: (c) => `Не совпал: в доме жертвы ${g(c, c.missed, 'был не', 'была не')} ${c.missed}. Остаётся второй образец.`,
  },
  'c-match': {
    id: 'c-match',
    target: '.jd-court__sheet',
    text: [
      {
        at: '.jd-court__pillars',
        say: (c) => (c.matched
          ? `Совпал. Отпечаток в доме жертвы — ${c.matched}.${c.print ? ' Выключали уже после убийства — значит, след той ночи.' : ''} Смотрите: у следа на месте теперь ✓.`
          : 'Сравнить пока не с чем: чужих следов с мест нет. Образец лежит в деле — он сам сверится, если эксперты что-то найдут.'),
      },
      { at: '.jd-court__eps', say: (c) => (c.matched && c.print ? 'И первый эпизод доказан. Одного мало — дальше.' : null) },
    ],
  },
  /* ---------- The interrogation, with the sample in hand ---------- */
  'd-ask': {
    id: 'd-ask',
    target: '[data-act="ask"]',
    task: (c) => `Допросите обоих: «Допрос», потом карточка (осталось: ${c.toAsk ?? 0})`,
    text: [
      'Теперь допрос. Он громче наблюдения: спросим каждого, где был в ночи убийств.',
      (c) => (c.matched ? `А к ${c.matched} — с образцом на руках: в допросной его можно положить на стол.` : 'А в допросной можно положить на стол то, что у вас есть.'),
    ],
  },
  'c-back': {
    id: 'c-back',
    target: '[data-act="ask"]',
    task: (c) => `Вернитесь в допросную: «Допрос», потом ${c.matched ?? 'карточка'}`,
    text: (c) => `Образец совпал, а ${c.matched ?? 'этого человека'} вы уже допросили. Вернитесь в допросную: теперь есть что положить на стол.`,
  },
  'c-table': {
    id: 'c-table',
    target: '.iroom-table',
    task: () => 'Положите совпавший образец на стол',
    text: [
      (c) => `${g(c, c.roomName, 'Его', 'Её')} образец совпал с отпечатком в доме жертвы. Положите его на стол — пусть ${g(c, c.roomName, 'он', 'она')} знает, что у вас есть.`,
      (c) => `Бумага на столе давит: ${g(c, c.roomName, 'он', 'она')} нервничает сильнее — и может сказать лишнее. Две бумаги за раз, не больше.`,
    ],
  },
  'c-warrant': {
    id: 'c-warrant',
    target: '[data-act="search"]',
    task: (c) => `Обыщите дом по ордеру: «Обыск», потом ${c.story ?? 'карточка'}`,
    text: [
      (c) => `Орудие, ботинки под след на двери, вещи жертв — если они есть, то ${g(c, c.story, 'у него', 'у неё')} дома.`,
      'Но обыск без ордера суд не примет: всё найденное выбросят из дела. Ордер подписывает прокурор Гаррет. В ходатайство ляжет всё, что у вас на человека.',
      'Гаррет не убедить одним «нет алиби» — у полгорода нет алиби. Совпавший образец или оговорка — другое дело.',
    ],
  },
  'c-found': {
    id: 'c-found',
    target: '.journal__board',
    text: [
      (c) => (c.lawless ? 'Нашлось многое — но без ордера. Суд этого не примет; в настоящем деле второго шанса не будет.' : `Нашлось: ${c.haul}.`),
      (c) => (c.blood && !c.lawless ? `Топор ушёл к Эмме. Под обухом, через столько лет, — кровь ${c.blood === 1 ? 'жертвы' : c.blood === 2 ? 'обеих жертв' : 'жертв'}. Это уже не «подходит под раны»: это то самое орудие.` : null),
    ],
  },
  'c-file': {
    id: 'c-file',
    target: '[data-tab="court"]',
    task: (c) => `Откройте ${courtTab(c)}`,
    text: 'Посмотрим, что теперь скажет суд.',
  },
  'c-final': {
    id: 'c-final',
    target: '.jd-court__stamp',
    text: [
      (c) => `«${cap(c.forecast ?? '')}»${c.episodes ? ` — ${c.episodes}` : ''}. Каждая ✓ здесь — ваша: погружения, допросная, архив, прокурор.`,
      'Чутьё указало на человека. Дело это доказало. Так и работаем.',
    ],
  },
  'j-arrest': {
    id: 'j-arrest',
    target: '.screen__foot .btn--danger',
    task: (c) => `Арестуйте: «Арестовать», потом ${c.story ?? 'карточка'}`,
    text: 'Арест — последний шаг. Дело уходит в суд таким, каким вы его собрали: дособрать потом уже нельзя.',
  },

  /* ---------- The interrogation room ---------- */
  'r-room': {
    id: 'r-room',
    target: '.iroom-consent',
    task: () => 'Попросите согласия на обыск',
    text: [
      { at: '.iroom-log', say: (c) => `Допросная. Первая строка — что ${c.roomName ?? 'человек'} ${g(c, c.roomName, 'ответил', 'ответила')} на «где вы были». Через столько лет толком не помнит никто — ни виновный, ни честный.` },
      'Можно попросить разрешения осмотреть дом. Невиновному скрывать нечего — он часто пускает. Отказ ничего не доказывает: отказывают и честные.',
    ],
  },
  'r-back': {
    id: 'r-back',
    target: '.iroom-back',
    text: [
      (c) => (c.consent ? `${c.roomName} ${g(c, c.roomName, 'пустил', 'пустила')}: обыск у ${g(c, c.roomName, 'него', 'неё')} теперь законен и без ордера.` : `${c.roomName} ${g(c, c.roomName, 'отказал', 'отказала')}. Запомним — но не больше.`),
      (c) => (c.matched && c.matched === c.roomName ? null : 'Против этого человека у вас ничего нет: бумага на столе только зря насторожит. Возвращайтесь к доске — сюда можно вернуться в любой момент.'),
    ],
  },
  'r-slip': {
    id: 'r-slip',
    target: '.iroom-log',
    text: [
      (c) => `Слышали? Об этом ${g(c, c.roomName, 'ему', 'ей')} никто не говорил, и ни в одной газете этого не было. Знать мог только тот, кто был в том доме.`,
      'Это оговорка. Для суда — связь с жертвой и ещё один эпизод. Для прокурора — основание для ордера. Возвращайтесь к доске.',
    ],
  },

  /* ---------- The office tour (before the lesson) ---------- */
  'o-hello': {
    id: 'o-hello',
    text: ('Добро пожаловать в Отдел 60. Я доктор Вельц. Вы будете входить в чужую память, прятаться от убийцы и по его повадкам вычислять, кто он. Показать, как всё устроено? Это недолго.'),
    choice: 'welcome',
  },
  'o-desk': {
    id: 'o-desk',
    text: ('Это офис — отсюда начинается каждое дело. На столе — дела. Сюжетные открываются по одному; потом появятся подражатели и дело дня.'),
    target: office('desk', 'cases'),
  },
  'o-gear': {
    id: 'o-gear',
    text: ('Шкафчик со снаряжением: УФ-лампы, глазок, камера, радионяня. Они расходуются — покупайте на премии. Тут же трофеи пойманных.'),
    target: office('locker', 'gear'),
  },
  'o-cabinet': {
    id: 'o-cabinet',
    text: ('Картотека с фиолетовым ящиком — кабинет памяти. Осколки приходят даже за провалы; на них открываются постоянные таланты.'),
    target: office('cabinet', 'cabinet'),
  },
  'o-people': {
    id: 'o-people',
    text: ('Люди Отдела. После каждого дела у нас есть что сказать — заходите. Значок «!» значит, что новое.'),
    target: office('doctor', 'people'),
  },
  'o-goals': {
    id: 'o-goals',
    text: ('Листок на стене — дело всей жизни: цели, за которые платят осколками. А радио — это звук, музыка и настройки.'),
    target: office('goals', 'more'),
  },
  'o-trial': {
    id: 'o-trial',
    text: ('Вот и весь офис. Теперь попробуем на деле: пробное дело — старая закрытая запись, где ошибиться нельзя. Я буду рядом. Идём?'),
    target: office('desk', 'cases'),
    choice: 'trial',
  },
};

/** Office tour, in order (it opens with the welcome offer 'o-hello', which isn't part of it). */
export const TOUR = ['o-desk', 'o-gear', 'o-cabinet', 'o-people', 'o-goals', 'o-trial'] as const;

/** A step's pages, filled in for what's on screen; `at` undefined — the step's own target. */
export function stepPages(step: CoachStep, c: CoachCtx): PageOut[] {
  const raw = step.text;
  const list = Array.isArray(raw) ? raw : [raw];
  const fill = (l: Line) => (typeof l === 'string' ? l : l(c));
  return list
    .map((p) => (typeof p === 'object' ? { text: fill(p.say), at: p.at } : { text: fill(p), at: undefined }))
    .filter((p): p is PageOut => Boolean(p.text));
}

/** Just the words of a step's pages. */
export const stepLines = (step: CoachStep, c: CoachCtx): string[] => stepPages(step, c).map((p) => p.text);
