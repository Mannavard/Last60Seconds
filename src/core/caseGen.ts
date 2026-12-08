import { BALANCE } from '../data/balance';
import type { Room } from './interrogation';
import type { LabId } from '../data/lab';
import type { Warrants } from './warrant';
import { LOOK_HEADS, LOOK_NAMES, SUSPECTS, SUSPECT_TINTS, type Height, type PersonDef } from '../data/suspects';
import { ALIBI_LINES, FEAR_NOTES, HOUSE_ALIBIS, HOUSE_HINTS, NO_ALIBI_LINES, SEARCH_EMPTY, STORIES, WEAPON_FOUND, type StoryDef } from '../data/evidence';
import { BASE_POOL, clashes, isSuspectLayer, LAYER_NAMES, LAYERS, OPEN_LAYERS, profileOf, SUSPECT_LAYERS, TRAITS, traitIds, type Killer, type LayerId, type Profile, type TraitDef, type TraitPool } from '../data/traits';
import { randomKiller } from './killer';
import type { KillerLooks } from './observe';
import type { Rng } from './rng';
import type { Blood, Rh } from '../data/court';
import { randomBlood, randomModus, type LabResult, type Modus, type Taken } from './court';
import type { Lineup } from './witness';

export interface Suspect {
  index: number;
  name: string;
  job: string;
  tint: string;
  /** His senses, habits and fear (the fear isn't on file: see CaseState.phobiaKnown). No weapon: that's a thing, not a person. */
  traits: Profile;
  /** Grammar of lines about this person. Old saves lack it. */
  she?: boolean;
  /** How tall: what a silhouette gives away. Old saves lack it. */
  height?: Height;
}

/**
 * A paper about one person (Part 35): found in the victim's house or brought by the day.
 *  - alibi: the person couldn't have done it — out of the case for good;
 *  - hint: points at the person, proves nothing (sometimes a false lead);
 *  - proof: the weapon found at his place;
 *  - fact: the second find in a house (Part 47) — gives away the person's fear (a prescription, a note);
 *  - note: nothing either way ("no alibi", "the search found nothing").
 */
/** `night` — the murder the story is about, set when it is told (the n-th dive). */
export type Story = { claim: string; proof?: string; refute?: string; night?: number };

/**
 * What Арчи dug out of the archive about a person (core/day.ts askArchive): an alibi record, a lie
 * (the archive refutes his story), the years he lived by a victim's house, or nothing. `night` — the
 * dive the request was made after; `told` — he had told his story by then (before that there's
 * nothing to check it against).
 */
export interface ArchiveFind {
  who: number;
  night: number;
  told: boolean;
  /** A record of the time put him somewhere else: out of the case. */
  alibi?: boolean;
  /** The dive whose night his story is about, and the archive says it couldn't have been. */
  lie?: number;
  /** The dive whose victim he lived or worked next to in those years. */
  near?: number;
}

export type EvidenceKind = 'alibi' | 'hint' | 'proof' | 'fact' | 'note';

export interface Evidence {
  id: number;
  title: string;
  kind: EvidenceKind;
  /** The person it is about. */
  about: number;
  /** What it says, read after the person's name. */
  text: string;
}

