/**
 * The accused's side of the hearing (data/defence.ts): his motive, hidden in the case, and the line he and
 * his lawyer chose behind closed doors. Nothing here changes the ruling — the evidence does (core/court.ts).
 * The evidence only narrows what he can do (no one denies a crushing case with a straight face, no one owns a
 * thin one); his habit picks among it. Everything is drawn from the case itself, so the court and the
 * evening paper always tell the same story.
 */
import { forPerson, type CaseState } from './caseGen';
import type { CourtOutcome } from './court';
import { Rng } from './rng';
import {
  HALL, LAST, MOTIVE_ODDS, MOTIVES, OUTBURST, PLEA, REACTION, REMORSE, REMORSE_ODDS, TACTIC_ODDS, TACTICS_BY_OUTCOME,
  type HallLine, type MotiveId, type MotiveText, type Tactic,
} from '../data/defence';

const MOTIVE_IDS = Object.keys(MOTIVES) as MotiveId[];

/** A weighted draw. */
function weighted<T extends string>(rng: Rng, odds: [T, number][]): T {
  const live = odds.filter(([, w]) => w > 0);
  const total = live.reduce((s, [, w]) => s + w, 0);
  let x = rng.next() * total;
  for (const [id, w] of live) if ((x -= w) < 0) return id;
  return live.at(-1)![0];
}

/** One stable seed per killer: replaying the court or reopening the paper tells the same story. */
const seedOf = (cs: CaseState, index: number) => `defence:${cs.suspects[index]?.name}:${cs.weapon}:${cs.killer.pattern}:${cs.killer.tool}`;

export interface Motive {
  id: MotiveId;
  text: MotiveText;
}

/** Why the real killer did it. Hidden: only he can say it. */
export function motiveOf(cs: CaseState): Motive {
  const rng = new Rng(`${seedOf(cs, cs.killerIndex)}:motive`);
  const odds = MOTIVE_ODDS[cs.killer.pattern] ?? {};
  const id = weighted(rng, MOTIVE_IDS.map((m) => [m, odds[m] ?? (Object.keys(odds).length ? 0 : 1)]));
  return { id, text: rng.pick(MOTIVES[id]) };
}

/** What the accused does in the room, start to finish. Texts are already in his grammar. */
export interface Defence {
  /** His habit (data/traits.ts pattern): how he carries himself. */
  habit: string;
  tactic: Tactic;
  motive: Motive;
  /** He owned it and said why: the paper may print the motive. */
  owned: boolean;
  remorse: boolean;
  plea: string;
  /** Outbursts while the prosecutor speaks, each with the judge's answer. */
  outbursts: { say: string; judge: string }[];
  /** Taken out of the room after the second outburst: no last word, no face at the sentence. */
  removed: boolean;
  /** He threatened someone from the dock. */
  threat: boolean;
  last: string;
  reaction: string;
  /** The benches: after a confession, a threat, the sentence. */
  hall: { confess?: HallLine; threat?: HallLine; verdict: HallLine };
  /** The line the papers will quote (no stage directions), if he said anything worth it. */
  quote?: string;
}

const byHabit = (rng: Rng, pool: { any: readonly string[] } & Partial<Record<string, readonly string[]>>, habit: string) => rng.pick(pool[habit] ?? pool.any);
/** A line without its stage directions: «Нет. (улыбается)» → «Нет.». */
export const spoken = (t: string) => t.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();

/**
 * The accused's line in this case. `proven` — the murders the court holds proven, by the victims' names
 * (a partial confession owns exactly these); `claims` — how many times the prosecutor speaks to a question
 * that holds (he can only break in after one).
 */
