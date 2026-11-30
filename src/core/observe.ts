import { BALANCE } from '../data/balance';
import { TAG_NAMES, type TagId } from '../data/tags';
import { TRAITS, type Killer, type PatternId, type TraitDef } from '../data/traits';
import type { PurgePlan } from './killer';
import type { Rng } from './rng';
import { TILE, type House, type NightSpot } from './types';

/**
 * What the player SAW during the purge. Always true, never names a trait:
 * turning "he went straight for the wardrobe" into "he has an axe" is the player's job.
 */
export type ObservationKind =
  /** He went for this spot without hesitation (his sense or weapon wanted it). */
  | 'drawn'
  /** Nothing in the house attracted him in particular. */
  | 'aimless'
  /** He gave this spot a wide berth (his phobia). */
  | 'avoided'
  /** These kinds of places were in the house and he wasn't afraid of any of them. */
  | 'fearless'
  /** How he moved through the house. */
  | 'pattern'
  /** The spots he left alone — what did NOT interest him. */
  | 'untouched'
  /** Hidden too deep to see anything (limited-view experiment). */
  | 'blind';

export interface SeenSpot {
  /** Player-facing number (1-based). */
  num: number;
  name: string;
  tags: TagId[];
}

export interface Observation {
  kind: ObservationKind;
  text: string;
  spot?: SeenSpot;
  /** 'untouched': every spot he left alone. */
  spots?: SeenSpot[];
  /** 'fearless': the tags he walked past without fear. */
  tags?: TagId[];
  /** 'pattern': which habit this shows (internal; the UI shows only `text`). */
  pattern?: PatternId;
}

const traitDef = (layer: 'sense' | 'phobia' | 'tool', killer: Killer): TraitDef =>
  (TRAITS[layer] as Record<string, TraitDef>)[killer[layer]];

/** Tags any phobia can react to, with the word used in "he wasn't afraid of …". */
const FEAR_WORDS: Partial<Record<TagId, string>> = { water: 'воды', high: 'высоты', tight: 'тесноты' };

const PHOBIA_TAGS: TagId[] = Object.values(TRAITS.phobia).flatMap((t) => [...(t.effect?.tags ?? [])]);

/** How much his sense + weapon want this spot (pattern and randomness excluded). */
function pull(spot: NightSpot, killer: Killer): number {
  let v = 0;
  for (const layer of ['sense', 'tool'] as const) {
    const eff = traitDef(layer, killer).effect;
    if (eff && eff.tags.some((t) => spot.tags.has(t))) v += layer === 'sense' ? BALANCE.senseBonus : BALANCE.toolBonus;
  }
  return v;
}

function fears(spot: NightSpot, killer: Killer): boolean {
  const eff = traitDef('phobia', killer).effect;
  return Boolean(eff && eff.tags.some((t) => spot.tags.has(t)));
}

const seen = (s: NightSpot): SeenSpot => ({ num: s.index + 1, name: s.template.name, tags: [...s.tags] });
const label = (s: NightSpot) => `№${s.index + 1} «${s.template.name}»`;

function drawn(s: NightSpot, first: boolean): Observation {
  return {
    kind: 'drawn',
    spot: seen(s),
    text: first ? `Не раздумывая, пошёл к ${label(s)}.` : `${label(s)} он тоже проверил без колебаний.`,
  };
}

/** His habit, if tonight's purge actually showed it. */
function patternObs(killer: Killer, plan: PurgePlan, spots: readonly NightSpot[]): Observation | null {
  const pattern = killer.pattern;
  if (pattern === 'pedant') return { kind: 'pattern', pattern, text: 'Шёл по дому строго по номерам, ни разу не сбился.' };
  if (pattern === 'brawler') {
    return spots[plan.targets[0]]?.nearDoor
      ? { kind: 'pattern', pattern, text: 'Начал с самой двери — с тех, кто ближе к выходу.' }
      : null;
  }
  if (pattern === 'returner') {
    const last = spots[plan.targets[plan.targets.length - 1]];
    return { kind: 'pattern', pattern, text: `Уже уходил — и вернулся. Последним проверил ${label(last)}.` };
  }
  const wall = plan.throughWall !== null ? spots[plan.throughWall] : null;
  return {
    kind: 'pattern',
    pattern,
    text: wall ? `Ударил сквозь стену — прямо в ${label(wall)}.` : 'Колотил кулаком по стенам.',
  };
}

/**
 * Build `count` observations from the real purge. Survivors see the whole purge;
 * the dead (`count` = 1) only see where he went first.
 */
