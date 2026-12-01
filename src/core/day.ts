import { BALANCE } from '../data/balance';
import { LAYERS, TRAITS, type LayerId, type TraitDef } from '../data/traits';
import { clearSuspect, isCleared, knownAbout, type Evidence, type PersonFact } from './caseGen';
import { NO_ALIBI, SEARCH_EMPTY } from '../data/evidence';
import { Rng } from './rng';
import type { Run } from './run';

/*
 * The day between nights (Part 31) and the killer's alertness (Part 32).
 * Every function here changes the run it is given: the state layer passes a clone.
 */

export type DayAction = 'ask' | 'archive' | 'search';

export type DayResult =
  | { ok: true; note: Evidence | null; reactions: string[] }
  | { ok: false; reason: string };

const traitName = (layer: LayerId, id: string) => (TRAITS[layer] as Record<string, TraitDef>)[id].name;

/** Layers of a person the player doesn't know yet. */
function unknownLayers(run: Run, index: number): LayerId[] {
  const s = run.cs.suspects[index];
  return LAYERS.filter((l) => knownAbout(run.cs, s, l).trait === null);
}

const isFact = (run: Run, suspect: number, layer: LayerId): PersonFact => ({ suspect, layer, trait: run.cs.suspects[suspect].traits[layer], is: true });

function addNote(run: Run, title: string, facts: PersonFact[], extra: Partial<Evidence> = {}): Evidence | null {
  if (!facts.length && !extra.text) return null;
  const note: Evidence = { id: 1000 + run.cs.notes.length, title, facts, ...extra };
  run.cs.notes.push(note);
  return note;
}

/** Can the player act today at all? (The tutorial teaches the day too.) */
export function canAct(run: Run): boolean {
  return run.dayLeft > 0 && (!run.cs.open || Boolean(run.tutorial));
}

export function archivePrice(panic: number): number {
  return BALANCE.day.archivePrice + BALANCE.day.archivePerPanic * panic;
}

/**
 * Interrogation (loud): one thing about the person, and often gossip about someone else.
 * Nobody lies yet — the price is the noise.
 */
export function interrogate(run: Run, index: number): DayResult {
  if (!canAct(run)) return { ok: false, reason: 'Сегодня больше ничего не успеть.' };
  if (run.cs.dead.includes(index)) return { ok: false, reason: 'Его уже не допросить.' };
  if (isCleared(run.cs, index)) return { ok: false, reason: 'Его алиби уже проверено. Он ни при чём.' };
  const title = `Допрос: ${run.cs.suspects[index].name}`;
  // Where people can say where they were that night, the talk is about that (so far: the tutorial).
  if (run.cs.alibis) {
    const alibi = run.cs.alibis[index];
    run.dayLeft -= 1;
    if (!run.interrogated.includes(index)) run.interrogated.push(index);
    if (alibi) clearSuspect(run.cs, index);
    const note = addNote(run, title, [], alibi ? { text: alibi, clears: index } : { text: NO_ALIBI, about: index });
    const reactions = addNoise(run, index === run.cs.killerIndex ? BALANCE.noise.askHim : BALANCE.noise.askOther);
    return { ok: true, note, reactions };
  }
  const rng = new Rng(run.seed).fork(`ask-${run.cs.night}-${index}-${run.cs.notes.length}`);
  const facts: PersonFact[] = [];
  const own = unknownLayers(run, index);
  if (own.length) facts.push(isFact(run, index, rng.pick(own)));
  const others = run.cs.suspects.filter((s) => s.index !== index && !run.cs.dead.includes(s.index) && unknownLayers(run, s.index).length);
  if (others.length && rng.chance(BALANCE.day.gossipChance)) {
    const o = rng.pick(others);
    const layer = rng.pick(unknownLayers(run, o.index));
    const pool = (run.pool[layer] as readonly string[]).filter((t) => t !== o.traits[layer]);
    facts.push(rng.chance(0.5) || !pool.length ? isFact(run, o.index, layer) : { suspect: o.index, layer, trait: rng.pick(pool), is: false });
  }
  run.dayLeft -= 1;
  if (!run.interrogated.includes(index)) run.interrogated.push(index);
  const note = addNote(run, title, facts);
  const reactions = addNoise(run, index === run.cs.killerIndex ? BALANCE.noise.askHim : BALANCE.noise.askOther);
  return { ok: true, note, reactions };
}

