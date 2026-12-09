/**
 * The accused in court (core/defence.ts): why he killed, how he and his lawyer chose to fight, and how
 * he carries himself. The talk with the lawyer is never shown — the player sees only its outcome in the
 * room. Built on how real accused behaved: a calm, detailed confession (BTK), denial to the end (Shipman),
 * silence (Rose West), a deal on a few counts (Ridgway), insanity (Sutcliffe), «they had it coming»
 * (Wuornos), threats and swagger in the dock (Ramirez), removal from the room for outbursts.
 *
 * Texts: {он|она} — by the accused's sex; {eps} — the proven murders, by the victims' names.
 */

/** Why he killed. Hidden in the case; only he says it — when he confesses. The press guesses otherwise. */
export type MotiveId = 'money' | 'grudge' | 'trifle' | 'likeness' | 'mission' | 'control' | 'voices';

export interface MotiveText {
  /** «Признаю, но…»: the plea of one who justifies himself. */
  justify: string;
  /** His last word when he has owned it. */
  last: string;
  /** The paper, when he said it in court. */
  known: string;
  /** The paper, when he didn't: a rumour (it may be another motive's). */
  guess: string;
  /** The headline after «УБИВАЛ»: «РАДИ ДЕНЕГ». */
  hook: string;
  /** A neighbour remembers — a small true detail. */
  neighbour: string;
}