export function defenceOf(cs: CaseState, index: number, outcome: CourtOutcome, proven: readonly string[], claims = 4): Defence {
  const s = cs.suspects[index];
  const say = (t: string) => forPerson(t, s);
  const habit = s.traits.pattern;
  const rng = new Rng(`${seedOf(cs, index)}:${outcome}`);
  const motive = motiveOf(cs);

  // The line: what the evidence leaves him, weighed by his habit and his motive.
  const odds = TACTIC_ODDS[habit] ?? {};
  const allowed = TACTICS_BY_OUTCOME[outcome].filter((t) => t !== 'partial' || proven.length > 0);
  const tactic = weighted(rng, allowed.map((t) => {
    let w = odds[t] ?? 0.3;
    if (t === 'insane' && motive.id === 'voices') w += 3;
    if (t === 'justify' && (motive.id === 'trifle' || motive.id === 'grudge' || motive.id === 'mission')) w *= 2;
    if (t === 'confess' && outcome === 'convicted') w *= 0.5;
    return [t, w] as [Tactic, number];
  }));
  const remorse = tactic === 'confess' && rng.chance(REMORSE_ODDS[habit] ?? 0.2);
  const owned = tactic === 'confess' || tactic === 'justify';

  const eps = proven.length > 1 ? `${proven.slice(0, -1).join(', ')} и ${proven.at(-1)}` : proven[0] ?? '';
  const plea = say(
    tactic === 'justify' ? motive.text.justify
      : remorse ? rng.pick(REMORSE.plea)
        : byHabit(rng, PLEA[tactic], habit).replace('{eps}', eps),
  );

  // Outbursts: the silent keep quiet, the remorseful too.
  const outbursts: Defence['outbursts'] = [];
  let removed = false;
  let threat = false;
  const burst = OUTBURST[habit];
  // One who owned the crime doesn't deny it from the dock: his outburst is impatience, or nothing.
  // Owned only some: «you'll prove nothing» no longer fits either, impatience does.
  const pool = owned ? burst?.owned ?? burst?.say ?? []
    : tactic === 'partial' && burst?.owned?.length ? burst.owned : burst?.say ?? [];
  if (burst && pool.length > 0 && claims > 0 && tactic !== 'silent' && !remorse && rng.chance(burst.odds)) {
    const line = say(rng.pick(pool));
    outbursts.push({ say: line, judge: say(burst.judge) });
    threat = habit === 'sadist';
    if (burst.then && claims > 1 && rng.chance(burst.then.odds)) {
      outbursts.push({ say: say(rng.pick(burst.then.say)), judge: 'Вывести подсудимого из зала.' });
      removed = true;
    }
  }

  const free = outcome === 'acquitted';
  const last = say(
    remorse ? rng.pick(REMORSE.last)
      : owned ? motive.text.last
        : free ? (tactic === 'silent' ? byHabit(rng, LAST.silent, habit) : byHabit(rng, LAST.free, habit))
          : byHabit(rng, LAST[tactic as 'deny' | 'silent' | 'partial' | 'insane' | 'deal'], habit),
  );
  const reaction = say(remorse ? REMORSE.reaction : byHabit(rng, REACTION[free ? 'free' : outcome === 'plea' ? 'deal' : 'guilty'], habit));

  const hallOf = (k: keyof typeof HALL): HallLine => {
    const h = rng.pick(HALL[k]);
    return { ...h, text: say(h.text) };
  };
  const hall: Defence['hall'] = {
    ...(owned && rng.chance(0.6) ? { confess: hallOf('confess') } : {}),
    ...(threat ? { threat: hallOf('threat') } : {}),
    verdict: hallOf(free ? 'free' : outcome === 'plea' ? 'deal' : outcome === 'life' ? 'life' : 'convicted'),
  };

  // The papers quote the loudest thing he said: a threat, the last word, the plea.
  const candidates = [threat ? outbursts[0]?.say : undefined, removed ? outbursts[1]?.say : undefined, removed ? undefined : last, plea]
    .map((t) => (t ? spoken(t).replace(/\.$/, '') : ''))
    .filter((t) => t.length >= 4 && t.length <= 60);
  return { habit, tactic, motive, owned, remorse, plea, outbursts, removed, threat, last, reaction, hall, ...(candidates[0] ? { quote: candidates[0] } : {}) };
}
