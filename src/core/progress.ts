import { labUpgrade, type LabId } from '../data/lab';
import { GADGETS, LOADOUT_SIZE, PERKS, START_STOCK, type GadgetId, type PerkId } from '../data/office';
import type { Rng } from './rng';
import { MEMORIES } from '../data/memories';
import { CABINET, type TalentId } from '../data/cabinet';
import { TROPHIES, type PactId } from '../data/meta';
import { BALANCE } from '../data/balance';
import type { Killer, LayerId } from '../data/traits';
import { DIFFICULTIES, type Difficulty, type DifficultyDef } from '../data/difficulty';
import type { CaseReport } from './report';

/** Saved progress across sessions (localStorage in the app, in-memory in tests). */
export interface Progress {
  version: 1;
  /** Highest case id the player may start. */
  unlockedCase: number;
  solvedCases: number[];
  stars: number;
  budget: number;
  /** Emma Korn's lab (data/lab.ts): upgrades bought, and grants not yet spent (one per life sentence). */
  lab: LabId[];
  grants: number;
  /** "layer:traitId" confirmed at least once — unlocks encyclopedia entries. */
  seenTraits: string[];
  introSeen: boolean;
  /** The training case was played (or skipped). */
  tutorialDone: boolean;
  /** The welcome offer at the start of a new game was answered (tour or skip). */
  welcomed: boolean;
  /** Dr. Welz is showing the office around (then offers the trial case). */
  tourPending: boolean;
  /** Office-tour tips already shown. */
  coachSeen: string[];
  /** Gadgets in stock (consumables: one of each to start, more bought in the office). */
  stock: Record<GadgetId, number>;
  /** Gadgets taken into the next case. */
  loadout: GadgetId[];
  perks: PerkId[];
  /** Perks offered after a solved case, waiting for the player's pick. */
  perkOffer: PerkId[];
  /** Copycat cases solved after the story. */
  copycats: number;
  /** Pact conditions switched on for copycats. */
  pact: PactId[];
  /** Trophies taken from caught killers ("tool:axe"…) and the one carried into cases. */
  trophies: string[];
  trophy: string | null;
  /** Goals of "the case of a lifetime" already met. */
  goals: string[];
  /** Case of the day: date id → fewest nights it took. */
  daily: Record<string, number>;
  /** How much of the house you see and what death costs (Part 38). Chosen before a service. */
  difficulty: Difficulty;
  /** Memory shards to spend (Part 23) and all ever found (each one unlocks the next memory). */
  shards: number;
  shardsTotal: number;
  /** The final case has been closed. */
  endingSeen: boolean;
  /** Memory cabinet: opened slot → chosen option (0 or 1). */
  cabinet: Record<number, 0 | 1>;
  /** Things that happened (for what people in the bureau say): 'wrong', 'died', 'killer:tool:axe'… */
  flags: string[];
  /** Lines already heard, per person. */
  heard: Record<string, string[]>;
  /** Cases closed in any way — people only have something new once per case. */
  closed: number;
  /** Per person: `closed` when they last said something new. */
  talkedAt: Record<string, number>;
  /** What the bureau knows about the last closed case — people react to it (docs/PEOPLE_VOICES.md). */
  lastCase: CaseReport | null;
  /** Per person: the report number they last reacted to (heard by the player). */
  reactedTo: Record<string, number>;
  /** Per person: reaction ids said lately, newest last — not repeated until others are said. */
  recentLines: Record<string, string[]>;
  /** City panic, 0..5 (Part 33): failures raise it, proven arrests calm it. */
  panic: number;
  /** Killers who got away and will come back. */
  fugitives: Fugitive[];
  /** The current service — one roguelike run (Part 34). */
  service: Service;
  /** What a closed case looked like when it was closed (story, archive, final, training), by case id: reopened, it shows this. */
  caseFiles: Record<number, CaseFile>;
}