export const MOTIVES: Record<MotiveId, readonly MotiveText[]> = {
  money: [
    {
      justify: 'Признаю. Мне нужны были деньги. Им они были уже ни к чему.',
      last: 'Деньги я так и не потратил{|а}.',
      known: 'Причина оказалась до обидного простой — деньги. Долги, проценты, кредиторы у двери. На суде {он|она} назвал{|а} суммы. Небольшие.',
      guess: 'Говорят, из домов пропадали деньги. Неужели всё — ради этого?',
      hook: 'РАДИ ДЕНЕГ',
      neighbour: 'Вечно в долгах ходил{|а}. Занимал{|а} у всех. Последний год — перестал{|а} отдавать.',
    },
  ],
  grudge: [
    {
      justify: 'Признаю. Они получили своё. Спросите сначала, что они сделали со мной.',
      last: 'Они знали, за что.',
      known: '{Он|Она} назвал{|а} это местью — за старую обиду, о которой никто из убитых, похоже, даже не помнил.',
      guess: 'Знакомые шепчутся о какой-то давней обиде. Какой — не знает никто.',
      hook: 'ИЗ МЕСТИ',
      neighbour: 'Обиды {он|она} помнил{|а} годами. Мы думали — характер такой.',
    },
  ],
  trifle: [
    {
      justify: 'Признаю. А вы бы терпели этот лай каждую ночь? Годами?',
      last: 'Теперь там тихо. Разве не этого все хотели?',
      known: 'Всё началось с собаки, которая лаяла по ночам. На суде {он|она} говорил{|а} об этом так, будто речь о сломанном кране.',
      guess: 'Соседи вспоминают ссоры из-за чьей-то собаки. Неужели из-за этого?',
      hook: 'ИЗ-ЗА ЛАЮЩЕЙ СОБАКИ',
      neighbour: 'С соседями ругал{ся|ась} из-за собаки. Писал{|а} жалобы. Ну кто ж не ругается…',
    },
    {
      justify: 'Признаю. Я просил{|а} по-хорошему. Много раз. Стучал{|а} в стену.',
      last: 'Я просил{|а} всего лишь тишины.',
      known: 'Причина — шум за стеной. Музыка, шаги, хлопающие двери. «Я просил{|а} по-хорошему», — повторял{|а} {он|она} в зале.',
      guess: 'Говорят, {он|она} годами жаловал{ся|ась} на шум. Неужели из-за этого?',
      hook: 'ИЗ-ЗА ШУМА ЗА СТЕНОЙ',
      neighbour: 'Чуть что — стучал{|а} в стену. Мы телевизор шёпотом смотрели.',
    },
  ],
  likeness: [
    {
      justify: 'Признаю. Вы видели их фотографии? Все похожи на мою мать. Те же волосы.',
      last: 'Их было слишком много — похожих.',
      known: 'Жертв {он|она} выбирал{|а} не случайно: все напоминали {ему|ей} мать. Те же светлые волосы, та же походка.',
      guess: 'Посмотрите на фотографии убитых — и вы заметите: что-то общее в них есть.',
      hook: 'ТЕХ, КТО НАПОМИНАЛ МАТЬ',
      neighbour: 'О матери {он|она} не говорил{|а} никогда. Ни разу за двадцать лет.',
    },
    {
      justify: 'Признаю. Каждый раз мне казалось, что это {она|он}. Тот, кто ушёл.',
      last: 'Я просто хотел{|а}, чтобы {она|он} не уходил{а|}.',
      known: 'Все жертвы чем-то напоминали {ему|ей} человека, который когда-то {его|её} бросил. Об этом {он|она} рассказал{|а} в зале спокойно, почти буднично.',
      guess: 'Говорят, после старого развода {он|она} так и не оправил{ся|ась}. Связано ли это?',
      hook: '{ТЕХ, КТО НАПОМИНАЛ БЫВШУЮ|ТЕХ, КТО НАПОМИНАЛ БЫВШЕГО}',
      neighbour: 'После развода {он|она} совсем замкнул{ся|ась}. Фотографии со стен так и не снял{|а}.',
    },
  ],
  mission: [
    {
      justify: 'Признаю. Кто-то должен был это сделать. Город стал чище.',
      last: 'Кто-то продолжит. Вот увидите.',
      known: 'Раскаяния не было: {он|она} считал{|а}, что «очищает город». Эти слова зал встретил мёртвой тишиной.',
      guess: 'Говорят, дома у {него|неё} нашли вырезки из газет — о каждом убийстве. Что {он|она} в них искал{|а}?',
      hook: 'РАДИ «ЧИСТОТЫ» ГОРОДА',
      neighbour: 'Всё ворчал{|а}, что город катится в пропасть. Кто ж не ворчит.',
    },
  ],
  control: [
    {
      justify: 'Признаю. Я хотел{|а} узнать, каково это — решать. Теперь знаю.',
      last: 'Теперь я знаю, каково это. А вы — нет.',
      known: 'Ни денег, ни мести. {Он|Она} сказал{|а} прямо: хотел{|а} почувствовать власть над чужой жизнью.',
      guess: 'Ни ограблений, ни ссор. Зачем? На этот вопрос в городе нет ответа — и от этого страшнее всего.',
      hook: 'ЧТОБЫ ПОЧУВСТВОВАТЬ ВЛАСТЬ',
      neighbour: 'Вежлив{ый|ая}, тих{ий|ая}. Только взгляд тяжёлый. Я ещё тогда подумала…',
    },
  ],
  voices: [
    {
      justify: 'Признаю. Мне велели. А с ними не спорят.',
      last: 'Они замолчали. Впервые за много лет.',
      known: '{Он|Она} говорил{|а} о голосах, которые отдавали приказы. Психиатры признали {его|её} вменяем{ым|ой}.',
      guess: 'Соседи рассказывают: по ночам {он|она} подолгу с кем-то спорил{|а}. Хотя жил{|а} один{|а}.',
      hook: 'ПО ПРИКАЗУ «ГОЛОСОВ»',
      neighbour: 'По ночам за стеной {он|она} с кем-то спорил{|а}. А живёт ведь один{|а}.',
    },
  ],
};

/** Which motives fit which habit, and how often. */
export const MOTIVE_ODDS: Record<string, Partial<Record<MotiveId, number>>> = {
  pedant: { control: 3, likeness: 2, mission: 2, money: 1 },
  brawler: { trifle: 3, money: 2, grudge: 2 },
  sadist: { grudge: 3, trifle: 2, control: 2 },
  returner: { voices: 2, grudge: 2, likeness: 2, mission: 1 },
  arson: { mission: 2, control: 2, voices: 1, likeness: 1 },
};