export interface CaseState {
  killer: Killer;
  killerIndex: number;
  /** The bureau's file on each of them: senses and habits open from the start, fears not. */
  suspects: Suspect[];
  /**
   * Whose fear the player has seen (an interrogation, a paper). Old saves lack it: everyone's then,
   * as it used to be.
   */
  phobiaKnown?: number[];
  /** Layers the player has confirmed (the briefing, the lesson's papers). */
  revealed: Partial<Record<LayerId, true>>;
  /** Suspects the player crossed out — player opinion, not truth. */
  struck: number[];
  /** The player's journal marks, "layer:traitId" → seen / ruled out. Opinion, not truth. */
  marks: Record<string, Mark>;
  night: number;
  maxNights: number;
  /** Papers hidden in the houses, in the order they turn up (one per found ✉). */
  deck: Evidence[];
  /** Ids of the papers found so far. */
  found: number[];
  /** The second find in each house: notes that give away someone's fear, in the order they turn up. Old saves lack it. */
  fearNotes?: Evidence[];
  /** How many of them were found. */
  notesFound?: number;
  /** What the days brought: interrogations and searches. */
  notes: Evidence[];
  /** Suspects with a proven alibi: out of the case, whatever the journal says. */
  cleared: number[];
  /** What an interrogation proves, by suspect: an alibi line (innocents only; not everyone has one). */
  alibis: Record<number, string>;
  /**
   * Stories nobody can check at once, by suspect (the killer's is a lie; an innocent's may have a
   * `proof` at home). Whoever has neither an alibi nor a story has no alibi at all. Old saves lack it.
   */
  stories?: Record<number, Story>;
  /** What a search of the killer's home finds. */
  weapon: string;
  /** He comes without a cloak: anyone who sees him can tell a man from a woman. */
  plain?: boolean;
  /** «Знать ≠ доказать» (core/court.ts): how he works. Old saves lack it, and know no court. */
  mo?: Modus;
  /** Everyone's blood group, by suspect: what a sample says. */
  bloods?: Blood[];
  /**
   * What happened in the houses (`scenes`) and what the lab said about the envelopes (`results`). The
   * paper reaches the board (notes, the court file), not the house.
   */
  lab?: { scenes: Taken[]; results: LabResult[] };
  /** Whose sample was taken. */
  samples?: number[];
  /** What searches took from homes besides papers: his gloves, the victims' things. */
  /** `items`: the victims' things found at a person's home, by person. */
  seized?: {
    gloves: number[];
    trophies: number[];
    tools?: number[];
    items?: Record<number, string[]>;
    /** The lab on the weapon seized at a person's home: the murders whose victim's blood is still on it. */
    blood?: Record<number, number[]>;
  };
  /** Warrants: signed, used, and searches made without one (core/warrant.ts). */
  warrant?: Warrants;
  /** The lab's upgrades this case started with (data/lab.ts): bought later, they wait for the next case. */
  kit?: LabId[];
  /** Everyone's rhesus factor (the lab tells it only with the upgrade). */
  rh?: Rh[];
  /** The interrogation room (core/interrogation.ts), by person: asked for consent, papers shown, what slipped out. */
  room?: Record<number, Room>;
  /** Requests to the archive (Арчи), in order. Old saves lack it. */
  archive?: ArchiveFind[];
  /**
   * The training case (core/run.ts setUpLesson): a scripted lesson, the same for everyone — what the lab,
   * a search, the interrogation room and a witness give is certain here, not a roll.
   */
  lesson?: true;
  /** Photo line-ups shown to the old files' witnesses (core/witness.ts). */
  lineups?: Lineup[];
}

/**
 * Killer + a board of suspects, built as a funnel:
 *  - the file (senses, habits) leaves him and a few people who share both — "the close ones";
 *  - their fears, seen at interrogations or on papers, set all but at most one of them apart;
 *  - that one ("the double", same profile) has an alibi in the houses, and the search ends it.
 * Everyone else shares at most one of his senses and habits, so the nights rule them out.
 */
export interface CaseOptions {
  suspectCount?: number;
  /** Traits the case story fixes (e.g. "Плотник" always has an axe). */
  fixed?: Partial<Killer>;
  /** Layers known from the start (the briefing clue). */
  revealed?: readonly LayerId[];
  /** Traits killers and suspects are built from (more unlock as cases get solved). */
  pool?: TraitPool;
  /** He comes without a robe (the case story may fix it); by default a roll of `plainChance`. */
  plain?: boolean;
}

/** Shares both his open traits: the file alone can't set this person apart. */
export const isClose = (s: Profile, killer: Profile) => OPEN_LAYERS.every((l) => s[l] === killer[l]);

/** How many innocents share his file on a board of `n` (2–3 of 8, 3–4 of 12, 4–5 of 16). */
export const closeCount = (n: number, rng: Rng) => Math.max(1, Math.min(n - 2, Math.round((n - 2) / 4) + rng.int(0, 1)));

