/**
 * «Знать ≠ доказать» (branch witness): how he works (his way in, gloves, what he does before leaving),
 * what the morning inspection sends to the lab, a sample taken from a person, and the court's four
 * questions. The dive names him to the agent; the court only counts what was proven.
 */
import { BALANCE } from '../data/balance';
import { BLOODS, BLOOD_HOW, BLOOD_SHARE, CLOTH_PIECES, PIECE_NAMES, PILLARS, SCENE_KINDS, SCENE_PIECES, TROPHY_ITEMS, trophyName, type Blood, type Entry, type PillarId, type Rh, type SceneKind, type ScenePiece } from '../data/court';
import { forPerson, isCleared, papers, weaponAt, type CaseState } from './caseGen';
import { isWalkable } from './path';
import type { Rng } from './rng';
import type { House, Point } from './types';
import type { Run } from './run';
import { FINAL_CASE, TRAINING_CASE } from '../data/cases';
import { ROOM_NAMES } from '../data/rooms';
import { TRAITS } from '../data/traits';
import { nthMurder } from '../data/evidence';
import { pickedBy, witnessOf } from './witness';
import { LURE_WHERE } from '../data/lures';
import type { Handled } from './lures';

/** How he works: the same every night of the case. */
export interface Modus {
  /** Works in gloves: no prints, but wool on what he touched, and the gloves at home. */
  gloves: boolean;
  entry: Entry;
  /** What he tends to do before leaving (one of these a night, when the house allows). */
  habits: SceneKind[];
}

/** What he did in tonight's house before leaving. */
export interface Scene {
  kind: SceneKind;
  piece: ScenePiece;
  /** Floor beside the piece: where he stands. */
  adj: Point[];
  /** A trophy: what he took. */
  item?: string;
}

/** A scene that happened, kept by the case: the lab and a search need it later. */
export interface Taken {
  night: number;
  kind: SceneKind;
  object: string;
  room: string;
  item?: string;
  /** The victim's own blood group (what the lab compares a saliva trace with). */
  victim: Blood;
}

export type LabKind = 'print' | 'fiber' | 'saliva' | 'trophy' | 'none';

/** One envelope's answer. */
export interface LabResult {
  id: number;
  night: number;
  object: string;
  room: string;
  kind: LabKind;
  text: string;
  blood?: Blood;
  /** Saliva typed with the rhesus upgrade (data/lab.ts). */
  rh?: Rh;
  /** Wool kept for comparison with clothing (the fibre upgrade). */
  wool?: boolean;
  item?: string;
  /**
   * The trace is tied to the night itself, not just to the house: the switch was turned off after (the TV
   * off at the button with the remote in her hand, the lamp out over her chair). A print on a mirror or a
   * piano says only that he has been in the house — a guest could have left it any day.
   */
  timed?: boolean;
  /** Years later the trace didn't last: the thing is gone, the house redone, the box lost (Part: the dive is the past). */
  lost?: boolean;
}

/**
 * The court is part of this case: not in the last case (the one in the robe is you), not on an old save.
 * The lesson builds the case for the court too, but is never heard (`hearingOn`).
 */
export const courtOn = (run: Pick<Run, 'caseId' | 'cs'>): boolean =>
  run.caseId !== FINAL_CASE.id && Boolean(run.cs.mo && run.cs.bloods);

/** A right arrest goes to the courtroom: everywhere the court is, except the lesson (it stops at the case file). */
export const hearingOn = (run: Pick<Run, 'caseId' | 'cs'>): boolean => courtOn(run) && run.caseId !== TRAINING_CASE.id;

const pick = <T,>(rng: Rng, items: readonly T[], weights: readonly number[]): T => {
  let x = rng.next() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < items.length; i++) {
    x -= weights[i];
    if (x < 0) return items[i];
  }
  return items[items.length - 1];
};

export const randomBlood = (rng: Rng): Blood => pick(rng, BLOODS, BLOOD_SHARE);

export function randomModus(rng: Rng): Modus {
  const m = BALANCE.court.modus;
  return {
    gloves: rng.chance(m.gloves),
    entry: pick<Entry>(rng, ['key', 'pick', 'force'], m.entry),
    habits: rng.shuffle(SCENE_KINDS).slice(0, 2),
  };
}

/** A piece of furniture as the case remembers it. */
export const pieceRef = (p: { id?: string; kind?: string; x: number; y: number; w: number; h: number; side: ScenePiece['side']; roomId: number }): ScenePiece =>
  ({ kind: p.kind ?? p.id!, x: p.x, y: p.y, w: p.w, h: p.h, side: p.side, roomId: p.roomId });

export const samePiece = (a: ScenePiece, b: ScenePiece) => a.kind === b.kind && a.x === b.x && a.y === b.y;

/** Floor tiles right beside a piece of furniture (not diagonally): where a man stands to touch it. */
export function beside(house: House, p: ScenePiece): Point[] {
  const out: Point[] = [];
  for (let y = p.y - 1; y <= p.y + p.h; y++) {
    for (let x = p.x - 1; x <= p.x + p.w; x++) {
      const inside = x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h;
      const corner = (x < p.x || x >= p.x + p.w) && (y < p.y || y >= p.y + p.h);
      if (!inside && !corner && isWalkable(house, x, y)) out.push({ x, y });
    }
  }
  return out;
}

/** Everything in a house the morning inspection can look at (rugs and doors aside). */
export function piecesOf(house: House): ScenePiece[] {
  return [
    ...house.decor.filter((d) => d.blocks && d.id !== 'rug' && d.id !== 'door').map((d) => pieceRef(d)),
    ...house.spots.filter((s) => s.furniture !== 'door').map((s) => pieceRef({ kind: s.furniture, x: s.x, y: s.y, w: s.w, h: s.h, side: s.side, roomId: s.roomId })),
  ];
}