/**
 * How he and his lawyer fight, decided behind closed doors; the room sees only this:
 *  - deny: «не признаю», to the end;
 *  - silent: he refuses to testify, the lawyer talks;
 *  - confess: he owns it all;
 *  - partial: the proven murders yes, the rest no;
 *  - insane: «I don't remember», «I was told to» — the psychiatrists find him sane;
 *  - justify: he owns it and blames the dead;
 *  - deal: one count for ten years (the court's `plea`).
 */
export type Tactic = 'deny' | 'silent' | 'confess' | 'partial' | 'insane' | 'justify' | 'deal';

/** What the evidence leaves him: a crushing case can't be denied with a straight face, a thin one needn't be owned. */
export const TACTICS_BY_OUTCOME: Record<'life' | 'convicted' | 'plea' | 'acquitted', readonly Tactic[]> = {
  life: ['confess', 'justify', 'insane', 'deny', 'silent'],
  convicted: ['deny', 'partial', 'silent', 'insane', 'justify', 'confess'],
  plea: ['deal'],
  acquitted: ['deny', 'silent'],
};

/** How each habit leans. */
export const TACTIC_ODDS: Record<string, Partial<Record<Tactic, number>>> = {
  pedant: { confess: 3, deny: 3, silent: 2, partial: 2, justify: 1, deal: 1 },
  brawler: { deny: 3, confess: 2, justify: 2, partial: 1, insane: 1, deal: 1 },
  sadist: { justify: 3, confess: 2, deny: 2, silent: 1, partial: 1, deal: 1 },
  returner: { deny: 4, insane: 2, silent: 1, partial: 1, confess: 1, deal: 1 },
  arson: { silent: 3, insane: 2, confess: 2, deny: 1, partial: 1, justify: 1, deal: 1 },
};

type ByHabit = Partial<Record<string, readonly string[]>> & { any: readonly string[] };

/** «Подсудимый, вы признаёте вину?» */
export const PLEA: Record<Exclude<Tactic, 'justify'>, ByHabit> = {
  deny: {
    any: ['Не признаю.'],
    pedant: ['Не признаю. И прошу занести в протокол: не признаю.', 'Не признаю. Ни по одному эпизоду. Прошу записать дословно.'],
    brawler: ['Враньё. Всё враньё!', 'Нет! Сколько раз повторять — нет!'],
    sadist: ['Не признаю. (усмехается)', 'Нет. (оборачивается к родным жертв и улыбается)'],
    returner: ['Не признаю. Я там никогда не был{|а}.', 'Не признаю. Это подстроено — и я знаю кем.'],
    arson: ['Не признаю.', 'Нет.'],
  },
  silent: {
    any: ['(молчит)'],
    pedant: ['(молчит, сложив руки на коленях)'],
    brawler: ['(молчит, стиснув зубы)'],
    sadist: ['(молчит и улыбается)'],
    returner: ['(молчит, косится на конвой)'],
    arson: ['(молчит, смотрит в окно)'],
  },
  confess: {
    any: ['Признаю.'],
    pedant: ['Признаю. Полностью. Но в обвинении есть неточности — прошу дать мне их исправить.', 'Признаю. Только запишите правильно: время везде указано неверно.'],
    brawler: ['Да, я! Я! Довольны?', 'Признаю. Всё признаю — только кончайте этот цирк.'],
    sadist: ['Признаю. С удовольствием.', 'Признаю. Хотите подробности? (оборачивается к залу)'],
    returner: ['…Признаю. Только уберите от меня этого конвойного.'],
    arson: ['Признаю.', 'Да. Это был{|а} я.'],
  },
  partial: {
    any: ['Признаю: {eps}. Остальное — не моё.', 'По эпизоду {eps} — да. Остальное на меня не вешайте.'],
    brawler: ['{eps} — да, моё! А остальное — не смейте!'],
  },
  insane: {
    any: ['Я… не знаю. Я не помню тех ночей.', 'Это был{|а} не совсем я. Вы не поймёте.'],
    returner: ['Мне велели. Я не мог{|ла} ослушаться.', 'Они следили за мной. Я защищал{ся|ась}.'],
    arson: ['Огонь сказал мне, что делать. Я только слушал{|а}.'],
  },
  deal: {
    any: ['Признаю частично. Об остальном скажет защита.', 'Вину признаю частично.'],
    brawler: ['Частично. Дальше пусть адвокат.'],
    sadist: ['Частично. (подмигивает адвокату)'],
  },
};