/** Archive or the expert (quiet): the exact thing you ask about, for money. Money is paid by the caller. */
export function archive(run: Run, index: number, layer: LayerId): DayResult {
  if (!canAct(run)) return { ok: false, reason: 'Сегодня больше ничего не успеть.' };
  if (knownAbout(run.cs, run.cs.suspects[index], layer).trait !== null) return { ok: false, reason: 'Это уже известно.' };
  run.dayLeft -= 1;
  const note = addNote(run, `Архив: справка на ${run.cs.suspects[index].name}`, [isFact(run, index, layer)]);
  return { ok: true, note, reactions: [] };
}

/** Search with a warrant (very loud): the whole card of one person. */
export function searchHome(run: Run, index: number): DayResult {
  if (!canAct(run)) return { ok: false, reason: 'Сегодня больше ничего не успеть.' };
  if (run.warrants <= 0) return { ok: false, reason: 'Нет ордера на обыск.' };
  if (run.cs.dead.includes(index)) return { ok: false, reason: 'Квартиру уже опечатали.' };
  run.dayLeft -= 1;
  run.warrants -= 1;
  const him = index === run.cs.killerIndex;
  const found = him && run.cs.weapon ? { text: run.cs.weapon, proves: index } : run.cs.weapon ? { text: SEARCH_EMPTY, about: index } : {};
  const note = addNote(run, `Обыск у: ${run.cs.suspects[index].name}`, unknownLayers(run, index).map((l) => isFact(run, index, l)), found);
  const reactions = addNoise(run, index === run.cs.killerIndex ? BALANCE.noise.searchHim : BALANCE.noise.searchOther);
  return { ok: true, note, reactions };
}

/* ---------- Alertness ---------- */

export function alertWord(alert: number): string {
  if (alert >= BALANCE.alert.flee) return 'готов бежать';
  if (alert >= BALANCE.alert.thresholds[1]) return 'нервничает';
  if (alert >= BALANCE.alert.thresholds[0]) return 'насторожен';
  return 'спокоен';
}

/** Raise his alertness; every threshold crossed makes him react the way his habit says. */
export function addNoise(run: Run, amount: number): string[] {
  const before = run.alert;
  run.alert = Math.min(BALANCE.alert.flee, run.alert + amount);
  const out: string[] = [];
  // The tutorial shows the scale rising but keeps him from acting on it.
  if (!run.tutorial) for (const t of BALANCE.alert.thresholds) if (before < t && run.alert >= t) out.push(react(run));
  if (before < BALANCE.alert.flee && run.alert >= BALANCE.alert.flee) {
    run.cs.maxNights = run.cs.night;
    out.push('Он собирает вещи. Утром его в городе уже не будет — решай сейчас.');
  }
  for (const text of out) run.alertLog.push({ night: run.cs.night, text });
  return out;
}

/** What a frightened killer does depends on who he is (and tells you something about him). */
export function react(run: Run): string {
  const { cs } = run;
  const rng = new Rng(run.seed).fork(`react-${cs.night}-${run.alertLog.length}`);
  switch (cs.killer.pattern) {
    case 'pedant':
      run.extraChecks += 1;
      return 'Он готовится: следующей ночью обыщет дом тщательнее.';
    case 'brawler': {
      const before = cs.maxNights;
      cs.maxNights = Math.max(cs.night, cs.maxNights - 1);
      return before === cs.maxNights ? 'Он торопится — но дальше спешить некуда.' : `Он торопится: уедет раньше. Ночей до отъезда: ${cs.maxNights}.`;
    }
    case 'sadist': {
      const alive = cs.suspects.filter((s) => s.index !== cs.killerIndex && !cs.dead.includes(s.index));
      if (!alive.length) return 'Он ищет, кого бы заставить замолчать, — но больше некого.';
      const victim = rng.pick(alive);
      cs.dead.push(victim.index);
      return `Некролог в газете: ${victim.name}, ${victim.job}. Свидетель замолчал навсегда.`;
    }
    case 'returner': {
      const facts = LAYERS.filter((l) => cs.revealed[l]);
      const marks = Object.entries(cs.marks).filter(([, m]) => m === 'yes').map(([k]) => k);
      if (facts.length) {
        const l = rng.pick(facts);
        delete cs.revealed[l];
        return `Он заметает следы: примета «${traitName(l, cs.killer[l])}» теперь под вопросом.`;
      }
      if (marks.length) {
        const k = rng.pick(marks);
        delete cs.marks[k];
        const [l, id] = k.split(':') as [LayerId, string];
        return `Он заметает следы: твоя отметка «${traitName(l, id)}» стёрта из журнала.`;
      }
      return 'Он заметает следы — но заметать пока нечего.';
    }
    default:
      run.extraChecks += 1;
      return 'Он готовится к следующей ночи.';
  }
}
