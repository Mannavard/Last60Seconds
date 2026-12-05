import { BALANCE } from '../data/balance';
import { clearSuspect, forPerson, isCleared, noAlibiLine, phobiaSeen, seePhobia, type Evidence } from './caseGen';
import { TRAITS } from '../data/traits';
import { HOUSE_ALIBIS, HOUSE_HINTS, SEARCH_EMPTY } from '../data/evidence';
import { Rng } from './rng';
import { FINAL_CASE } from '../data/cases';
import type { Run } from './run';

/*
 * The day between nights (Part 39): three actions, no daily limit — the only limit is him.
 * Watching (quiet) shows a fear and nothing more; interrogation (louder) a fear and a statement;
 * search (the loudest) the weapon. Each reaches him; past 100 % alertness he's gone from the city
 * at once, the case is lost (4 interrogations, or a search and one interrogation, still fit). Nights don't pass for it.
 * Every function here changes the run it is given: the state layer passes a clone.
 */

export type DayAction = 'watch' | 'ask' | 'search';

export type DayResult =
  | { ok: true; note: Evidence | null; fled: boolean }
  | { ok: false; reason: string };

/** What one action costs in alertness, after perks. */
export interface DayCosts {
  watch: number;
  ask: number;
  search: number;
}

export const BASE_COSTS: DayCosts = { watch: BALANCE.noise.watch, ask: BALANCE.noise.ask, search: BALANCE.noise.search };

function addNote(run: Run, title: string, note: Omit<Evidence, 'id' | 'title'>): Evidence {
  const e: Evidence = { id: 1000 + run.cs.notes.length, title, ...note };
  run.cs.notes.push(e);
  return e;
}

/** He hasn't left town yet: you can still act. */
export function canAct(run: Run): boolean {
  return !fled(run);
}

/** The final case: the one in the robe is you, and you can't question or search yourself. */
function isSelf(run: Run, index: number): boolean {
  return run.caseId === FINAL_CASE.id && index === run.cs.killerIndex;
}

export function fled(run: Run): boolean {
  return run.alert > BALANCE.alert.flee;
}

/**
 * Watching: a day on his tail, from a distance. Only his fear shows — how he walks, what he steers
 * clear of — and nothing about where he was. Quiet, but there's nothing in it for one whose fear is known.
 */
export function observe(run: Run, index: number, costs: DayCosts = BASE_COSTS): DayResult {
  if (!canAct(run)) return { ok: false, reason: 'Поздно: он уже уехал.' };
  if (isSelf(run, index)) return { ok: false, reason: 'Это ты сам. Следить за собой незачем.' };
  const person = run.cs.suspects[index];
  const say = (t: string) => forPerson(t, person);
  if (isCleared(run.cs, index)) return { ok: false, reason: say('{Его|Её} алиби уже проверено. {Он|Она} ни при чём.') };
  if (run.watched.includes(index)) return { ok: false, reason: say('За {ним|ней} уже следили. Ничего нового.') };
  if (phobiaSeen(run.cs, index)) return { ok: false, reason: say('{Его|Её} слабость тебе уже известна. Следить незачем.') };
  run.watched.push(index);
  seePhobia(run.cs, index);
  const note = addNote(run, `Наблюдение: ${person.name}`, { kind: 'note', about: index, text: say(TRAITS.phobia[person.traits.phobia].watch ?? '') });
  return { ok: true, note, fled: addNoise(run, costs.watch) };
}

/**
 * Interrogation: where was he that night? Three answers (see BALANCE.day):
 *  - an alibi with a record behind it — he's out of the case for good (innocents only);
 *  - a story nobody can check yet — the killer lies like this too;
 *  - no alibi at all — innocents have those too.
 * So only the first one settles anything; the rest takes a search or the nights.
 */