/** The remorseful confession: rare, and the habit allows it (not the swaggering kind). */
export const REMORSE = {
  plea: ['Признаю. Мне нечего добавить — и нечем оправдаться.', 'Признаю. Всё, что сказано, — правда.'],
  last: ['Мне жаль. Этого мало, я знаю.', 'Простить меня нельзя. И не надо.'],
  reaction: '(закрывает лицо руками)',
};
export const REMORSE_ODDS: Record<string, number> = { pedant: 0.25, returner: 0.3, arson: 0.35, brawler: 0.15, sadist: 0 };

/** The last word. Confessions say the motive (MOTIVES.last) instead. */
export const LAST: Record<'deny' | 'free' | 'silent' | 'partial' | 'insane' | 'deal', ByHabit> = {
  deny: {
    any: ['Мне нечего сказать.'],
    pedant: ['Вы ошиблись. Я бы не наследил{|а}.', 'Повторяю для протокола: я невинов{ен|на}.'],
    brawler: ['Вы все об этом пожалеете.', 'Я ещё выйду. И тогда поговорим.'],
    sadist: ['Мне было интересно на вас посмотреть.', 'До встречи. Всем.'],
    returner: ['Я вернусь. Вы же знаете.', 'Это заговор. Когда-нибудь вы поймёте.'],
    arson: ['Жаль, что не всё сгорело.', 'Мне нечего сказать.'],
  },
  /** Denied and walked. */
  free: {
    any: ['Я же говорил{|а}.'],
    pedant: ['Я же говорил{|а}. Прошу занести в протокол.'],
    sadist: ['До скорой встречи.'],
    returner: ['Теперь вы видите? Меня подставили.'],
    arson: ['(молчит)'],
  },
  silent: {
    any: ['(молчит)', '(качает головой)'],
    sadist: ['(молча улыбается)'],
  },
  partial: {
    any: ['Я признал{|а} то, что сделал{|а}. Остальное — не моё.'],
    brawler: ['Остальное на меня не повесите!'],
  },
  insane: {
    any: ['Я не помню. Я правда не помню.'],
    returner: ['Они и сейчас здесь. Вы их просто не видите.'],
    arson: ['Огонь знает, что я прав{|а}.'],
  },
  deal: {
    any: ['Я сказал{|а} всё, что хотел{|а}.'],
    pedant: ['Условия сделки выполнены. Мне нечего добавить.'],
    brawler: ['Пятнадцать лет. Посмотрим.'],
    sadist: ['Пятнадцать лет — это недолго.'],
    returner: ['Я согласил{ся|ась}, потому что выбора мне не оставили.'],
    arson: ['Мне всё равно.'],
  },
};

/**
 * Outbursts from the dock while the prosecutor speaks, and the judge's answer. `then` — the second
 * one, after which he is taken out (only the impatient go that far).
 */