export function observe(rng: Rng, spots: readonly NightSpot[], killer: Killer, plan: PurgePlan, count: number): Observation[] {
  if (count <= 0) return [];
  const targets = plan.targets.map((i) => spots[i]);
  const others = spots.filter((s) => !plan.targets.includes(s.index));

  // Spots he wanted, strongest pull first.
  const wanted = targets
    .filter((s) => pull(s, killer) > 0)
    .sort((a, b) => pull(b, killer) - pull(a, killer) || b.noise - a.noise);

  // "Nothing drew him" is only said when it's true of the whole house.
  const first: Observation | null = wanted.length
    ? drawn(wanted[0], true)
    : spots.every((s) => pull(s, killer) === 0)
      ? { kind: 'aimless', text: 'Ничто в доме его особо не манило — шёл куда попало.' }
      : null;
  const out: Observation[] = first ? [first] : [];

  if (count === 1) {
    const habit = patternObs(killer, plan, spots);
    return out.length ? out : habit ? [habit] : [];
  }

  // Fear: the spot he avoided, or the scary places he wasn't scared of.
  const avoided = others.filter((s) => fears(s, killer)).sort((a, b) => a.index - b.index);
  const myFears = new Set(traitDef('phobia', killer).effect?.tags ?? []);
  const present = PHOBIA_TAGS.filter(
    (t, i) => PHOBIA_TAGS.indexOf(t) === i && !myFears.has(t) && spots.some((s) => s.tags.has(t)),
  );
  if (avoided.length) {
    out.push({ kind: 'avoided', spot: seen(avoided[0]), text: `${label(avoided[0])} обошёл стороной — даже не взглянул.` });
  } else if (present.length) {
    const words = present.map((t) => FEAR_WORDS[t] ?? TAG_NAMES[t]);
    out.push({ kind: 'fearless', tags: present, text: `Не побоялся ни ${words.join(', ни ')}.` });
  }

  // Another spot he wanted for a different reason — that's how sense and weapon are told apart.
  const firstPull = wanted.length ? pull(wanted[0], killer) : 0;
  const other = wanted.filter((x) => pull(x, killer) !== firstPull);
  const second =
    (other.length ? rng.pick(other) : undefined) ??
    wanted.find((x, i) => i > 0 && [...x.tags].some((t) => !wanted[0].tags.has(t)));
  if (second) out.push(drawn(second, false));

  // His habit, when tonight showed it (sometimes it just doesn't stand out).
  const habit = patternObs(killer, plan, spots);
  if (habit && rng.chance(BALANCE.habitObservationChance)) out.push(habit);

  // What he left alone: the player saw it on the map, the dossier keeps it.
  if (others.length) {
    out.push({
      kind: 'untouched',
      spots: others.map(seen),
      text: `Не тронул: ${others.map((x) => label(x)).join(', ')}.`,
    });
  }

  return out.slice(0, count);
}

/* ---------- Experiment: you only see what is visible from your hiding spot ---------- */

/**
 * Rooms visible from a spot: always its own room; from an open spot (curtain, coats,
 * window…) also the rooms right behind its room's doors.
 */
export function visibleRooms(house: House, spot: NightSpot): Set<number> {
  const rooms = new Set([spot.roomId]);
  if (!spot.tags.has('open')) return rooms;
  for (let y = 0; y < house.h; y++) {
    for (let x = 0; x < house.w; x++) {
      if (house.tiles[y][x] !== TILE.DOOR) continue;
      const sides = [house.roomOf[y - 1]?.[x], house.roomOf[y + 1]?.[x], house.roomOf[y]?.[x - 1], house.roomOf[y]?.[x + 1]].filter(
        (r): r is number => r !== undefined && r >= 0,
      );
      if (sides.includes(spot.roomId)) for (const r of sides) rooms.add(r);
    }
  }
  return rooms;
}

/** Keep only what could be seen from the spot; habits and fearlessness are heard or sensed anyway. */
export function seenFrom(obs: readonly Observation[], spots: readonly NightSpot[], rooms: Set<number>): Observation[] {
  const visible = (num: number) => rooms.has(spots[num - 1].roomId);
  const out: Observation[] = [];
  for (const o of obs) {
    if (o.spot && !visible(o.spot.num)) continue;
    if (o.kind === 'untouched') {
      const left = o.spots!.filter((x) => visible(x.num));
      if (!left.length) continue;
      out.push({ ...o, spots: left, text: `Из укрытия видел: не тронул ${left.map((x) => `№${x.num} «${x.name}»`).join(', ')}.` });
      continue;
    }
    out.push(o);
  }
  if (!out.some((o) => o.spot)) out.push({ kind: 'blind', text: 'Из укрытия почти ничего не было видно — только шаги и удары.' });
  return out;
}
