/**
 * The warrant (core/court.ts): a search counts in court only with the prosecutor's signature, and he signs
 * for grounds that tie this person to the case: the agent brings everything he has on him, Garrett weighs it.
 * A search without a warrant finds the same things, but the court won't take them.
 */
import { BALANCE } from '../data/balance';
import { nthMurder } from '../data/evidence';
import { pickedBy, witnessOf } from './witness';
import { forPerson, isCleared, papers, type CaseState } from './caseGen';
import { comparable, compareLines, traceMatch } from './court';
import type { Run } from './run';

/** What a paper is: `hard` — a thing or a document (a victim's paper, a sample that matched); `soft` — what he said, or didn't. */
export type Weight = 'hard' | 'soft';

/** What kind of ground it is for a judge (its weight: BALANCE.court.warrant). */
export type Ground = 'sample' | 'slip' | 'paper' | 'alibi' | 'lie' | 'near' | 'ident' | 'trace';

/** One paper on the board that could go into a petition. */
export interface Basis {
  id: string;
  /** Where it comes from, in a word (a tag on the list). */
  source: string;
  text: string;
  /** Whom it is about (null: about nobody — a trace from a scene). */
  about: number | null;
  weight: Weight;
  ground: Ground;
}

/** The warrants of the case: signed and not yet used, used (with their papers), and searches made without one. */
export interface Warrants {
  signed: Record<number, string[]>;
  used: Record<number, string[]>;
  illegal: number[];
}

export const warrantsOf = (cs: CaseState): Warrants => (cs.warrant ??= { signed: {}, used: {}, illegal: [] });

/** Everything on the board that could go into a petition. */
export function bases(cs: CaseState, run: Pick<Run, 'interrogated'>): Basis[] {
  const out: Basis[] = [];
  const name = (i: number) => cs.suspects[i].name;
  for (const e of papers(cs)) {
    if (e.kind === 'hint') out.push({ id: `paper-${e.id}`, source: 'находка', text: `${e.title}: ${name(e.about)}`, about: e.about, weight: 'hard', ground: 'paper' });
  }
  for (const i of cs.samples ?? []) {
    const m = compareLines(cs, i).filter((l) => l.match).map((l) => l.at);
    if (m.length) out.push({ id: `sample-${i}`, source: 'образец', text: `${name(i)}: совпал со следом — ${m.join(', ')}`, about: i, weight: 'hard', ground: 'sample' });
  }
  for (const [i, room] of Object.entries(cs.room ?? {})) {
    if (room.slip) out.push({ id: `slip-${i}`, source: 'допрос', text: `${name(+i)}: проговорил${cs.suspects[+i].she ? 'ась' : 'ся'} — ${room.slip.fact}`, about: +i, weight: 'hard', ground: 'slip' });
  }
  // The archive: a lie it caught stands in for the bare «no alibi»; the street he lived on adds a little.
  const lied = new Set<number>();
  for (const f of cs.archive ?? []) {
    const he = (t: string) => forPerson(t, cs.suspects[f.who]);
    if (f.lie && !lied.has(f.who)) {
      lied.add(f.who);
      out.push({ id: `lie-${f.who}`, source: 'архив', text: he(`${name(f.who)}: солгал{|а} о ночи ${nthMurder(f.lie)}`), about: f.who, weight: 'hard', ground: 'lie' });
    }
    if (f.near && !out.some((b) => b.id === `near-${f.who}`)) out.push({ id: `near-${f.who}`, source: 'архив', text: he(`${name(f.who)}: жил{|а} рядом с жертвой (погружение ${f.near})`), about: f.who, weight: 'soft', ground: 'near' });
  }
  // A witness picked the person out of six photos.
  for (const s of cs.suspects) {
    for (const l of pickedBy(cs, s.index)) {
      const w = witnessOf(l.who);
      out.push({ id: `ident-${l.night}-${s.index}`, source: 'свидетель', text: forPerson(`${name(s.index)}: ${w?.short ?? 'свидетель'} опознал{|а} по фото (погружение ${l.night})`, w ?? {}), about: s.index, weight: 'soft', ground: 'ident' });
    }
  }
  for (const i of run.interrogated) {
    if (isCleared(cs, i) || lied.has(i)) continue;
    out.push({ id: `ask-${i}`, source: 'допрос', text: forPerson(`${name(i)}: алиби нет`, cs.suspects[i]), about: i, weight: 'soft', ground: 'alibi' });
  }
  const told = new Set((cs.samples ?? []).flatMap((i) => comparable(cs).filter((x) => traceMatch(cs, i, x)).map((x) => x.id)));
  for (const x of cs.lab?.results ?? []) {
    if (x.kind === 'none' || told.has(x.id)) continue;
    const what = x.kind === 'trophy' ? `пропала вещь — ${x.object.toLowerCase()}` : x.kind === 'fiber' ? `ворсинки — ${x.object.toLowerCase()}` : `чужой след — ${x.object.toLowerCase()}`;
    out.push({ id: `lab-${x.id}`, source: 'лаборатория', text: `Погружение ${x.night}: ${what}`, about: null, weight: 'hard', ground: 'trace' });
  }
  return out;
}