export const OUTBURST: Partial<Record<string, { odds: number; say: readonly string[]; owned?: readonly string[]; judge: string; then?: { odds: number; say: readonly string[] } }>> = {
  pedant: { odds: 0.5, say: ['Позвольте уточнить: не в одиннадцать. Без двадцати двенадцать.', 'Протестую против формулировки. Я бы так не выразил{ся|ась}.'], judge: '{Подсудимый|Подсудимая}, вам дадут слово.' },
  brawler: {
    odds: 1,
    say: ['Да вы ничего не докажете!', 'Это ложь! Она врёт!'],
    // Already confessed: no denying now, he is just sick of listening.
    owned: ['Я же признал{|а}! Сколько можно перечислять?', 'Хватит! Я всё сказал{|а} — кончайте этот цирк!'],
    judge: 'Ещё раз — и вас выведут из зала.',
    then: { odds: 0.5, say: ['Да пошли вы все!', 'Я не буду это слушать!'] },
  },
  sadist: { odds: 0.7, say: ['Госпожа прокурор, я запомнил{|а} ваше лицо.', '(оборачивается к родным жертв) А я помню, где вы живёте.'], judge: 'Угрозы занесены в протокол. Ещё одна — и вас выведут.' },
  returner: { odds: 0.7, say: ['Это подбросили! Проверьте, кто был в квартире до обыска!', 'Они сговорились. Все.'], owned: [], judge: '{Подсудимый|Подсудимая}, сядьте.' },
  arson: { odds: 0.3, say: ['(рассматривает потолок)'], judge: '' },
};

/** How he takes the sentence. */
export const REACTION: Record<'guilty' | 'deal' | 'free', ByHabit> = {
  guilty: {
    any: ['(молчит)'],
    pedant: ['(кивает, будто сверяет приговор с чем-то в уме)', 'Благодарю, ваша честь.'],
    brawler: ['(бьёт кулаком по решётке)', '(вскакивает — конвой усаживает {его|её} обратно)'],
    sadist: ['(улыбается родным жертв)', '(машет залу рукой)'],
    returner: ['Я подам апелляцию. Всё подстроено.', '(озирается, будто ищет кого-то в зале)'],
    arson: ['(не поднимает глаз)', '(пожимает плечами)'],
  },
  deal: {
    any: ['(кивает)'],
    brawler: ['(усмехается)'],
    sadist: ['(подмигивает прокурору)'],
    returner: ['(шепчет что-то адвокату)'],
    arson: ['(не поднимает глаз)'],
  },
  free: {
    any: ['(уходит, не оглядываясь)'],
    pedant: ['(аккуратно застёгивает пальто и выходит)'],
    brawler: ['(вскидывает руки и смеётся)'],
    sadist: ['(проходя мимо родных жертв, улыбается)'],
    returner: ['(уходит, то и дело оглядываясь на дверь)'],
  },
};

/** The public benches: the victims' families and the curious. */
export interface HallLine { name: string; text: string; hush?: boolean }
export const HALL: Record<'confess' | 'threat' | 'life' | 'convicted' | 'deal' | 'free', readonly HallLine[]> = {
  confess: [{ name: 'Зал', text: '(по залу проходит шум)' }, { name: 'Зал', text: '(кто-то на скамье родных вскрикивает)' }],
  threat: [{ name: 'Брат жертвы', text: 'Только попробуй!', hush: true }, { name: 'Зал', text: '(мать жертвы встаёт и выходит из зала)' }],
  life: [{ name: 'Мать жертвы', text: '(плачет — тихо, с облегчением)' }, { name: 'Отец жертвы', text: 'Гори в аду!', hush: true }, { name: 'Зал', text: '(кто-то в зале аплодирует)', hush: true }],
  convicted: [{ name: 'Сестра жертвы', text: 'А остальные? Кто ответит за остальных?', hush: true }, { name: 'Зал', text: '(родные жертв переглядываются)' }],
  deal: [{ name: 'Мать жертвы', text: 'Пятнадцать лет?! Это всё?', hush: true }, { name: 'Зал', text: '(родные жертв встают и выходят)' }],
  free: [{ name: 'Из зала', text: 'Позор!', hush: true }, { name: 'Зал', text: '(родные жертв молча смотрят, как {он|она} уходит)' }],
};