export function interrogate(run: Run, index: number, costs: DayCosts = BASE_COSTS): DayResult {
  if (!canAct(run)) return { ok: false, reason: 'Поздно: он уже уехал.' };
  if (isSelf(run, index)) return { ok: false, reason: 'Это ты сам. Допрашивать себя незачем.' };
  const person = run.cs.suspects[index];
  const say = (t: string) => forPerson(t, person);
  if (isCleared(run.cs, index)) return { ok: false, reason: say('{Его|Её} алиби уже проверено. {Он|Она} ни при чём.') };
  if (run.interrogated.includes(index)) return { ok: false, reason: say('{Его|Её} уже допрашивали. Больше {он|она} ничего не скажет.') };
  run.interrogated.push(index);
  const title = `Допрос: ${person.name}`;
  const alibi = run.cs.alibis[index];
  const story = run.cs.stories?.[index];
  // Face to face, his fear shows whatever he says: the one thing the file never has.
  seePhobia(run.cs, index);
  // Already seen on his tail: the fear isn't told twice.
  const seen = (text: string) => say(run.watched.includes(index) ? text : `${text} ${TRAITS.phobia[person.traits.phobia].interview ?? ''}`.trim());
  let note: Evidence;
  if (alibi) {
    clearSuspect(run.cs, index);
    note = addNote(run, title, { kind: 'alibi', about: index, text: seen(alibi) });
  } else if (story) note = addNote(run, title, { kind: 'note', about: index, text: seen(story.claim) });
  else note = addNote(run, title, { kind: 'note', about: index, text: seen(noAlibiLine(index)) });
  return { ok: true, note, fled: addNoise(run, costs.ask) };
}

/** What a person told at the interrogation, if he was asked: 'alibi' | 'story' | 'none'. */
export function statementOf(run: Run, index: number): 'alibi' | 'story' | 'none' | null {
  if (!run.interrogated.includes(index)) return null;
  return run.cs.alibis[index] ? 'alibi' : run.cs.stories?.[index] ? 'story' : 'none';
}

/**
 * Search (very loud): at his place — the weapon, or at least something that ties him to the
 * murders; at someone else's — what backs his story if he told one, sometimes papers that
 * prove where he was, mostly nothing. In the lesson it's always the weapon, and nothing elsewhere.
 */
export function searchHome(run: Run, index: number, costs: DayCosts = BASE_COSTS): DayResult {
  if (!canAct(run)) return { ok: false, reason: 'Поздно: он уже уехал.' };
  if (isSelf(run, index)) return { ok: false, reason: 'Это твой дом. Здесь искать нечего.' };
  if (run.searched.includes(index)) return { ok: false, reason: 'Здесь уже искали.' };
  run.searched.push(index);
  const rng = new Rng(run.seed).fork(`search-${index}`);
  const person = run.cs.suspects[index];
  const say = (t: string) => forPerson(t, person);
  const title = `Обыск у: ${person.name}`;
  const proof = run.cs.stories?.[index]?.proof;
  let note: Evidence;
  if (index === run.cs.killerIndex) {
    note = run.tutorial || rng.chance(BALANCE.day.weaponChance)
      ? addNote(run, title, { kind: 'proof', about: index, text: run.cs.weapon })
      : addNote(run, title, { kind: 'hint', about: index, text: say(rng.pick(SEARCH_HINTS)) });
  } else if (proof) {
    clearSuspect(run.cs, index);
    note = addNote(run, title, { kind: 'alibi', about: index, text: say(proof) });
  } else if (!run.tutorial && !run.cs.stories?.[index] && rng.chance(BALANCE.day.searchAlibiChance)) {
    clearSuspect(run.cs, index);
    note = addNote(run, title, { kind: 'alibi', about: index, text: say(rng.pick(HOUSE_ALIBIS).text) });
  } else note = addNote(run, title, { kind: 'note', about: index, text: say(SEARCH_EMPTY) });
  return { ok: true, note, fled: addNoise(run, costs.search) };
}

/** What a search of his place finds when the weapon is hidden too well. */
const SEARCH_HINTS: readonly string[] = [
  'оружия нет, но в ящике стола — вырезки из газет про каждое убийство, аккуратно подшитые.',
  'оружия нет, зато в кармане пальто — ключ от квартиры жертвы.',
  HOUSE_HINTS[5].text,
];

/* ---------- Alertness ---------- */

export function alertWord(alert: number): string {
  if (alert > BALANCE.alert.flee) return 'уехал';
  if (alert >= BALANCE.alert.flee) return 'на грани';
  if (alert >= BALANCE.alert.thresholds[1]) return 'нервничает';
  if (alert >= BALANCE.alert.thresholds[0]) return 'насторожен';
  return 'спокоен';
}

/** Raise his alertness. Returns true when that was too much: he's gone (the lesson never lets him). */
export function addNoise(run: Run, amount: number): boolean {
  run.alert = run.tutorial ? Math.min(BALANCE.alert.flee, run.alert + amount) : run.alert + amount;
  return fled(run);
}

/** How many more of each action he'll stand before he runs. */
export function actionsLeft(run: Run, costs: DayCosts = BASE_COSTS): { watch: number; ask: number; search: number } {
  const room = Math.max(0, BALANCE.alert.flee - run.alert);
  return { watch: Math.floor(room / costs.watch), ask: Math.floor(room / costs.ask), search: Math.floor(room / costs.search) };
}
