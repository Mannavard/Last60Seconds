/**
 * The first case ("Плотник") teaches the game one mechanic at a time.
 * Each step is a coach bubble pointing at a part of the screen; night clocks stop while it's open.
 */
export interface CoachStep {
  id: string;
  text: string;
  /** CSS selector of what to point at (first match). */
  target?: string;
  /** Doesn't stop anything: a note that stays until tapped (used while he walks the house). */
  passive?: boolean;
}

export const TUTORIAL_TIME = 2;

export const COACH: Record<string, CoachStep> = {
  'n1-intro': {
    id: 'n1-intro',
    text: 'Это дом жертвы — за минуту до смерти. Скоро убийца войдёт. Пока идёт разведка, осмотрись. Часы стоят, пока ты читаешь подсказки.',
    target: '.hud__timer',
  },
  'n1-rumor': {
    id: 'n1-rumor',
    text: 'За красной дверью слышно убийцу. Слухи подсказывают, кто он, — но иногда врут. Все они сохраняются в журнале.',
    target: '.bubble--on',
  },
  'n1-tags': {
    id: 'n1-tags',
    text: 'У каждого укрытия есть теги: дерево, ткань, темно, высоко… Убийца выбирает, куда идти, по своим привычкам — а они завязаны на эти теги.',
    target: '.spots',
  },
  'n1-next': {
    id: 'n1-next',
    text: 'Тап по укрытию — подойти к нему. Когда осмотришься, жми «Дальше»: он поднимется к двери.',
    target: '.night__actions .btn--danger',
  },
  'n1-hide': {
    id: 'n1-hide',
    text: 'Он у двери — прячься! В первый раз я подсветил два укрытия, куда он не пойдёт. Выбери одно и жми «Я готов».',
    target: '.spot--hint',
  },
  'n1-purge': {
    id: 'n1-purge',
    text: 'Смотри, куда он идёт первым и что обходит стороной. Это и есть улики.',
    target: '.map',
    passive: true,
  },
  'n1-result': {
    id: 'n1-result',
    text: 'Это наблюдения — то, что ты видел. Имени черты здесь нет: что он хромой или с ножом, решаешь ты.',
    target: '.obs',
  },
  'j-signs': {
    id: 'j-signs',
    text: 'Журнал. Признаки отмечай сам: тап — ✓ видел, ещё тап — ✗ точно нет. Топор уже отмечен: это факт из брифинга.',
    target: '.journal__signs',
  },
  'j-board': {
    id: 'j-board',
    text: 'Подозреваемые, которые противоречат твоим отметкам, гаснут сами. Когда останется один — арестуй.',
    target: '.journal__board',
  },
  'j-next': {
    id: 'j-next',
    text: 'Пока рано. Каждая ночь — новые наблюдения. Иди в следующую.',
    target: '.screen__foot .btn:last-child',
  },
  'n2-uv': {
    id: 'n2-uv',
    text: 'В доме спрятана улика — твёрдый факт об убийце. УФ-лампа подсветит комнату, где она лежит.',
    target: '.night__actions .btn:first-child',
  },
  'n2-search': {
    id: 'n2-search',
    text: 'Подойди к укрытию в подсвеченной комнате и жми «Обыскать». Это 2.5 секунды — а время идёт. Не успел спрятаться — он увидит тебя.',
    target: '.room-uv',
  },
  'n3-actions': {
    id: 'n3-actions',
    text: 'Укрытие можно изменить: включить радио, щёлкнуть светом, открыть окно, разлить воду. Так заманишь его в чужое укрытие. Но шум съест следующий слух.',
    target: '.night__tools',
  },
  'n3-free': {
    id: 'n3-free',
    text: 'Дальше сам. Время до конца дела двойное, а ошибка с арестом в этом деле не отнимет звезду.',
  },
  'j-arrest': {
    id: 'j-arrest',
    text: 'Подходят всего один-два подозреваемых. Если уверен — «Арестовать» и тап по карточке.',
    target: '.screen__foot .btn--danger',
  },
};
