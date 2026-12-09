import type { CaseInfo } from '../data/cases';
import { BASE_POOL, clashes, FULL_POOL, profileOf, type Killer, type LayerId, type TraitPool } from '../data/traits';
import type { Observation } from './observe';
import { BALANCE } from '../data/balance';
import { AGENT } from '../data/memories';
import type { PactId } from '../data/meta';
import { FINAL_CASE, knownHint, TRAINING_CASE } from '../data/cases';
import { fitTexts, generateCase, type CaseState, type Suspect } from './caseGen';
import { SUSPECTS } from '../data/suspects';
import { Rng } from './rng';
import { ALIBI_LINES, FEAR_NOTES, HOUSE_ALIBI, STORIES, WEAPON_FOUND } from '../data/evidence';

/** A sign the player heard at the door, kept for the journal. */
export interface HeardRumor {
  night: number;
  layer: LayerId;
  traitId: string;
  text: string;
  /** What it means for hiding. */
  hint: string;
  sure: boolean;
}

/** Something the player saw during a purge, kept for the dossier. */
export interface NightObservation extends Observation {
  night: number;
}

/** One attempt at a case: its seed and live case state. */
export interface Run {
  caseId: number;
  seed: string;
  /** This attempt at the case (a replay of the same seed is a new attempt): the night belongs to it. */
  token?: string;
  cs: CaseState;
  rumors: HeardRumor[];
  observations: NightObservation[];
  /** Nights the player died in (a flawless case wins a star back). */
  deaths: number;
  /** Which nights those were (1-based): the case file marks each victim's dive. Old saves lack it. */
  diedNights?: number[];
  /** Suspects watched in this case (day, from a distance: only the fear shows). */
  watched: number[];
  /** Suspects interrogated in this case. */
  interrogated: number[];
  /** Homes searched in this case. */
  searched: number[];
  /** How alarmed the killer is, % (Part 39): past 100 he's gone. */
  alert: number;
  /** Extra spots he checks each night (a returning killer). */
  extraChecks: number;
  /** Stars when the case started: what the bureau lets you do. */
  stars: number;
  /** A killer who got away once and came back (Part 33). */
  revenge?: boolean;
  /** Traits this case's killer and suspects come from. */
  pool: TraitPool;
  /** Pact conditions this case is played under (copycats only). */
  pact: PactId[];
  /** The UV lamp was switched on at some point in this case. */
  usedUv?: boolean;
  /** Played as the tutorial: coach tips, double time, no star lost for a mistake. */
  tutorial?: boolean;
  /** Tutorial tips already shown. */
  coachSeen?: string[];
  /** He hides inside the victims' houses before they come home (Part 46). */
  inside?: boolean;
  /** The encyclopedia when the case began (what's new in it goes to the case report). */
  knew?: string[];
}

/** What the run starts with besides the case: trust, panic, a returning killer. */
export interface RunContext {
  stars?: number;
  panic?: number;
  /** A returning killer: his traits, and the journal from last time. */
  fugitive?: { killer: Killer; revealed: LayerId[]; marks: Record<string, 'yes' | 'no'> };
  /** He hides inside the houses (Part 46). */
  inside?: boolean;
  /** Extra people on the board (the difficulty). */
  moreSuspects?: number;
}

/** What the bureau lets you do with this many stars. */
export function authority(stars: number) {
  const a = BALANCE.authority;
  return a[Math.max(0, Math.min(a.length - 1, stars))];
}

/**
 * Start a case. The story's hinted trait is fixed and already confirmed;
 * everything else comes from the seed, so every replay is a new killer.
 */
/** The killer of the training case: a lame axe-man who listens and starts at the door. */
export const TRAINING_KILLER = { sense: 'ear', phobia: 'lame', pattern: 'brawler', tool: 'axe' } as const;

/**
 * How the training killer works: bare hands (his print is what the lab finds), the door broken in (the
 * briefing's splinters), and two habits the lesson shows one a dive — he puts out the light before he
 * leaves (the lab can tell it was done after the murder), and he takes a thing on the way out.
 */
export const LESSON_MO = { gloves: false, entry: 'force', habits: ['switch', 'trophy'] } as const;
/** Which habit the lesson's dive shows (later dives: either). */
export const LESSON_SCENE: Readonly<Record<number, 'switch' | 'trophy'>> = { 1: 'switch', 2: 'trophy' };