export const pieceName = (p: ScenePiece) => PIECE_NAMES[p.kind] ?? p.kind;

/** What he does tonight before leaving: one of his habits if the house has the furniture for it, else anything it has. */
export function pickScene(rng: Rng, house: House, mo: Modus, taken: readonly string[] = [], power = true): Scene | null {
  const all = SCENE_KINDS;
  // With the power cut at the breaker there's nothing left to switch off.
  const can = (k: SceneKind) => power || k !== 'switch';
  const order = [...rng.shuffle(mo.habits), ...rng.shuffle(all.filter((k) => !mo.habits.includes(k)))].filter(can);
  for (const kind of order) {
    const options = house.decor
      .filter((d) => d.blocks && SCENE_PIECES[kind].includes(d.id))
      .map((d) => pieceRef(d))
      .map((piece) => ({ piece, adj: beside(house, piece) }))
      .filter((o) => o.adj.length > 0);
    if (!options.length) continue;
    const { piece, adj } = rng.pick(options);
    const left = TROPHY_ITEMS.filter((t) => !taken.includes(t));
    return { kind, piece, adj, ...(kind === 'trophy' ? { item: rng.pick(left.length ? left : TROPHY_ITEMS) } : {}) };
  }
  return null;
}

/** The victim's blood group tonight: never his (or a saliva trace would say nothing). */
export function victimBlood(rng: Rng, his: Blood): Blood {
  return pick(rng, BLOODS.filter((b) => b !== his), BLOODS.map((b, i) => (b === his ? 0 : BLOOD_SHARE[i])).filter((w) => w > 0));
}

/**
 * How a mark is re-checked today, years after that night (the dive is the past): `stored` — the police
 * took it then and it lies in the evidence store; `paper` — paper keeps a print for decades; `inside` —
 * under a lid, out of the duster's way; `surface` — what is touched and wiped every day.
 */
type Keep = 'stored' | 'paper' | 'inside' | 'surface' | 'family';
const keepOf = (piece: ScenePiece, scene: Scene | null, handled?: Handled): Keep => {
  const his = scene && samePiece(scene.piece, piece);
  if (his && (scene.kind === 'drink' || scene.kind === 'smoke' || scene.kind === 'fridge')) return 'stored';
  // Her small things the family took and kept (a photo, letters, a radio); the rest stayed with the house.
  if (handled) return FAMILY_KEEPS.includes(handled.kind) ? 'family' : 'surface';
  return piece.kind === 'bookshelf' ? 'paper' : piece.kind === 'piano' ? 'inside' : 'surface';
};
const FAMILY_KEEPS: readonly string[] = ['radio', 'alarm', 'photo', 'letters', 'perfume'];
const LOST: Record<Keep, readonly string[]> = {
  family: ['родные раздали её вещи после похорон; где они теперь — никто не знает.', 'вещи жертвы родные хранили в сыром подвале: пригодных следов не осталось.'],
  stored: ['в описи вещдоков значится, но коробки в хранилище нет: списали при переезде архива.'],
  paper: ['книг на полке давно нет: новые хозяева их раздали.', 'с тех пор полку перебрали, книги протирали. Пригодных следов не осталось.'],
  inside: ['инструмент продали вместе с домом; где он теперь — неизвестно.', 'с тех пор инструмент настраивали, клавиши чистили. Пригодных следов не осталось.'],
  surface: ['с тех пор здесь делали ремонт. Пригодных следов не осталось.', 'этой вещи в доме уже нет: новые хозяева её выбросили.'],
};

/**
 * After the arsonist's fire (a convention, not a lab manual): anything living — saliva, blood, hair, the
 * wool off a glove — is gone with the room. A print lasts only on metal, glass and china: under the soot,
 * on what the fire investigators took away that night.
 */
const FIREPROOF_LURES: readonly string[] = ['tap', 'alarm', 'gap', 'photo', 'perfume', 'flowers'];
/** Furniture that stands the fire: blackened, not burnt. */
const FIREPROOF_PIECES: ReadonlySet<string> = new Set([
  'sink', 'basin', 'bathtub', 'shower', 'toilet', 'stove', 'fridge', 'washer', 'boiler', 'pipes', 'radiator', 'fireplace', 'mirror', 'aquarium', 'bucket', 'bike',
]);
const BURNT_TEXT = 'выгорело дотла. Следов не осталось.';
const SOOTED_TEXT = 'всё в копоти. Пригодных следов нет.';

/** The fire reached this piece: one of its tiles, or the floor beside it, caught before the firemen came. */
export function pieceBurnt(house: House, fire: readonly (readonly number[])[], p: ScenePiece): boolean {
  const caught = (x: number, y: number) => (fire[y]?.[x] ?? -1) >= 0;
  for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) if (caught(x, y)) return true;
  return beside(house, p).some((t) => caught(t.x, t.y));
}

/** What the lab says about a piece the fire reached (no habit scene on a fire night: he was out at once). */
function examineBurnt(cs: CaseState, piece: ScenePiece, base: Omit<LabResult, 'kind' | 'text'>, rng: Rng | undefined, handled: readonly Handled[]): LabResult {
  const hand = handled.find((x) => samePiece(x.piece, piece));
  const sooted = FIREPROOF_PIECES.has(piece.kind) ? SOOTED_TEXT : BURNT_TEXT;
  if (!hand || !cs.mo || hand.after === 'gone' || (hand.act === 'brush' && hand.kind !== 'chair') || !FIREPROOF_LURES.includes(hand.kind)) {
    return { ...base, kind: 'none', text: hand && FIREPROOF_LURES.includes(hand.kind) ? SOOTED_TEXT : sooted };
  }
  const where = LURE_WHERE[hand.kind];
  // The glove's wool burnt with everything else; a smudge in soot says nothing.
  if (cs.mo.gloves) return { ...base, kind: 'none', text: `${where} — под копотью ничего, кроме смазанных пятен. Пригодных отпечатков нет.` };
  // Taken that night by the fire investigators: it lies in the evidence store.
  if (rng && !rng.chance(BALANCE.court.keepTrace.stored)) return { ...base, kind: 'none', lost: true, text: LOST.stored[0] };
  return { ...base, kind: 'print', text: `${where} — под копотью пригодный отпечаток пальца: вещь изъяли с пожарища в ту же ночь. Жертве не принадлежит, в картотеке совпадений нет. Пригоден для сравнения.` };
}

