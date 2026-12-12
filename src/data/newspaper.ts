import { Rng } from '../core/rng';
import { spoken, type Defence, type Motive } from '../core/defence';
import { MOTIVES } from './defence';

/**
 * The evening paper after a case: everything around the lead story changes from issue to issue —
 * the date moves on with each closed case, the weather follows the season, the city news, the forecast,
 * the second story and the small ads are drawn from pools. How the residents feel follows the city's panic.
 */

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const DAYS = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];

type Season = 'autumn' | 'winter' | 'spring' | 'summer';
const seasonOf = (month: number): Season => (month >= 2 && month <= 4 ? 'spring' : month >= 5 && month <= 7 ? 'summer' : month >= 8 && month <= 10 ? 'autumn' : 'winter');

const WEATHER: Record<Season, string[]> = {
  autumn: ['Дождь, +4°', 'Туман, +2°', 'Ветер, +6°', 'Пасмурно, +5°', 'Мокрый снег, 0°', 'Морось, +3°'],
  winter: ['Снег, −4°', 'Ясно, −9°', 'Метель, −6°', 'Оттепель, +1°', 'Гололёд, −2°', 'Пасмурно, −3°'],
  spring: ['Капель, +3°', 'Дождь, +8°', 'Солнечно, +11°', 'Ветер, +6°', 'Туман, +5°'],
  summer: ['Жара, +27°', 'Гроза, +19°', 'Ясно, +23°', 'Дождь, +16°', 'Духота, +25°'],
};
const FORECAST: Record<Season, string[]> = {
  autumn: ['Дожди до понедельника. Ночью до +1°, ветер северный.', 'Туманы по утрам, днём до +7°. На мостах скользко.', 'Похолодание: к выходным первый снег.', 'Сухо и ветрено, к четвергу до +9°.'],
  winter: ['Мороз крепчает: ночью до −15°.', 'Снегопад до среды, на дорогах заносы.', 'Оттепель ненадолго: к пятнице снова −8°.', 'Ясно и тихо, ночью до −12°.'],
  spring: ['Тает: во дворах лужи по щиколотку.', 'Тепло, до +14°, к выходным дожди.', 'Ночью заморозки, днём до +9°.'],
  summer: ['Жара держится до воскресенья.', 'Грозы во второй половине дня.', 'Прохладнее: до +18°, ветер с реки.'],
};
const CITY = [
  'Мост на Заводской закрыт на ремонт до конца месяца. Объезд — через рынок.',
  'Трамвай №3 снова ходит до вокзала: пути починили.',
  'На рынке подорожали яблоки. Торговцы ссылаются на погоду.',
  'В библиотеке на Школьной — вечер старых фотографий города.',
  'Управа обещает новые фонари на Луговой до зимы.',
  'Фабрика на Речной ищет рабочих в ночную смену.',
  'В парке спилили старый тополь: грозил упасть на остановку.',
  'Почта на Вокзальной работает до восьми вечера.',
];
const SECOND: { h: string; a: string; b: string }[] = [
  { h: 'ЗИМА БЛИЗКО: КОТЕЛЬНЫЕ ПЕРЕХОДЯТ НА КРУГЛОСУТОЧНЫЙ РЕЖИМ', a: 'С понедельника три городские котельные работают круглосуточно. Жалобы на холодные батареи принимают по телефону диспетчерской.', b: 'Управа просит жителей частного сектора проверить печи и дымоходы до первых морозов.' },
  { h: 'ГОРОДСКОЙ ОРКЕСТР ДАСТ КОНЦЕРТ В ПАРКЕ', a: 'В воскресенье в полдень на эстраде у пруда — марши и вальсы. Вход свободный.', b: 'Если пойдёт дождь, концерт перенесут в зал библиотеки.' },
  { h: 'НА РЕЧНОЙ ОТКРЫЛАСЬ НОВАЯ ПЕКАРНЯ', a: 'Хлеб с утра, пироги к обеду. Очередь в первый день стояла до угла.', b: 'Хозяйка обещает к праздникам торт по старому рецепту бабушки.' },
  { h: 'ШКОЛЬНИКИ ВЫСАДИЛИ АЛЛЕЮ ЛИП', a: 'Сорок саженцев вдоль Школьной улицы. Каждому классу — своё дерево.', b: 'Поливать летом обещают по очереди. Сторож обещает присматривать.' },
  { h: 'ФУТБОЛ: «ЗАВОДСКИЕ» ВЫШЛИ В ПОЛУФИНАЛ', a: 'Победа 2:1 на последней минуте. Болельщики праздновали до темноты.', b: 'Следующий матч — в субботу на городском стадионе.' },
  { h: 'ВОКЗАЛ ЗАКРОЮТ НА РЕМОНТ ЗАЛА ОЖИДАНИЯ', a: 'Две недели пассажиры будут ждать поезда в павильоне у перрона.', b: 'Расписание не меняется. Кассы переедут в соседнее здание.' },
];
const ADS = [
  'Сдаётся комната, ул. Садовая. Тихим.',
  'Куплю пишущую машинку. Спросить Марту.',
  'Пропал рыжий кот, ул. Полевая.',
  'Чиню часы и замки. Вокзальная, 9, подвал.',
  'Отдам щенков в добрые руки.',
  'Ищу попутчиков до побережья на выходные.',
  'Продаётся велосипед, почти новый.',
  'Уроки фортепиано. Недорого, с выездом.',
  'Найдены ключи на остановке у рынка.',
  'Меняю старые пластинки на книги.',
  'Нужна няня на вечер вторника.',
];