/**
 * The case's own traits always join the pool: a hinted arsonist among suspects who could never be
 * arsonists would give the case away in the briefing.
 */
function withCaseTraits(pool: TraitPool, info: CaseInfo): TraitPool {
  const add: [LayerId, string][] = [];
  if (info.hint) add.push([info.hint.layer, info.hint.trait]);
  for (const [l, id] of Object.entries(info.fixed ?? {})) add.push([l as LayerId, id as string]);
  const out = { ...pool } as Record<LayerId, readonly string[]>;
  for (const [l, id] of add) if (!out[l].includes(id)) out[l] = [...out[l], id];
  return out as TraitPool;
}

/** People on a case's board: what the case calls for, plus what the difficulty adds (never more than there are names). */
export function suspectsFor(info: CaseInfo, more = 0): number {
  return Math.min(16, (info.suspects ?? BALANCE.suspectCount) + more);
}

export function createRun(info: CaseInfo, seed: string, basePool: TraitPool = BASE_POOL, pact: PactId[] = [], ctx: RunContext = {}): Run {
  const pool = withCaseTraits(basePool, info);
  const stars = ctx.stars ?? 3;
  const auth = authority(stars);
  const panic = ctx.panic ?? 0;
  const base = (cs: CaseState): Run => (fitTexts(cs), {
    caseId: info.id, seed, cs, rumors: [], observations: [], deaths: 0, pool, pact,
    watched: [], interrogated: [], searched: [], alert: Math.min(BALANCE.alert.flee - 1, panic * BALANCE.alert.perPanic),
    extraChecks: info.extraChecks ?? 0, stars, ...(ctx.inside ? { inside: true } : {}),
  });
  if (info.id === FINAL_CASE.id) {
    // The final case: his traits are the agent's own, and the agent is on the board.
    const cs2 = generateCase(new Rng(seed).fork('case'), { fixed: AGENT, pool });
    const me = cs2.suspects[cs2.killerIndex];
    me.name = 'Ты';
    me.job = 'агент Отдела 60';
    me.she = false;
    // You're the one in the robe: nothing of you shows but your height.
    cs2.plain = false;
    cs2.night = 1;
    cs2.maxNights = auth.nights;
    return base(cs2);
  }
  if (ctx.fugitive) {
    // He's back: same man, the old journal, and he's warier now.
    const f = ctx.fugitive;
    const cs3 = generateCase(new Rng(seed).fork('case'), { fixed: f.killer, revealed: f.revealed, pool: FULL_POOL });
    cs3.marks = { ...f.marks };
    cs3.night = 1;
    cs3.maxNights = auth.nights;
    const r = base(cs3);
    r.pool = FULL_POOL;
    r.revenge = true;
    r.alert = Math.min(BALANCE.alert.flee - 1, r.alert + BALANCE.alert.revenge);
    r.extraChecks = BALANCE.revenge.extraChecks;
    return r;
  }
  // The training killer is fixed whole, so every run of the lesson is the same story.
  const fixed = info.id === TRAINING_CASE.id
    ? TRAINING_KILLER
    : { ...(info.fixed ?? {}), ...(info.hint ? { [info.hint.layer]: info.hint.trait } : {}) };
  const cs = generateCase(new Rng(seed).fork('case'), {
    fixed,
    revealed: knownHint(info) ? [knownHint(info)!.layer] : [],
    pool,
    suspectCount: suspectsFor(info, ctx.moreSuspects),
  });
  cs.night = 1;
  if (info.id !== TRAINING_CASE.id) cs.maxNights = auth.nights;
  else setUpLesson(cs, new Rng(seed).fork('lesson'), pool);
  return base(cs);
}

/**
 * The lesson's board (Part 41): it teaches the funnel — the dives, the town, the proof.
 *  - dive 1: at the door you hear him listen and limp, and in light you see his height. The height puts out
 *    one card, the ear one more: six left;
 *  - dive 2: at the door he can't wait — a habit (impatient), and of the six one has another: five. The
 *    paper in the house is the alibi of one more: four. Beside it a note: one of the four limps. After the
 *    second dive every sign is marked but the sex, and the file can't tell the four apart;
 *  - the day, watching: two of them walk straight — not him (he limps). Two are left, both limping;
 *  - the proof: his print on the lamp he put out (dive 1) — a sample tells whose; in the interrogation room
 *    his sample on the table makes him let slip the thing he took from a drawer (dive 2); the one without an
 *    alibi has nothing to say, he tells a smooth story the archive refutes; a warrant, a search — the axe.
 *  - the eye: he comes robed, so the hunt shows only his height (in light). All who share his file are his
 *    height too; of the rest exactly one isn't, and goes out once the player marks the height he saw.
 */