export type Answer = { signed: true; text: string } | { signed: false; text: string };

/** The grounds for a warrant on this person's home: what ties him to the case, and the traces of what to look for there. */
export const grounds = (all: readonly Basis[], target: number) => all.filter((b) => b.about === target || b.about === null);

const tie = (b: Basis) => b.ground === 'sample' || b.ground === 'slip' || b.ground === 'paper';

/**
 * Garrett reads the petition: everything the agent has on this person. He weighs it (BALANCE.court.warrant),
 * never counts it, and without something that ties the person to the case he never signs.
 */
export function judge(cs: CaseState, all: readonly Basis[], target: number, need: number): Answer {
  const say = (t: string) => forPerson(t, cs.suspects[target]);
  const put = grounds(all, target);
  if (!put.some(tie)) {
    if (put.some((b) => b.ground === 'lie')) return { signed: false, text: say('Соврал{|а} о той ночи — уже кое-что. Но врут и от страха. Что связывает {его|её} с убийствами?') };
    if (put.some((b) => b.ground === 'ident')) return { signed: false, text: 'Опознание по фото через столько лет — с этим в дом не входят. Принеси вещь, бумагу, след.' };
    if (put.some((b) => b.ground === 'near')) return { signed: false, text: 'Жил рядом — там жила половина квартала. Принеси вещь, бумагу — хоть что-то.' };
    const alibi = put.some((b) => b.ground === 'alibi');
    const trace = put.some((b) => b.ground === 'trace');
    return { signed: false, text: say(alibi && trace
      ? 'Нет алиби, и след без имени. Что связывает {его|её} с делом?'
      : alibi
        ? 'Нет алиби — у полгорода нет алиби. Принеси вещь, бумагу — хоть что-то.'
        : 'След есть. При чём тут {он|она}?') };
  }
  const W = BALANCE.court.warrant;
  const weight = put.reduce((a, b) => a + W[b.ground], 0);
  if (weight < need) return { signed: false, text: say('Бумага есть, но с одной бумагой в дом не входят. Ещё что-нибудь — и подпишу.') };
  return { signed: true, text: 'Подписано.' };
}

/** A petition to the prosecutor: signed — the next search of this home counts; refused — nothing happens (he never hears of it). */
export function petition(run: Run, target: number, friendly = false): { answer: Answer; fled: boolean } {
  const cs = run.cs;
  const W = BALANCE.court.warrant;
  const all = bases(cs, run);
  const answer = judge(cs, all, target, friendly ? W.friendly : W.need);
  if (answer.signed) {
    const w = warrantsOf(cs);
    w.signed = { ...w.signed, [target]: [...new Set(grounds(all, target).map((b) => b.source))] };
  }
  return { answer, fled: false };
}

/** A signed warrant on this person's home, not yet used. */
export const hasWarrant = (cs: CaseState, index: number) => Boolean(cs.warrant?.signed[index]);

/** This person's home was searched without a warrant: what was taken there doesn't count. */
export const takenIllegally = (cs: CaseState, index: number) => (cs.warrant?.illegal ?? []).includes(index);