export function generateCase(rng: Rng, opts: CaseOptions = {}): CaseState {
  const suspectCount = opts.suspectCount ?? BALANCE.suspectCount;
  const pool = opts.pool ?? BASE_POOL;
  const killer: Killer = randomKiller(rng, pool, opts.fixed);
  const other = <L extends keyof Profile>(l: L): Profile[L] => rng.pick((pool[l] as readonly Profile[L][]).filter((t) => t !== killer[l]));
  // Nobody on the board is a contradiction either: no one sees in the dark and fears it.
  const fearFor = (sense: Profile['sense'], not?: Profile['phobia']): Profile['phobia'] => {
    const ids = pool.phobia.filter((p) => p !== not);
    const fine = ids.filter((p) => !clashes({ sense, phobia: p }));
    return rng.pick(fine.length ? fine : ids);
  };
  const own = profileOf(killer);
  const profiles: Profile[] = [own];
  const close = closeCount(suspectCount, rng);
  const double = rng.chance(BALANCE.evidence.doubleChance);
  for (let i = 0; i < close; i++) {
    profiles.push({ sense: killer.sense, pattern: killer.pattern, phobia: double && i === 0 ? killer.phobia : fearFor(killer.sense, killer.phobia) });
  }
  while (profiles.length < suspectCount) {
    // One of his open traits at most: the nights set these people apart.
    const roll = rng.next();
    const sense = roll < 0.4 ? killer.sense : other('sense');
    const pattern = roll >= 0.4 && roll < 0.8 ? killer.pattern : other('pattern');
    profiles.push({ sense, pattern, phobia: fearFor(sense) });
  }
  const order = rng.shuffle(profiles);
  const people = castPeople(rng.fork('people'), order, own);
  const suspects: Suspect[] = order.map((traits, index) => ({
    index,
    name: people[index].name,
    job: people[index].job,
    she: people[index].she,
    height: people[index].height,
    tint: rng.pick(SUSPECT_TINTS),
    traits,
  }));
  // Found by identity, not by value: a double has the same values.
  const killerIndex = suspects.findIndex((s) => s.traits === own);
  const revealed: CaseState['revealed'] = {};
  for (const l of opts.revealed ?? []) revealed[l] = true;
  const deck = buildDeck(rng.fork('deck'), suspects, killerIndex);
  const fearNotes = buildFearNotes(rng.fork('fears'), suspects, killerIndex, deck);
  return {
    killer, killerIndex, suspects, phobiaKnown: [], fearNotes, notesFound: 0, revealed, struck: [], marks: {}, night: 0, maxNights: BALANCE.maxNights, deck, found: [], notes: [],
    cleared: [], ...dayStatements(rng.fork('alibis'), suspects, killerIndex), weapon: WEAPON_FOUND[killer.tool] ?? SEARCH_EMPTY,
    plain: opts.plain ?? rng.fork('plain').chance(BALANCE.evidence.plainChance),
    ...courtOf(rng.fork('court'), suspects.length),
  };
}

/** How he works and everyone's blood group: a stream of its own, so the rest of the case is the same as before the court. */
function courtOf(rng: Rng, n: number): Pick<CaseState, 'mo' | 'bloods' | 'rh' | 'lab' | 'samples' | 'seized'> {
  const mo = randomModus(rng);
  const bloods = Array.from({ length: n }, () => randomBlood(rng));
  return {
    mo,
    bloods,
    rh: Array.from({ length: n }, () => (rng.chance(0.85) ? '+' : '−')),
    lab: { scenes: [], results: [] },
    samples: [],
    seized: { gloves: [], trophies: [] },
  };
}

/**
 * Who plays whom on the board. At least two innocents look like him — same height, same sex — and
 * one of them fits his file too: what the player makes out of him in the hunt narrows the board
 * but never names him by itself.
 */
function castPeople(rng: Rng, order: readonly Profile[], own: Profile): PersonDef[] {
  const [him, ...pool] = rng.shuffle(SUSPECTS);
  const alike = (p: PersonDef) => p.height === him.height && p.she === him.she;
  const twins = pool.filter(alike);
  const others = pool.filter((p) => !alike(p));
  const killerAt = order.indexOf(own);
  const innocents = order.map((_, i) => i).filter((i) => i !== killerAt);
  const close = rng.shuffle(innocents.filter((i) => isClose(order[i], own)));
  const second = rng.shuffle(innocents.filter((i) => i !== close[0]))[0];
  const cast: PersonDef[] = [];
  cast[killerAt] = him;
  for (const i of [close[0], second]) if (i !== undefined) cast[i] = twins.shift() ?? others.shift()!;
  const rest = rng.shuffle([...twins, ...others]);
  for (const i of innocents) cast[i] ??= rest.shift()!;
  return cast;
}

