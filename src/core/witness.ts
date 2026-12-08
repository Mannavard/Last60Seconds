import { BALANCE } from '../data/balance';
import { FINAL_CASE } from '../data/cases';
import type { Height } from '../data/suspects';
import { WITNESSES, WITNESS_HEIGHT, WITNESS_LIMP, WITNESS_SEX, WITNESS_WHEN, WITNESS_WHERE, type WitnessDef } from '../data/witness';
import { forPerson, killerLooks, type CaseState } from './caseGen';
import { Rng } from './rng';
import type { Run } from './run';

/**
 * A witness protocol from the old file of one murder: what someone saw by the house that night, as the
 * police wrote it down. Testimony, not facts: memory, the dark, a drink, a hurry — the player weighs it
 * against what he saw in the echo and marks the board himself. Nothing here is ever marked for him.
 */
export interface Protocol {
  night: number;
  who: string;
  /** The witness was sober and attentive — the protocol doesn't say so, only who it was. */
  sure: boolean;
  /** When, as the protocol puts it, and the witness's own words. */
  when: string;
  said: string;
  /** The whole line: who, when, what. */
  text: string;
  /** What the witness claims (for tests and the defence): his height, man or woman, a limp. */
  height: Height;
  sex: 'he' | 'she' | null;
  limp: boolean;
}

const HEIGHTS: readonly Height[] = ['low', 'mid', 'tall'];

/** One witness's account: a sure one is right far more often; an unsure one guesses, and sees a man in any cloak. */
function account(rng: Rng, w: WitnessDef, night: number, looks: { height: Height; she: boolean; plain: boolean }, lame: boolean, exact = false): Protocol {
  const W = BALANCE.witness;
  const right = exact || rng.chance(w.sure ? W.sure : W.unsure);
  const others = HEIGHTS.filter((h) => h !== looks.height);
  // A sure witness who's wrong is one step off; an unsure one can be anything.
  const near = others.filter((h) => Math.abs(HEIGHTS.indexOf(h) - HEIGHTS.indexOf(looks.height)) === 1);
  const height = right ? looks.height : rng.pick(w.sure ? near : others);
  const truth = looks.she ? 'she' : 'he';
  let sex: 'he' | 'she' | null;
  if (looks.plain) sex = rng.chance(w.sure ? W.sure : W.unsure) ? truth : truth === 'he' ? 'she' : 'he';
  else if (exact) sex = null;
  else {
    // Under a hooded cloak: a careful witness says he couldn't tell; the rest see a man.
    const roll = rng.next();
    sex = w.sure ? (roll < W.cloakSure ? null : 'he') : roll < W.cloakMan ? 'he' : roll < W.cloakMan + 0.1 ? 'she' : null;
  }
  const limp = exact ? lame : lame ? rng.chance(w.sure ? W.limpSure : W.limpUnsure) : rng.chance(w.sure ? 0.03 : W.limpFalse);
  const when = rng.pick(WITNESS_WHEN);
  const where = rng.pick(WITNESS_WHERE);
  const said = [
    forPerson(`Видел{|а}, как ${where} кто-то ${WITNESS_HEIGHT[height]}, ${looks.plain ? 'в тёмной куртке' : 'в длинном тёмном плаще'}.`, w),
    sex === null ? WITNESS_SEX.unsure : WITNESS_SEX[sex],
    ...(limp ? [lame || w.sure ? WITNESS_LIMP.sure : WITNESS_LIMP.guess] : []),
  ].join(' ');
  return { night, who: cap(w.who), sure: w.sure, when, said, text: `${cap(w.who)}, ${when}: «${said}»`, height, sex, limp };
}

const cap = (t: string) => t[0].toUpperCase() + t.slice(1);

/**
 * The witness protocols of the case's old files, murder by murder (0–2 each, from the seed: the same
 * every time; nobody witnesses twice). Not in the final case, nor for old saves that don't know his
 * looks. The lesson's old file has one: a night watchman on the first murder, who saw it right.
 */
