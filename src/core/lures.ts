/**
 * Things in the house that may catch his attention on his way (data/lures.ts). Every house gets a few,
 * whoever comes; what draws him is his sense, how he handles it his habit. He only reacts to what lies on
 * his way through the rooms he searches — never a detour across the house — and not every time: a thing he
 * stopped at and only looked over leaves nothing; one he handled may leave a print for the lab.
 */
import { BALANCE } from '../data/balance';
import { LURE_HOSTS, LURE_KINDS, PATTERN_LURES, SENSE_LURES, type LureAct, type LureKind, type LureState } from '../data/lures';
import { pieceRef, beside, samePiece } from './court';
import type { ScenePiece } from '../data/court';
import type { Killer } from '../data/traits';
import type { Rng } from './rng';
import type { House, Point } from './types';

export interface Lure {
  kind: LureKind;
  piece: ScenePiece;
  /** Floor beside the piece: where he stands to handle it. */
  adj: Point[];
  /** How it is when the night starts: a crooked picture, a pulled-out chair (`askew`) — or as it should be. */
  start: LureState;
  /** Where on the piece it stands, 0..1 along the wall (drawing only). */
  along: number;
}

/** What he does to it, if anything: how, and how it is after. */
export interface LureReaction {
  act: LureAct;
  after: LureState;
}

/**
 * How this killer reacts to a thing (or null: it means nothing to him). His habit first — the brawler
 * knocks a chair over whatever his sense — then his sense.
 */
export function reaction(killer: Killer, lure: Pick<Lure, 'kind' | 'start'>): LureReaction | null {
  const { kind, start } = lure;
  const p = killer.pattern;
  if (p === 'brawler') {
    if (kind === 'chair') return { act: 'brush', after: 'fallen' };
    if (kind === 'picture' && start !== 'askew') return { act: 'brush', after: 'crooked' };
    if (kind === 'photo') return { act: 'brush', after: 'down' };
  }
  if (p === 'pedant' && (kind === 'picture' || kind === 'chair') && start === 'askew') return { act: 'touch', after: 'straight' };
  if (p === 'sadist' && kind === 'photo') return { act: 'touch', after: 'down' };
  if (p === 'arson' && kind === 'letters') return { act: 'touch', after: 'gone' };
  if (!SENSE_LURES[killer.sense].includes(kind)) return null;
  const after: Record<LureKind, LureState> = {
    radio: 'off', tap: 'off', gap: 'off', alarm: 'down', photo: 'turned', letters: 'fanned', perfume: 'moved', flowers: 'moved', picture: 'straight', chair: 'straight',
  };
  return { act: 'touch', after: after[kind] };
}

/**
 * A few things about the house tonight. At least one of the kind his sense goes for and one his habit
 * can't pass by (where the house has the furniture for them) — hidden among the rest, which are any.
 * Never on a hiding place, never on `avoid` (his ritual's piece), one thing per piece.
 */
export function placeLures(rng: Rng, house: House, killer: Killer, avoid: ScenePiece | null = null): Lure[] {
  const { count, askew } = BALANCE.lures;
  const want = rng.int(count[0], count[1]);
  const used: ScenePiece[] = avoid ? [avoid] : [];
  const out: Lure[] = [];
  const place = (kind: LureKind): boolean => {
    const options = house.decor
      .filter((d) => d.blocks && LURE_HOSTS[kind].includes(d.id))
      .map((d) => pieceRef(d))
      .filter((p) => !used.some((u) => samePiece(u, p)))
      .map((piece) => ({ piece, adj: beside(house, piece) }))
      .filter((o) => o.adj.length > 0);
    if (!options.length) return false;
    const { piece, adj } = rng.pick(options);
    used.push(piece);
    const tilts = kind === 'picture' || kind === 'chair';
    out.push({ kind, piece, adj, start: tilts && rng.chance(askew) ? 'askew' : 'still', along: 0.2 + rng.next() * 0.6 });
    return true;
  };
  // His own first (everything his sense goes for, one his habit can't pass), so a small house still has something for him.
  for (const k of SENSE_LURES[killer.sense]) place(k);
  for (const k of rng.shuffle(PATTERN_LURES[killer.pattern])) if (place(k)) break;
  for (let tries = 0; out.length < want && tries < 40; tries++) place(rng.pick(LURE_KINDS));
  // A pedant's own: let at least one of them hang crooked — or nothing in the house would ever pull him.
  if (killer.pattern === 'pedant') {
    const his = out.filter((l) => l.kind === 'picture' || l.kind === 'chair');
    if (his.length && !his.some((l) => l.start === 'askew')) his[0].start = 'askew';
  }
  return rng.shuffle(out);
}

/** What the lab gets to know of a thing he handled (the script's lure steps that left a mark). */
export interface Handled {
  kind: LureKind;
  act: LureAct;
  piece: ScenePiece;
  after: LureState;
}

/** The things he handled or knocked over in tonight's script (what the lab can find on them). */
export function handledIn(lures: readonly Lure[] | undefined, script: readonly { kind: string }[]): Handled[] {
  const out: Handled[] = [];
  for (const st of script) {
    if (st.kind !== 'lure') continue;
    const s = st as { kind: 'lure'; lure: number; act: LureAct; after?: LureState };
    const l = lures?.[s.lure];
    if (l && s.act !== 'look' && s.after) out.push({ kind: l.kind, act: s.act, piece: l.piece, after: s.after });
  }
  return out;
}