/**
 * The lab's answer about one marked piece of that house, re-checked today. With `rng` a trace may not
 * have lasted (BALANCE.court.keepTrace); without it (tests, old saves) everything is still there.
 * `burnt`: the arsonist's fire reached it (examineBurnt).
 */
export function examine(
  cs: CaseState, night: number, piece: ScenePiece, room: string, scene: Scene | null, victim: Blood, id: number, rng?: Rng, handled: readonly Handled[] = [], burnt = false,
): LabResult {
  const object = pieceName(piece);
  const base = { id, night, object, room };
  if (burnt) return examineBurnt(cs, piece, base, rng, handled);
  const hand = scene && samePiece(scene.piece, piece) ? undefined : handled.find((x) => samePiece(x.piece, piece));
  // A trophy is the family's word in the old file: it lasts. Anything else may not have — except, in the
  // lesson, the place of his ritual: the lesson shows what a mark is for before it shows marks going to waste.
  const ritual = Boolean(scene && samePiece(scene.piece, piece));
  if (rng && !(scene?.kind === 'trophy' && ritual) && !(cs.lesson && ritual)) {
    const keep = keepOf(piece, scene, hand);
    if (!rng.chance(BALANCE.court.keepTrace[keep])) return { ...base, kind: 'none', lost: true, text: rng.pick(LOST[keep]) };
  }
  const mo = cs.mo;
  const his = cs.bloods?.[cs.killerIndex];
  const kit = cs.kit ?? [];
  const rh = kit.includes('rhesus') ? rhOf(cs, cs.killerIndex) : undefined;
  const group = `группа крови ${his}${rh ? `, резус ${rhWord(rh)}` : ''}`;
  if (hand && mo) {
    // Something about the house he handled on his way (core/lures.ts).
    if (hand.after === 'gone') return { ...base, kind: 'none', text: 'в пыли на столе — чистый прямоугольник: лежавшие тут бумаги унесли. Отпечатков нет.' };
    // Knocked with a shoulder in passing: no hand ever touched it.
    if (hand.act === 'brush' && hand.kind !== 'chair') {
      return { ...base, kind: 'none', text: 'вещь сбита с места, но отпечатков на ней нет — задели плечом или локтем.' };
    }
    const where = LURE_WHERE[hand.kind];
    // The radio: the neighbours heard it play late — it was pulled out after.
    const after = hand.kind === 'radio' ? ' Приёмник выдернут из розетки, а соседи слышали его до поздней ночи: выключали уже после.' : '';
    const timed = after ? { timed: true } : {};
    return mo.gloves
      ? { ...base, kind: 'fiber', text: `${where} — отпечатков нет; смазанный след ткани и ворсинка серой шерсти. Брались в перчатке.${after}${kit.includes('wool') ? ' Ворсинки оставлены для сравнения с одеждой.' : ''}`, ...(kit.includes('wool') ? { wool: true } : {}), ...timed }
      : { ...base, kind: 'print', text: `${where} — пригодный отпечаток пальца. Жертве не принадлежит, в картотеке совпадений нет.${after} Пригоден для сравнения.`, ...timed };
  }
  if (scene && mo && samePiece(scene.piece, piece)) {
    // What he touched with his hand: a print, or wool from the glove.
    const touched: Partial<Record<SceneKind, [where: string, gloved: string]>> = {
      switch: [piece.kind === 'tv' ? 'на кнопке питания' : 'на выключателе', 'отпечатков нет — смазанный след ткани и две ворсинки серой шерсти грубой вязки. Брались в перчатке.'],
      book: ['на обложке одной из книг', 'отпечатков нет; на корешке одной книги — две ворсинки серой шерсти. Книга стоит не вровень с соседними: её доставали.'],
      mirror: ['на стекле, у самой рамы', 'на раме — смазанный след ткани и ворсинка серой шерсти. Брались в перчатке.'],
      piano: ['на клавише, поверх пыли', 'крышка поднята, на одной клавише пыль стёрта, отпечатков нет — ворсинки серой шерсти. Нажимали в перчатке.'],
    };
    const t = touched[scene.kind];
    if (t) {
      // The switch was turned off after: that ties what is on it to the night.
      const after = scene.kind === 'switch'
        ? piece.kind === 'tv' ? ' Телевизор выключен кнопкой, а пульт — в руке жертвы: выключали уже после.' : ' Свет погашен, а жертву нашли в кресле под лампой: гасили уже после.'
        : '';
      const timed = after ? { timed: true } : {};
      return mo.gloves
        ? { ...base, kind: 'fiber', text: `${t[1]}${after}${kit.includes('wool') ? ' Ворсинки оставлены для сравнения с одеждой.' : ''}`, ...(kit.includes('wool') ? { wool: true } : {}), ...timed }
        : { ...base, kind: 'print', text: `${t[0]} — пригодный отпечаток пальца. Жертве не принадлежит, в картотеке совпадений нет.${after} Пригоден для сравнения.`, ...timed };
    }
    if (scene.kind === 'drink' && his) {
      return { ...base, kind: 'saliva', blood: his, ...(rh ? { rh } : {}), text: `стакан с края изъяли тогда и сохранили. Новый анализ: на кромке слюна, ${group}; у жертвы — ${victim}. Отпечатки на стекле смыты водой.` };
    }
    if (scene.kind === 'smoke' && his) {
      return { ...base, kind: 'saliva', blood: his, ...(rh ? { rh } : {}), text: `окурок ${piece.kind === 'balcony' ? 'с порога' : 'с подоконника'} изъяли тогда: в доме никто не курил. Новый анализ: слюна, ${group}; у жертвы — ${victim}.` };
    }
    if (scene.kind === 'fridge' && his) {
      return { ...base, kind: 'saliva', blood: his, ...(rh ? { rh } : {}), text: `ручка была обтёрта; початую бутылку молока изъяли тогда. Новый анализ: на горлышке слюна, ${group}; у жертвы — ${victim}.` };
    }
    if (scene.kind === 'trophy') {
      return { ...base, kind: 'trophy', item: scene.item, text: `пригодных отпечатков нет. В пыли — чистый след. Родные хватились: отсюда унесли ${scene.item}.` };
    }
  }
  const text = CLOTH_PIECES.has(piece.kind) ? 'волокна и волосы — только жертвы.'
    : ['window', 'curtain', 'balcony'].includes(piece.kind) ? 'закрыто изнутри. Следов взлома нет.'
    : 'отпечатки только жертвы.';
  return { ...base, kind: 'none', text };
}