/**
 * What each person says at an interrogation (see BALANCE.day): an alibi that clears him, a story
 * nobody can check yet, or nothing. The killer only ever gets the last two.
 */
function dayStatements(rng: Rng, suspects: readonly Suspect[], killerIndex: number): Pick<CaseState, 'alibis' | 'stories'> {
  const lines = rng.shuffle(ALIBI_LINES);
  const stories = rng.shuffle(STORIES);
  const d = BALANCE.day;
  const alibis: Record<number, string> = {};
  const told: Record<number, Story> = {};
  for (const s of suspects) {
    const story: StoryDef = stories[s.index % stories.length];
    if (s.index === killerIndex) {
      if (rng.chance(d.killerStoryChance)) told[s.index] = { claim: story.claim, refute: story.refute };
      continue;
    }
    const roll = rng.next();
    if (roll < d.provenChance) alibis[s.index] = lines[s.index % lines.length];
    else if (roll < d.provenChance + d.storyChance) told[s.index] = rng.chance(d.storyProofChance) ? { claim: story.claim, proof: story.proof } : { claim: story.claim, refute: story.refute };
  }
  return { alibis, stories: told };
}

/** A text about one person, in that person's gender: each {он|она} pair keeps the half that fits. */
export function forPerson(text: string, s: { she?: boolean }): string {
  return text.replace(/\{([^{}|]*)\|([^{}]*)\}/g, (_, he: string, she: string) => (s.she ? she : he));
}

/**
 * Put every paper and statement of the case in the gender of the person it's about. Run once the
 * board is final (the lesson recasts who looks like whom after the case is made).
 */
export function fitTexts(cs: CaseState): void {
  const who = (i: number) => cs.suspects[i] ?? {};
  for (const [i, t] of Object.entries(cs.alibis)) cs.alibis[+i] = forPerson(t, who(+i));
  for (const [i, st] of Object.entries(cs.stories ?? {})) {
    cs.stories![+i] = { ...st, claim: forPerson(st.claim, who(+i)), ...(st.proof ? { proof: forPerson(st.proof, who(+i)) } : {}), ...(st.refute ? { refute: forPerson(st.refute, who(+i)) } : {}) };
  }
  const fit = (e: Evidence): Evidence => ({ ...e, text: forPerson(e.text, who(e.about)) });
  cs.deck = cs.deck.map(fit);
  cs.fearNotes = cs.fearNotes?.map(fit);
  cs.weapon = forPerson(cs.weapon, who(cs.killerIndex));
}

/** What a person with neither an alibi nor a story says (picked by who he is, so it never changes). */
export function noAlibiLine(index: number): string {
  return NO_ALIBI_LINES[index % NO_ALIBI_LINES.length];
}

/** Same senses, habits and fear as him: nothing but an alibi or the search sets this person apart. */
export const isDouble = (s: Profile, killer: Profile) => SUSPECT_LAYERS.every((l) => s[l] === killer[l]);

/**
 * The papers hidden in this case's houses, one per house. Alibis go to his double first (nothing
 * else could set him apart), the rest to anyone — the close ones are the day's work, not the papers';
 * a true hint points at him and a false one at someone his file rules out anyway.
 */
export function buildDeck(rng: Rng, suspects: readonly Suspect[], killerIndex: number): Evidence[] {
  const { alibis, trueHints, falseHints } = BALANCE.evidence;
  const killer = suspects[killerIndex].traits;
  const innocents = rng.shuffle(suspects.filter((s) => s.index !== killerIndex));
  const doubles = innocents.filter((s) => isDouble(s.traits, killer));
  const alibied = [...doubles, ...innocents.filter((s) => !doubles.includes(s))].slice(0, Math.max(alibis, doubles.length));
  const far = innocents.filter((s) => !isClose(s.traits, killer) && !alibied.includes(s));
  const alibiPapers = rng.shuffle(HOUSE_ALIBIS);
  const hintPapers = rng.shuffle(HOUSE_HINTS);
  const items: Omit<Evidence, 'id'>[] = [
    ...alibied.map((s, i) => ({ ...alibiPapers[i % alibiPapers.length], kind: 'alibi' as const, about: s.index })),
    ...Array.from({ length: trueHints }, (_, i) => ({ ...hintPapers[i % hintPapers.length], kind: 'hint' as const, about: killerIndex })),
    ...far.slice(0, falseHints).map((s, i) => ({ ...hintPapers[(trueHints + i) % hintPapers.length], kind: 'hint' as const, about: s.index })),
  ];
  return rng.shuffle(items).map((e, id) => ({ id, ...e }));
}

