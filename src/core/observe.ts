import { BALANCE } from '../data/balance';
import { SILHOUETTE_HEIGHT, type Height } from '../data/suspects';
import { TAG_NAMES, type TagId } from '../data/tags';
import { TRAITS, type Killer, type PatternId, type TraitDef } from '../data/traits';
import type { PurgePlan } from './killer';
import type { PurgeStep } from './night';
import type { Rng } from './rng';
import { nearSpot, standingAt } from './sight';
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
  | 'blind'
  /** Something he was seen doing inside (Part 37): his sense, his fear. */
  | 'behavior'
  /** The weapon in his hand: seen only up close and in light (a shocker sparks in the dark). */
  | 'weapon'
  /** What the morning inspection found. */
  | 'trace'
  /** What he looked like: his height, and man or woman when no cloak hid it. */
  | 'looks';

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
  /** Step of the purge script when it became visible (the animation says it then). */
  moment?: number;
  /** 'looks': the player could tell man from woman. */
  sex?: boolean;
}

/** How the killer looks: his height, his sex, and whether a cloak hides the body (`plain`: it doesn't). */
export interface KillerLooks {
  height: Height;
  she: boolean;
  plain: boolean;
}

/** He passed close to you, in light: what you made out for sure. A cloak shows only how tall he is. */
export function looksSeen(l: KillerLooks): Observation {
  if (!l.plain) return { kind: 'looks', text: `Прошёл совсем рядом, на свету. Силуэт в балахоне: ${SILHOUETTE_HEIGHT[l.height]}.` };
  const h = l.height === 'mid' ? 'среднего роста' : l.height === 'tall' ? (l.she ? 'высокая' : 'высокий') : l.she ? 'невысокая' : 'невысокий';
  return { kind: 'looks', sex: true, text: `${l.she ? 'Прошла' : 'Прошёл'} совсем рядом, на свету. Без балахона: ${h}, ${l.she ? 'женщина' : 'мужчина'}.` };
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

/**
 * He went for a spot he wanted. Only says "straight to" when it really was his first stop.
 * `also`: a second such spot in the same report.
 */
function drawn(s: NightSpot, firstStop: boolean, also: boolean): Observation {
  return {
    kind: 'drawn',
    spot: seen(s),
    text: firstStop
      ? `Не раздумывая, сразу пошёл к ${label(s)}.`
      : `${label(s)} он ${also ? 'тоже ' : ''}проверил без колебаний.`,
  };
}

/**
 * His habit, if tonight's purge actually showed it before the player's line went dead
 * (`horizon` = how many of his stops the player saw; `whole` = lived to see him leave).
 */
function patternObs(killer: Killer, plan: PurgePlan, spots: readonly NightSpot[], horizon: number, whole: boolean): Observation | null {
  const pattern = killer.pattern;
  if (pattern === 'pedant') return whole ? { kind: 'pattern', pattern, text: 'Обошёл дом по кругу, комнату за комнатой, вдоль стен — ни разу не сбился.' } : null;
  if (pattern === 'brawler') {
    return spots[plan.targets[0]]?.nearDoor
      ? { kind: 'pattern', pattern, text: 'Начал с самой двери — с тех, кто ближе к выходу.' }
      : null;
  }
  if (pattern === 'returner') {
    if (!whole) return null;
    const last = spots[plan.targets[plan.targets.length - 1]];
    return { kind: 'pattern', pattern, text: `Уже уходил — и вернулся. Последним проверил ${label(last)}.` };
  }
  if (pattern === 'arson') return whole ? { kind: 'pattern', pattern, text: 'Уходя, облил мебель из канистры и чиркнул спичкой.' } : null;
  const rageSeen = plan.rage && [plan.rage.at, ...plan.rage.spots].every((i) => {
    const k = plan.targets.indexOf(i);
    return k >= 0 && k < horizon;
  });
  if (plan.rage && !rageSeen) return null;
  const rage = plan.rage ? [plan.rage.at, ...plan.rage.spots].map((i) => label(spots[i])) : null;
  return {
    kind: 'pattern',
    pattern,
    text: rage
      ? `Впал в ярость и разнёс подряд ${rage.slice(0, -1).join(', ')} и ${rage[rage.length - 1]} — всё, что стояло рядом.`
      : 'Дёргался, стучал по укрытиям и ждал — не дрогнет ли кто.',
  };
}

/**
 * Build `count` observations from the real purge — only what happened in the first `horizon`
 * of his stops (the dead saw nothing after their own). Survivors see the whole purge.
 */
export function observe(
  rng: Rng,
  spots: readonly NightSpot[],
  killer: Killer,
  plan: PurgePlan,
  count: number,
  /** The stop he killed the player at; omitted when the player lived through the whole purge. */
  diedAt?: number,
): Observation[] {
  if (count <= 0) return [];
  const whole = diedAt === undefined;
  const horizon = diedAt ?? plan.targets.length;
  const targets = plan.targets.slice(0, Math.max(0, horizon)).map((i) => spots[i]);
  const others = spots.filter((s) => !plan.targets.includes(s.index));

  // Spots he wanted (among those seen), strongest pull first, then in the order he went.
  const wanted = targets
    .filter((s) => pull(s, killer) > 0)
    .sort((a, b) => pull(b, killer) - pull(a, killer) || targets.indexOf(a) - targets.indexOf(b));

  // "Nothing drew him" is only said when it's true of the whole house and the player saw it all.
  const first: Observation | null = wanted.length
    ? drawn(wanted[0], wanted[0] === targets[0], false)
    : whole && spots.every((s) => pull(s, killer) === 0)
      ? { kind: 'aimless', text: 'Ничто в доме его особо не манило — шёл куда попало.' }
      : null;
  const out: Observation[] = first ? [first] : [];

  if (count === 1 || !whole) {
    // The dead: what he wanted among the spots they saw, then his habit if it already showed.
    const second = wanted[1];
    if (second && count > 1) out.push(drawn(second, false, true));
    const habit = patternObs(killer, plan, spots, horizon, whole);
    if (habit) out.push(habit);
    return out.slice(0, count);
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
  if (second) out.push(drawn(second, second === targets[0], true));

  // His habit, when tonight showed it (sometimes it just doesn't stand out).
  const habit = patternObs(killer, plan, spots, horizon, whole);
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

/* ---------- He's inside: what you see him do (Part 37) ---------- */

const hasTag = (s: NightSpot, ...tags: TagId[]) => tags.some((t) => s.tags.has(t));

/** Tiles from a spot's front at which his walk counts as "passing it" (for his fear to show). */
const PASS_BY = 2;

/**
 * What the player sees him DO while he walks the house — each only when tonight's house
 * gives him a reason to show it (a dark corner for night vision, a bathroom for fear of water…).
 * The weapon is seen only near your spot and in light; a shocker sparks in the dark too.
 */
export function witness(rng: Rng, house: House, spots: readonly NightSpot[], killer: Killer, plan: PurgePlan, script: readonly PurgeStep[], playerSpot: number | null): Observation[] {
  const out: Observation[] = [];
  const def = (layer: 'sense' | 'phobia' | 'tool') => traitDef(layer, killer);
  const strikeAt = (spot: number) => script.findIndex((st) => st.kind === 'strike' && st.spot === spot);
  const firstStrike = (pred: (s: NightSpot) => boolean) => plan.targets.map((i) => spots[i]).find(pred);
  const firstWalk = Math.max(0, script.findIndex((st) => st.kind === 'walk'));
  const add = (kind: ObservationKind, text: string, moment: number, spot?: NightSpot) =>
    out.push({ kind, text, moment, ...(spot ? { spot: seen(spot) } : {}) });

  // His sense.
  switch (killer.sense) {
    case 'ear': {
      const at = script.findIndex((st) => st.kind === 'sniff');
      if (at >= 0) {
        const st = script[at] as Extract<PurgeStep, { kind: 'sniff' }>;
        const sp = spots[st.spot];
        add('behavior', `У ${label(sp)} ${def('sense').seen}`, at, sp);
      }
      break;
    }
    case 'night': {
      // The mains go off the moment he's in — said then, not at some later blow.
      const sp = firstStrike((x) => hasTag(x, 'dark'));
      if (sp) add('behavior', def('sense').seen, firstWalk);
      break;
    }
    case 'sharp': {
      const sp = firstStrike((x) => hasTag(x, 'light', 'open'));
      if (sp) add('behavior', def('sense').seen, strikeAt(sp.index), sp);
      break;
    }
    case 'smell': {
      const sp = firstStrike((x) => Boolean(x.touched) || hasTag(x, 'cloth'));
      if (sp) add('behavior', `${def('sense').seen} ${sp.index === plan.targets[0] ? 'Первым делом' : 'Учуял'} — ${label(sp)}.`, strikeAt(sp.index), sp);
      break;
    }
  }

  // His fear.
  const ph = def('phobia');
  if (killer.phobia === 'lame') add('behavior', ph.seen, firstWalk);
  else if (killer.phobia === 'nycto') add('behavior', ph.seen, firstWalk);
  else {
    // Only a spot his walk really brought him up to, said when he gets there — never across the house.
    const tag: TagId = killer.phobia === 'claustro' ? 'tight' : 'water';
    const feared = spots.filter((x) => hasTag(x, tag) && !plan.targets.includes(x.index));
    const near = (p: { x: number; y: number }, s: NightSpot) => s.adj.some((a) => Math.abs(a.x - p.x) + Math.abs(a.y - p.y) <= PASS_BY);
    for (const [k, st] of script.entries()) {
      if (st.kind !== 'walk') continue;
      const sp = feared.find((s) => st.path.some((p) => near(p, s)));
      if (!sp) continue;
      add('behavior', killer.phobia === 'hydro' ? `${ph.seen} Мимо ${label(sp)} — ни шагу.` : `${ph.seen} ${label(sp)} обошёл.`, k, sp);
      break;
    }
  }

  // The weapon: only close to you, and only in light where he stands to strike (core/sight.ts) — a shocker sparks in the dark too.
  if (playerSpot !== null) {
    const me = spots[playerSpot];
    const sp = plan.targets.map((i) => spots[i]).find((x) => {
      const at = standingAt(house, killer, script, strikeAt(x.index));
      return at !== null && nearSpot(me, at.at) && (at.lit || killer.tool === 'shock');
    });
    if (sp) add('weapon', `${def('tool').seen} Это было у ${label(sp)}.`, strikeAt(sp.index), sp);
  }
  void rng;
  return out;
}

/** The morning inspection: a couple of traces he left (never wrong, never named). */
export function morningTraces(rng: Rng, killer: Killer, count: number = BALANCE.morningTraces): Observation[] {
  const layers = rng.shuffle(['sense', 'phobia', 'pattern', 'tool'] as const).slice(0, Math.max(0, count));
  return layers.map((l) => ({ kind: 'trace' as const, text: (TRAITS[l] as Record<string, TraitDef>)[killer[l]].trace }));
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