/** The room a piece stands in, as the papers name it. */
export const roomName = (house: House, p: ScenePiece) => ROOM_NAMES[house.rooms[p.roomId]?.type] ?? '';

/** He did his thing in tonight's house: the case keeps it (the lab and a search need it). */
export function recordScene(cs: CaseState, night: number, house: House, scene: Scene, victim: Blood): void {
  const lab = (cs.lab ??= { scenes: [], results: [] });
  if (lab.scenes.some((t) => t.night === night)) return;
  lab.scenes.push({ night, kind: scene.kind, object: pieceName(scene.piece), room: roomName(house, scene.piece), victim, ...(scene.item ? { item: scene.item } : {}) });
}

/** The dive's marks go to the lab: one answer per piece, re-checked today, kept by the case. `fire`: the arsonist's (fire.ts times). */
export function sendToLab(
  cs: CaseState, night: number, house: House, scene: Scene | null, victim: Blood, pieces: readonly ScenePiece[], rng?: Rng, handled: readonly Handled[] = [],
  fire: readonly (readonly number[])[] | null = null,
): LabResult[] {
  const lab = (cs.lab ??= { scenes: [], results: [] });
  const out = pieces.map((p, i) =>
    examine(cs, night, p, roomName(house, p), scene, victim, lab.results.length + i, rng?.fork(`keep-${night}-${i}`), handled, Boolean(fire && pieceBurnt(house, fire, p))));
  lab.results.push(...out);
  return out;
}

/** How likely a search of his home still finds a thing he kept, with him this alarmed. */
export function keepChance(alert: number): number {
  const c = BALANCE.court;
  return Math.max(c.keepMin, c.keep - Math.max(0, alert) * c.keepPerAlert);
}

/** Things he took from the houses so far (what a search of his home can find). */
export const trophiesTaken = (cs: CaseState) => (cs.lab?.scenes ?? []).filter((t) => t.kind === 'trophy' && t.item);

/** A person's rhesus factor (old saves have none: positive, like most). */
export const rhOf = (cs: CaseState, index: number): Rh => cs.rh?.[index] ?? '+';
/** «положительный» / «отрицательный»: a sign reads badly next to a dash. */
export const rhWord = (rh: Rh) => (rh === '−' ? 'отрицательный' : 'положительный');

/** How many envelopes go to the lab in the morning (the third one is an upgrade, data/lab.ts). */
export const envelopesOf = (cs: CaseState) => BALANCE.court.envelopes + ((cs.kit ?? []).includes('envelope') ? 1 : 0);

/** Foreign traces the lab found so far: what a sample can be compared with (wool only with the upgrade). */
export const comparable = (cs: CaseState) => (cs.lab?.results ?? []).filter((x) => x.kind === 'print' || x.kind === 'saliva' || (x.kind === 'fiber' && x.wool));

/** Does this person's sample match a trace? A print and his wool name one man; saliva names a blood group (and rhesus). */
export function traceMatch(cs: CaseState, index: number, x: LabResult): boolean {
  if (x.kind === 'print') return index === cs.killerIndex;
  if (x.kind === 'fiber') return Boolean(x.wool) && index === cs.killerIndex;
  if (x.kind === 'saliva') return cs.bloods?.[index] === x.blood && (!x.rh || rhOf(cs, index) === x.rh);
  return false;
}

/** How a saliva trace reads: «группа II» or «группа II, резус −». */
export const salivaGroup = (x: LabResult) => `группа ${x.blood}${x.rh ? `, резус ${rhWord(x.rh)}` : ''}`;
/** How common a saliva trace's owner is. */
export const salivaHow = (x: LabResult) => (x.rh === '−' ? 'редкая' : BLOOD_HOW[x.blood!]);

/** What comparing this person's sample with every foreign trace says, line by line. */
export function compareLines(cs: CaseState, index: number): { text: string; match: boolean; at: string }[] {
  return comparable(cs).map((x) => {
    const match = traceMatch(cs, index, x);
    const at = `${x.object.toLowerCase()} (погружение ${x.night})`;
    const text = x.kind === 'print'
      ? `Отпечаток: ${at} — ${match ? 'совпадает' : 'не совпадает'}.`
      : x.kind === 'fiber'
        ? `Ворсинки: ${at} — ${match ? 'та же шерсть' : 'другая шерсть'}.`
        : `Слюна: ${at}, ${salivaGroup(x)} — ${match ? `совпадает; такая ${salivaHow(x)}` : 'не совпадает'}.`;
    return { text, match, at };
  });
}