/** The record of a closed case: who it was, how it went, what the agent got right. */
export interface CaseFile {
  name: string;
  job: string;
  /** The face's seed with the name; files closed before the photos lack it. */
  tint?: string;
  she: boolean;
  height: 'low' | 'mid' | 'tall';
  killer: Killer;
  /** Per layer: told in the briefing, guessed right, guessed wrong (and what), or no guess. */
  debrief: Record<LayerId, { status: 'fact' | 'right' | 'wrong' | 'none'; guess?: string }>;
  /** Dives used of those given, and the ones the agent died in. */
  dives: number;
  maxDives: number;
  died: number[];
  reward: number;
  proof: number;
}

/** A killer who got away: comes back `dueIn` closed cases later as a revenge case. */
export interface Fugitive {
  /** Number in the revenge case id (REVENGE_BASE + n). */
  n: number;
  title: string;
  killer: Killer;
  revealed: LayerId[];
  marks: Record<string, 'yes' | 'no'>;
  dueIn: number;
}

/** One service = one run: a few cases until you're dismissed (3 failures) or your term is up. */
export interface Service {
  /** Service number, from 1. */
  number: number;
  /** Cases closed in this service (training and the case of the day don't count). */
  cases: number;
  caught: number;
  lost: number;
  /** Set when the service ended; the next trip to the office starts a new one. */
  ended: 'dismissed' | 'completed' | null;
  /** Fugitive numbers handed out so far (never reused). */
  fugitivesSeen: number;
}

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const KEY = 'last60.progress';
export const MAX_STARS = 3;

function startStock(): Record<GadgetId, number> {
  return Object.fromEntries((Object.keys(GADGETS) as GadgetId[]).map((id) => [id, START_STOCK])) as Record<GadgetId, number>;
}

export function defaultProgress(): Progress {
  return {
    version: 1, unlockedCase: 1, solvedCases: [], stars: MAX_STARS, budget: 0, seenTraits: [], introSeen: false, tutorialDone: false, welcomed: false, tourPending: false, coachSeen: [],
    stock: startStock(), loadout: ['uv'], perks: [], perkOffer: [], copycats: 0, pact: [], trophies: [], trophy: null, goals: [], daily: {}, difficulty: 'normal',
    shards: 0, shardsTotal: 0, endingSeen: false, cabinet: {}, flags: [], heard: {}, closed: 0, talkedAt: {}, lastCase: null, reactedTo: {}, recentLines: {},
    panic: 0, fugitives: [], service: newService(1, 0), caseFiles: {}, lab: [], grants: 0,
  };
}

function newService(number: number, fugitivesSeen: number): Service {
  return { number, cases: 0, caught: 0, lost: 0, ended: null, fugitivesSeen };
}

/**
 * Start the next service after the last one ended. Meta stays (story, shards, cabinet,
 * trophies, gadgets); trust, panic and fugitives start over. Dismissal also empties the budget.
 */
export function beginService(p: Progress): void {
  const ended = p.service.ended;
  if (!ended) return;
  p.stars = MAX_STARS;
  p.panic = 0;
  p.fugitives = [];
  if (ended === 'dismissed') p.budget = 0;
  p.service = newService(p.service.number + 1, p.service.fugitivesSeen);
}

export function addPanic(p: Progress, n: number): void {
  p.panic = Math.max(0, Math.min(BALANCE.panic.max, p.panic + n));
}

/** Returning killers whose time has come. */
export function dueFugitives(p: Progress): Fugitive[] {
  return p.fugitives.filter((f) => f.dueIn <= 0);
}