function allProtocols(run: Run): Protocol[] {
  const cs = run.cs;
  const looks = killerLooks(cs);
  if (run.caseId === FINAL_CASE.id || !looks) return [];
  const base = new Rng(run.seed).fork('protocols');
  const lame = cs.killer.phobia === 'lame';
  if (cs.lesson) return [account(base.fork('lesson'), WITNESSES.find((w) => w.sure)!, 1, looks, lame, true)];
  const W = BALANCE.witness;
  const pool = base.shuffle(WITNESSES);
  const out: Protocol[] = [];
  let next = 0;
  for (let n = 1; n <= cs.maxNights; n++) {
    const rng = base.fork(`night-${n}`);
    const roll = rng.next();
    const count = roll < W.none ? 0 : roll < W.none + W.two ? 2 : 1;
    for (let i = 0; i < count; i++, next++) out.push(account(rng.fork(`w-${i}`), pool[next % pool.length], n, looks, lame));
  }
  return out;
}

/** The witness protocols of one murder's old file. */
export const protocolsOf = (run: Run, night: number): Protocol[] => allProtocols(run).filter((p) => p.night === night);

/** The old files the agent has opened so far: every murder up to the current dive. */
export const protocols = (run: Run): Protocol[] => allProtocols(run).filter((p) => p.night <= run.cs.night);

/** What a witness said at the photo line-up. */
export type LineupAnswer = 'yes' | 'like' | 'no';

/** A photo line-up: which witness (by his protocol), whose photo was among the six, and the answer. */
export interface Lineup {
  night: number;
  who: string;
  person: number;
  answer: LineupAnswer;
  /** The witness said back then he never saw the face. */
  blind: boolean;
}

export const lineupsOf = (cs: CaseState) => cs.lineups ?? [];

/** A witness is shown photos once: a second line-up only shows him the face he saw at the first. */
export const shown = (cs: CaseState, p: Protocol) => lineupsOf(cs).find((l) => l.night === p.night && l.who === p.who) ?? null;

/**
 * Years later, six photos: memory fills in what it never saw. A sure witness mostly knows the right
 * face and mostly turns down the wrong one; an unsure one «recognises» an innocent about as often as
 * him. Whoever doesn't fit what the witness told back then (taller, a woman) is turned down at once —
 * even when what he told was wrong.
 */
export function lineupAnswer(run: Run, p: Protocol, index: number): { answer: LineupAnswer; why: 'taller' | 'shorter' | 'sex' | null } {
  const s = run.cs.suspects[index];
  const H = ['low', 'mid', 'tall'];
  if (s.height && s.height !== p.height) return { answer: 'no', why: H.indexOf(p.height) > H.indexOf(s.height) ? 'taller' : 'shorter' };
  if (p.sex && s.she !== undefined && (s.she ? 'she' : 'he') !== p.sex) return { answer: 'no', why: 'sex' };
  // The lesson's watchman saw him right, and knows him again; anyone else he turns down.
  if (run.cs.lesson) return { answer: index === run.cs.killerIndex ? 'yes' : 'no', why: null };
  const L = BALANCE.witness.lineup;
  const roll = new Rng(run.seed).fork(`lineup-${p.night}-${p.who}-${index}`).next();
  const [yes, like] = index === run.cs.killerIndex ? (p.sure ? L.killerSure : L.killerUnsure) : p.sure ? L.otherSure : L.otherUnsure;
  return { answer: roll < yes ? 'yes' : roll < yes + like ? 'like' : 'no', why: null };
}

/** The witnesses who picked this person out of six (for the court: talk, not a thing). */
export const pickedBy = (cs: CaseState, index: number) => lineupsOf(cs).filter((l) => l.person === index && l.answer === 'yes');

/** A witness by his protocol's name. */
export const witnessOf = (who: string) => WITNESSES.find((w) => w.who.toLowerCase() === who.toLowerCase());