function setUpLesson(cs: CaseState, rng: Rng, pool: TraitPool): void {
  const innocents = rng.shuffle(cs.suspects.filter((s) => s.index !== cs.killerIndex));
  const [paper, silent, walkerA, walkerB, habit, ...rest] = innocents;
  const own = profileOf(cs.killer);
  for (const s of [paper, silent]) s.traits = { ...own };
  // Two who walk straight: each with a fear of his own (watching shows it; it isn't his).
  const fears = rng.shuffle(pool.phobia.filter((p) => p !== cs.killer.phobia && !clashes({ sense: own.sense, phobia: p })));
  walkerA.traits = { ...own, phobia: fears[0] };
  walkerB.traits = { ...own, phobia: fears[1 % fears.length] };
  // One like him in all but the habit: the second dive's sound at the door puts him out.
  habit.traits = { ...own, pattern: rng.pick(pool.pattern.filter((p) => p !== cs.killer.pattern)) };
  const otherSense = pool.sense.filter((t) => t !== cs.killer.sense);
  for (const s of rest) if (s.traits.sense === cs.killer.sense) s.traits = { ...s.traits, sense: rng.pick(otherSense) };
  cs.deck = [{ id: 0, ...HOUSE_ALIBI, kind: 'alibi', about: paper.index }];
  // Beside the paper, a note: the silent one limps — it shows a fear the file lacks and clears no one.
  cs.fearNotes = [{ id: 500, ...FEAR_NOTES[silent.traits.phobia][0], kind: 'fact', about: silent.index }];
  const lines = rng.shuffle(ALIBI_LINES);
  // Those the dives put out have a record if anyone asks; the four left have nothing to show.
  cs.alibis = Object.fromEntries([habit, ...rest].map((s, i) => [s.index, lines[i % lines.length]]));
  // His story is one the archive can refute (the last train that night was cancelled).
  cs.stories = { [cs.killerIndex]: { claim: STORIES[0].claim, refute: STORIES[0].refute } };
  cs.weapon = WEAPON_FOUND[cs.killer.tool];
  cs.mo = { ...LESSON_MO, habits: [...LESSON_MO.habits] };
  cs.kit = [];
  cs.lesson = true;
  castLesson(cs, rng.fork('looks'), [paper, silent, walkerA, walkerB, habit], rest);
}

/** Who plays whom in the lesson, by height (see setUpLesson): people off the board stand in where needed. */
function castLesson(cs: CaseState, rng: Rng, alike: Suspect[], rest: Suspect[]): void {
  cs.plain = false;
  const him = cs.suspects[cs.killerIndex];
  const spare = rng.shuffle(SUSPECTS.filter((p) => !cs.suspects.some((s) => s.name === p.name)));
  const recast = (s: Suspect, same: boolean) => {
    const i = spare.findIndex((p) => (p.height === him.height) === same);
    if (i < 0) return;
    const [p] = spare.splice(i, 1);
    Object.assign(s, { name: p.name, job: p.job, she: p.she, height: p.height });
  };
  const [odd, ...others] = rest;
  for (const s of [...alike, ...others]) if (s.height !== him.height) recast(s, true);
  if (odd && odd.height === him.height) recast(odd, false);
}

/**
 * Which night of which attempt: a new case starts at night 1 too, so the night number
 * alone would let last case's house carry over.
 */
export function nightKey(run: Run): string {
  return `${run.token ?? run.seed}#${run.caseId}#${run.cs.night}`;
}

/** Deterministic per-night generator for this run. */
export function nightRng(run: Run): Rng {
  return new Rng(run.seed).fork(`night-${run.cs.night}`);
}

export function isLastNight(run: Run): boolean {
  return run.cs.night >= run.cs.maxNights;
}

/** Advance to the next night (returns a new object so signals update). */
export function advanceNight(run: Run): Run {
  return { ...run, cs: { ...run.cs, night: Math.min(run.cs.maxNights, run.cs.night + 1) } };
}
