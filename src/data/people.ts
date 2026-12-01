import { memoriesUnlocked, type Progress } from '../core/progress';

/**
 * The people of Department 60. After every case each of them has something new to say,
 * chosen by what has happened so far (the first line whose condition holds and that
 * hasn't been heard yet). The psychotherapist carries the story.
 */
export interface Line {
  id: string;
  when: (p: Progress) => boolean;
  text: string;
}

export interface Person {
  id: 'chief' | 'forensic' | 'doctor' | 'archivist';
  name: string;
  role: string;
  /** Said when there's nothing new. */
  idle: string;
  lines: readonly Line[];
}

const has = (p: Progress, flag: string) => p.flags.includes(flag);
const solved = (p: Progress) => p.solvedCases.length;
const mem = (p: Progress) => memoriesUnlocked(p);

export const PEOPLE: readonly Person[] = [
  {
    id: 'chief',
    name: 'Полковник Харрис',
    role: 'начальник Отдела 60',
    idle: 'Работай. Город сам себя не спасёт.',
    lines: [
      { id: 'c-hello', when: () => true, text: 'Агент. Ты у нас недавно — по бумагам. Правило одно: при погружении не геройствуй. Живой агент полезнее мёртвого.' },
      { id: 'c-first', when: (p) => solved(p) >= 1, text: 'Первое закрытое дело. Газеты молчат — значит, всё правильно.' },
      { id: 'c-wrong', when: (p) => has(p, 'wrong'), text: 'Невиновный ночевал в камере. Я подписал бумагу о его освобождении. Не заставляй меня делать это снова.' },
      { id: 'c-escaped', when: (p) => has(p, 'escaped'), text: 'Он уехал. Где-то сейчас начинается то же самое. Запомни это чувство.' },
      { id: 'c-flawless', when: (p) => has(p, 'flawless'), text: 'Ни одной смерти при погружении. Доктор говорит, это хороший знак. Для тебя — особенно.' },
      { id: 'c-three', when: (p) => solved(p) >= 3, text: 'Три дела. Ты слишком хорошо их понимаешь. Это не комплимент.' },
      { id: 'c-story', when: (p) => solved(p) >= 5, text: 'Сюжет газеты закрыли. А подражатели — нет. Им понравилось, как пишут про тебя.' },
      { id: 'c-low', when: (p) => p.stars === 1, text: 'Одна звезда. Ещё ошибка — и значок на стол. Ты знаешь, куда тогда вернёшься.' },
      { id: 'c-end', when: (p) => p.endingSeen, text: 'Я знал с первого дня. Все знали. Ты был нужен нам таким. Спасибо, что дошёл.' },
    ],
  },
  {
    id: 'forensic',
    name: 'Эмма Корн',
    role: 'судмедэксперт',
    idle: 'Трупы не врут. Живые — постоянно.',
    lines: [
      { id: 'f-hello', when: () => true, text: 'Я смотрю на раны, ты смотришь на него. Вместе мы что-то да увидим.' },
      { id: 'f-axe', when: (p) => has(p, 'killer:tool:axe'), text: 'Топор. Удары сверху, широкие. Он рубил так, будто колол дрова. Тебя это не удивило.' },
      { id: 'f-knife', when: (p) => has(p, 'killer:tool:knife'), text: 'Нож. Аккуратные разрезы, без лишнего. Я видела такой почерк в старых делах. Очень старых.' },
      { id: 'f-shock', when: (p) => has(p, 'killer:tool:shock'), text: 'Ожоги от шокера на мокрой коже. Он знал, что вода проводит. Умный — и терпеливый.' },
      { id: 'f-lame', when: (p) => has(p, 'killer:phobia:lame'), text: 'Хромой. Одна нога тащилась — я по следам на полу видела. Наверх он и правда не лез.' },
      { id: 'f-hydro', when: (p) => has(p, 'killer:phobia:hydro'), text: 'Боялся воды. Странно, правда? Ты тоже не пьёшь из-под крана.' },
      { id: 'f-died', when: (p) => has(p, 'died'), text: 'Ты умер при погружении. Пульс пропал на шесть секунд. Не делай так часто — сердце не железное.' },
      { id: 'f-hammer', when: (p) => has(p, 'killer:tool:hammer'), text: 'Молоток. По железу — звон на весь подъезд. Он хотел, чтобы его слышали.' },
      { id: 'f-end', when: (p) => p.endingSeen, text: 'Я сравнила раны из старого архива. Нож был тот же. Ты всё это время был рядом.' },
    ],
  },
  {
    id: 'doctor',
    name: 'Доктор Вельц',
    role: 'психотерапевт',
    idle: 'Расскажите, что вы видели. Не что думаете — что видели.',
    lines: [
      { id: 'd-hello', when: () => true, text: 'Погружение — это не дар. Это метод. Вы будете смотреть их глазами столько, сколько нужно.' },
      { id: 'd-m3', when: (p) => mem(p) >= 3, text: 'Вы вспоминаете то, чего не было в отчётах. Записывайте. Это важно — для нас обоих.' },
      { id: 'd-m6', when: (p) => mem(p) >= 6, text: 'Номера во сне? Не пугайтесь. Это не их номера. Пока — не их.' },
      { id: 'd-m10', when: (p) => mem(p) >= 10, text: 'Вы спросили, почему я вас выбрала. Я не выбирала. Вас мне отдали.' },
      { id: 'd-m14', when: (p) => mem(p) >= 14, text: 'Кровь на кухне — настоящая. Мне жаль. Но вы должны дойти до конца сами.' },
      { id: 'd-m18', when: (p) => mem(p) >= 18, text: 'Белую комнату помню и я. Я была тем человеком в очках.' },
      { id: 'd-m22', when: (p) => mem(p) >= 22, text: 'Счёт почти сошёлся. Осталось одно дело. Его почерк вы узнаете с порога.' },
      { id: 'd-m25', when: (p) => mem(p) >= 25, text: 'Папка в подвале. Я её не открывала. Откройте вы.' },
      { id: 'd-end', when: (p) => p.endingSeen, text: 'Вы арестовали себя. Это и было лечение. Теперь — работайте, если хотите. Уже не ради счёта.' },
    ],
  },
  {
    id: 'archivist',
    name: 'Старый Арчи',
    role: 'архивариус',
    idle: 'Бумага всё стерпит. Особенно в подвале.',
    lines: [
      { id: 'a-hello', when: () => true, text: 'Энциклопедия убийц — моя гордость. Подтвердишь черту — впишу. Не подтвердишь — будет «???».' },
      { id: 'a-traits', when: (p) => p.seenTraits.length >= 8, text: 'Полкниги заполнил. Ты их как будто по запаху узнаёшь.' },
      { id: 'a-memory', when: (p) => mem(p) >= 5, text: 'Ты спрашивал про своё личное дело. Странно: в архиве его нет. Только номер.' },
      { id: 'a-copycat', when: (p) => p.copycats >= 1, text: 'Подражатели. Читают газеты и копируют. Плохо копируют — свои привычки лезут.' },
      { id: 'a-daily', when: (p) => Object.keys(p.daily).length >= 1, text: 'Дело дня все агенты решают одно. Я веду таблицу. Ты в ней не последний.' },
      { id: 'a-new', when: (p) => p.seenTraits.some((t) => /smell|hammer|nycto|returner/.test(t)), text: 'Новые почерки. Нюх, молоток, страх темноты… Город учится. И они тоже.' },
      { id: 'a-cellar', when: (p) => mem(p) >= 20, text: 'В подвале есть стеллаж без таблички. Ключ у доктора. Я туда не хожу.' },
      { id: 'a-end', when: (p) => p.endingSeen, text: 'Твоё личное дело теперь заполнено. Я подшил последний лист сам. Хороший почерк.' },
    ],
  },
];

/** What a person says now: the first new line that fits, or their usual words. */
export function nextLine(person: Person, p: Progress): { line: Line | null; text: string } {
  const heard = p.heard[person.id] ?? [];
  // One new thing per person per closed case, like coming back to the House.
  const fresh = p.talkedAt[person.id] === undefined || p.talkedAt[person.id] < p.closed;
  const line = fresh ? person.lines.find((l) => !heard.includes(l.id) && l.when(p)) ?? null : null;
  return { line, text: line ? line.text : person.idle };
}
