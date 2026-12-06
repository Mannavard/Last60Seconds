/**
 * «Знать ≠ доказать» (branch witness): how he works (his way in, gloves, what he does before leaving),
 * what the morning inspection sends to the lab, a sample taken from a person, and the court's four
 * questions. The dive names him to the agent; the court only counts what was proven.
 */
import { BALANCE } from '../data/balance';
import { BLOODS, BLOOD_HOW, BLOOD_SHARE, CLOTH_PIECES, PIECE_NAMES, PILLARS, SCENE_PIECES, TROPHY_ITEMS, type Blood, type Entry, type PillarId, type SceneKind, type ScenePiece } from '../data/court';
import { forPerson, hintsAt, isCleared, weaponAt, type CaseState } from './caseGen';
import { isWalkable } from './path';
import type { Rng } from './rng';
import type { House, Point } from './types';
import type { Run } from './run';
import { FINAL_CASE, TRAINING_CASE } from '../data/cases';
import { ROOM_NAMES } from '../data/rooms';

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
  item?: string;
}

/** The court is part of this case: not in the lesson, not in the last case (the one in the robe is you), not on an old save. */
export const courtOn = (run: Pick<Run, 'tutorial' | 'caseId' | 'cs'>): boolean =>
  !run.tutorial && run.caseId !== TRAINING_CASE.id && run.caseId !== FINAL_CASE.id && Boolean(run.cs.mo && run.cs.bloods);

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
  const all: SceneKind[] = ['switch', 'drink', 'smoke', 'trophy'];
  const m = BALANCE.court.modus;
  return {
    gloves: rng.chance(m.gloves),
    entry: pick<Entry>(rng, ['key', 'pick', 'force'], m.entry),
    habits: rng.shuffle(all).slice(0, 2),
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
  const all: SceneKind[] = ['switch', 'drink', 'smoke', 'trophy'];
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

/** The lab's answer about one piece of furniture from tonight's house. */
export function examine(cs: CaseState, night: number, piece: ScenePiece, room: string, scene: Scene | null, victim: Blood, id: number): LabResult {
  const object = pieceName(piece);
  const base = { id, night, object, room };
  const mo = cs.mo;
  const his = cs.bloods?.[cs.killerIndex];
  if (scene && mo && samePiece(scene.piece, piece)) {
    const where = piece.kind === 'tv' ? 'на кнопке питания' : 'на выключателе';
    if (scene.kind === 'switch') {
      return mo.gloves
        ? { ...base, kind: 'fiber', text: `${where} отпечатков нет — смазанный след ткани и две ворсинки серой шерсти грубой вязки. Брались в перчатке.` }
        : { ...base, kind: 'print', text: `${where} — пригодный отпечаток пальца. Жертве не принадлежит, в картотеке совпадений нет. Пригоден для сравнения.` };
    }
    if (scene.kind === 'drink' && his) {
      return { ...base, kind: 'saliva', blood: his, text: `на краю стоит стакан. На кромке слюна, группа крови ${his}; у жертвы — ${victim}. Отпечатки на стекле смыты водой.` };
    }
    if (scene.kind === 'smoke' && his) {
      return { ...base, kind: 'saliva', blood: his, text: `на подоконнике раздавлен окурок. Слюна, группа крови ${his}; у жертвы — ${victim}, и в доме никто не курил.` };
    }
    if (scene.kind === 'trophy') {
      return { ...base, kind: 'trophy', item: scene.item, text: `пригодных отпечатков нет. В пыли на крышке — чистый след. Родные хватились: отсюда унесли ${scene.item}.` };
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

/** The morning's envelopes go to the lab: one answer per piece, kept by the case. */
export function sendToLab(cs: CaseState, night: number, house: House, scene: Scene | null, victim: Blood, pieces: readonly ScenePiece[]): LabResult[] {
  const lab = (cs.lab ??= { scenes: [], results: [] });
  const out = pieces.map((p, i) => examine(cs, night, p, roomName(house, p), scene, victim, lab.results.length + i));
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

/** Foreign traces the lab found so far: what a sample can be compared with. */
export const comparable = (cs: CaseState) => (cs.lab?.results ?? []).filter((x) => x.kind === 'print' || x.kind === 'saliva');

/** What comparing this person's sample with every foreign trace says, line by line. */
export function compareLines(cs: CaseState, index: number): { text: string; match: boolean; at: string }[] {
  const blood = cs.bloods?.[index];
  return comparable(cs).map((x) => {
    const match = x.kind === 'print' ? index === cs.killerIndex : blood === x.blood;
    const at = `${x.object.toLowerCase()} (жертва ${x.night})`;
    const text = x.kind === 'print'
      ? `Отпечаток: ${at} — ${match ? 'совпадает' : 'не совпадает'}.`
      : `Слюна: ${at}, группа ${x.blood} — ${match ? `совпадает; такая ${BLOOD_HOW[x.blood!]}` : 'не совпадает'}.`;
    return { text, match, at };
  });
}

/** What was seized at this person's home besides the weapon, in short (for the case's last page). */
export function haulOf(cs: CaseState, index: number): string[] {
  const out: string[] = [];
  if ((cs.seized?.gloves ?? []).includes(index)) out.push('шерстяные перчатки');
  if ((cs.seized?.tools ?? []).includes(index)) out.push(cs.mo?.entry === 'key' ? 'связка чужих ключей' : 'набор отмычек');
  if ((cs.seized?.trophies ?? []).includes(index)) out.push('вещи убитых');
  return out;
}

/** The sample's paper: blood group and prints, and how they compare with what the lab holds. */
export function sampleText(cs: CaseState, index: number): string {
  const s = cs.suspects[index];
  const head = forPerson(`{его|её} стакан со стойки кафе — группа крови ${cs.bloods?.[index] ?? '?'}, отпечатки пальцев сняты.`, s);
  const traces = comparable(cs);
  if (!traces.length) return `${head} Сравнивать пока не с чем: ни чужих отпечатков, ни слюны с мест нет.`;
  // One line per kind of trace (and per blood group): where it was found, and whether it is this person's.
  const groups = new Map<string, { what: string; at: string[]; match: boolean; how?: string }>();
  for (const x of traces) {
    const key = x.kind === 'print' ? 'print' : `saliva-${x.blood}`;
    const match = x.kind === 'print' ? index === cs.killerIndex : cs.bloods?.[index] === x.blood;
    const g = groups.get(key) ?? { what: x.kind === 'print' ? 'Чужие отпечатки' : `Слюна, группа ${x.blood}`, at: [], match, how: x.kind === 'print' ? undefined : BLOOD_HOW[x.blood!] };
    g.at.push(`${x.object.toLowerCase()} (жертва ${x.night})`);
    groups.set(key, g);
  }
  const lines = [...groups.values()].map((g) => `${g.what} — ${g.at.join(', ')}: ${g.match ? (g.how ? `совпадает; такая группа ${g.how}` : 'совпадают') : g.how ? 'не совпадает' : 'не совпадают'}.`);
  return `${head} ${lines.join(' ')}`;
}

export interface Pillar {
  id: PillarId;
  name: string;
  ask: string;
  ok: boolean;
  /** What answers it, or why nothing does yet. */
  why: string;
}

/** The court's four questions about one person, as the case stands now. */
export function courtCase(cs: CaseState, run: { interrogated: number[]; searched: number[] }, index: number): Pillar[] {
  const s = cs.suspects[index];
  const say = (t: string) => forPerson(t, s);
  const asked = run.interrogated.includes(index);
  const cleared = isCleared(cs, index);
  const story = cs.stories?.[index];
  const sampled = (cs.samples ?? []).includes(index);
  const matches = sampled ? compareLines(cs, index).filter((l) => l.match) : [];
  const print = sampled && comparable(cs).some((x) => x.kind === 'print') && index === cs.killerIndex;
  const fibers = (cs.lab?.results ?? []).filter((x) => x.kind === 'fiber');
  const gloves = (cs.seized?.gloves ?? []).includes(index) && fibers.length > 0;
  const hints = hintsAt(cs, index);
  const trophies = (cs.seized?.trophies ?? []).includes(index);
  const tools = (cs.seized?.tools ?? []).includes(index);
  const foreign = comparable(cs).length + fibers.length;
  const answer: Record<PillarId, { ok: boolean; why: string }> = {
    opportunity: cleared
      ? { ok: false, why: say('алиби подтверждено: {его|её} там не было.') }
      : asked
        ? { ok: true, why: story ? say('на допросе — история, которую никто не подтвердил.') : say('на допросе: алиби нет.') }
        : { ok: false, why: say('{его|её} не допрашивали: где {он был|она была} той ночью — неизвестно.') },
    link: trophies
      ? { ok: true, why: say('у {него|неё} дома — вещи, унесённые из домов жертв.') }
      : hints > 0
        ? { ok: true, why: say(`на {него|неё} указывают бумаги по делу (${hints}).`) }
        : tools
          ? { ok: true, why: say(cs.mo?.entry === 'key' ? 'у {него|неё} — ключ от двери жертвы.' : 'у {него|неё} — отмычки, как те, что вскрыли замок.') }
          : { ok: false, why: 'ничто не связывает с убитыми.' },
    physical: print
      ? { ok: true, why: say('{его|её} отпечаток на месте преступления.') }
      : gloves
        ? { ok: true, why: say('у {него|неё} дома — шерстяные перчатки, ворсинки как на месте.') }
        : matches.length
          ? { ok: true, why: say(`группа крови совпала со следами на месте (${matches.length}).`) }
          : !foreign
            ? { ok: false, why: 'с мест преступления — ни одного чужого следа.' }
            : !comparable(cs).length
              ? { ok: false, why: say('с мест — только ворсинки от перчаток: без самих перчаток сравнивать не с чем.') }
            : sampled
              ? { ok: false, why: 'образец не совпал ни с одним следом.' }
              : { ok: false, why: say('с мест есть чужие следы — но {его|её} образца нет.') },
    weapon: weaponAt(cs, index)
      ? { ok: true, why: say('орудие найдено у {него|неё} дома.') }
      : run.searched.includes(index)
        ? { ok: false, why: 'обыск орудия не нашёл.' }
        : { ok: false, why: say('обыска не было. При аресте обыщут — найдут, если {он|она} не успел{|а} избавиться от орудия.') },
  };
  return PILLARS.map((p) => ({ ...p, ask: say(p.ask), ...answer[p.id] }));
}

/** How many of the court's questions are answered against this person (0..4). */
export function courtScore(cs: CaseState, run: { interrogated: number[]; searched: number[] }, index: number): number {
  return courtCase(cs, run, index).filter((p) => p.ok).length;
}

export type CourtOutcome = 'convicted' | 'plea' | 'acquitted';

/** What a court makes of so many answers. */
export function courtOutcome(score: number): CourtOutcome {
  const c = BALANCE.court;
  return score >= c.convict ? 'convicted' : score >= c.plea ? 'plea' : 'acquitted';
}

/** What the court did, said after it (verdict screens). */
export const COURT_DONE: Record<CourtOutcome, [he: string, she: string]> = {
  convicted: ['осуждён', 'осуждена'],
  plea: ['сделка, признал часть', 'сделка, признала часть'],
  acquitted: ['оправдан', 'оправдана'],
};

export const COURT_WORDS: Record<CourtOutcome, string> = {
  convicted: 'осудят',
  plea: 'сделка, признает часть',
  acquitted: 'оправдают',
};