/**
 * The second find in each house (Part 47): a note that gives away someone's fear. Mostly about the
 * people whose file fits (him among them), sometimes about anyone; never about someone the papers clear.
 */
export function buildFearNotes(rng: Rng, suspects: readonly Suspect[], killerIndex: number, deck: readonly Evidence[]): Evidence[] {
  const killer = suspects[killerIndex].traits;
  const cleared = new Set(deck.filter((e) => e.kind === 'alibi').map((e) => e.about));
  const open = suspects.filter((s) => !cleared.has(s.index));
  const close = rng.shuffle(open.filter((s) => isClose(s.traits, killer)));
  const rest = rng.shuffle(open.filter((s) => !isClose(s.traits, killer)));
  // Every other note is about someone else: a note is never a pointer in itself, and it never does the day's work alone.
  const order: Suspect[] = [];
  const first = rng.chance(0.5) ? [close, rest] : [rest, close];
  for (let i = 0; order.length < BALANCE.evidence.fearNotes && i < suspects.length; i++) {
    for (const from of first) if (from[i]) order.push(from[i]);
  }
  order.splice(BALANCE.evidence.fearNotes);
  return order.map((s, i) => {
    const paper = rng.pick(FEAR_NOTES[s.traits.phobia]);
    return { id: 500 + i, ...paper, kind: 'fact' as const, about: s.index };
  });
}

/** Take the next note about someone's fear (null when there are none left). */
export function takeNote(cs: CaseState): Evidence | null {
  const n = cs.notesFound ?? 0;
  const next = cs.fearNotes?.[n];
  if (!next) return null;
  cs.notesFound = n + 1;
  seePhobia(cs, next.about);
  return next;
}

/** The case still has a note to hide in tonight's house. */
export function noteLeft(cs: CaseState): boolean {
  return (cs.fearNotes?.length ?? 0) > (cs.notesFound ?? 0);
}

/** Take the next paper (null when the deck is spent). */
export function takeEvidence(cs: CaseState): Evidence | null {
  const next = cs.deck.find((e) => !cs.found.includes(e.id));
  if (!next) return null;
  cs.found.push(next.id);
  if (next.kind === 'alibi') clearSuspect(cs, next.about);
  return next;
}

/** A proven alibi: the person is out of the case. */
export function clearSuspect(cs: CaseState, index: number): void {
  cs.cleared = [...cs.cleared.filter((i) => i !== index), index];
}

/** The player has seen this person's fear. */
export function seePhobia(cs: CaseState, index: number): void {
  if (cs.phobiaKnown && !cs.phobiaKnown.includes(index)) cs.phobiaKnown = [...cs.phobiaKnown, index];
}

export function phobiaSeen(cs: CaseState, index: number): boolean {
  return !cs.phobiaKnown || cs.phobiaKnown.includes(index);
}

/** What the player knows of this person in a layer: null for the weapon (no part of a person) and an unseen fear. */
export function knownTrait(cs: CaseState, s: Suspect, layer: LayerId): string | null {
  if (!isSuspectLayer(layer)) return null;
  if (layer === 'phobia' && !phobiaSeen(cs, s.index)) return null;
  return s.traits[layer];
}

export function isCleared(cs: CaseState, index: number): boolean {
  return cs.cleared.includes(index);
}

/** Every paper in hand: found in the houses (papers and notes) and brought by the days. */
export function papers(cs: CaseState): Evidence[] {
  return [...cs.deck.filter((e) => cs.found.includes(e.id)), ...foundNotes(cs), ...cs.notes];
}

/** Notes about fears found so far. */
export function foundNotes(cs: CaseState): Evidence[] {
  return cs.fearNotes?.slice(0, cs.notesFound ?? 0) ?? [];
}