/** Never throws: missing, blocked or corrupted storage yields a fresh progress. */
export function loadProgress(store: KeyValueStore | null): Progress {
  try {
    const raw = store?.getItem(KEY);
    if (!raw) return defaultProgress();
    const p = JSON.parse(raw) as Partial<Progress>;
    if (p.version !== 1) return defaultProgress();
    const d = defaultProgress();
    // Saves from before gadgets were consumables: whatever was bought comes with a small supply.
    const old = (p as { gadgets?: GadgetId[] }).gadgets;
    const stock = p.stock ?? (old ? { ...d.stock, ...Object.fromEntries(old.map((g) => [g, 2])) } : d.stock);
    // Gadgets that no longer exist (the old recorder and chalk) are dropped.
    const ids = Object.keys(d.stock) as GadgetId[];
    const merged = { ...d.stock, ...stock } as Record<string, number>;
    const loadout = (p.loadout ?? d.loadout).filter((g) => ids.includes(g));
    return { ...d, ...p, stock: Object.fromEntries(ids.map((id) => [id, merged[id]])) as Record<GadgetId, number>, loadout, service: { ...d.service, ...p.service } };
  } catch {
    return defaultProgress();
  }
}

/** The rules of the difficulty the player is on (the training case is always easy). */
export function difficultyOf(p: Progress, tutorial = false): DifficultyDef {
  return DIFFICULTIES[tutorial ? 'easy' : p.difficulty] ?? DIFFICULTIES.normal;
}

/** Difficulty can be changed only before the first case of a service. */
export function canChooseDifficulty(p: Progress): boolean {
  return p.service.cases === 0 && !p.service.ended;
}

export function saveProgress(store: KeyValueStore | null, p: Progress): void {
  try {
    store?.setItem(KEY, JSON.stringify(p));
  } catch {
    /* storage full or blocked — the game still works for this session */
  }
}

