/**
 * The hearing (core/court.ts): the case as the court reads it, out loud. Nothing here decides
 * anything — the outcome is the court's four questions; this only turns them into an indictment and
 * a short hearing: the prosecutor says what is proven, the defence what isn't, the judge rules.
 */
import { forPerson, type CaseState } from './caseGen';
import { courtCase, episodes as courtEpisodes, episodeWord, rhOf, rhWord, traceMatch, wholeLife, type CourtOutcome, type LabResult, type Pillar } from './court';
import { BLOOD_SHARE, BLOODS, type Entry, type PillarId } from '../data/court';
import { TRAITS } from '../data/traits';
import { defenceOf, type Defence } from './defence';

export type Speaker = 'clerk' | 'judge' | 'prosecutor' | 'defence' | 'accused' | 'hall';

/** Who sits where, as the papers name them. */
export const SPEAKERS: Record<Speaker, string> = {
  clerk: 'Секретарь',
  judge: 'Судья Ренар',
  prosecutor: 'Прокурор Гаррет',
  defence: 'Адвокат Мэйвуд',
  accused: 'Подсудимый',
  hall: 'Зал',
};

export interface Line {
  who: Speaker;
  text: string;
  /** A name other than the seat's («Подсудимая»). */
  name?: string;
  /** The gavel comes down on this line. */
  gavel?: boolean;
}

/** One episode of the indictment: a victim the case was opened for. */
export interface Episode {
  n: number;
  name: string;
  age: number;
  address: string;
}

