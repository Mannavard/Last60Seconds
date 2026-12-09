import { BALANCE } from '../data/balance';
import { clearSuspect, forPerson, isCleared, noAlibiLine, phobiaSeen, seePhobia, type ArchiveFind, type Evidence } from './caseGen';
import { TRAITS } from '../data/traits';
import { ARCHIVE_EMPTY, claimOn, HOUSE_ALIBIS, HOUSE_HINTS, NEAR_LINES, nthMurder, SEARCH_EMPTY } from '../data/evidence';
import { Rng } from './rng';
import { FINAL_CASE } from '../data/cases';
import type { Run } from './run';
import { courtOn, keepChance, missingItems, sampleText, trophiesTaken } from './court';
import { hasWarrant, warrantsOf } from './warrant';
import { lineupAnswer, shown, witnessOf, type Protocol } from './witness';
import { LINEUP } from '../data/witness';
import { trophyName, type Entry } from '../data/court';

/*
 * The day between nights (Part 39): three actions, no daily limit — the only limit is him.
 * Watching (quiet) shows a fear and nothing more; interrogation (louder) a fear and a statement;
 * search (the loudest) the weapon. Each reaches him; past 100 % alertness he's gone from the city
 * at once, the case is lost (4 interrogations, or a search and one interrogation, still fit). Nights don't pass for it.
 * Every function here changes the run it is given: the state layer passes a clone.
 */

export type DayAction = 'watch' | 'ask' | 'search' | 'sample';

export type DayResult =
  | { ok: true; note: Evidence | null; fled: boolean }
  | { ok: false; reason: string };

/** What one action costs in alertness, after perks. */
export interface DayCosts {
  watch: number;
  ask: number;
  search: number;
  /** Old callers lack it: the base cost then. */
  sample?: number;
}

export const BASE_COSTS: DayCosts = { watch: BALANCE.noise.watch, ask: BALANCE.noise.ask, search: BALANCE.noise.search, sample: BALANCE.noise.sample };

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
  } else if (story) {
    // Asked about every murder, he has a story for one of them: the night the archive can check.
    story.night ??= new Rng(run.seed).fork(`story-${index}`).int(1, Math.max(1, run.cs.night));
    note = addNote(run, title, { kind: 'note', about: index, text: seen(claimOn(story.claim, story.night)) });
  }
  else note = addNote(run, title, { kind: 'note', about: index, text: seen(noAlibiLine(index)) });
  return { ok: true, note, fled: addNoise(run, costs.ask) };
}

/** What a person told at the interrogation, if he was asked: 'alibi' | 'story' | 'none'. */
export function statementOf(run: Run, index: number): 'alibi' | 'story' | 'none' | null {
  if (!run.interrogated.includes(index)) return null;
  return run.cs.alibis[index] ? 'alibi' : run.cs.stories?.[index] ? 'story' : 'none';
}

/**
 * A photo line-up for an old file's witness: six photos, one of them this person. Once per witness —
 * a second one would only show him the face he saw at the first. The old case being stirred up in his
 * street reaches him a little (BALANCE.noise.lineup).
 */
