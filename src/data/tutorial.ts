/**
 * The training case ("Первое погружение") and the office tour: Dr. Welz explains the game one thing
 * at a time, in a note pinned beside what she talks about (an arrow at it). A step either explains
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
  /** Interrogated and gone from the case by his fear (he doesn't limp). */
  walker?: string | null;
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
        say: 'Каждое погружение идёт в три стадии:\n1. **Подготовка** — осмотр дома и укрытий.\n2. **Тревога** — убийца за дверью: разбор шума и выбор укрытия.\n3. **Охота** — наблюдение за убийцей и его повадками: подмечайте как можно больше деталей.',
      },
      'Сейчас подготовка. Это часы: столько осталось до прихода убийцы. Выйдет время — он войдёт в дом, готовы вы или нет. Пока я говорю, часы стоят.',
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
  'n1-result': {
    id: 'n1-result',
    target: '.night-result',
    text: [
      'Ушёл. Вы живы. Здесь всё, что вы увидели и услышали, и что он оставил после себя.',
      'Соберём это и перенесём на доску расследования. Там и решим, кто он.',
    ],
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
    target: '.dsk-left, .night__rumor',
    text: [
      'В этот раз безопасное место я не подскажу. Слушайте, что за дверью, и выбирайте сами.',
      'Вы уже знаете о нём больше, чем в прошлый раз: топор, нога, уши. Всё это по-прежнему работает.',
    ],
  },
  'n3-free': {
    id: 'n3-free',
    text: 'Дальше сами. Я рядом: время здесь течёт медленнее, а ошибка ничего не стоит.',
  },

  /* ---------- The journal after night 2, and the day: watching, interrogation, search ---------- */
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
  'd-day': {
    id: 'd-day',
    target: '.journal__board',
    text: (c) => `Остались ${namesList(c.left)}. В чужой памяти их больше не различить: что можно было услышать, вы услышали. Дальше — в городе, лицом к лицу.`,
  },
  'd-meter': {
    id: 'd-meter',
    target: '.jd-alert, .day',
    text: [
      'Это его нервы. Каждый ваш шаг в городе до него доходит: город маленький.',
      'Дойдёт до ста — он уедет, и дело провалено. Здесь он не уедет, но считать привыкайте.',
    ],
  },
  'd-watch': {
    id: 'd-watch',
    target: '[data-act="watch"]',
    task: () => 'Понаблюдайте за кем-нибудь: «Наблюдать», потом карточка',
    text: [
      'Тише всего — наблюдение. День у человека на хвосте, издалека: он вас не видит, а вы видите, как он ходит и чего сторонится.',
      'Так узнают слабость — тот самый «?». Убийцу это почти не тревожит. Но об убийстве вы так не узнаете ни слова.',
    ],
  },
  'd-ask': {
    id: 'd-ask',
    target: '[data-act="ask"]',
    task: () => 'Допросите кого-нибудь: «Допрос», потом карточка',
    text: [
      'Допрос громче. Зато спросим, где человек был той ночью.',
      'И слабость на допросе тоже видно, если ещё не видели: как идёт, чего сторонится, не спрячешь.',
    ],
  },
  'd-rest': {
    id: 'd-rest',
    target: '[data-act="ask"]',
    task: (c) => `Допросите всех, кто под подозрением (осталось: ${c.toAsk ?? 0})`,
    text: 'Остальных тоже. Так увидите, какие бывают ответы.',
  },
  'd-statements': {
    id: 'd-statements',
    target: '.journal__board',
    text: [
      (c) => `${c.walker ?? 'Один из них'} не хромает: ${g(c, c.walker, 'его', 'её')} слабость другая, а она у человека одна. Убийца хромает — значит, это не ${g(c, c.walker, 'он', 'она')}. Карточка погасла.`,
      (c) => `${c.silent ?? 'Один'} без алиби: ${g(c, c.silent, 'спал', 'спала')}, ${g(c, c.silent, 'пил', 'пила')}, не помнит. Так бывает и с невиновными.`,
      (c) => `${c.story ?? 'Другой'} ${g(c, c.story, 'рассказал', 'рассказала')} гладкую историю, которую нечем проверить. Так врёт убийца — но так говорят и честные.`,
    ],
  },
  'd-search': {
    id: 'd-search',
    target: '[data-act="search"]',
    task: () => 'Обыщите одного из двоих',
    text: [
      'Тут поможет обыск. Он громкий: в настоящем деле его хватит на одного, от силы двух.',
      'У убийцы дома найдётся орудие, у невиновного — ничего или то, что подтвердит его слова. Подумайте, кому нужнее история, которую не проверишь.',
    ],
  },
  'd-empty': {
    id: 'd-empty',
    target: '[data-act="search"]',
    task: () => 'Обыщите второго',
    text: 'Пусто. Это тоже ответ, только дорогой: в настоящем деле он бы уже паковал чемодан. Здесь можно ещё раз.',
  },
  'j-arrest': {
    id: 'j-arrest',
    target: '.screen__foot .btn--danger',
    task: (c) => `Арестуйте: «Арестовать», потом ${c.armed ?? 'карточка'}`,
    text: [
      (c) => `Топор нашёлся. ${c.armed ?? 'Этот человек'} без алиби, с историей, которую не проверишь. Чутьё сходится с доской, хромота — с тем, что вы слышали на лестнице.`,
      'Орудие дома — это уже доказательство. Хватит.',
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