/** Hints found so far that point at this person. */
export function hintsAt(cs: CaseState, index: number): number {
  return papers(cs).filter((e) => e.kind === 'hint' && e.about === index).length;
}

/** The weapon was found at this person's place. */
export function weaponAt(cs: CaseState, index: number): boolean {
  return papers(cs).some((e) => e.kind === 'proof' && e.about === index);
}

/** How many of the journal's traits this person matches, of what is known about him (0..3). */
export function profileMatch(cs: CaseState, index: number): number {
  const s = cs.suspects[index];
  return SUSPECT_LAYERS.filter((l) => {
    const own = knownTrait(cs, s, l);
    return own !== null && pickedTrait(cs, l) === own;
  }).length;
}

/**
 * What holds up in court against this person: senses, habits and fear all match the journal,
 * a hint points at him, the weapon was found at his place. 0..3.
 */
export function proofAgainst(cs: CaseState, index: number): number {
  const profile = profileMatch(cs, index) >= 3 ? 1 : 0;
  const hint = hintsAt(cs, index) > 0 ? 1 : 0;
  return profile + hint + (weaponAt(cs, index) ? 1 : 0);
}

export type Clue = { kind: 'trait'; layer: LayerId; trait: TraitDef } | { kind: 'evidence'; evidence: Evidence } | { kind: 'surplus' };

/** Confirm up to `count` unknown layers. Extra clues beyond all four are 'surplus'. */
export function revealClues(rng: Rng, cs: CaseState, count: number): Clue[] {
  const clues: Clue[] = [];
  for (let i = 0; i < count; i++) {
    const hidden = LAYERS.filter((l) => !cs.revealed[l]);
    if (!hidden.length) {
      clues.push({ kind: 'surplus' });
      continue;
    }
    const layer = rng.pick(hidden);
    cs.revealed[layer] = true;
    clues.push({ kind: 'trait', layer, trait: (TRAITS[layer] as Record<string, TraitDef>)[cs.killer[layer]] });
  }
  return clues;
}

/** Suspects whose real traits match every confirmed layer (truth, not what the player knows; the weapon sets no one apart). */
export function consistentSuspects(cs: CaseState): number[] {
  return cs.suspects
    .filter((s) => SUSPECT_LAYERS.every((l) => !cs.revealed[l] || s.traits[l] === cs.killer[l]))
    .map((s) => s.index);
}

export function toggleStruck(cs: CaseState, index: number): void {
  const at = cs.struck.indexOf(index);
  if (at >= 0) cs.struck.splice(at, 1);
  else cs.struck.push(index);
}

/* ---------- Journal: ✓ seen / ✗ ruled out, like a ghost-hunting journal ---------- */

export type Mark = 'yes' | 'no';
const markKey = (layer: LayerId, traitId: string) => `${layer}:${traitId}`;

/** Facts (briefing, evidence) are locked: the real trait ✓, the others ✗. */
export function markOf(cs: CaseState, layer: LayerId, traitId: string): Mark | null {
  if (cs.revealed[layer]) return cs.killer[layer] === traitId ? 'yes' : 'no';
  return cs.marks[markKey(layer, traitId)] ?? null;
}

export function isLocked(cs: CaseState, layer: LayerId): boolean {
  return Boolean(cs.revealed[layer]);
}

/** Tap: nothing → ✓ → ✗ → nothing. A ✓ clears any other ✓ in the same layer (he has one of each). */
export function cycleMark(cs: CaseState, layer: LayerId, traitId: string): void {
  if (isLocked(cs, layer)) return;
  const key = markKey(layer, traitId);
  const cur = cs.marks[key];
  if (!cur) {
    for (const id of traitIds(layer) as string[]) if (cs.marks[markKey(layer, id)] === 'yes') delete cs.marks[markKey(layer, id)];
    cs.marks[key] = 'yes';
  } else if (cur === 'yes') cs.marks[key] = 'no';
  else delete cs.marks[key];
}

/** What the journal says the killer has in this layer: a fact or the player's ✓. */
export function pickedTrait(cs: CaseState, layer: LayerId): string | null {
  if (cs.revealed[layer]) return cs.killer[layer];
  return (traitIds(layer) as string[]).find((id) => cs.marks[markKey(layer, id)] === 'yes') ?? null;
}

