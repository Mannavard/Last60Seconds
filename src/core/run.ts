import type { CaseInfo } from '../data/cases';
import { BASE_POOL, FULL_POOL, type Killer, type LayerId, type TraitPool } from '../data/traits';
import type { Observation } from './observe';
import { BALANCE } from '../data/balance';
import { AGENT } from '../data/memories';
import type { PactId } from '../data/meta';
import { FINAL_CASE, TRAINING_CASE } from '../data/cases';
import { generateCase, type CaseState } from './caseGen';
import { Rng } from './rng';
import { ALIBI_LINES, HOUSE_ALIBI, WEAPON_FOUND } from '../data/evidence';

/** A rumour the player has heard, kept for the dossier. */
export interface HeardRumor {
  night: number;
  layer: LayerId;
  traitId: string;
  text: string;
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
  cs: CaseState;
  rumors: HeardRumor[];
  observations: NightObservation[];
  /** Nights the player died in (a flawless case wins a star back). */
  deaths: number;
  /** Suspects interrogated in this case. */
  interrogated: number[];
  /** Day actions left today (refilled every night from the authority the stars give). */
  dayLeft: number;
  /** Search warrants left for this case. */
  warrants: number;
  /** How alarmed the killer is, 0..100 (Part 32). */
  alert: number;
  /** What he did when frightened, for the journal. */
  alertLog: { night: number; text: string }[];
  /** Extra spots he checks each night (frightened pedant, a returning killer). */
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
}

/** What the run starts with besides the case: trust, panic, a returning killer. */
export interface RunContext {
  stars?: number;
  panic?: number;
  /** A returning killer: his traits, and the journal from last time. */
  fugitive?: { killer: Killer; revealed: LayerId[]; marks: Record<string, 'yes' | 'no'> };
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

export function createRun(info: CaseInfo, seed: string, pool: TraitPool = BASE_POOL, pact: PactId[] = [], ctx: RunContext = {}): Run {
  const stars = ctx.stars ?? 3;
  const auth = authority(stars);
  const panic = ctx.panic ?? 0;
  const base = (cs: CaseState): Run => ({
    caseId: info.id, seed, cs, rumors: [], observations: [], deaths: 0, pool, pact,
    interrogated: [], dayLeft: auth.actions, warrants: auth.warrants, alert: Math.min(BALANCE.alert.flee - 1, panic * BALANCE.alert.perPanic),
    alertLog: [], extraChecks: 0, stars,
  });
  if (info.id === FINAL_CASE.id) {
    // The final case: his traits are the agent's own, and the agent is on the board.
    const cs2 = generateCase(new Rng(seed).fork('case'), { fixed: AGENT, pool });
    const me = cs2.suspects[cs2.killerIndex];
    me.name = 'Ты';
    me.job = 'агент Отдела 60';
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
  const fixed = info.id === TRAINING_CASE.id ? TRAINING_KILLER : info.hint ? { [info.hint.layer]: info.hint.trait } : {};
  const cs = generateCase(new Rng(seed).fork('case'), {
    fixed,
    revealed: info.hint ? [info.hint.layer] : [],
    pool,
    // The lesson keeps everyone's traits on the cards: it teaches the night, not the papers.
    open: info.id === TRAINING_CASE.id,
  });
  cs.night = 1;
  if (info.id !== TRAINING_CASE.id) cs.maxNights = auth.nights;
  else setUpLesson(cs, new Rng(seed).fork('lesson'), pool);
  return base(cs);
}

/**
 * The lesson's board: two innocents look exactly like him, so the profile alone can't tell
 * the three apart — a paper from the house clears one, an interrogation the other, and a search
 * of the last one finds the axe. Nobody else on the board has his weapon.
 */
function setUpLesson(cs: CaseState, rng: Rng, pool: TraitPool): void {
  const innocents = rng.shuffle(cs.suspects.filter((s) => s.index !== cs.killerIndex));
  const [paper, talk] = innocents;
  for (const s of [paper, talk]) s.traits = { ...cs.killer };
  const otherTools = pool.tool.filter((t) => t !== cs.killer.tool);
  for (const s of innocents.slice(2)) if (s.traits.tool === cs.killer.tool) s.traits = { ...s.traits, tool: rng.pick(otherTools) };
  cs.deck = [{ id: 0, title: HOUSE_ALIBI.title, facts: [], text: HOUSE_ALIBI.text, clears: paper.index }];
  const lines = rng.shuffle(ALIBI_LINES);
  cs.alibis = Object.fromEntries(innocents.map((s, i) => [s.index, lines[i % lines.length]]));
  cs.weapon = WEAPON_FOUND[cs.killer.tool];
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
  return { ...run, dayLeft: authority(run.stars).actions, cs: { ...run.cs, night: Math.min(run.cs.maxNights, run.cs.night + 1) } };
}