/** What was seized at this person's home besides the weapon, in short (for the case's last page). */
export function haulOf(cs: CaseState, index: number): string[] {
  const out: string[] = [];
  if ((cs.seized?.gloves ?? []).includes(index)) out.push('шерстяные перчатки');
  if (cs.mo && (cs.seized?.tools ?? []).includes(index)) out.push(ENTRY_TOOL[cs.mo.entry].tool);
  out.push(...(cs.seized?.items?.[index] ?? []).map(trophyName));
  return out;
}

/** The sample's paper: blood group and prints, and how they compare with what the lab holds. */
export function sampleText(cs: CaseState, index: number): string {
  const s = cs.suspects[index];
  const kit = cs.kit ?? [];
  const head = forPerson(`{его|её} стакан со стойки кафе — группа крови ${cs.bloods?.[index] ?? '?'}${kit.includes('rhesus') ? `, резус ${rhWord(rhOf(cs, index))}` : ''}, отпечатки пальцев сняты${kit.includes('wool') ? ', с рукава взята нитка' : ''}.`, s);
  const traces = comparable(cs);
  if (!traces.length) return `${head} Сравнивать пока не с чем: ни чужих отпечатков, ни слюны с мест нет.`;
  // One line per kind of trace (and per blood group): where it was found, and whether it is this person's.
  const groups = new Map<string, { what: string; at: string[]; match: boolean; how?: string }>();
  for (const x of traces) {
    const key = x.kind === 'saliva' ? `saliva-${x.blood}${x.rh ?? ''}` : x.kind;
    const match = traceMatch(cs, index, x);
    const what = x.kind === 'print' ? 'Чужие отпечатки' : x.kind === 'fiber' ? 'Ворсинки шерсти' : `Слюна, ${salivaGroup(x)}`;
    const g = groups.get(key) ?? { what, at: [], match, how: x.kind === 'saliva' ? salivaHow(x) : undefined };
    g.at.push(`${x.object.toLowerCase()} (погружение ${x.night})`);
    groups.set(key, g);
  }
  const lines = [...groups.values()].map((g) => `${g.what} — ${g.at.join(', ')}: ${g.match ? (g.how ? `совпадает; такая группа ${g.how}` : 'совпадают') : g.how ? 'не совпадает' : 'не совпадают'}.`);
  return `${head} ${lines.join(' ')}`;
}

/** One piece of evidence the court would take for a question: found against this person, or not (yet). */
export interface Proof {
  text: string;
  ok: boolean;
  /** What it weighs in court when proven (BALANCE.court.weights). */
  weight?: number;
  /** In a word, for the reward: «отпечаток совпал». */
  credit?: string;
  /** Proofs of one kind: the first weighs in full, every next one adds `more`. */
  group?: string;
  /**
   * It proves the deed, not just that he was there: the weapon, her things at his home, a slip, a trace
   * tied to the night (the tools that opened the doors only show how he got in). Without one of these the court goes no further than a deal.
   */
  act?: boolean;
  /** The murder it belongs to (none: it bears on every one — the weapon, the tools). */
  night?: number;
  /** It shows he was in that house (his print, his wool). */
  there?: boolean;
  /** What it proves of the episode, in a few words. */
  why?: string;
  /**
   * Talk, not a thing: no alibi, a lie the archive caught, the street he lived on. It adds weight, but on
   * talk alone nobody is charged — a deal needs at least one thing (a trace, a paper, a tool, her things).
   */
  soft?: boolean;
}

/** One thing a question needs; any of its proofs answers it. */
export interface Need {
  /** Shown when a question needs more than one thing (opportunity: where he was, and how he got in). */
  label?: string;
  ok: boolean;
  proofs: Proof[];
}

export interface Pillar {
  id: PillarId;
  name: string;
  ask: string;
  /** Something here is proven. */
  ok: boolean;
  needs: Need[];
  /** What the proven part weighs. */
  weight: number;
  /** Something here proves the deed (Proof.act). */
  act: boolean;
}

/**
 * How he got in, as the victim's door showed it (`door`), what of his matches it (`tool`), and how it
 * matches once found at his home (`match`).
 */
export const ENTRY_TOOL: Record<Entry, { door: string; tool: string; match: string }> = {
  key: { door: 'дверь открыта ключом', tool: 'связка чужих ключей', match: 'один подошёл к замку жертвы' },
  pick: { door: 'замок вскрыт отмычкой', tool: 'набор отмычек', match: 'царапины на замке — от таких же' },
  force: { door: 'дверь выбита ногой, на полотне след ботинка', tool: 'ботинки', match: 'рисунок подошвы — как на двери' },
};

/** Things he took that the families reported missing (the lab's paper names them): only those can be identified. */
export const missingItems = (cs: CaseState) => (cs.lab?.results ?? []).filter((x) => x.kind === 'trophy' && x.item);