/** How the residents feel after an arrest: the higher the panic, the less one arrest helps. */
const CALM_AFTER_ARREST: string[][] = [
  ['Жители наконец спят спокойно.', 'Во дворах снова гуляют допоздна.'],
  ['Жители впервые за много ночей не запирают двери.', 'Матери снова отпускают детей во двор одних.'],
  ['Жители выдохнули, но двери пока запирают на оба замка.', 'Соседи снова здороваются на улице, хотя оглядываются.'],
  ['Арест успокоил не всех: «Это не последний», — говорят у рынка.', 'По вечерам улицы всё ещё пустеют рано.'],
  ['Арест мало кого успокоил: в хозяйственных раскупили замки и цепочки.', 'После заката город как вымер: никто не верит, что всё кончилось.'],
  ['Город не верит в арест: по вечерам в окнах ни огонька, люди ночуют у родни.', 'Жители дежурят во дворах по очереди. Слухи ходят хуже прежнего.'],
];
/** …and after a failure. */
const FEAR_AFTER_ESCAPE: string[] = [
  'В городе пока спокойно, но двери стали запирать раньше.',
  'В городе пока спокойно, но двери стали запирать раньше.',
  'Жители запирают двери ещё засветло.',
  'В хозяйственных раскупили замки. Вечерние кружки в школах отменены.',
  'Улицы пустеют к шести. У дверей отделения — очередь из встревоженных.',
  'В городе паника: семьи уезжают к родне, по вечерам ни огонька.',
];

export interface PaperIssue {
  date: string;
  issue: number;
  weather: string;
  forecast: string;
  city: string;
  second: { h: string; a: string; b: string };
  ads: string[];
  /** How the residents feel, by the city's panic now. */
  mood: string;
}

/** One issue: `closed` moves the date and the number on, `seed` picks the rest. */
export function paperIssue(seed: string, closed: number, panic: number, solved: boolean): PaperIssue {
  const rng = new Rng(`paper-${seed}`);
  // The paper's calendar starts in mid-October and moves 3–8 days per closed case.
  let days = 0;
  for (let i = 0; i < closed; i++) days += 3 + ((i * 7 + 3) % 6);
  const date = new Date(2001, 9, 14 + days);
  const season = seasonOf(date.getMonth());
  const ads = rng.shuffle(ADS).slice(0, 3);
  const level = Math.max(0, Math.min(CALM_AFTER_ARREST.length - 1, panic));
  return {
    date: `${DAYS[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]}`,
    issue: 200 + closed,
    weather: rng.pick(WEATHER[season]),
    forecast: rng.pick(FORECAST[season]),
    city: rng.pick(CITY),
    second: rng.pick(SECOND),
    ads,
    mood: solved ? rng.pick(CALM_AFTER_ARREST[level]) : FEAR_AFTER_ESCAPE[level],
  };
}

