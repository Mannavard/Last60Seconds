import { signal } from '@preact/signals';
import { clearProgress, defaultProgress, loadProgress, saveProgress, type KeyValueStore, type Progress } from '../core/progress';

function browserStore(): KeyValueStore | null {
  try {
    return window.localStorage;
  } catch {
    return null; // private mode / blocked storage
  }
}

const store = browserStore();

/** Saved progress as a reactive signal. Always change it through `updateProgress`. */
export const progress = signal<Progress>(loadProgress(store));

export function updateProgress(change: (p: Progress) => void): void {
  const next = structuredClone(progress.value);
  change(next);
  progress.value = next;
  saveProgress(store, next);
}

export function resetProgress(): void {
  clearProgress(store);
  progress.value = defaultProgress();
}