/** The court's four questions about one person, as the case stands now. */
export function courtCase(cs: CaseState, run: { interrogated: number[]; searched: number[] }, index: number): Pillar[] {
  const s = cs.suspects[index];
  const say = (t: string) => forPerson(t, s);
  const need = (proofs: Proof[], label?: string): Need => ({ label, ok: proofs.some((p) => p.ok), proofs });
  const asked = run.interrogated.includes(index);
  const searched = run.searched.includes(index);
  const cleared = isCleared(cs, index);
  const story = cs.stories?.[index];
  const sampled = (cs.samples ?? []).includes(index);
  const mo = cs.mo;
  // Taken from his home without a warrant: the court won't take it.
  const lawless = (cs.warrant?.illegal ?? []).includes(index);
  const basis = cs.warrant?.used[index];
  const NO = ' — изъято без ордера, суд не примет';

  // Opportunity: no alibi for that night, and a way into the house.
  const W = BALANCE.court.weights;
  // The archive (core/day.ts askArchive): his story refuted by the papers of those years; the street he lived on.
  const filed = (cs.archive ?? []).filter((f) => f.who === index);
  const lie = filed.find((f) => f.lie)?.lie;
  const near = filed.find((f) => f.near)?.near;
  const where: Proof = cleared
    ? { text: say('алиби подтверждено: {его|её} там не было'), ok: false }
    : lie
      ? { text: say(`солгал{|а} следствию о ночи ${nthMurder(lie)}: архив опроверг {его|её} историю`), ok: true, weight: W.lie, credit: say('солгал{|а} о том, где {был|была}'), soft: true }
    : asked
      ? { text: story ? say('алиби нет: история, которую никто не подтвердил') : say('алиби нет'), ok: true, weight: W.alibi, credit: 'алиби нет', soft: true }
      : { text: say('{его|её} не допрашивали'), ok: false };
  // A witness of the old file picked him out of six photos: by the house that night — as he remembers it now.
  const seenBy: Proof[] = pickedBy(cs, index).map((l) => {
    const w = witnessOf(l.who);
    const text = forPerson(`${w?.short ?? l.who.toLowerCase()} опознал{|а} по фото: видел{|а} у дома в ночь убийства (погружение ${l.night})${l.blind ? ', хотя тогда лица не разглядел{|а}' : ''}`, w ?? {});
    return { text, ok: true, weight: W.ident, credit: 'опознание по фото', group: 'ident', soft: true };
  });
  const way: Proof[] = [];
  if (mo) {
    const tools = (cs.seized?.tools ?? []).includes(index);
    const t = ENTRY_TOOL[mo.entry];
    way.push({ text: tools ? say(`${t.door}; у {него|неё} дома — ${t.tool}: ${t.match}${lawless ? NO : ''}`) : say(`${t.door}; ${t.tool} у {него|неё} ${searched ? 'обыск не нашёл' : 'не искали'}`), ok: tools && !lawless, weight: W[mo.entry], credit: say(`${t.tool} у {него|неё} дома`) });
  }

  // Link: the victims' own papers name this person, or their things are at this person's home.
  const hinted = papers(cs).filter((e) => e.kind === 'hint' && e.about === index);
  const held = cs.seized?.items?.[index] ?? [];
  const missing = missingItems(cs);
  const link: Proof[] = [
    hinted.length ? { text: `бумаги жертв: ${hinted.map((e) => e.title.toLowerCase()).join(', ')}`, ok: true, weight: W.papers, credit: say('бумаги жертв называют {его|её}') } : { text: say('бумаги жертв, где {он назван|она названа}'), ok: false },
    ...(near ? [{ text: say(`в годы убийств жил{|а} или работал{|а} рядом с жертвой (погружение ${near}) — по архиву`), ok: true, weight: W.near, credit: say('жил{|а} рядом с жертвой'), soft: true }] : []),
    ...missing.map((x) => ({ text: `${trophyName(x.item!)} (погружение ${x.night})${held.includes(x.item!) ? say(' — у {него|неё} дома') + (lawless ? NO : '') : ''}`, ok: held.includes(x.item!) && !lawless, weight: W.trophy, credit: say(`${trophyName(x.item!)} жертвы у {него|неё} дома`), group: 'trophy', act: true, night: x.night, why: say(`${trophyName(x.item!)} жертвы у {него|неё} дома`) })),
    // He let slip in the interrogation room what only the man who was there knows (core/interrogation.ts).
    ...(cs.room?.[index]?.slip ? [{ text: say(`на допросе проговорил{ся|ась}: знал{|а}, что ${cs.room[index].slip!.fact} — в том, что публиковали, этого не было`), ok: true, weight: W.slip, credit: say('проговорил{ся|ась} на допросе'), act: true, night: cs.room[index].slip!.night, why: say('проговорил{ся|ась} на допросе') }] : []),
    // Found at his home, but nobody has said yet whose it was.
    ...held.filter((it) => !missing.some((x) => x.item === it)).map((it) => ({ text: say(`${trophyName(it)} — у {него|неё} дома, чьё — неизвестно`), ok: false })),
  ];

  // A trace of his body on the scene: his print, saliva of his group, the gloves that left the wool.
  const trace: Proof[] = [];
  for (const x of cs.lab?.results ?? []) {
    const at = `${x.object.toLowerCase()} (погружение ${x.night})`;
    // A print tied to the night proves the deed; anywhere else — only that he has been in the house.
    const when = x.timed ? ', оставлен в ночь убийства' : say(': бывал{|а} в доме, когда — неизвестно');
    if (x.kind === 'print') trace.push({ text: `отпечаток: ${at}${sampled ? (index === cs.killerIndex ? ` — совпал${when}` : ' — не совпал') : ''}`, ok: sampled && index === cs.killerIndex, weight: x.timed ? W.print : W.printSeen, credit: `отпечаток совпал${x.timed ? ', оставлен в ночь убийства' : ''} (${x.object.toLowerCase()}, погружение ${x.night})`, group: 'print', act: Boolean(x.timed), night: x.night, there: true, why: 'отпечаток, оставленный в ночь убийства' });
    else if (x.kind === 'saliva') trace.push({ text: `слюна, ${salivaGroup(x)}: ${at}${sampled ? (traceMatch(cs, index, x) ? ' — та же' : ' — другая') : ''}`, ok: sampled && traceMatch(cs, index, x), weight: x.rh ? W.salivaRh : W.saliva, credit: `слюна ${x.rh ? 'той же группы и резуса' : 'той же группы'} (${x.object.toLowerCase()}, погружение ${x.night})`, group: 'saliva' });
    else if (x.kind === 'fiber') {
      const gloves = (cs.seized?.gloves ?? []).includes(index);
      const thread = sampled && traceMatch(cs, index, x);
      trace.push({ text: say(`ворсинки серой шерсти: ${at}${gloves ? ` — перчатки найдены${lawless ? NO : ''}` : ''}${thread ? ' — как нитка с {его|её} рукава' : ''}`), ok: (gloves && !lawless) || thread, weight: W.fiber, credit: say(`${gloves && !lawless ? 'шерсть от {его|её} перчаток' : 'шерсть как нитка с {его|её} рукава'} (${x.object.toLowerCase()}, погружение ${x.night})`), group: 'fiber', act: Boolean(x.timed), night: x.night, there: true, why: 'шерсть, оставленная в ночь убийства' });
    }
  }
  if (!trace.length) trace.push({ text: 'с мест — ни одного чужого следа', ok: false });

  const weapon: Proof = weaponAt(cs, index)
    ? lawless
      ? { text: say(`${(TRAITS.tool[cs.killer.tool]?.name ?? 'орудие').toLowerCase()} — у {него|неё} дома${NO}`), ok: false }
      : { text: say(`${(TRAITS.tool[cs.killer.tool]?.name ?? 'орудие').toLowerCase()} — у {него|неё} дома; обыск по ордеру${basis?.length ? `, основания: ${[...new Set(basis)].join(', ')}` : ''}`), ok: true, weight: W.weapon, credit: say(`${(TRAITS.tool[cs.killer.tool]?.name ?? 'орудие').toLowerCase()} найден у {него|неё}, форма ран совпала`), act: true, why: 'орудие, форма ран совпала' }
    : { text: searched ? 'обыск орудия не нашёл' : say('орудие — у {него|неё} дома не искали'), ok: false };
  // Emma on the seized weapon: a victim's blood still in its seams ties it to that murder.
  const victimOf = (n: number) => cs.lab?.scenes.find((t) => t.night === n)?.victim;
  const blood: Proof[] = weapon.ok
    ? (cs.seized?.blood?.[index] ?? []).map((n) => ({ text: `на орудии кровь группы ${victimOf(n)}, как у жертвы (погружение ${n})`, ok: true, weight: W.blood, credit: `кровь жертвы на орудии (погружение ${n})`, group: 'blood', act: true, night: n, why: `кровь группы ${victimOf(n)} на орудии` }))
    : [];

  const needs: Record<PillarId, Need[]> = {
    opportunity: [need([where, ...seenBy], 'Где был' + say('{|а}') + ' в ночь убийства'), need(way, 'Как попал' + say('{|а}') + ' в дом')],
    link: [need(link)],
    physical: [need(trace)],
    weapon: [need([weapon, ...blood])],
  };
  // What each proven thing weighs: a second one of a kind only confirms the first.
  const seen = new Set<string>();
  for (const pf of [where, ...seenBy, ...way, ...link, ...trace, weapon, ...blood]) {
    if (!pf.ok || !pf.weight) continue;
    if (pf.group && seen.has(pf.group)) pf.weight = W.more;
    if (pf.group) seen.add(pf.group);
  }
  const weightOf = (ns: Need[]) => ns.flatMap((n) => n.proofs).reduce((a, x) => a + (x.ok ? x.weight ?? 0 : 0), 0);
  const actOf = (ns: Need[]) => ns.some((n) => n.proofs.some((x) => x.ok && x.act));
  return PILLARS.map((p) => ({ ...p, ask: say(p.ask), needs: needs[p.id], ok: needs[p.id].some((n) => n.ok), weight: weightOf(needs[p.id]), act: actOf(needs[p.id]) }));
}