export function showPhotos(run: Run, p: Protocol, index: number): DayResult {
  if (!canAct(run)) return { ok: false, reason: 'Поздно: он уже уехал.' };
  const cs = run.cs;
  const person = cs.suspects[index];
  if (isSelf(run, index)) return { ok: false, reason: 'Твоё фото свидетелю показывать незачем.' };
  if (shown(cs, p)) return { ok: false, reason: 'Этому свидетелю фото уже показывали. Второй раз — он узнает лицо с первого.' };
  const w = witnessOf(p.who);
  const { answer, why } = lineupAnswer(run, p, index);
  const blind = p.sex === null;
  cs.lineups = [...(cs.lineups ?? []), { night: p.night, who: p.who, person: index, answer, blind }];
  // The witness's words are in the witness's gender ({…|…}), the person's in the person's ([…|…]).
  const theirs = (t: string) => forPerson(t, w ?? {}).replace(/\[([^\]|]*)\|([^\]]*)\]/g, (_, he: string, she: string) => (person.she ? she : he));
  const tail = why === 'taller' ? LINEUP.taller : why === 'shorter' ? LINEUP.shorter : why === 'sex' ? (person.she ? LINEUP.sex : LINEUP.sexShe) : '';
  const line = answer === 'yes' ? (blind ? LINEUP.yesBlind : LINEUP.yes) : answer === 'like' ? LINEUP.like : LINEUP.no;
  const text = `${theirs(line).replace('{w}', `${w?.short ?? p.who} (погружение ${p.night})`)}${answer === 'no' ? tail : ''}».`;
  const note = addNote(run, `Опознание: ${person.name}`, { kind: 'note', about: index, text });
  return { ok: true, note, fled: addNoise(run, BALANCE.noise.lineup) };
}

/** What the archive holds on a person so far: every request about him, in order. */
export const archiveOn = (run: Run, index: number): ArchiveFind[] => (run.cs.archive ?? []).filter((f) => f.who === index);

/** Requests to the archive still open before the next dive. The lesson never makes you wait for Арчи. */
export function archiveLeft(run: Run): number {
  if (run.cs.lesson) return 1;
  return Math.max(0, BALANCE.archive.perDive - (run.cs.archive ?? []).filter((f) => f.night === run.cs.night).length);
}

/** He told a story at the interrogation: now the archive has something to check it against. */
const toldStory = (run: Run, index: number) => Boolean(run.cs.stories?.[index]) && run.interrogated.includes(index);

/** Can Арчи look into this person now (a second request only once he has told his story since). */
export function canArchive(run: Run, index: number): boolean {
  const asked = archiveOn(run, index);
  return !isSelf(run, index) && !isCleared(run.cs, index) && (!asked.length || (toldStory(run, index) && !asked.some((f) => f.told)));
}

const cap = (t: string) => t[0].toUpperCase() + t.slice(1);

/**
 * Арчи and the archive: papers of those years about one person — quiet, it never reaches him, but slow
 * (BALANCE.archive.perDive between dives). A record that puts him somewhere else clears him; a story
 * he told is checked against what the archive holds (an innocent's holds if there's a paper for it, and
 * often turns out a lie of his own if not; the killer's never holds); and the archive may show he lived
 * or worked by one of the victims in those years.
 */
