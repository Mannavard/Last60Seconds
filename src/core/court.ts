/**
 * «Знать ≠ доказать» (branch witness): how he works (his way in, gloves, what he does before leaving),
 * what the morning inspection sends to the lab, a sample taken from a person, and the court's four
 * questions. The dive names him to the agent; the court only counts what was proven.
 */
import { BALANCE } from '../data/balance';
import { BLOODS, BLOOD_HOW, BLOOD_SHARE, CLOTH_PIECES, PIECE_NAMES, PILLARS, SCENE_KINDS, SCENE_PIECES, TROPHY_ITEMS, trophyName, type Blood, type Entry, type PillarId, type SceneKind, type ScenePiece } from '../data/court';
import { forPerson, isCleared, papers, weaponAt, type CaseState } from './caseGen';
import { isWalkable } from './path';
import type { Rng } from './rng';
import type { House, Point } from './types';
import type { Run } from './run';
import { FINAL_CASE, TRAINING_CASE } from '../data/cases';
import { ROOM_NAMES } from '../data/rooms';
import { TRAITS } from '../data/traits';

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

/** The lab's answer about one piece of furniture from tonight's house. */
export function examine(cs: CaseState, night: number, piece: ScenePiece, room: string, scene: Scene | null, victim: Blood, id: number): LabResult {
  const object = pieceName(piece);
  const base = { id, night, object, room };
  const mo = cs.mo;
  const his = cs.bloods?.[cs.killerIndex];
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
      return mo.gloves
        ? { ...base, kind: 'fiber', text: t[1] }
        : { ...base, kind: 'print', text: `${t[0]} — пригодный отпечаток пальца. Жертве не принадлежит, в картотеке совпадений нет. Пригоден для сравнения.` };
    }
    if (scene.kind === 'drink' && his) {
      return { ...base, kind: 'saliva', blood: his, text: `на краю стоит стакан. На кромке слюна, группа крови ${his}; у жертвы — ${victim}. Отпечатки на стекле смыты водой.` };
    }
    if (scene.kind === 'smoke' && his) {
      return { ...base, kind: 'saliva', blood: his, text: `${piece.kind === 'balcony' ? 'на пороге' : 'на подоконнике'} раздавлен окурок. Слюна, группа крови ${his}; у жертвы — ${victim}, и в доме никто не курил.` };
    }
    if (scene.kind === 'fridge' && his) {
      return { ...base, kind: 'saliva', blood: his, text: `ручка обтёрта. Внутри — початая бутылка молока, на горлышке слюна, группа крови ${his}; у жертвы — ${victim}.` };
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
  if (cs.mo && (cs.seized?.tools ?? []).includes(index)) out.push(ENTRY_TOOL[cs.mo.entry].tool);
  out.push(...(cs.seized?.items?.[index] ?? []).map(trophyName));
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

/** One piece of evidence the court would take for a question: found against this person, or not (yet). */
export interface Proof {
  text: string;
  ok: boolean;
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
  /** Every need answered. */
  ok: boolean;
  needs: Need[];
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
  const where: Proof = cleared
    ? { text: say('алиби подтверждено: {его|её} там не было'), ok: false }
    : asked
      ? { text: story ? say('алиби нет: история, которую никто не подтвердил') : say('алиби нет'), ok: true }
      : { text: say('{его|её} не допрашивали'), ok: false };
  const way: Proof[] = [];
  if (mo) {
    const tools = (cs.seized?.tools ?? []).includes(index);
    const t = ENTRY_TOOL[mo.entry];
    way.push({ text: tools ? say(`${t.door}; у {него|неё} дома — ${t.tool}: ${t.match}${lawless ? NO : ''}`) : say(`${t.door}; ${t.tool} у {него|неё} ${searched ? 'обыск не нашёл' : 'не искали'}`), ok: tools && !lawless });
  }

  // Link: the victims' own papers name this person, or their things are at this person's home.
  const hinted = papers(cs).filter((e) => e.kind === 'hint' && e.about === index);
  const held = cs.seized?.items?.[index] ?? [];
  const missing = missingItems(cs);
  const link: Proof[] = [
    hinted.length ? { text: `бумаги жертв: ${hinted.map((e) => e.title.toLowerCase()).join(', ')}`, ok: true } : { text: say('бумаги жертв, где {он назван|она названа}'), ok: false },
    ...missing.map((x) => ({ text: `${trophyName(x.item!)} (жертва ${x.night})${held.includes(x.item!) ? say(' — у {него|неё} дома') + (lawless ? NO : '') : ''}`, ok: held.includes(x.item!) && !lawless })),
    // He let slip in the interrogation room what only the man who was there knows (core/interrogation.ts).
    ...(cs.room?.[index]?.slip ? [{ text: say(`на допросе проговорил{ся|ась}: знал{|а}, что ${cs.room[index].slip!.fact} — в газетах этого не было`), ok: true }] : []),
    // Found at his home, but nobody has said yet whose it was.
    ...held.filter((it) => !missing.some((x) => x.item === it)).map((it) => ({ text: say(`${trophyName(it)} — у {него|неё} дома, чьё — неизвестно`), ok: false })),
  ];

  // A trace of his body on the scene: his print, saliva of his group, the gloves that left the wool.
  const trace: Proof[] = [];
  for (const x of cs.lab?.results ?? []) {
    const at = `${x.object.toLowerCase()} (жертва ${x.night})`;
    if (x.kind === 'print') trace.push({ text: `отпечаток: ${at}${sampled ? (index === cs.killerIndex ? ' — совпал' : ' — не совпал') : ''}`, ok: sampled && index === cs.killerIndex });
    else if (x.kind === 'saliva') trace.push({ text: `слюна, группа ${x.blood}: ${at}${sampled ? (cs.bloods?.[index] === x.blood ? ' — та же группа' : ' — другая группа') : ''}`, ok: sampled && cs.bloods?.[index] === x.blood });
    else if (x.kind === 'fiber') {
      const gloves = (cs.seized?.gloves ?? []).includes(index);
      trace.push({ text: `ворсинки серой шерсти: ${at}${gloves ? ` — перчатки найдены${lawless ? NO : ''}` : ''}`, ok: gloves && !lawless });
    }
  }
  if (!trace.length) trace.push({ text: 'с мест — ни одного чужого следа', ok: false });

  const weapon: Proof = weaponAt(cs, index)
    ? lawless
      ? { text: say(`${(TRAITS.tool[cs.killer.tool]?.name ?? 'орудие').toLowerCase()} — у {него|неё} дома${NO}`), ok: false }
      : { text: say(`${(TRAITS.tool[cs.killer.tool]?.name ?? 'орудие').toLowerCase()} — у {него|неё} дома; обыск по ордеру${basis?.length ? `, основания: ${basis.join(', ')}` : ''}`), ok: true }
    : { text: searched ? 'обыск орудия не нашёл' : say('орудие — у {него|неё} дома не искали'), ok: false };

  const needs: Record<PillarId, Need[]> = {
    opportunity: [need([where], 'Где был' + say('{|а}') + ' той ночью'), need(way, 'Как попал' + say('{|а}') + ' в дом')],
    link: [need(link)],
    physical: [need(trace)],
    weapon: [need([weapon])],
  };
  return PILLARS.map((p) => ({ ...p, ask: say(p.ask), needs: needs[p.id], ok: needs[p.id].every((n) => n.ok) }));
}

/** How many of the court's questions are answered against this person (0..4). */
export function courtScore(cs: CaseState, run: { interrogated: number[]; searched: number[] }, index: number): number {
  return courtCase(cs, run, index).filter((p) => p.ok).length;
}

/** 4 answered — life; 3 — guilty, a term; 1–2 — a deal on the one episode they can prove; none — he walks. */
export type CourtOutcome = 'life' | 'convicted' | 'plea' | 'acquitted';

/** What a court makes of so many answers. */
export function courtOutcome(score: number): CourtOutcome {
  return score >= 4 ? 'life' : score === 3 ? 'convicted' : score >= 1 ? 'plea' : 'acquitted';
}

/** A conviction: the city calms down, the bureau's trust grows. */
export const convicted = (o: CourtOutcome | undefined) => o === 'life' || o === 'convicted';

/** The sentence, said after it (verdict screens). */
export const COURT_DONE: Record<CourtOutcome, [he: string, she: string]> = {
  life: ['пожизненное заключение', 'пожизненное заключение'],
  convicted: ['осуждён на 15 лет', 'осуждена на 15 лет'],
  plea: ['сделка, 6 лет — признал один эпизод', 'сделка, 6 лет — признала один эпизод'],
  acquitted: ['оправдан', 'оправдана'],
};

/** The forecast (court file, arrest). */
export const COURT_WORDS: Record<CourtOutcome, string> = {
  life: 'пожизненное',
  convicted: '15 лет',
  plea: 'сделка, 6 лет',
  acquitted: 'оправдают',
};

/** The sentence in a word, for a stamp. */
export const COURT_STAMP: Record<CourtOutcome, string> = {
  life: 'ПОЖИЗНЕННО',
  convicted: '15 ЛЕТ',
  plea: 'СДЕЛКА',
  acquitted: 'ОПРАВДАН',
};