/** What the case against this person weighs (BALANCE.court.weights): the sum of everything proven. */
export function courtScore(cs: CaseState, run: { interrogated: number[]; searched: number[] }, index: number): number {
  return courtCase(cs, run, index).reduce((a, p) => a + p.weight, 0);
}

/** Everything proven, heaviest first: what the reward credits (verdict). */
export function credits(cs: CaseState, run: { interrogated: number[]; searched: number[] }, index: number): { text: string; weight: number }[] {
  return courtCase(cs, run, index)
    .flatMap((p) => p.needs.flatMap((n) => n.proofs))
    .filter((x) => x.ok && x.weight)
    .map((x) => ({ text: x.credit ?? x.text, weight: x.weight! }))
    .sort((a, b) => b.weight - a.weight);
}

/** The case's credits as rows: the four heaviest one by one, the rest together. */
export function creditRows(list: readonly { text: string; weight: number }[], keep = 4): { text: string; weight: number }[] {
  if (list.length <= keep + 1) return [...list];
  const tail = list.slice(keep);
  return [...list.slice(0, keep), { text: `и ещё ${tail.length}: подтверждают сказанное`, weight: tail.reduce((a, y) => a + y.weight, 0) }];
}

/**
 * What the court makes of it. Every murder is an episode, proven on its own, as courts do: `convicted` —
 * one episode proven (25 to life, the US way), `life` — two or more (three and more: with no parole). Nothing proven
 * but enough to show he was there — a deal on one episode (15 years); next to nothing — he walks.
 */
export type CourtOutcome = 'life' | 'convicted' | 'plea' | 'acquitted';

/** How an episode stands: `act` — the deed itself is proven; `sign` — he was there and it is his ritual, as in a proven one. */
export type EpisodeProof = 'act' | 'sign' | null;

