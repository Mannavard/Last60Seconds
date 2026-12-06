/**
 * The hearing (core/court.ts): the case as the court reads it, out loud. Nothing here decides
 * anything — the outcome is the court's four questions; this only turns them into an indictment and
 * a short hearing: the prosecutor says what is proven, the defence what isn't, the judge rules.
 */
import { forPerson, type CaseState } from './caseGen';
import { courtCase, type CourtOutcome, type Pillar, traceMatch, rhOf, rhWord } from './court';
import type { Entry, PillarId } from '../data/court';

export type Speaker = 'clerk' | 'judge' | 'prosecutor' | 'defence';

/** Who sits where, as the papers name them. */
export const SPEAKERS: Record<Speaker, string> = {
  clerk: 'Секретарь',
  judge: 'Судья Ренар',
  prosecutor: 'Прокурор Гаррет',
  defence: 'Адвокат Мэйвуд',
};

export interface Line {
  who: Speaker;
  text: string;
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

/** What the defence says of a question the case doesn't answer. */
function rebuttal(cs: CaseState, p: Pillar, index: number, sampled: boolean): string {
  const s = cs.suspects[index];
  const say = (t: string) => forPerson(t, s);
  const id = p.id as PillarId;
  if (id === 'opportunity') {
    const where = p.needs[0];
    if (!where.ok) return say('Где {мой подзащитный был|моя подзащитная была} той ночью? {Его|Её} даже не спросили.');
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

const VERDICT: Record<CourtOutcome, string> = {
  life: 'Суд признаёт {его|её} виновн{ым|ой} по всем эпизодам. Пожизненное лишение свободы.',
  convicted: 'Суд признаёт {его|её} виновн{ым|ой}. Часть эпизодов не доказана. Пятнадцать лет лишения свободы.',
  plea: 'Суд утверждает сделку: признание одного эпизода. Шесть лет лишения свободы.',
  acquitted: 'Обвинение не доказано. {Подсудимый оправдан и освобождается|Подсудимая оправдана и освобождается} в зале суда.',
};

/** The hearing, line by line: the court's four questions read out loud, then the ruling. */
export function hearing(cs: CaseState, run: { interrogated: number[]; searched: number[] }, index: number, outcome: CourtOutcome, episodes: Episode[]): Line[] {
  const s = cs.suspects[index];
  const say = (t: string) => forPerson(t, s);
  const pillars = courtCase(cs, run, index);
  const sampled = (cs.samples ?? []).includes(index);
  const names = episodes.map((e) => e.name);
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} и ${names.at(-1)}` : names[0] ?? '';
  const out: Line[] = [
    { who: 'clerk', text: 'Встать, суд идёт.' },
    { who: 'judge', text: say(`Слушается дело: ${s.name}, ${s.job}. Обвиняется в ${names.length > 1 ? 'убийствах' : 'убийстве'}: ${list}.`), gavel: true },
  ];
  if (lawless(cs, index)) {
    out.push({ who: 'defence', text: say('Ваша честь, у {моего подзащитного|моей подзащитной} провели обыск без ордера. Прошу исключить всё, что там изъято.') });
    out.push({ who: 'judge', text: 'Удовлетворено. Изъятое без ордера суд не рассматривает.' });
  }
  const proven = pillars.filter((p) => p.ok);
  if (proven.length) {
    out.push({ who: 'prosecutor', text: 'Обвинение представляет доказательства.' });
    for (const p of proven) out.push({ who: 'prosecutor', text: claim(cs, p, index) });
  } else out.push({ who: 'prosecutor', text: 'Обвинение… просит приобщить материалы дела.' });
  for (const p of pillars.filter((x) => !x.ok)) out.push({ who: 'defence', text: rebuttal(cs, p, index, sampled) });

  if (outcome === 'plea') {
    out.push({ who: 'defence', text: say('{Мой подзащитный готов|Моя подзащитная готова} признать один эпизод — в обмен на снисхождение.') });
    out.push({ who: 'prosecutor', text: 'Обвинение не возражает.' });
  } else if (outcome === 'acquitted') out.push({ who: 'defence', text: 'Обвинению нечего предъявить. Прошу оправдать.' });
  else out.push({ who: 'defence', text: say('Защите нечего добавить.') });

  out.push({ who: 'judge', text: say(VERDICT[outcome]), gavel: true });
  out.push({ who: 'clerk', text: 'Заседание окончено.' });
  return out;
}