export function askArchive(run: Run, index: number): DayResult {
  if (!canAct(run)) return { ok: false, reason: 'Поздно: он уже уехал.' };
  const cs = run.cs;
  const person = cs.suspects[index];
  const say = (t: string) => forPerson(t, person);
  if (isSelf(run, index)) return { ok: false, reason: 'Твоё дело Арчи знает наизусть.' };
  if (isCleared(cs, index)) return { ok: false, reason: say('{Его|Её} алиби уже проверено. {Он|Она} ни при чём.') };
  if (!canArchive(run, index)) return { ok: false, reason: say('Арчи уже поднял всё, что есть на {него|неё}.') };
  if (archiveLeft(run) <= 0) return { ok: false, reason: 'Арчи ещё разбирает прошлый запрос. Следующий — после погружения.' };
  const rng = new Rng(run.seed).fork(`archive-${index}`);
  const killer = index === cs.killerIndex;
  const story = cs.stories?.[index];
  const told = toldStory(run, index);
  const find: ArchiveFind = { who: index, night: cs.night, told };
  const title = `Архив: ${person.name}`;
  const alibi = cs.alibis[index];
  let note: Evidence;
  if (alibi) {
    find.alibi = true;
    clearSuspect(cs, index);
    note = addNote(run, title, { kind: 'alibi', about: index, text: `по бумагам тех лет ${alibi}` });
  } else if (told && story?.proof) {
    find.alibi = true;
    clearSuspect(cs, index);
    note = addNote(run, title, { kind: 'alibi', about: index, text: say('история сходится с бумагами тех лет до минуты. {Он|Она} ни при чём.') });
  } else {
    // Which dive's night and street: rolled per person, so asking twice can't change his past.
    const nights = Math.max(1, cs.night);
    const lieAt = rng.int(1, nights);
    const nearAt = rng.int(1, nights);
    const near = rng.chance(killer ? BALANCE.archive.nearKiller : BALANCE.archive.nearOther);
    // His story never holds; an innocent's that nothing confirms often doesn't either — for reasons of his own.
    const liar = killer || rng.chance(BALANCE.archive.innocentLie);
    const parts: string[] = [];
    if (told && story?.refute && liar) {
      find.lie = story.night ?? lieAt;
      parts.push(say(`солгал{|а} о ночи ${nthMurder(find.lie)}. ${cap(story.refute)}`));
    } else if (told) parts.push('историю проверить не по чему: бумаг той ночи не сохранилось.');
    if (near) find.near = nearAt;
    // Told once already: the second request is about the story only.
    if (near && !archiveOn(run, index).some((f) => f.near)) {
      parts.push(say(rng.pick(NEAR_LINES).replace('{n}', String(nearAt))));
    }
    if (!parts.length) parts.push(say(ARCHIVE_EMPTY));
    note = addNote(run, title, { kind: 'note', about: index, text: parts.map((p, i) => (i ? cap(p) : p)).join(' ') });
  }
  cs.archive = [...(cs.archive ?? []), find];
  return { ok: true, note, fled: false };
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
  // With the court a search needs a warrant (core/warrant.ts); without one, what it takes doesn't count.
  const lawless = courtOn(run) && !hasWarrant(run.cs, index);
  if (courtOn(run)) {
    const w = warrantsOf(run.cs);
    if (lawless) w.illegal = [...w.illegal, index];
    else {
      w.used = { ...w.used, [index]: w.signed[index] };
      const { [index]: _, ...rest } = w.signed;
      w.signed = rest;
    }
  }
  const title = lawless ? `Обыск без ордера: ${person.name}` : `Обыск у: ${person.name}`;
  const proof = run.cs.stories?.[index]?.proof;
  let note: Evidence;
  if (index === run.cs.killerIndex) {
    // With the court, an alarmed man has had time to get rid of it.
    const court = courtOn(run);
    const found = run.tutorial || rng.chance(court ? keepChance(run.alert) : BALANCE.day.weaponChance);
    note = found
      ? addNote(run, title, { kind: 'proof', about: index, text: run.cs.weapon })
      : addNote(run, title, { kind: court ? 'note' : 'hint', about: index, text: say(court ? CLEANED : rng.pick(SEARCH_HINTS)) });
    if (court) seize(run, index, note, rng);
  } else if (proof) {
    clearSuspect(run.cs, index);
    note = addNote(run, title, { kind: 'alibi', about: index, text: say(proof) });
  } else if (!run.tutorial && !run.cs.stories?.[index] && rng.chance(BALANCE.day.searchAlibiChance)) {
    clearSuspect(run.cs, index);
    note = addNote(run, title, { kind: 'alibi', about: index, text: say(rng.pick(HOUSE_ALIBIS).text) });
  } else note = addNote(run, title, { kind: 'note', about: index, text: say(SEARCH_EMPTY) });
  if (lawless && index === run.cs.killerIndex) note.text = `${note.text} ИЗЪЯТО БЕЗ ОРДЕРА: суд этого не примет.`;
  return { ok: true, note, fled: addNoise(run, costs.search) };
}

/**
 * A search of his home under the court (core/court.ts): his gloves, if he works in them, and whatever he
 * took from the houses so far. Added to the search's paper.
 */
