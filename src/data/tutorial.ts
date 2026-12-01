/**
 * The training case ("Первый транс") and the office tour after it: Dr. Welz explains the game
 * one thing at a time. Each step is a bubble with her portrait pointing at a part of the screen;
 * night clocks stop while it's open.
 */
export interface CoachStep {
  id: string;
  text: string;
  /** CSS selector of what to point at (the first match on screen). */
  target?: string;
  /** Doesn't stop anything: a note that stays until tapped (used while he walks the house). */
  passive?: boolean;
}

export const TUTORIAL_TIME = 2;

/** Office zone on desktop or its tab on phones — whichever is on screen. */
const office = (spot: string, tab: string) => `.hotspot[data-spot="${spot}"], .hub-tab[data-tab="${tab}"]`;

export const COACH: Record<string, CoachStep> = {
  /* ---------- Night 1: listen, look, hide ---------- */
  'n1-intro': {
    id: 'n1-intro',
    text: 'Вы в трансе. Это дом жертвы за минуту до смерти — запись старого дела, здесь никто не пострадает. Сверху часы: пока я говорю, они стоят.',
    target: '.hud__timer',
  },
  'n1-tags': {
    id: 'n1-tags',
    text: 'Это укрытия. У каждого есть теги: дерево, ткань, темно, высоко… Убийца выбирает, куда заглянуть, по своим привычкам — а привычки завязаны на теги.',
    target: '.spots',
  },
  'n1-next': {
    id: 'n1-next',
    text: 'Тап по укрытию — вы подходите к нему. Осмотритесь и нажмите «Дальше»: он поднимется к двери.',
    target: '.night__actions .btn--danger',
  },
  'n1-rumor': {
    id: 'n1-rumor',
    text: 'Слышите? Это он, за красной дверью. Слухи подсказывают, кто он, — но иногда врут. Все они записываются в журнал.',
    target: '.night__rumor, .bubble--on',
  },
  'n1-hide': {
    id: 'n1-hide',
    text: 'Он у двери — прячьтесь. В первый раз я подсветила зелёным два укрытия, куда он не заглянет. Выберите одно и нажмите «Я готов».',
    target: '.spot--hint',
  },
  'n1-purge': {
    id: 'n1-purge',
    text: 'Смотрите, куда он идёт первым и что обходит стороной. Это и есть улики.',
    target: '.map',
    passive: true,
  },
  'n1-result': {
    id: 'n1-result',
    text: 'Это наблюдения — то, что вы видели. Имени черты в них нет: что он хромой или с топором, решаете вы.',
    target: '.obs',
  },

  /* ---------- The journal ---------- */
  'j-signs': {
    id: 'j-signs',
    text: 'Журнал. Признаки отмечаете сами: тап — ✓ видел, ещё тап — ✗ точно нет. Топор уже отмечен: это факт из дела.',
    target: '.journal__signs',
  },
  'j-board': {
    id: 'j-board',
    text: 'Подозреваемые, которые противоречат вашим отметкам, гаснут сами. «Допрос» стоит ночь: у убийцы алиби не бывает, у невиновного почти всегда есть.',
    target: '.journal__board',
  },
  'j-next': {
    id: 'j-next',
    text: 'Арестовывать пока рано — ночей пять, каждая даёт новые наблюдения. Идите в следующую.',
    target: '.screen__foot .btn:last-child',
  },

  /* ---------- Night 2: evidence ---------- */
  'n2-uv': {
    id: 'n2-uv',
    text: 'В доме спрятана улика — твёрдый факт об убийце. УФ-лампа подсветит комнату, где она лежит. Лампы расходуются, новые — в офисе.',
    target: '.night__actions .btn:first-child',
  },
  'n2-search': {
    id: 'n2-search',
    text: 'Подойдите к укрытию в подсвеченной комнате и нажмите «Обыскать». Это 2.5 секунды, а время идёт: не успеете спрятаться — он вас увидит.',
    target: '.room-uv',
  },

  /* ---------- Night 3: tricks ---------- */
  'n3-actions': {
    id: 'n3-actions',
    text: 'Укрытие можно изменить: включить радио, щёлкнуть светом, открыть окно, разлить воду. Так вы заманите его в чужое укрытие. Но шум съест следующий слух.',
    target: '.night__tools',
  },
  'n3-free': {
    id: 'n3-free',
    text: 'Дальше сами. Я рядом: время двойное, а ошибка здесь ничего не стоит.',
  },
  'j-arrest': {
    id: 'j-arrest',
    text: 'Подходят один-два подозреваемых. Если уверены — «Арестовать» и тап по карточке.',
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
