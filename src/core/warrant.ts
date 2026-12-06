/**
 * The warrant (core/court.ts): a search counts in court only with the prosecutor's signature, and he signs
 * only for papers that tie this person to the case. The player picks the papers himself; Garrett answers.
 * A search without a warrant finds the same things, but the court won't take them.
 */
import { BALANCE } from '../data/balance';
import { forPerson, inPlay, isCleared, papers, profileMatch, type CaseState } from './caseGen';
import { comparable, compareLines, traceMatch } from './court';
import type { Run } from './run';

/**
 * How much a paper weighs for a judge: `hard` — a thing or a document (a victim's paper, a sample that
 * matched); `soft` — what he said, or didn't; `own` — the agent's own board: fine for a hunch, not for a judge.
 */
export type Weight = 'hard' | 'soft' | 'own';

/** One paper the player can put into a petition. */
export interface Basis {
  id: string;
  /** Where it comes from, in a word (a tag on the list). */
  source: string;
  text: string;
  /** Whom it is about (null: about nobody — a trace from a scene). */
  about: number | null;
  weight: Weight;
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
    if (e.kind === 'hint') out.push({ id: `paper-${e.id}`, source: 'находка', text: `${e.title}: ${name(e.about)}`, about: e.about, weight: 'hard' });
  }
  for (const i of cs.samples ?? []) {
    const m = compareLines(cs, i).filter((l) => l.match).map((l) => l.at);
    if (m.length) out.push({ id: `sample-${i}`, source: 'образец', text: `${name(i)}: совпал со следом — ${m.join(', ')}`, about: i, weight: 'hard' });
  }
  for (const [i, room] of Object.entries(cs.room ?? {})) {
    if (room.slip) out.push({ id: `slip-${i}`, source: 'допрос', text: `${name(+i)}: проговорил${cs.suspects[+i].she ? 'ась' : 'ся'} — ${room.slip.fact}`, about: +i, weight: 'hard' });
  }
  for (const i of run.interrogated) {
    if (isCleared(cs, i)) continue;
    out.push({ id: `ask-${i}`, source: 'допрос', text: forPerson(`${name(i)}: алиби нет`, cs.suspects[i]), about: i, weight: 'soft' });
  }
  for (const s of cs.suspects) {
    const m = profileMatch(cs, s.index);
    if (m >= 2 && inPlay(cs, s)) out.push({ id: `board-${s.index}`, source: 'доска', text: `${s.name}: сходится с доской — ${m} признака`, about: s.index, weight: 'own' });
  }
  const told = new Set((cs.samples ?? []).flatMap((i) => comparable(cs).filter((x) => traceMatch(cs, i, x)).map((x) => x.id)));
  for (const x of cs.lab?.results ?? []) {
    if (x.kind === 'none' || told.has(x.id)) continue;
    const what = x.kind === 'trophy' ? `пропала вещь — ${x.object.toLowerCase()}` : x.kind === 'fiber' ? `ворсинки — ${x.object.toLowerCase()}` : `чужой след — ${x.object.toLowerCase()}`;
    out.push({ id: `lab-${x.id}`, source: 'лаборатория', text: `Погружение ${x.night}: ${what}`, about: null, weight: 'hard' });
  }
  return out;
}

export type Answer = { signed: true; text: string } | { signed: false; text: string };

/** Garrett reads the petition. `need`: how many papers about the person he wants (one with a friendly judge). */
export function judge(cs: CaseState, all: readonly Basis[], target: number, ids: readonly string[], need: number): Answer {
  const s = cs.suspects[target];
  const say = (t: string) => forPerson(t, s);
  const put = all.filter((b) => ids.includes(b.id));
  const stray = put.find((b) => b.about !== target);
  if (stray) {
    return { signed: false, text: stray.about === null
      ? say(`Не вижу, почему вещи — у {него|неё}. «${stray.text}» ни на кого не указывает.`)
      : say(`Не вижу, почему вещи — у {него|неё}. «${stray.text}» — не о {нём|ней}.`) };
  }
  const hard = put.filter((b) => b.weight === 'hard').length;
  const soft = put.filter((b) => b.weight === 'soft').length;
  if (!hard) {
    return { signed: false, text: put.some((b) => b.weight === 'own')
      ? 'Мало. «Сходится с доской» — это твоя догадка, а не основание.'
      : 'Мало. Одни слова — ни вещи, ни бумаги.' };
  }
  if (hard + soft < need) return { signed: false, text: 'Мало. Одной бумаги мало.' };
  return { signed: true, text: 'Подписано.' };
}

/** A petition to the prosecutor: signed — the next search of this home counts; refused — nothing happens (he never hears of it). */
export function petition(run: Run, target: number, ids: readonly string[], friendly = false): { answer: Answer; fled: boolean } {
  const cs = run.cs;
  const answer = judge(cs, bases(cs, run), target, ids, friendly ? 1 : BALANCE.court.warrantNeed);
  if (answer.signed) {
    const w = warrantsOf(cs);
    const all = bases(cs, run);
    w.signed = { ...w.signed, [target]: all.filter((b) => ids.includes(b.id)).map((b) => b.source) };
    return { answer, fled: false };
  }
  return { answer, fled: false };
}

/** A signed warrant on this person's home, not yet used. */
export const hasWarrant = (cs: CaseState, index: number) => Boolean(cs.warrant?.signed[index]);

/** This person's home was searched without a warrant: what was taken there doesn't count. */
export const takenIllegally = (cs: CaseState, index: number) => (cs.warrant?.illegal ?? []).includes(index);
