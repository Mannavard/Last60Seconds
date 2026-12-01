import { BALANCE } from '../data/balance';
import { LAYERS, TRAITS, type LayerId, type TraitDef } from '../data/traits';
import { clearSuspect, isCleared, type Evidence } from './caseGen';
import { NO_ALIBI, SEARCH_EMPTY } from '../data/evidence';
import { Rng } from './rng';
import type { Run } from './run';

/*
 * The day between nights (Part 31) and the killer's alertness (Part 32).
 * Everyone's file is open (Part 35): the day is about where people were that night.
 * Every function here changes the run it is given: the state layer passes a clone.
 */

export type DayAction = 'ask' | 'search';

export type DayResult =
  | { ok: true; note: Evidence | null; reactions: string[] }
  | { ok: false; reason: string };

const traitName = (layer: LayerId, id: string) => (TRAITS[layer] as Record<string, TraitDef>)[id].name;

function addNote(run: Run, title: string, note: Omit<Evidence, 'id' | 'title'>): Evidence {
  const e: Evidence = { id: 1000 + run.cs.notes.length, title, ...note };
  run.cs.notes.push(e);
  return e;
}

/** Can the player act today at all? */
export function canAct(run: Run): boolean {
  return run.dayLeft > 0;
}

/**
 * Interrogation (loud): where was he that night? An innocent often has an alibi that clears
 * him for good; the killer never does — so "no alibi" proves nothing by itself.
 */
export function interrogate(run: Run, index: number): DayResult {
  if (!canAct(run)) return { ok: false, reason: 'Сегодня больше ничего не успеть.' };
  if (run.cs.dead.includes(index)) return { ok: false, reason: 'Его уже не допросить.' };
  if (isCleared(run.cs, index)) return { ok: false, reason: 'Его алиби уже проверено. Он ни при чём.' };
  const alibi = run.cs.alibis[index];
  run.dayLeft -= 1;
  if (!run.interrogated.includes(index)) run.interrogated.push(index);
  if (alibi) clearSuspect(run.cs, index);
  const note = addNote(run, `Допрос: ${run.cs.suspects[index].name}`, alibi ? { kind: 'alibi', about: index, text: alibi } : { kind: 'note', about: index, text: NO_ALIBI });
  const reactions = addNoise(run, index === run.cs.killerIndex ? BALANCE.noise.askHim : BALANCE.noise.askOther);
  return { ok: true, note, reactions };
}

/** Search with a warrant (very loud): the weapon, if it's his place. */
export function searchHome(run: Run, index: number): DayResult {
  if (!canAct(run)) return { ok: false, reason: 'Сегодня больше ничего не успеть.' };
  if (run.warrants <= 0) return { ok: false, reason: 'Нет ордера на обыск.' };
  if (run.cs.dead.includes(index)) return { ok: false, reason: 'Квартиру уже опечатали.' };
  run.dayLeft -= 1;
  run.warrants -= 1;
  const him = index === run.cs.killerIndex;
  const note = addNote(run, `Обыск у: ${run.cs.suspects[index].name}`, him ? { kind: 'proof', about: index, text: run.cs.weapon } : { kind: 'note', about: index, text: SEARCH_EMPTY });
  const reactions = addNoise(run, him ? BALANCE.noise.searchHim : BALANCE.noise.searchOther);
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
