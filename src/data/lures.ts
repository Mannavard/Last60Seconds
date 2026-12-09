/*
 * Small things lying about any house that may catch his attention on his way through it (core/lures.ts).
 * Every house has a few of them, whoever comes: a radio left playing, a dripping tap, a crooked picture,
 * a photo on the dresser. What draws HIM is his sense (a sound, a light, a thing in plain view, a smell);
 * how he handles it is his habit (the pedant puts it straight, the brawler knocks it over in passing).
 * So a crooked picture never says «a pedant comes tonight»: most of them hang crooked all night long.
 */
import type { PatternId, SenseId } from './traits';

export type LureKind = 'radio' | 'tap' | 'gap' | 'alarm' | 'photo' | 'letters' | 'perfume' | 'flowers' | 'picture' | 'chair';
export const LURE_KINDS: readonly LureKind[] = ['radio', 'tap', 'gap', 'alarm', 'photo', 'letters', 'perfume', 'flowers', 'picture', 'chair'];

/** Furniture each thing can stand on (decor only: never a hiding place, never his ritual's piece). */
export const LURE_HOSTS: Record<LureKind, readonly string[]> = {
  radio: ['dresser', 'nightstand', 'desk', 'counter'],
  tap: ['sink'],
  // A gap in the curtains: only where there are curtains to part.
  gap: ['curtain'],
  alarm: ['nightstand', 'desk', 'dresser'],
  photo: ['dresser', 'nightstand', 'desk', 'fireplace'],
  letters: ['desk', 'coffee', 'table', 'dresser'],
  perfume: ['dresser', 'nightstand'],
  flowers: ['coffee', 'table', 'desk', 'dresser'],
  picture: ['dresser', 'desk', 'radiator', 'piano', 'sofa'],
  chair: ['chair'],
};

/**
 * How a thing is now. `askew` — at the start of the night only: a picture hanging crooked, a chair pulled out.
 * After him: `off` (radio unplugged, tap shut, the gap of light drawn shut), `turned` (the photo put back
 * at another angle), `down` (face down / knocked flat), `fanned` (letters read and dropped), `gone`
 * (taken away), `moved` (put back somewhere else), `straight` (set right), `crooked` (knocked askew). A chair is only ever `askew` (a little turned) or `straight`; a photo only stands or lies `down`; `turned` is no longer used.
 */
export type LureState = 'askew' | 'still' | 'off' | 'turned' | 'down' | 'fanned' | 'gone' | 'moved' | 'straight' | 'crooked';

/** `touch` — he stops and does it with his hands; `brush` — knocks it in passing, never stopping; `look` — stops and only looks. */
export type LureAct = 'touch' | 'brush' | 'look';

/** What draws each sense (he stops and handles it). */
export const SENSE_LURES: Record<SenseId, readonly LureKind[]> = {
  ear: ['radio', 'tap'],
  night: ['gap', 'alarm'],
  sharp: ['photo', 'letters'],
  smell: ['perfume', 'flowers'],
};
/** What each habit can't walk past (the returner has nothing of his own: he takes his sense's things on the way back). */
export const PATTERN_LURES: Record<PatternId, readonly LureKind[]> = {
  pedant: ['picture', 'chair'],
  brawler: ['chair', 'picture', 'photo'],
  sadist: ['photo'],
  returner: [],
  arson: ['letters'],
};

/**
 * What the hidden agent reads in the log. Seen, a stop is only «он задержался у комода» — the same whether he
 * looked or handled it: what changed, the map shows (a picture now straight, a photo gone down). Only a sound
 * that stops is told: `tail` added to the seen line, `heard` — out of sight. Empty: nothing to hear.
 */
export const LURE_SOUND: Partial<Record<string, readonly [tail: string, heard: string]>> = {
  'radio:off': [' Радио смолкло.', 'Радио где-то в доме смолкло на полуслове.'],
  'tap:off': [' Капель смолкла.', 'Капель где-то в доме смолкла.'],
  'gap:off': [' Шторы с шорохом сомкнулись.', 'Где-то с шорохом задёрнули штору.'],
  'alarm:down': ['', 'Где-то тихо стукнул о дерево будильник.'],
  'photo:down': ['', 'Где-то тихо стукнула о дерево рамка.'],
  'letters:fanned': ['', 'Где-то шуршит бумага.'],
  'letters:gone': ['', 'Где-то шуршит бумага.'],
  'chair:straight': ['', 'Где-то скрипнул по полу стул.'],
};
/** Knocked in passing: he never stops, it just goes over. */
export const LURE_BRUSH: Record<string, readonly [seen: string, heard: string]> = {
  chair: ['На ходу он задел стул — тот съехал набок.', 'Где-то по полу проскрежетал стул.'],
  picture: ['На ходу он задел плечом картину.', 'Где-то стукнула о стену рама.'],
  photo: ['На ходу он что-то задел — рамка упала плашмя.', 'Где-то в доме что-то упало.'],
};

/** «у комода»: where he stopped, as the log says it. */
export const HOST_AT: Record<string, string> = {
  dresser: 'комода', nightstand: 'тумбочки', desk: 'письменного стола', counter: 'столешницы', sink: 'мойки', basin: 'раковины',
  window: 'окна', curtain: 'окна', balcony: 'балконной двери', piano: 'пианино', fireplace: 'камина', coffee: 'журнального столика',
  table: 'стола', armchair: 'кресла', radiator: 'батареи', sofa: 'дивана', chair: 'стула',
};

/** What the lab names each thing by (genitive, where it was touched). */
export const LURE_WHERE: Record<LureKind, string> = {
  radio: 'на ручке радиоприёмника',
  tap: 'на вентиле крана',
  gap: 'на рейке жалюзи',
  alarm: 'на корпусе будильника',
  photo: 'на стекле фоторамки',
  letters: 'на конверте',
  perfume: 'на флаконе духов',
  flowers: 'на вазе',
  picture: 'на раме картины',
  chair: 'на спинке стула',
};