export interface Indictment {
  name: string;
  job: string;
  episodes: Episode[];
  /** The four questions, with what answers each (only what the court takes). */
  counts: { name: string; ok: boolean; proofs: string[] }[];
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** Proofs that hold, as one sentence. */
/** The board counts dives; the court counts victims. */
const inCourt = (t: string) => t.replace(/\(погружение (\d+)\)/g, '(жертва $1)');
const saidOf = (p: Pillar) => p.needs.flatMap((n) => n.proofs.filter((x) => x.ok).map((x) => inCourt(x.text)));

/** Was anything of this person's taken without a warrant (the defence will say so)? */
const lawless = (cs: CaseState, index: number) => (cs.warrant?.illegal ?? []).includes(index);

export function indictment(cs: CaseState, run: { interrogated: number[]; searched: number[] }, index: number, episodes: Episode[]): Indictment {
  const s = cs.suspects[index];
  return {
    name: s.name,
    job: s.job,
    episodes,
    counts: courtCase(cs, run, index).map((p) => ({ name: p.name, ok: p.ok, proofs: p.id === 'physical' ? traces(cs, index) : saidOf(p) })),
  };
}

/** The defence on the way in: what the search didn't find at the person's home. */
const NOT_FOUND: Record<Entry, string> = {
  key: 'Чужих ключей у {него|неё} не нашли.',
  pick: 'Отмычек у {него|неё} не нашли.',
  force: 'Дверь выбили ногой — но ботинок с таким рисунком у {него|неё} не нашли.',
};

/** The «where was he» answer is a lie the archive caught (core/court.ts), not a bare «no alibi». */
const lied = (where: { ok: boolean; proofs: { ok: boolean; text: string }[] }) => where.ok && where.proofs.some((x) => x.ok && x.text.startsWith('солгал'));

/**
 * How the accused answered the charge, as the defence must respect it: one who owned the murders isn't
 * defended as innocent — the defence only says the confession stands alone; one who owned some of them
 * is defended on the rest.
 */
type Stance = 'owns' | 'partial' | 'denies';

/** The gap, when he has confessed: not «he didn't», but «nothing but his word says he did». */
const OWNED_GAP: Record<PillarId, string> = {
  opportunity: 'Где {он|она} был{|а} в ту ночь и как вош{ёл|ла} в дом, обвинение так и не установило. Есть только {его|её} слова.',
  link: 'Как {мой подзащитный выбирал|моя подзащитная выбирала} жертв, обвинение не показало: ни одной бумаги, ни одной их вещи. Только признание.',
  physical: 'Ни одного {его|её} следа на местах. Признание следами не подкреплено.',
  weapon: 'Орудия в деле нет. Признание его не заменит.',
};

/** He owned some episodes: the defence fights only for the rest. */
const PARTIAL_GAP: Record<PillarId, string> = {
  opportunity: 'По остальным эпизодам: где {он|она} был{|а} в те ночи, обвинение не установило.',
  link: 'По остальным эпизодам: что связывает {моего подзащитного|мою подзащитную} с теми убитыми? Ни одной бумаги, ни одной их вещи.',
  physical: 'По остальным эпизодам — ни одного {его|её} следа.',
  weapon: 'Орудия нет. По остальным эпизодам обвинение строит дело на догадках.',
};

/** What the defence says of a question the case doesn't answer. */
function rebuttal(cs: CaseState, p: Pillar, index: number, sampled: boolean, stance: Stance): string {
  const s = cs.suspects[index];
  const say = (t: string) => forPerson(t, s);
  const id = p.id as PillarId;
  if (stance === 'owns') return say(OWNED_GAP[id]);
  if (stance === 'partial') return say(PARTIAL_GAP[id]);
  if (id === 'opportunity') {
    const where = p.needs[0];
    if (!where.ok) return say('Где {мой подзащитный был|моя подзащитная была} в ночь убийства? {Его|Её} даже не спросили.');
    if (lied(where)) return say(`Спутал{|а} ночи — через столько лет немудрено. Но как {он|она} попал{|а} в дом? ${cs.mo ? NOT_FOUND[cs.mo.entry] : ''}`).trim();
    return say(`Алиби нет — допустим. Но как {он|она} попал{|а} в дом? ${cs.mo ? NOT_FOUND[cs.mo.entry] : ''}`).trim();
  }
  if (id === 'link') return say('Что связывает {моего подзащитного|мою подзащитную} с убитыми? Ни одной бумаги, ни одной их вещи.');
  if (id === 'physical') {
    const traces = (cs.lab?.results ?? []).some((x) => x.kind === 'print' || x.kind === 'saliva' || x.kind === 'fiber');
    if (!traces) return say('На местах преступлений нет ни одного {его|её} следа.');
    return sampled ? say('Следы с мест с {моим подзащитным|моей подзащитной} не сходятся.') : say('Следы с мест ни с кем не сравнивали. Образца у {моего подзащитного|моей подзащитной} не брали.');
  }
  return 'Орудия нет. Обвинение строит дело на догадках.';
}

/** The traces from the scenes that are this person's, said once per kind: «слюна группы II — окно (1), балкон (3)». */
function traces(cs: CaseState, index: number): string[] {
  const s = cs.suspects[index];
  const say = (t: string) => forPerson(t, s);
  const at = (xs: { object: string; night: number }[]) => xs.map((x) => `${x.object.toLowerCase()} (жертва ${x.night})`).join(', ');
  const all = cs.lab?.results ?? [];
  const sampled = (cs.samples ?? []).includes(index);
  const out: string[] = [];
  const prints = all.filter((x) => x.kind === 'print');
  if (sampled && index === cs.killerIndex && prints.length) out.push(say(`Отпечатки пальцев — {его|её}: ${at(prints)}`));
  const blood = cs.bloods?.[index];
  const saliva = all.filter((x) => x.kind === 'saliva' && traceMatch(cs, index, x));
  const rh = saliva.some((x) => x.rh) ? `, резус ${rhWord(rhOf(cs, index))}` : '';
  if (sampled && saliva.length) out.push(say(`Слюна группы ${blood}${rh}, как у {него|неё}: ${at(saliva)}`));
  const fibres = all.filter((x) => x.kind === 'fiber');
  const gloves = (cs.seized?.gloves ?? []).includes(index) && !(cs.warrant?.illegal ?? []).includes(index);
  if (gloves && fibres.length) out.push(say(`Ворсинки шерсти — от перчаток, найденных у {него|неё}: ${at(fibres)}`));
  else {
    const wool = fibres.filter((x) => sampled && traceMatch(cs, index, x));
    if (wool.length) out.push(say(`Ворсинки шерсти — та же шерсть, что нитка с {его|её} рукава: ${at(wool)}`));
  }
  return out;
}

/** The prosecutor's word on a question the case answers. */
function claim(cs: CaseState, p: Pillar, index: number): string {
  const lead: Record<PillarId, string> = {
    opportunity: 'Возможность',
    link: 'Связь с жертвами',
    physical: 'След на месте',
    weapon: 'Орудие',
  };
  const said = p.id === 'physical' ? traces(cs, index) : saidOf(p).map(cap);
  return `${lead[p.id as PillarId]}. ${said.join('. ')}.`;
}

/** The ruling, episode by episode: which murders are proven, and the sentence. */
function ruling(outcome: CourtOutcome, proven: string[], total: number): string {
  const all = proven.length === total;
  const counts = all ? 'по всем эпизодам' : proven.length === 1 ? `по эпизоду: ${proven[0]}` : `по эпизодам: ${proven.join(', ')}`;
  const rest = all ? '' : ' По остальным обвинение не доказано.';
  if (outcome === 'life') return `Суд признаёт {его|её} виновн{ым|ой} ${counts}.${rest} Пожизненное лишение свободы${wholeLife(proven.length) ? ' без права на освобождение' : ''}.`;
  if (outcome === 'convicted') return `Суд признаёт {его|её} виновн{ым|ой} ${counts}.${rest} Приговор: от двадцати пяти лет до пожизненного.`;
  if (outcome === 'plea') return 'Суд утверждает сделку: признание одного эпизода. Пятнадцать лет лишения свободы.';
  return 'Обвинение не доказано. {Подсудимый оправдан и освобождается|Подсудимая оправдана и освобождается} в зале суда.';
}

/** One in how many has this blood (and rhesus): «у одного из восьми». */
function rarity(x: LabResult): number {
  const share = BLOOD_SHARE[BLOODS.indexOf(x.blood!)] * (x.rh ? (x.rh === '−' ? 0.15 : 0.85) : 1);
  return Math.max(2, Math.round(1 / share));
}

/** What the defence picks at, and what the prosecutor answers, for a question that holds. */
function exchange(cs: CaseState, p: Pillar, index: number): [string, string] | null {
  const s = cs.suspects[index];
  const say = (t: string) => forPerson(t, s);
  const all = cs.lab?.results ?? [];
  const sampled = (cs.samples ?? []).includes(index);
  switch (p.id as PillarId) {
    case 'opportunity': {
      const back: Record<Entry, string> = {
        key: 'Но не у каждого на гвозде висят ключи от чужой квартиры.',
        pick: 'Но не у каждого в ящике с инструментом лежат отмычки.',
        force: 'Но не у каждого подошва совпадает со следом на выбитой двери.',
      };
      const [where, way] = p.needs.map((n) => n.ok);
      // The archive caught his story out: the defence calls it a slip of memory.
      // A witness picked him out of six photos years later: the defence goes for memory.
      const ident = p.needs[0].proofs.filter((x) => x.ok && x.group === 'ident');
      if (ident.length && !lied(p.needs[0])) {
        return ident.some((x) => x.text.includes('лица не разглядел'))
          ? ['Свидетель тогда сам сказал, что лица не разглядел. А через столько лет — «вспомнил»?', 'Лицо — нет. Рост, плащ, походку — да. И из шести фото выбрал это.']
          : ['Опознание по фото через столько лет? Память дорисовывает лицо, которое ей показали.', 'Свидетелю показали шесть фото, а не одно. Выбор он сделал сам.'];
      }
      if (lied(p.needs[0])) return ['Через столько лет люди путают ночи. Ошибиться — не преступление.', say('Ошибиться можно. Но ту ночь {он|она} назвал{|а} сам{|а} — и рассказал{|а} то, чего не было.')];
      // Only no alibi: light, and the prosecutor knows it.
      if (!way || !cs.mo) return ['Алиби нет у половины города: люди спят по ночам одни.', 'Согласна. Поэтому обвинение на этом не останавливается.'];
      return [where ? 'Алиби нет у половины города: люди спят по ночам одни.' : say('Мало ли что лежит дома. Это не значит, что {мой подзащитный был|моя подзащитная была} там той ночью.'), back[cs.mo.entry]];
    }
    case 'link': {
      const proofs = p.needs.flatMap((n) => n.proofs.filter((x) => x.ok).map((x) => x.text));
      if (proofs.some((t) => t.startsWith('на допросе'))) {
        return [say('Оговорка после часов допроса под лампой — не признание. {Мой подзащитный устал|Моя подзащитная устала}.'), say('{Он|Она} назвал{|а} то, чего не было ни в одной публикации. Это знал только тот, кто там был.')];
      }
      if ((cs.seized?.items?.[index] ?? []).length && proofs.some((t) => !t.startsWith('бумаги'))) {
        return ['Такие вещи продаются на любом рынке.', 'Родные жертв опознали их. Каждую.'];
      }
      return [say('Знакомство — не убийство. {Мой подзащитный знал|Моя подзащитная знала} многих.'), 'Многих. Но в бумагах убитых — именно это имя.'];
    }
    case 'physical': {
      const mine = all.filter((x) => traceMatch(cs, index, x) && sampled);
      const gloves = (cs.seized?.gloves ?? []).includes(index) && !(cs.warrant?.illegal ?? []).includes(index) && all.some((x) => x.kind === 'fiber');
      if (mine.some((x) => x.kind === 'print')) return ['Отпечаток мог остаться когда угодно — в гостях, в магазине, на улице.', 'Поверх отпечатков самой жертвы. Значит, после неё.'];
      if (gloves || mine.some((x) => x.kind === 'fiber')) {
        return ['Серые шерстяные перчатки продаются в каждом магазине.', gloves ? say('Эти нашли у {него|неё} дома. Ворсинки с мест — от них.') : say('Ворсинки с мест — та же шерсть, что нитка с {его|её} рукава.')];
      }
      const spit = mine.find((x) => x.kind === 'saliva');
      if (spit) {
        const blood = `Группа ${spit.blood}`;
        const n = rarity(spit);
        const places = new Set(mine.filter((x) => x.kind === 'saliva').map((x) => x.night)).size;
        const answer = n >= 5
          ? `Такая кровь — у одного из ${n}.${places > 1 ? ' И не на одном месте — на нескольких.' : ''}`
          : places > 1
            ? `Один раз — случайность. Но не ${places === 2 ? 'в двух домах' : `в ${places} домах`} подряд.`
            : say('Пусть у каждого третьего. Но не каждый третий был без алиби в ночь убийства.');
        return [n >= 5 ? 'Слюна — не отпечаток пальца. По ней не назовёшь человека.' : `${blood} — у каждого третьего в этом зале.`, answer];
      }
      return null;
    }
    case 'weapon': {
      const tool = TRAITS.tool[cs.killer.tool]?.name.toLowerCase() ?? 'орудие';
      const common: Record<string, string> = {
        axe: 'Топор есть в каждом сарае.',
        knife: 'Такой нож есть на каждой кухне.',
        shock: 'Шокер продаётся в любом оружейном магазине.',
        hammer: 'Молоток есть в каждом ящике с инструментом.',
      };
      const match: Record<string, string> = {
        axe: 'Форма ран совпала с лезвием этого топора.',
        knife: 'Форма ран совпала с клинком этого ножа.',
        shock: 'Следы разряда на телах — от этих контактов, расстояние до миллиметра.',
        hammer: 'Форма ран совпала с бойком этого молотка.',
      };
      return [common[cs.killer.tool] ?? 'Такое есть в каждом доме.', match[cs.killer.tool] ?? `Экспертиза связала раны с этим: ${tool}.`];
    }
  }
  return null;
}

/** The murders the court holds proven, by the victims' names. */
export function provenNames(cs: CaseState, run: { interrogated: number[]; searched: number[] }, index: number, episodes: Episode[]): string[] {
  const nameOf = (n: number) => episodes.find((e) => e.n === n)?.name ?? `жертва ${n}`;
  return courtEpisodes(cs, run, index).filter((e) => e.proof).map((e) => nameOf(e.night));
}

/** The accused's line in this hearing (core/defence.ts): the court and the paper read the same one. */
export function defenceIn(cs: CaseState, run: { interrogated: number[]; searched: number[] }, index: number, outcome: CourtOutcome, episodes: Episode[]): Defence {
  return defenceOf(cs, index, outcome, provenNames(cs, run, index, episodes), courtCase(cs, run, index).filter((p) => p.ok).length);
}

/** What the judge says once the accused has answered the charge, by the line he took. */
const AFTER_PLEA: Partial<Record<Defence['tactic'], string>> = {
  confess: 'Признание суд учтёт. Но приговор выносят по доказательствам.',
  justify: 'Суд выслушал. Объяснения не отменяют того, что сделано.',
  partial: 'Частичное признание суд учтёт. Остальные эпизоды обвинению придётся доказать.',
  silent: '{Подсудимый отказывается|Подсудимая отказывается} от показаний. Это {его|её} право.',
};

/** The hearing, line by line: the charge, the four questions argued, the last word, the ruling. */
export function hearing(cs: CaseState, run: { interrogated: number[]; searched: number[] }, index: number, outcome: CourtOutcome, episodes: Episode[]): Line[] {
  const s = cs.suspects[index];
  const say = (t: string) => forPerson(t, s);
  const pillars = courtCase(cs, run, index);
  const sampled = (cs.samples ?? []).includes(index);
  const names = episodes.map((e) => e.name);
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} и ${names.at(-1)}` : names[0] ?? '';
  const dock = s.she ? 'Подсудимая' : 'Подсудимый';
  const accused = (text: string): Line => ({ who: 'accused', name: dock, text: say(text) });
  const hall = (h: { name: string; text: string; hush?: boolean }): Line[] => [
    { who: 'hall', name: h.name, text: h.text },
    ...(h.hush ? [{ who: 'judge', text: 'Тишина в зале!', gavel: true } as Line] : []),
  ];
  const d = defenceIn(cs, run, index, outcome, episodes);
  const owns = d.tactic === 'confess' || d.tactic === 'justify';
  const stance: Stance = owns ? 'owns' : d.tactic === 'partial' ? 'partial' : 'denies';

  const out: Line[] = [
    { who: 'clerk', text: 'Встать, суд идёт.' },
    { who: 'judge', text: say(`Слушается дело: ${s.name}, ${s.job}. Обвиняется в ${names.length > 1 ? 'убийствах' : 'убийстве'}: ${list}.`), gavel: true },
    { who: 'judge', text: say('{Подсудимый|Подсудимая}, вы признаёте вину?') },
    accused(d.plea),
  ];
  if (d.hall.confess) out.push(...hall(d.hall.confess));
  if (d.tactic === 'insane') {
    out.push({ who: 'defence', text: say('Ваша честь, защита заявляет: {мой подзащитный не отдавал|моя подзащитная не отдавала} себе отчёта в своих действиях.') });
    out.push({ who: 'prosecutor', text: say('Судебные психиатры признали {его|её} вменяем{ым|ой}. Заключение в деле.') });
    out.push({ who: 'judge', text: 'Суд принимает заключение экспертизы.' });
  } else if (d.tactic === 'justify' && ['grudge', 'trifle', 'mission'].includes(d.motive.id)) {
    out.push({ who: 'judge', text: 'Суд не решает, заслужили ли убитые. Суд решает, кто их убил.' });
  } else if (AFTER_PLEA[d.tactic]) out.push({ who: 'judge', text: say(AFTER_PLEA[d.tactic]!) });
  if (lawless(cs, index)) {
    out.push({ who: 'defence', text: say('Ваша честь, у {моего подзащитного|моей подзащитной} провели обыск без ордера. Прошу исключить всё, что там изъято.') });
    out.push({ who: 'judge', text: 'Удовлетворено. Изъятое без ордера суд не рассматривает.' });
  }
  out.push({ who: 'judge', text: 'Обвинение, прошу.' });
  if (!pillars.some((p) => p.ok)) out.push({ who: 'prosecutor', text: 'Обвинение… просит приобщить материалы дела.' });
  // One who owns it: the defence doesn't pick at what he admitted, it asks for leniency once.
  if (owns) out.push({ who: 'defence', text: 'Признание защита не оспаривает. Пусть обвинение покажет, чем оно подтверждено.' });
  // One who owned some: the defence leaves those alone and fights for the rest.
  if (stance === 'partial') out.push({ who: 'defence', text: 'Признанные эпизоды защита не оспаривает. Остальные пусть обвинение докажет.' });
  // Question by question, in the court's order: what holds is argued; what doesn't, the defence says.
  // He may break in after the prosecutor speaks.
  let quiet = 0;
  let claims = 0;
  for (const p of pillars) {
    if (p.ok) {
      out.push({ who: 'prosecutor', text: claim(cs, p, index) });
      const burst = d.outbursts[claims++];
      if (burst) {
        out.push(accused(burst.say));
        if (burst.judge) out.push({ who: 'judge', text: say(burst.judge), ...(d.removed && burst === d.outbursts[1] ? { gavel: true } : {}) });
        if (d.removed && burst === d.outbursts[1]) out.push({ who: 'accused', name: 'Конвой', text: say('(Конвой выводит {подсудимого|подсудимую} из зала.)') });
        else if (d.threat && d.hall.threat) out.push(...hall(d.hall.threat));
      }
      // The defence picks at evidence only for what he denies.
      const ex = stance === 'denies' ? exchange(cs, p, index) : null;
      if (ex) out.push({ who: 'defence', text: ex[0] }, { who: 'prosecutor', text: ex[1] });
    } else {
      out.push({ who: 'defence', text: rebuttal(cs, p, index, sampled, stance) });
      // The prosecutor has no answer; once, she says so (to a confession, she leans on it).
      if (quiet++ === 0 && pillars.some((x) => x.ok)) out.push({ who: 'prosecutor', text: owns ? 'Признание — тоже доказательство. Его подтверждает остальное.' : 'Обвинению нечего возразить.' });
    }
  }

  // The episodes: which murders the case proves, by the victims' names.
  const eps = courtEpisodes(cs, run, index);
  const nameOf = (n: number) => episodes.find((e) => e.n === n)?.name ?? `жертва ${n}`;
  const proven = eps.filter((e) => e.proof).map((e) => nameOf(e.night));
  const signed = eps.find((e) => e.proof === 'sign');
  if (signed) {
    out.push({ who: 'prosecutor', text: say(`${nameOf(signed.night)}: в доме {его|её} след, и сделано там то же, что в доказанном эпизоде. Это почерк.`) });
    if (!owns) out.push({ who: 'defence', text: 'Почерк — не улика. Обвинение подменяет доказательства сходством.' });
  }

  if (outcome === 'plea') {
    out.push({ who: 'defence', text: say('{Мой подзащитный готов|Моя подзащитная готова} признать один эпизод — в обмен на снисхождение.') });
    out.push({ who: 'prosecutor', text: 'Обвинение не возражает.' });
  } else if (outcome === 'acquitted') {
    out.push({ who: 'defence', text: 'Обвинению нечего предъявить. Прошу оправдать.' });
  } else {
    out.push({ who: 'prosecutor', text: outcome === 'life' ? `Обвинение доказало ${episodeWord(proven.length)}. Просим пожизненное.` : say('Обвинение просит признать {его|её} виновн{ым|ой}.') });
    out.push({ who: 'defence', text: proven.length === eps.length ? (owns ? 'Защита просит о снисхождении.' : 'Защите нечего добавить.') : `Защита просит учесть: из ${eps.length} эпизодов доказано ${proven.length === 1 ? 'один' : proven.length}.` });
  }

  if (d.removed) out.push({ who: 'judge', text: say('{Подсудимый удалён|Подсудимая удалена} из зала. Последнее слово — без {него|неё}.') });
  else {
    out.push({ who: 'judge', text: say('{Подсудимый|Подсудимая}, последнее слово.') });
    out.push(accused(d.last));
  }
  out.push({ who: 'judge', text: say(ruling(outcome, proven, eps.length)), gavel: true });
  if (!d.removed) out.push(accused(d.reaction));
  out.push(...hall(d.hall.verdict).filter((l) => !l.gavel));
  out.push({ who: 'clerk', text: 'Заседание окончено.' });
  return out;
}