/* ================================================================ THE LEAD STORY
 * The front page after the case, the way the evening press writes it: loud headlines, the accused's words
 * from the dock, the neighbours who «never would have thought», the families, and — when it went badly —
 * a question for Department 60. No forensics: people, words, feelings. The court and the paper read the
 * same defence (core/defence.ts), so the paper quotes what the player heard in the room.
 */

export type LeadOutcome = 'life' | 'convicted' | 'plea' | 'acquitted' | 'arrested' | 'escaped' | 'wrong';

export interface LeadInput {
  seed: string;
  outcome: LeadOutcome;
  /** The case's press nickname: «Плотник». */
  nick: string;
  city: string;
  killer: { name: string; job: string; she?: boolean };
  /** Murders proven / in the series. */
  proven: number;
  total: number;
  noParole: boolean;
  motive: Motive;
  /** How he was in court (court outcomes only). */
  defence?: Defence;
  /** The innocent arrested by mistake. */
  arrested?: { name: string; job: string; she?: boolean };
  /** How the residents feel (paperIssue().mood). */
  mood: string;
}

export interface LeadStory {
  head: string;
  deck: string;
  paras: string[];
  /** The pull quote under the photo. */
  quote?: { text: string; by: string };
  second: { h: string; a: string; b: string };
}

const LIVES = ['ЖИЗНЬ', 'ЖИЗНЬ', 'ДВЕ ЖИЗНИ', 'ТРИ ЖИЗНИ', 'ЧЕТЫРЕ ЖИЗНИ', 'ПЯТЬ ЖИЗНЕЙ', 'ШЕСТЬ ЖИЗНЕЙ', 'СЕМЬ ЖИЗНЕЙ', 'ВОСЕМЬ ЖИЗНЕЙ'];
const OF_N = ['', 'ОДНОГО', 'ДВУХ', 'ТРЁХ', 'ЧЕТЫРЁХ', 'ПЯТИ', 'ШЕСТИ', 'СЕМИ', 'ВОСЬМИ'];
const lives = (n: number) => LIVES[Math.min(n, LIVES.length - 1)];
const ofN = (n: number) => OF_N[Math.min(n, OF_N.length - 1)];

/** How he carried himself in court, in a sentence. */
function behaviour(d: Defence, habit: string, rng: Rng): string {
  if (d.removed) return rng.pick(['Дважды {он|она} срывал{ся|ась} на крик, и в конце концов конвой вывел {его|её} из зала. Приговор зачитали без {него|неё}.', 'Тишину {он|она} не выдержал{|а}: кричал{|а}, вскакивал{|а} с места — и приговор слушал{|а} уже из коридора.']);
  if (d.threat) return 'Со скамьи подсудимых {он|она} угрожал{|а} — прокурору и родным погибших. Угрозы занесли в протокол.';
  if (d.remorse) return '{Он|Она} признал{|а} всё и не пытал{ся|ась} оправдаться. Когда прозвучал приговор, закрыл{|а} лицо руками.';
  switch (d.tactic) {
    case 'silent': return rng.pick(['За всё заседание {он|она} не произнёс{|ла} ни слова. Говорил только адвокат.', 'Ни слова — ни судье, ни прокурору, ни родным погибших. {Он|Она} просто смотрел{|а} в окно.']);
    case 'confess': return habit === 'pedant' ? 'Вину {он|она} признал{|а} сразу — и даже поправлял{|а} прокурора в деталях, словно сверял{|а} отчёт.' : rng.pick(['Вину {он|она} признал{|а} сразу — спокойно, почти буднично.', 'Признание прозвучало в первую же минуту. Зал ахнул.']);
    case 'justify': return 'Вину {он|она} признал{|а}, но раскаяния не было: виноватыми, по {его|её} словам, были другие.';
    case 'partial': return '{Он|Она} признал{|а} ровно то, что обвинение смогло доказать. Об остальном — «не моё».';
    case 'insane': return 'Защита пыталась доказать, что {он|она} не отдавал{|а} себе отчёта. Психиатры с этим не согласились.';
    case 'deal': return 'В обмен на признание одного эпизода обвинение согласилось на десять лет. Остальные убийства на бумаге так и остались без виновного.';
    default:
      if (habit === 'sadist') return 'Всё заседание {он|она} улыбал{ся|ась} — родным погибших прямо в глаза.';
      if (habit === 'returner') return 'До последнего {он|она} твердил{|а}, что улики подбросили.';
      if (habit === 'brawler') return 'Каждое слово прокурора {он|она} встречал{|а} выкриком: «Враньё!»';
      return 'До последнего {он|она} твердил{|а} одно: «Не я».';
  }
}