function seize(run: Run, index: number, note: Evidence, rng: Rng): void {
  const cs = run.cs;
  const seized = (cs.seized ??= { gloves: [], trophies: [] });
  const extra: string[] = [];
  const say = (t: string) => forPerson(t, cs.suspects[index]);
  // The lesson's search finds all there is: what a late search loses is for real cases to teach.
  const kept = () => Boolean(cs.lesson) || rng.chance(keepChance(run.alert));
  // What was looked for and isn't there says so: the more alarmed he was, the more he got rid of.
  if (cs.mo?.gloves) {
    if (kept()) {
      seized.gloves = [...seized.gloves.filter((i) => i !== index), index];
      extra.push('В кармане куртки — шерстяные перчатки серой грубой вязки, изъяты.');
    } else if ((cs.lab?.results ?? []).some((x) => x.kind === 'fiber')) extra.push(say('Шерстяных перчаток нет — ни в карманах, ни в шкафу.'));
  }
  // How he got in is plain from the door: what he opened it with is evidence.
  if (cs.mo) {
    if (kept()) {
      seized.tools = [...(seized.tools ?? []).filter((i) => i !== index), index];
      extra.push(TOOL_FOUND[cs.mo.entry]);
    } else extra.push(say(TOOL_GONE[cs.mo.entry]));
  }
  const taken = trophiesTaken(cs);
  const things = taken.filter(kept).map((t) => t.item!);
  if (missingItems(cs).length && !things.length) extra.push(say('Вещей из домов жертв нет. На полке — пустое место без пыли: что-то стояло тут ещё недавно.'));
  if (things.length) {
    seized.trophies = [...seized.trophies.filter((i) => i !== index), index];
    seized.items = { ...(seized.items ?? {}), [index]: things };
    // Only what the families reported missing can be named as theirs.
    const known = new Set(missingItems(cs).map((x) => x.item));
    const named = things.filter((t) => known.has(t));
    const list = (xs: string[]) => xs.map(trophyName).join(', ');
    extra.push(`В ящике, завёрнуто в газету: ${list(things)}. ${named.length === things.length ? 'Родные жертв опознали.' : named.length ? `Опознаны: ${list(named)}; чьё остальное — неизвестно.` : 'Чьё — пока неизвестно: о пропаже никто не заявлял.'}`);
  }
  // The weapon goes to Emma: years later, is any victim's blood still in its seams? A pedant washed it.
  if (note.kind === 'proof') extra.push(weaponLab(cs, index, rng));
  if (extra.length) note.text = `${note.text} ${extra.join(' ')}`;
}

/** Where blood hides on each weapon, years after it was washed. */
const SEAM: Record<string, string> = {
  hammer: 'в щели между бойком и рукоятью',
  axe: 'под обухом, где лезвие входит в топорище',
  knife: 'в стыке клинка и рукояти',
};

/** The lab on the seized weapon: the murders whose victim's blood is still on it (by her group in the old file). */
function weaponLab(cs: Run['cs'], index: number, rng: Rng): string {
  const tool = cs.killer.tool;
  const seam = SEAM[tool];
  if (!seam) return 'Эмма: на таком орудии крови не остаётся — совпадает только форма ран.';
  const c = BALANCE.court.weaponBlood;
  const chance = cs.lesson ? 1 : cs.killer.pattern === 'pedant' ? c.pedant : c.chance;
  const nights = (cs.lab?.scenes ?? []).filter((t) => t.night <= cs.night && rng.chance(chance));
  const seized = (cs.seized ??= { gloves: [], trophies: [] });
  seized.blood = { ...(seized.blood ?? {}), [index]: nights.map((t) => t.night) };
  if (!nights.length) return cs.killer.pattern === 'pedant' ? 'Эмма: орудие отмыто дочиста, до каждой щели. Крови нет.' : 'Эмма: орудие мыли; следов крови не сохранилось.';
  return `Эмма: ${seam} — следы крови: ${nights.map((t) => `группа ${t.victim}, как у жертвы ${t.night}`).join('; ')}.`;
}

