/** Saved progress across sessions (localStorage in the app, in-memory in tests). */
export interface Progress {
  version: 1;
  /** Highest case id the player may start. */
  unlockedCase: number;
  solvedCases: number[];
  stars: number;
  budget: number;
  /** "layer:traitId" confirmed at least once — unlocks encyclopedia entries. */
  seenTraits: string[];
  introSeen: boolean;
}

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const KEY = 'last60.progress';
export const MAX_STARS = 3;

export function defaultProgress(): Progress {
  return { version: 1, unlockedCase: 1, solvedCases: [], stars: MAX_STARS, budget: 0, seenTraits: [], introSeen: false };
}

/** Never throws: missing, blocked or corrupted storage yields a fresh progress. */
export function loadProgress(store: KeyValueStore | null): Progress {
  try {
    const raw = store?.getItem(KEY);
    if (!raw) return defaultProgress();
    const p = JSON.parse(raw) as Partial<Progress>;
    if (p.version !== 1) return defaultProgress();
    return { ...defaultProgress(), ...p };
  } catch {
    return defaultProgress();
  }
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
