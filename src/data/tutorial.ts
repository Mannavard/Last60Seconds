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
  /** Of those still in the case: who told a story nobody can check, who has no alibi at all. */
  story?: string | null;
  silent?: string | null;
  /** Interrogated and gone from the case by his fear (he doesn't limp). */
  walker?: string | null;
  /** Whose fear the last found note gave away. */
  noted?: string | null;
  /** The journal has his height (the player's ✓ or a fact); whose card his looks put out. */
  sawHeight?: boolean;
  eyed?: string | null;
  /** He passed close to the player in light: the summary says how tall he is (the player still marks it). */
  heightFact?: boolean;
}

export interface CoachStep {
  id: string;
  /** `{wood}` and the like are drawn as tag chips, so the words match what's on the spots. */
  text: string | ((c: CoachCtx) => string);
  /** Tags to light up on the spot cards while the tip is open (drawn the same either way; 'bad' — he goes there, 'good' — he doesn't). */
  tags?: Partial<Record<TagId, 'bad' | 'good'>>;
  /** CSS selector of what to point at (the first match on screen). */
  target?: string;
  /** Doesn't stop anything: a note that stays until tapped (used while he walks the house). */
  passive?: boolean;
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

/*
 * Dr. Welz talks the agent through someone else's memory. She speaks as a guide in the room,
 * not a manual: what he is, what that means for you — and only then which button.
 */
export const COACH: Record<string, CoachStep> = {
  /* ---------- Night 1: listen, look, hide ---------- */
  'n1-intro': {
    id: 'n1-intro',
    text: 'Дышите ровно. Это не ваша память — чужая: дом жертвы за минуту до того, как он пришёл. Дело старое, закрытое, здесь уже никто не умрёт. Но время в памяти ограничено: вот номер ночи, стадия — сейчас «Подготовка» — и обратный отсчёт. Он закончится, и стадия сменится, как бы вы ни готовились. Пока я говорю, часы стоят.',
    target: '.night-side__clock, .hud',
  },
  'n1-tags': {
    id: 'n1-tags',
    text: 'Оглядитесь. Все укрытия дома — в списке, по комнатам, и на карте в пунктирных рамках. У каждого свои значки: {wood} старого шкафа, {cloth} штор, {dark} под кроватью, {high} чердачного люка. Он не ищет наугад. Его ведут руки и страхи — и они всегда ведут в одни и те же места.',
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
    text: 'Пройдитесь по дому, пока тихо: коснитесь укрытия на карте или в списке — и вы рядом с ним. Когда осмотритесь, нажмите «Дальше». Он уже на лестнице.',
    target: '.night__actions .btn--go',
  },
  'n1-rumor': {
    id: 'n1-rumor',
    text: 'Тише. Слышите? Шарк… тук… Он волочит ногу — с такой ногой на чердак не полезешь, так что {high} для вас спасение. А теперь он замер у двери и слушает. Значит, любой {noise} угол позовёт его первым. Всё, что вы слышали, остаётся слева, и под каждым звуком — что он значит: щит — туда он не пойдёт, треугольник — пойдёт первым. Те же знаки встали на карте и в списке.',
    target: '.night__rumor, .bubble--on, .snd--new',
    tags: { high: 'good', noise: 'bad' },
  },
  'n1-hide': {
    id: 'n1-hide',
    text: 'Он берётся за ручку. Сложите, что знаете: топор тянет его к {wood}, чуткое ухо — к {noise}, а больная нога не пустит туда, где {high}. Самое надёжное место я подсветила — там он вас не найдёт. Посмотрите на его метки и поймёте почему. Встаньте туда — синий человечек на карте это вы — и нажмите «Я готов».',
    target: '.spot--hint, .pin--hint, .row--hint',
    tags: { wood: 'bad', noise: 'bad', high: 'good' },
  },
  'n1-purge': {
    id: 'n1-purge',
    text: 'Охота началась. Смотрите, куда он идёт первым и мимо чего проходит. Каждый его шаг — показание.',
    target: '.map',
    passive: true,
  },
  'n1-result': {
    id: 'n1-result',
    text: 'Ночь кончилась. Вот её сводка: что вы унесли с собой и что видели глаза. Имён здесь нет — только куда он пошёл, что тронул, что было в руке. Что это значит, решаете вы.',
    target: '.night-result',
  },

  /* ---------- The journal ---------- */
  'j-signs': {
    id: 'j-signs',
    text: (c) =>
      `Ваш журнал. Запишите, каким вы его запомнили: коснитесь строки — «видел», ещё раз — «точно нет». Топор уже вписан: его видели и до вас. ${
        c.heightFact
          ? 'Рост тоже ваш: он прошёл совсем рядом, на свету, — сводка это помнит. Отметьте сами.'
          : 'Рост — по памяти: каким был силуэт, когда он проходил под лампой? В темноте он только тень, там не разглядишь.'
      } Балахон прячет остальное. Но не каждый приходит в балахоне.`,
    target: '.journal__signs',
  },
  'j-board': {
    id: 'j-board',
    text: (c) =>
      c.left.length <= 5
        ? `Остались ${namesList(c.left)}: все идут на звук и начинают от порога${c.sawHeight ? ', все одного с ним роста' : ''}. По досье они как братья. А хромоту в бумагах не увидишь — видите «?» на карточках? Страхов Отдел не записывает. Их выдают встреча лицом к лицу или чужие бумаги.`
        : `А это досье Отдела: чутьё и повадки каждого записаны заранее. ${
            c.eyed ? `Одна карточка уже погасла: ${c.eyed} выглядит не так, как тот, кого вы видели. Этого человека отпустили ваши собственные глаза — если они не ошиблись. ` : ''
          }Топора в досье нет — оружие не черта человека, а вещь: его находят при обыске. Отметьте в журнале, что слышали у двери: он слушал. Кто охотится не на звук, погаснет сам.`,
    target: '.journal__board',
  },
  'j-next': {
    id: 'j-next',
    text: 'Арестовывать рано: по бумагам их не различить, а виноват из них один. Погрузимся в память следующей жертвы — может, она что-то оставила, и мы это найдём. Кнопка внизу — «Погрузиться».',
    // The footer's own last button (the day steps sit in a group of their own on desktop).
    target: '.screen__foot > .btn:last-child',
  },

  /* ---------- Night 2: items, actions, papers in the house ---------- */
  'n2-intro': {
    id: 'n2-intro',
    text: 'Другой дом, другая жертва — тот же человек. Он придёт и сюда. Но сегодня я придержу время: пока вы не найдёте то, что здесь спрятано, он не поднимется. Осмотримся спокойно.',
    target: '.night-side__clock, .hud',
  },
  'n2-blocks': {
    id: 'n2-blocks',
    text: 'Вы пришли не с пустыми руками. Фиолетовое — то, что вы взяли из шкафчика в офисе. Жёлтое — что сделать с укрытием, у которого стоите. Сначала подойдите — коснитесь укрытия, — потом действуйте.',
    target: '.night__groups',
  },
  'n2-papers': {
    id: 'n2-papers',
    text: 'Что ищем. Жертвы хранят бумаги: счета за межгород, кассеты, квитанции. Бумага с датой и временем может доказать, что человека в ту ночь здесь не было, — это алиби, и он вычеркнут навсегда. В доме она одна и лежит в одном из укрытий.',
    target: '.spots',
  },
  'n2-uv': {
    id: 'n2-uv',
    text: 'Обыскивать всё подряд долго. Поэтому у вас УФ-лампа — нажмите её. Жертва не раз трогала то, что прятала: следы пальцев светятся в ультрафиолете, и комната выдаст себя.',
    target: '.night__group--items .btn',
  },
  'n2-nolamp': {
    id: 'n2-nolamp',
    text: 'Лампы с собой нет — придётся вслепую, угол за углом: коснитесь укрытия, потом «Обыскать». Начните с тех мест, где вы сами спрятали бы что-то важное.',
    target: '.night__group--acts',
  },
  'n2-pick': {
    id: 'n2-pick',
    text: 'Видите, как проступили отпечатки? Она часто сюда приходила — и в списке эта комната теперь помечена. Бумага в одном из её укрытий — коснитесь любого, и вы рядом.',
    target: '.room-uv',
  },
  'n2-search': {
    id: 'n2-search',
    text: 'Теперь руками: жёлтое «Обыскать» — внизу или прямо на карте под укрытием. Это пара секунд, а часы идут. Пусто — переходите к соседнему.',
    target: '.night__group--acts .btn',
  },
  'n2-found': {
    id: 'n2-found',
    text: 'Обе у вас — прочтём их потом, в журнале. Слышите? Время снова пошло. Нажмите «Дальше» и прячьтесь, как в прошлый раз.',
    target: '.night__actions .btn--go',
  },
  'n2-note': {
    id: 'n2-note',
    text: 'Бумага ваша. Но не спешите: рядом лежит ещё кое-что — чужое, личное. Записки, рецепты, письма: люди оставляют их у тех, кого знают. Об убийстве там ни слова, зато видно, кто чего боится. Обыщите соседнее укрытие в этой комнате.',
    target: '.room-uv, .spots',
  },
  'n3-free': {
    id: 'n3-free',
    text: 'Дальше сами. Я рядом: время здесь течёт медленнее, а ошибка ничего не стоит.',
  },

  /* ---------- The day: interrogation and search ---------- */
  'j-alibi': {
    id: 'j-alibi',
    text: (c) =>
      `Посмотрите, что нашлось. ${c.cleared ?? 'Один из них'} в ту ночь говорил по межгороду из другого города — это не догадка, это бумага телефонной станции. Алиби вычёркивает человека навсегда.`,
    target: '.journal__board',
  },
  'j-note': {
    id: 'j-note',
    text: (c) =>
      `А это чужая записка — штамп «примета». Об убийстве в ней ни слова, зато рукой врача написано: ${c.noted ?? 'этот человек'} хромает. На карточке вместо «?» теперь хромота — та самая, что вы слышали у двери. Примета не обвиняет — она открывает то, чего нет в досье. Вычеркнуть нельзя: остаётся в деле.`,
    target: '.journal__board',
  },
  'd-day': {
    id: 'd-day',
    text: (c) =>
      `Остались ${namesList(c.left)}. По досье не различить, а ночи больше ничего о них не скажут: хромает ли кто-то из них, видно только вживую. Значит, работаем днём. Шкала — его настороженность: каждый допрос и обыск доходит до него, и за сотней он уедет из города. Здесь не уедет — но привыкайте считать.`,
    target: '.day',
  },
  'd-ask': {
    id: 'd-ask',
    text: 'Начнём с допроса: где он был в ту ночь? И смотрите на него самого — как идёт, чего сторонится: страх не спрячешь, что бы человек ни говорил. Нажмите «Допрос», потом карточку человека. Допросите всех — так увидите, какие бывают ответы.',
    target: '.day__actions .btn:first-child',
  },
  'd-statements': {
    id: 'd-statements',
    text: (c) =>
      `Вот какие бывают ответы. ${c.walker ?? 'Один'} ходит ровно, без хромоты — это записано в показаниях, и карточка погасла сама. У кого нашлась бумага — вычеркнут. ${c.silent ?? 'Один'} без алиби, но так бывает и с невиновными: спал один, пил, был с чужой женой. ${c.story ?? 'Другой'} рассказал гладкую историю, которую нечем проверить, — так врёт и убийца. Ни «нет алиби», ни «есть история» ничего не доказывают.`,
    target: '.journal__board',
  },
  'd-search': {
    id: 'd-search',
    text: 'Тут нужен обыск. Он громкий — в настоящем деле его хватит на одного, от силы двух. У убийцы дома найдётся орудие, у невиновного — то, что подтвердит его историю, или ничего. Нажмите «Обыск» и выберите, к кому идти. Подумайте, кому выгоднее гладкая история.',
    target: '.day__actions .btn:last-child',
  },
  'd-empty': {
    id: 'd-empty',
    text: 'Пусто. Это тоже ответ — но дорогой: в настоящем деле после такого он мог бы уже собрать чемодан. Здесь попробуйте ещё раз — у другого.',
    target: '.day__actions .btn:last-child',
  },
  'j-arrest': {
    id: 'j-arrest',
    text: (c) =>
      `Орудие у него дома — это уже доказательство, а не догадка. Чутьё, повадки и хромота сходятся с журналом, алиби нет, топор под половицей. Нажмите «Арестовать» и укажите на ${c.left.length === 1 ? c.left[0] : 'него'}.`,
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