/**
 * A sample (quiet, but not silent: a glass from his café table, a cup at the office): his blood group and
 * prints, compared with every foreign trace the lab holds. Once per person; it is compared again
 * whenever the lab finds more (the court's file does that by itself).
 */
export function takeSample(run: Run, index: number, costs: DayCosts = BASE_COSTS): DayResult {
  if (!canAct(run)) return { ok: false, reason: 'Поздно: он уже уехал.' };
  if (isSelf(run, index)) return { ok: false, reason: 'Это ты сам.' };
  const person = run.cs.suspects[index];
  const say = (t: string) => forPerson(t, person);
  if (isCleared(run.cs, index)) return { ok: false, reason: say('{Его|Её} алиби уже проверено. {Он|Она} ни при чём.') };
  if ((run.cs.samples ?? []).includes(index)) return { ok: false, reason: say('{Его|Её} образец уже в лаборатории.') };
  run.cs.samples = [...(run.cs.samples ?? []), index];
  const note = addNote(run, `Образец: ${person.name}`, { kind: 'note', about: index, text: sampleText(run.cs, index) });
  return { ok: true, note, fled: addNoise(run, costs.sample ?? BALANCE.noise.sample) };
}

/** What a search finds that he opened the doors with. */
/** What he opened the door with, gone: he knew it would be looked for. */
const TOOL_GONE: Record<Entry, string> = {
  key: 'Связки чужих ключей нет. На гвозде у двери — пусто, гвоздь блестит: висело там долго.',
  pick: 'Отмычек нет. Ящик с инструментом разобран, будто из него что-то наспех вынимали.',
  force: 'Тяжёлых ботинок нет. У двери — светлый след на полу, где стояла обувь.',
};

const TOOL_FOUND: Record<Entry, string> = {
  key: 'На гвозде у двери — связка чужих ключей; один подошёл к замку жертвы.',
  pick: 'В ящике с инструментом — набор отмычек. Царапины на замке жертвы — от такой же.',
  force: 'В прихожей — тяжёлые ботинки. Рисунок подошвы совпал со следом на выбитой двери жертвы.',
};

/** A search of his place under the court when the weapon is gone: he was warned, and he cleaned up. */
const CLEANED = 'орудия нет. В печи — свежая зола, в мусоре — обрывки обгоревшей ткани. Похоже, {он|она} успел{|а} избавиться от лишнего.';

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

/**
 * What a step costs him in this run. The lesson's day shows every step once — watching three, two samples,
 * two interrogations, the table, a photo, a search — so there each reaches him at half the noise, and the
 * meter still means what it says.
 */
export const noiseFor = (run: Pick<Run, 'tutorial'> | null | undefined, amount: number): number =>
  run?.tutorial ? Math.ceil(amount * BALANCE.lessonNoise) : amount;

/** The day's prices as the screens show them (the lesson's are halved, see noiseFor). */
export const costsFor = (run: Pick<Run, 'tutorial'> | null | undefined, c: DayCosts): DayCosts => ({
  watch: noiseFor(run, c.watch),
  ask: noiseFor(run, c.ask),
  search: noiseFor(run, c.search),
  sample: noiseFor(run, c.sample ?? BALANCE.noise.sample),
});

/** Raise his alertness. Returns true when that was too much: he's gone (the lesson never lets him). */
export function addNoise(run: Run, amount: number): boolean {
  const a = noiseFor(run, amount);
  run.alert = run.tutorial ? Math.min(BALANCE.alert.flee, run.alert + a) : run.alert + a;
  return fled(run);
}

/** How many more of each action he'll stand before he runs. */
export function actionsLeft(run: Run, costs: DayCosts = BASE_COSTS): { watch: number; ask: number; search: number; sample: number } {
  const room = Math.max(0, BALANCE.alert.flee - run.alert);
  return { watch: Math.floor(room / costs.watch), ask: Math.floor(room / costs.ask), search: Math.floor(room / costs.search), sample: Math.floor(room / (costs.sample ?? BALANCE.noise.sample)) };
}
