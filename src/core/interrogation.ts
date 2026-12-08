/**
 * The interrogation room (core/court.ts): once a person is asked where they were, the agent may go on
 * across the table — ask to look around their home, and put papers in front of them.
 *
 *  - Consent: an innocent often lets you in without a warrant; he never does. A refusal proves nothing
 *    (innocents refuse too), but a "yes" is a lawful search.
 *  - A paper on the table: now they know what you have (+`press`%). An innocent has nothing to hide.
 *    He may let slip what only the man who was there knows — something he did in a victim's house
 *    that no paper ever said (core/court.ts: the scene). That slip is proof of a link to the victims.
 */
import { BALANCE } from '../data/balance';
import { trophyName } from '../data/court';
import { forPerson, isCleared, type CaseState } from './caseGen';
import { comparable, type Taken } from './court';
import { addNoise } from './day';
import { Rng } from './rng';
import type { Run } from './run';
import { bases, warrantsOf, type Basis } from './warrant';

/** What he let slip: a thing he did in a victim's house that no paper said. */
export interface Slip {
  night: number;
  /** What he said, in his words. */
  said: string;
  /** What it shows, as the case puts it: «в доме жертвы 2 брали книгу с полки». */
  fact: string;
}

/** One person's visits to the room. */
export interface Room {
  /** Asked to let you in: true — agreed, false — refused. */
  consent?: boolean;
  /** Papers already put on the table (basis ids). */
  shown: string[];
  slip?: Slip;
}

export const roomOf = (cs: CaseState, index: number): Room => ((cs.room ??= {})[index] ??= { shown: [] });

/** What can go on the table: papers and lab traces (the agent's own board is no paper). */
export function showable(cs: CaseState, run: Pick<Run, 'interrogated'>, index: number): Basis[] {
  return bases(cs, run).filter((b) => b.weight === 'hard' && !b.id.startsWith('slip-') && (b.about === index || b.about === null));
}

/** The room is open for this person: asked, not cleared, not you. */
export const inRoom = (run: Run, index: number) => run.interrogated.includes(index) && !isCleared(run.cs, index);

const REFUSE = ['Без ордера — нет.', 'С какой стати? Нет.', 'Сначала адвокат. Потом поговорим.'];

/** May the agent look around their home? */
export function askConsent(run: Run, index: number): { agreed: boolean; text: string } {
  const room = roomOf(run.cs, index);
  const rng = new Rng(run.seed).fork(`consent-${index}`);
  if (room.consent === undefined) {
    room.consent = index !== run.cs.killerIndex && rng.chance(BALANCE.court.room.consent);
    if (room.consent) {
      const w = warrantsOf(run.cs);
      if (!w.signed[index] && !w.used[index]) w.signed = { ...w.signed, [index]: ['согласие'] };
    }
  }
  return { agreed: room.consent, text: room.consent ? 'Смотрите. Мне скрывать нечего.' : rng.pick(REFUSE) };
}

/** A victim's house, by the thing he did there: what he says, and what it shows. */
function slipOf(t: Taken): Slip {
  const obj = t.object.toLowerCase();
  const by: Record<Taken['kind'], [said: string, fact: string]> = {
    switch: [`Не трогал{|а} я там ${obj}!`, `выключали ${obj}`],
    drink: ['Я там даже воды не пил{|а}!', 'пили воду из-под крана'],
    smoke: ['Да не курил{|а} я там!', 'курили у окна'],
    trophy: [`${trophyName(t.item ?? 'вещь').replace(/^./, (c) => c.toUpperCase())}? Ничего я оттуда не брал{|а}!`, `унесли: ${trophyName(t.item ?? 'вещь')}`],
    book: ['Не брал{|а} я там никаких книг!', 'брали книгу с полки'],
    mirror: ['Не стоял{|а} я у того зеркала!', 'стояли у зеркала'],
    piano: ['Не подходил{|а} я к пианино!', 'нажимали клавишу пианино'],
    fridge: ['Не лазил{|а} я в холодильник!', 'открывали холодильник'],
  };
  const [said, fact] = by[t.kind];
  return { night: t.night, said, fact: `в доме жертвы ${t.night} ${fact}` };
}

/**
 * What he may still let slip: the scenes no paper on the table has told him about. A lab trace tells
 * of its own piece; a sample that matched tells of every trace it was compared with.
 */
function hidden(cs: CaseState, shown: readonly Basis[]): Taken[] {
  const results = cs.lab?.results ?? [];
  const told = results.filter((x) =>
    shown.some((b) => b.id === `lab-${x.id}` || (b.id.startsWith('sample-') && comparable(cs).some((y) => y.id === x.id))),
  );
  return (cs.lab?.scenes ?? []).filter((t) => !told.some((x) => x.night === t.night && x.object === t.object));
}

export type Shown = { ok: false; reason: string } | { ok: true; text: string; slip: Slip | null; fled: boolean };

/** Put a paper on the table. */
export function present(run: Run, index: number, id: string): Shown {
  const cs = run.cs;
  const s = cs.suspects[index];
  const say = (t: string) => forPerson(t, s);
  const room = roomOf(cs, index);
  const c = BALANCE.court.room;
  if (room.shown.length >= c.shows) return { ok: false, reason: say('{Он|Она} больше не смотрит на бумаги.') };
  const all = showable(cs, run, index);
  const b = all.find((x) => x.id === id);
  if (!b || room.shown.includes(id)) return { ok: false, reason: 'Этого на столе ещё не было.' };
  room.shown = [...room.shown, id];
  const fled = addNoise(run, c.press);
  const rng = new Rng(run.seed).fork(`show-${index}-${room.shown.length}`);
  if (index !== cs.killerIndex) {
    const text = b.about === index
      ? b.source === 'образец' ? say('«Группа крови? Такая у каждого третьего.»') : say('«Ну да, знакомы были. И что с того?»')
      : say('«Впервые слышу. При чём тут я?»');
    return { ok: true, text, slip: null, fled };
  }
  const candidates = hidden(cs, all.filter((x) => room.shown.includes(x.id)));
  // The lesson shows what a slip is: there he always lets one out.
  if (!room.slip && candidates.length && (cs.lesson || rng.chance(b.about === index ? c.slipHard : c.slip))) {
    const slip = slipOf(rng.pick(candidates));
    room.slip = { ...slip, said: say(slip.said) };
    return { ok: true, text: `«${room.slip.said}»`, slip: room.slip, fled };
  }
  // Silence, never the same twice in a row.
  const quiet = ['{Он|Она} долго молчит.', '{Он|Она} смотрит на бумагу и не поднимает глаз.', '«Без адвоката — ни слова.»'];
  const first = new Rng(run.seed).fork(`quiet-${index}`).int(0, quiet.length - 1);
  return { ok: true, text: say(quiet[(first + room.shown.length) % quiet.length]), slip: null, fled };
}

/** What he let slip, if he did: the court's proof of a link (core/court.ts). */
export const slipped = (cs: CaseState, index: number): Slip | undefined => cs.room?.[index]?.slip;