/** One murder of the series, as the court sees it. */
export interface Episode {
  night: number;
  proof: EpisodeProof;
  /** Something of his was found there (a print, his wool): he was in that house. */
  there: boolean;
  /** What proves it, in a few words (empty when nothing does). */
  why: string;
  /** There is something tying it to that night, but nothing backs it up: a lead for the questioning, not a proof. */
  lead: boolean;
}

/**
 * The episodes against this person, one per murder. The deed is proven by what ties it to that night (the
 * victim's thing at his home, his slip about that house, a trace left that night) or to every one of them
 * (the weapon: it fits the wounds of any of them — a kind of tool, not this one — so only with his trace
 * in that house; alone, with nothing of the victims on it, it proves no episode). The tools that opened the doors show how he got in, not that
 * he killed. A house where only his print was found is proven by the
 * signature: the same ritual as in an episode proven outright.
 * One thing alone never proves a murder, as in real courts: a print or a trace only says he was in the house,
 * and it is a reason to question and search. The deed is proven when something ties it to that night AND at
 * least `corroborate` of the court's four questions stand on hard proof (not on «no alibi», a lie, a neighbour or a photo).
 */
export function episodes(cs: CaseState, run: { interrogated: number[]; searched: number[] }, index: number): Episode[] {
  const pillars = courtCase(cs, run, index);
  const proofs = pillars.flatMap((p) => p.needs.flatMap((n) => n.proofs)).filter((x) => x.ok);
  const standing = pillars.filter((p) => p.needs.some((n) => n.proofs.some((x) => x.ok && !x.soft))).length;
  const backed = standing >= BALANCE.court.episodes.corroborate;
  const all = proofs.filter((x) => x.act && x.night === undefined).map((x) => x.why ?? '');
  const scenes = cs.lab?.scenes ?? [];
  const out: Episode[] = [];
  for (let night = 1; night <= cs.night; night++) {
    const mine = proofs.filter((x) => x.night === night);
    const act = mine.filter((x) => x.act).map((x) => x.why ?? '');
    const there = mine.some((x) => x.there);
    // The weapon fits the wounds of any of them (a kind of blade, not one blade): with his trace in the house, that episode.
    const why = [...act, ...(there ? all.map((w) => forPerson(`${w} и {его|её} след в доме`, cs.suspects[index])) : [])].filter(Boolean);
    out.push({ night, proof: why.length && backed ? 'act' : null, there, why: backed ? why[0] ?? '' : '', lead: why.length > 0 && !backed });
  }
  // The signature: his trace in the house, and the same thing done as in a house where the deed is proven.
  const kindOf = (n: number) => scenes.find((t) => t.night === n)?.kind;
  for (const e of out) {
    if (e.proof || !e.there) continue;
    const twin = out.find((o) => o.proof === 'act' && kindOf(o.night) && kindOf(o.night) === kindOf(e.night));
    if (twin) Object.assign(e, { proof: 'sign', why: `тот же почерк, что в погружении ${twin.night}` });
  }
  return out;
}

/** What the court makes of this person's case as it stands, and how many murders of the series it proves. */
export function caseVerdict(cs: CaseState, run: { interrogated: number[]; searched: number[] }, index: number): { outcome: CourtOutcome; proven: number; total: number } {
  const eps = episodes(cs, run, index);
  const proven = eps.filter((e) => e.proof).length;
  const weight = courtScore(cs, run, index);
  const thing = courtCase(cs, run, index).some((p) => p.needs.some((n) => n.proofs.some((x) => x.ok && !x.soft)));
  const outcome: CourtOutcome = proven >= BALANCE.court.episodes.life ? 'life' : proven ? 'convicted' : thing && weight >= BALANCE.court.weigh.plea ? 'plea' : 'acquitted';
  return { outcome, proven, total: eps.length };
}

/** No parole: this many episodes proven and more. */
export const wholeLife = (proven: number) => proven >= BALANCE.court.episodes.noParole;

/** A conviction: the city calms down, the bureau's trust grows. */
export const convicted = (o: CourtOutcome | undefined) => o === 'life' || o === 'convicted';

/** «2 эпизода из 5». */
export function episodeWord(n: number, total?: number): string {
  const w = n % 10 === 1 && n % 100 !== 11 ? 'эпизод' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'эпизода' : 'эпизодов';
  return total === undefined ? `${n} ${w}` : `${n} ${w} из ${total}`;
}

/** The sentence, said after it (verdict screens). */
export const COURT_DONE: Record<CourtOutcome, [he: string, she: string]> = {
  life: ['пожизненное заключение', 'пожизненное заключение'],
  convicted: ['осуждён: от 25 лет до пожизненного', 'осуждена: от 25 лет до пожизненного'],
  plea: ['сделка, 15 лет — признал один эпизод', 'сделка, 15 лет — признала один эпизод'],
  acquitted: ['оправдан', 'оправдана'],
};

/** The forecast (court file, arrest). */
export const COURT_WORDS: Record<CourtOutcome, string> = {
  life: 'пожизненное',
  convicted: 'от 25 лет до пожизненного',
  plea: 'сделка, 15 лет',
  acquitted: 'оправдают',
};

/** The sentence with its episodes: «пожизненное без права на освобождение — доказано 3 эпизода из 5». */
export function sentence(o: CourtOutcome, proven: number, total: number, she = false): string {
  const done = o === 'life' && wholeLife(proven) ? 'пожизненное без права на освобождение' : COURT_DONE[o][she ? 1 : 0];
  return o === 'life' || o === 'convicted' ? `${done} — доказано ${episodeWord(proven, total)}` : done;
}

/** The sentence in a word, for a stamp. */
export const COURT_STAMP: Record<CourtOutcome, string> = {
  life: 'ПОЖИЗНЕННО',
  convicted: '20 ЛЕТ',
  plea: 'СДЕЛКА',
  acquitted: 'ОПРАВДАН',
};