/** Does what's known of the person contradict the journal (facts, ✓ or ✗)? An unknown never does. */
export function contradicts(cs: CaseState, s: Suspect, layer: LayerId): boolean {
  const own = knownTrait(cs, s, layer);
  if (own === null) return false;
  const picked = pickedTrait(cs, layer);
  return picked ? own !== picked : markOf(cs, layer, own) === 'no';
}

/* ---------- What the player made out of him: height, and man or woman ---------- */

/** How he looks in the hunt (null for old saves that don't know his height). */
export function killerLooks(cs: CaseState): KillerLooks | null {
  const him = cs.suspects[cs.killerIndex];
  return him.height ? { height: him.height, she: Boolean(him.she), plain: Boolean(cs.plain) } : null;
}

/**
 * His looks in the journal, marked like the signs (✓ seen / ✗ ruled out). Always the player's own
 * marks: what he saw in the hunt is his to judge, even a close look in light (that is only a note).
 */
export type LookId = 'height' | 'sex';
export const LOOKS: Record<LookId, readonly string[]> = { height: ['low', 'mid', 'tall'], sex: ['he', 'she'] };

/** This person's own value in a look (undefined for old saves). */
export function lookOf(s: Suspect, look: LookId): string | undefined {
  if (look === 'height') return s.height;
  return s.she === undefined ? undefined : s.she ? 'she' : 'he';
}

const lookKey = (look: LookId, v: string) => `looks.${look}:${v}`;

/**
 * A board mark in words, «Чутьё: Слухач» or «Рост: высокий» — for an old board brought back with a
 * returning killer. A key it doesn't know (an older save) gives null.
 */
export function markLabel(key: string): string | null {
  const [head, v] = key.split(':');
  if (head.startsWith('looks.')) {
    const look = head.slice(6) as LookId;
    const name = LOOK_NAMES[look]?.[v];
    return name ? `${LOOK_HEADS[look]}: ${name}` : null;
  }
  const t = (TRAITS[head as LayerId] as Record<string, TraitDef> | undefined)?.[v];
  return t ? `${LAYER_NAMES[head as LayerId]}: ${t.name}` : null;
}

export function lookMark(cs: CaseState, look: LookId, v: string): Mark | null {
  return cs.marks[lookKey(look, v)] ?? null;
}

/** Tap: nothing → ✓ → ✗ → nothing; one ✓ per look. */
export function cycleLook(cs: CaseState, look: LookId, v: string): void {
  const key = lookKey(look, v);
  const cur = cs.marks[key];
  if (!cur) {
    for (const o of LOOKS[look]) if (cs.marks[lookKey(look, o)] === 'yes') delete cs.marks[lookKey(look, o)];
    cs.marks[key] = 'yes';
  } else if (cur === 'yes') cs.marks[key] = 'no';
  else delete cs.marks[key];
}

/** What the journal says of him in this look: the player's ✓. */
export function pickedLook(cs: CaseState, look: LookId): string | null {
  return LOOKS[look].find((v) => lookMark(cs, look, v) === 'yes') ?? null;
}

/** The person's look against the journal: another one ✓'d, or his own ✗'d. */
export function lookContradicts(cs: CaseState, s: Suspect, look: LookId): boolean {
  const own = lookOf(s, look);
  if (own === undefined) return false;
  const picked = pickedLook(cs, look);
  return picked ? own !== picked : lookMark(cs, look, own) === 'no';
}

/** This person can't be the one in the journal: another height, or another sex. */
export function looksWrong(cs: CaseState, s: Suspect): boolean {
  return lookContradicts(cs, s, 'height') || lookContradicts(cs, s, 'sex');
}

export function fitsJournal(cs: CaseState, s: Suspect): boolean {
  return LAYERS.every((l) => !contradicts(cs, s, l)) && !looksWrong(cs, s);
}

/** Still in the case: fits the journal, no alibi, not crossed out by the player. */
export function inPlay(cs: CaseState, s: Suspect): boolean {
  return fitsJournal(cs, s) && !isCleared(cs, s.index) && !cs.struck.includes(s.index);
}

export function isKiller(cs: CaseState, index: number): boolean {
  return index === cs.killerIndex;
}