const OPENER: Partial<Record<LeadOutcome, string[]>> = {
  life: ['Когда судья произнёс «пожизненно», в зале несколько секунд стояла тишина. Потом кто-то заплакал.', 'Приговор зачитывали долго. Последнее слово — «пожизненно» — зал встретил вздохом облегчения.'],
  convicted: ['От двадцати пяти лет. Для родных одной жертвы — справедливость. Для остальных — приговор, который их не касается.', 'Суд признал вину — но не во всём. Из зала родные погибших выходили молча.'],
  plea: ['Сделка заняла меньше времени, чем перерыв на обед.', 'Родные погибших узнали о сделке в коридоре суда — за пять минут до заседания.'],
  acquitted: ['Конвой расступился, и {он|она} прош{ёл|ла} мимо родных погибших к выходу — свободн{ым|ой}.', 'Оправдательный приговор судья зачитал негромко. Громче была тишина после.'],
  arrested: ['За {ним|ней} пришли на рассвете. Сопротивляться {он|она} не стал{|а}.', 'Соседи увидели машину у подъезда в семь утра. К восьми о задержании знал весь район.'],
};

const DEPARTMENT_OK = ['В Отделе 60 от подробностей отказались: «Следствие продолжается».', 'Полковник Харрис был краток: «Работаем».'];
const DEPARTMENT_BAD = ['В Отделе 60 от комментариев отказались. Прокурор Гаррет — тоже.', '«Мы сделали всё, что могли», — сказали в Отделе 60. Родные погибших с этим не согласны.'];

const NEIGHBOURS = [
  'Тих{ий|ая}, вежлив{ый|ая}. Всегда здоровал{ся|ась} перв{ым|ой}. Я бы никогда не подумала.',
  'Чинил{|а} детям велосипеды во дворе. Мой сын с {ним|ней} дружил. Господи.',
  'Мусор выносил{|а} ровно в восемь. Каждый день, двадцать лет. Аккуратн{ый|ая}.',
];
const FAMILY_OK = ['«Я не буду радоваться. Я просто наконец посплю», — говорит мать одной из жертв.', '«Теперь я могу прийти к нему на кладбище и сказать: всё», — говорит отец одной из жертв.'];
const FAMILY_BAD = ['«{Он|Она} смотрел{|а} на нас и улыбал{ся|ась}. А мы ничего не можем сделать», — говорит сестра одной из жертв.', '«Где были все эти отделы, когда моя дочь возвращалась домой?» — спрашивает мать одной из жертв.'];

const QUESTION: Partial<Record<LeadOutcome, { h: string; a: string }[]>> = {
  plea: [{ h: 'НАШ ВОПРОС: ПОЧЕМУ ПЯТНАДЦАТЬ?', a: 'Пятнадцать лет за одно признание — при том что погибших больше. Обвинение называет это «реальным результатом». Мы называем это торгом.' }],
  acquitted: [{ h: 'НАШ ВОПРОС: ГДЕ БЫЛИ УЛИКИ?', a: 'Задержать — полдела. Доказать — дело. Отдел 60 привёл в суд человека, которого суду нечем было осудить.' }],
  escaped: [{ h: 'НАШ ВОПРОС: КТО ТЕПЕРЬ ОТВЕТИТ?', a: 'Убийца уехал, а с ним и шанс на суд. Новые жертвы — уже не наша статистика. Но наша вина.' }],
  wrong: [{ h: 'НАШ ВОПРОС: КОГО МЫ ДЕРЖАЛИ В КАМЕРЕ?', a: 'Пока в камере сидел человек, который ни при чём, настоящий убийца выбирал следующий дом.' }],
};