export function clearProgress(store: KeyValueStore | null): void {
  try {
    store?.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/** New players are offered the training case — unless they played or skipped it (or clearly know the game). */
export function needsTutorial(p: Progress): boolean {
  return !p.tutorialDone && p.solvedCases.length === 0;
}

export function hasSave(p: Progress): boolean {
  return p.introSeen || p.solvedCases.length > 0;
}

export function markSolved(p: Progress, caseId: number): void {
  if (!p.solvedCases.includes(caseId)) p.solvedCases.push(caseId);
  p.unlockedCase = Math.max(p.unlockedCase, caseId + 1);
}

export function markTraitSeen(p: Progress, layer: string, traitId: string): void {
  const k = `${layer}:${traitId}`;
  if (!p.seenTraits.includes(k)) p.seenTraits.push(k);
}

export function loseStar(p: Progress): boolean {
  p.stars = Math.max(0, p.stars - 1);
  return p.stars === 0;
}

/** Memories unlocked so far (one per shard ever found). */
export function memoriesUnlocked(p: Progress): number {
  return Math.min(p.shardsTotal, MEMORIES.length);
}

/** Add shards; returns the memories they unlocked (first-person flashes, in order). */
export function gainShards(p: Progress, n: number): string[] {
  const before = memoriesUnlocked(p);
  p.shards += n;
  p.shardsTotal += n;
  return MEMORIES.slice(before, memoriesUnlocked(p)).map((m) => m.text);
}

export function allMemories(p: Progress): boolean {
  return memoriesUnlocked(p) >= MEMORIES.length;
}

export function addFlag(p: Progress, flag: string): void {
  if (!p.flags.includes(flag)) p.flags.push(flag);
}

export function markHeard(p: Progress, person: string, lineId: string): void {
  const list = (p.heard[person] ??= []);
  if (!list.includes(lineId)) list.push(lineId);
  p.talkedAt[person] = p.closed;
}

/** How many reactions a person keeps in mind so as not to repeat them. */
export const RECENT_LINES = 8;

/** The player heard a person's reaction to the last case. */
export function markReacted(p: Progress, person: string, lineId: string | null): void {
  if (!p.lastCase) return;
  p.reactedTo[person] = p.lastCase.n;
  if (!lineId) return;
  const list = (p.recentLines[person] ?? []).filter((id) => id !== lineId);
  list.push(lineId);
  p.recentLines[person] = list.slice(-RECENT_LINES);
}

export function gainStar(p: Progress): void {
  p.stars = Math.min(MAX_STARS, p.stars + 1);
}

/** Active talents: the memory cabinet plus the trophy you carry (they stack). */
export function talents(p: Progress): TalentId[] {
  const list = Object.entries(p.cabinet).map(([slot, opt]) => CABINET[Number(slot)].options[opt].id);
  const trophy = TROPHIES.find((t) => t.id === p.trophy);
  return trophy ? [...list, trophy.effect] : list;
}

export function togglePact(p: Progress, id: PactId): void {
  const at = p.pact.indexOf(id);
  if (at >= 0) p.pact.splice(at, 1);
  else p.pact.push(id);
}

export function carryTrophy(p: Progress, id: string | null): void {
  p.trophy = id !== null && p.trophies.includes(id) && p.trophy !== id ? id : null;
}

export function hasTalent(p: Progress, id: TalentId): boolean {
  return Object.entries(p.cabinet).some(([slot, opt]) => CABINET[Number(slot)].options[opt].id === id);
}

/** Open a cabinet slot (pays shards, starts on the first option). */
export function openSlot(p: Progress, slot: number): boolean {
  const def = CABINET[slot];
  if (!def || p.cabinet[slot] !== undefined || p.shards < def.cost) return false;
  p.shards -= def.cost;
  p.cabinet[slot] = 0;
  return true;
}

/** Switch an opened slot to its other option — free. */
export function switchSlot(p: Progress, slot: number): void {
  if (p.cabinet[slot] === undefined) return;
  p.cabinet[slot] = p.cabinet[slot] === 0 ? 1 : 0;
}

export function gadgetPrice(p: Progress, id: GadgetId): number {
  return Math.round(GADGETS[id].price * (hasTalent(p, 'ties') ? 0.7 : 1));
}

/** Buy a lab upgrade with money, or with a grant (`grant`). Returns false if it can't be paid. */
export function buyLab(p: Progress, id: LabId, grant = false): boolean {
  if (p.lab.includes(id)) return false;
  if (grant) {
    if (p.grants <= 0) return false;
    p.grants -= 1;
  } else {
    const price = labUpgrade(id).price;
    if (p.budget < price) return false;
    p.budget -= price;
  }
  p.lab = [...p.lab, id];
  return true;
}

/** Buy one more of a gadget. Returns false if too expensive. */
export function buyGadget(p: Progress, id: GadgetId): boolean {
  const price = gadgetPrice(p, id);
  if (p.budget < price) return false;
  p.budget -= price;
  p.stock[id] = (p.stock[id] ?? 0) + 1;
  if (!p.loadout.includes(id) && p.loadout.length < LOADOUT_SIZE) p.loadout.push(id);
  return true;
}

/** Gadgets taken that are still in stock — what actually works tonight. */
export function gadgetsAtHand(p: Progress): GadgetId[] {
  return p.loadout.filter((g) => (p.stock[g] ?? 0) > 0);
}

/** Spend one of a gadget; the last one leaves the loadout. Returns false if none was left. */
export function spendGadget(p: Progress, id: GadgetId): boolean {
  if ((p.stock[id] ?? 0) <= 0) return false;
  p.stock[id] -= 1;
  if (p.stock[id] === 0) p.loadout = p.loadout.filter((g) => g !== id);
  return true;
}

/** Take a gadget into cases or leave it in the office (at most LOADOUT_SIZE taken). */
export function toggleLoadout(p: Progress, id: GadgetId): void {
  if ((p.stock[id] ?? 0) <= 0 && !p.loadout.includes(id)) return;
  const at = p.loadout.indexOf(id);
  if (at >= 0) p.loadout.splice(at, 1);
  else if (p.loadout.length < LOADOUT_SIZE) p.loadout.push(id);
}

/** After a solved case: up to 3 perks the player doesn't have yet. */
export function offerPerks(p: Progress, rng: Rng): void {
  const left = (Object.keys(PERKS) as PerkId[]).filter((id) => !p.perks.includes(id));
  p.perkOffer = rng.shuffle(left).slice(0, 3);
}

export function takePerk(p: Progress, id: PerkId): void {
  if (!p.perkOffer.includes(id)) return;
  p.perks.push(id);
  p.perkOffer = [];
}