/** The lead story of the evening paper for this case. */
export function leadStory(x: LeadInput): LeadStory {
  const rng = new Rng(`lead-${x.seed}-${x.outcome}`);
  const k = x.killer;
  // Not caught, not known: the paper says «убийца», and that word is «он» — the killer's own sex stays unknown too.
  const unknown = x.outcome === 'escaped' || x.outcome === 'wrong';
  const say = (t: string) => t.replace(/\{([^{}|]*)\|([^{}]*)\}/g, (_, he: string, she: string) => (k.she && !unknown ? she : he));
  const NICK = `«${x.nick.toUpperCase()}»`;
  const JOB = k.job.toUpperCase();
  const d = x.defence;
  const Q = d?.quote && d.quote.length <= 32 ? d.quote.toUpperCase() : undefined;
  const hook = say(x.motive.text.hook);
  const court = x.outcome === 'life' || x.outcome === 'convicted' || x.outcome === 'plea' || x.outcome === 'acquitted';

  // The headline: the loudest thing about the case first — his words, his motive, how he was.
  const heads: string[] = [];
  switch (x.outcome) {
    case 'life':
      if (Q) heads.push(`«${Q}». ПОЖИЗНЕННО`);
      if (d?.owned) heads.push(say(`УБИВАЛ{|А} ${hook}. ПОЖИЗНЕННО`));
      if (d?.removed) heads.push(say('ВЫВЕДЕН{|А} ИЗ ЗАЛА — И ПОЛУЧИЛ{|А} ПОЖИЗНЕННОЕ'));
      if (d?.tactic === 'silent') heads.push('НИ СЛОВА ЗА ВЕСЬ ПРОЦЕСС. ПРИГОВОР — ПОЖИЗНЕННО');
      heads.push(x.noParole ? `${NICK} НЕ ВЫЙДЕТ НИКОГДА` : `ДЕЛО ${NICK} ЗАКРЫТО: ПОЖИЗНЕННО`);
      break;
    case 'convicted':
      if (Q) heads.push(`«${Q}». ДВАДЦАТЬ ЛЕТ`);
      if (d?.owned) heads.push(say(`УБИВАЛ{|А} ${hook}. ДВАДЦАТЬ ЛЕТ`));
      heads.push(x.total > 1 ? `ДВАДЦАТЬ ЛЕТ — ЗА ОДНО УБИЙСТВО ИЗ ${ofN(x.total)}` : `ДЕЛО ${NICK}: ДВАДЦАТЬ ЛЕТ`);
      break;
    case 'plea':
      heads.push(`ДЕСЯТЬ ЛЕТ ЗА ${lives(x.total)}?`, `СДЕЛКА С УБИЙЦЕЙ: ДЕЛО ${NICK} ЗАКРЫТО ЗА ДЕСЯТЬ ЛЕТ`);
      break;
    case 'acquitted':
      if (Q) heads.push(say(`«${Q}». ${JOB} ОПРАВДАН{|А}`));
      heads.push(say('ВЫШ{ЕЛ|ЛА} ИЗ ЗАЛА СВОБОДН{ЫМ|ОЙ}. А КТО ОТВЕТИТ ЗА УБИТЫХ?'), `ДЕЛО ${NICK} РАССЫПАЛОСЬ В СУДЕ`);
      break;
    case 'arrested':
      heads.push(say(`ПОПАЛ{СЯ|АСЬ}! ${JOB} — ЭТО ${NICK}`), `${NICK} ЗА РЕШЁТКОЙ`);
      break;
    case 'escaped':
      heads.push(`${NICK} УШЁЛ. ГОРОД ${x.city.toUpperCase()}: НОВЫЕ ЖЕРТВЫ`, 'УБИЙЦА ПОКИНУЛ ГОРОД');
      break;
    case 'wrong':
      heads.push(x.arrested?.she ? 'ПОКА НЕВИНОВНАЯ СИДЕЛА В КАМЕРЕ, УБИЙЦА УЕХАЛ' : 'ПОКА НЕВИНОВНЫЙ СИДЕЛ В КАМЕРЕ, УБИЙЦА УЕХАЛ', `НЕ ТОГО ВЗЯЛИ: ${NICK} НА СВОБОДЕ`);
      break;
  }
  // The first loud one most of the time, now and then the plainer.
  const head = heads.length > 1 && rng.chance(0.3) ? heads[1] : heads[0];

  const episodes = x.proven === x.total ? 'доказан каждый эпизод' : `доказано ${x.proven} из ${x.total}`;
  const deck = say({
    life: `${k.name}, ${k.job}, ${x.noParole ? 'проведёт остаток жизни за решёткой' : 'приговорен{|а} к пожизненному'}: ${episodes}`,
    convicted: `${k.name}, ${k.job}: суд доказал одно убийство из ${x.total}. Родные погибших ждали другого`,
    plea: `${k.name}, ${k.job}, признал{|а} один эпизод в обмен на снисхождение`,
    acquitted: `Улик не хватило: ${k.name}, ${k.job}, вы{шел|шла} из зала суда свободн{ым|ой}`,
    arrested: `${k.name}, ${k.job}, задержан{|а}. Ночи страха закончились`,
    escaped: `Следствие не успело: «${x.nick}» нашёл новый город`,
    wrong: x.arrested ? `${x.arrested.name} (${x.arrested.job}) отпущен${x.arrested.she ? 'а' : ''}: обвинение снято. Настоящий убийца — далеко` : 'Обвинение снято. Настоящий убийца — далеко',
  }[x.outcome]);

  // The body: the moment, how he was, why, the city, the department.
  const paras: string[] = [];
  const open = OPENER[x.outcome];
  if (open) paras.push(say(rng.pick(open)));
  if (d) paras.push(say(behaviour(d, d.habit, rng)));
  if (x.outcome === 'escaped' || x.outcome === 'wrong') paras.push('Почерк тот же. Кто убийца, следствие так и не установило.');
  // Why: if he said it, the paper prints it; if not, it repeats what the town says — not always right.
  const told = d?.owned || (d?.tactic === 'insane' && x.motive.id === 'voices');
  if (told) paras.push(say(`Зачем? ${x.motive.text.known}`));
  else {
    const rumour = rng.chance(0.6) ? x.motive.text : rng.pick(Object.values(MOTIVES).flat());
    paras.push(say(`Зачем? ${court ? 'Сам{|а} {он|она} так и не сказал{|а}. ' : ''}${rumour.guess}`));
  }
  // A court story is long already: the department's word only when there was no court.
  paras.push(court ? x.mood : `${x.mood} ${rng.pick(x.outcome === 'arrested' ? DEPARTMENT_OK : DEPARTMENT_BAD)}`);

  const said = (t: string) => d?.quote === spoken(t).replace(/\.$/, '');
  const quote = d?.quote ? { text: d.quote, by: d.removed || d.threat ? 'выкрик со скамьи подсудимых' : said(d.plea) ? 'ответ на вопрос судьи' : 'последнее слово подсудимого' } : undefined;

  // The second story: the neighbours when it ended well; a question for the department when it didn't.
  const good = x.outcome === 'life' || x.outcome === 'convicted' || x.outcome === 'arrested';
  const ask = QUESTION[x.outcome];
  const second = good || !ask
    ? { h: 'СОСЕДИ: «МЫ НИКОГДА БЫ НЕ ПОДУМАЛИ»', a: say(`«${(rng.chance(0.5) ? x.motive.text.neighbour : rng.pick(NEIGHBOURS)).replace(/\.$/, '')}»`), b: say(rng.pick(good ? FAMILY_OK : FAMILY_BAD)) }
    : { ...rng.pick(ask), b: say(court ? rng.pick(FAMILY_BAD) : FAMILY_BAD[1]) };
  return { head, deck, paras, ...(quote ? { quote } : {}), second };
}
