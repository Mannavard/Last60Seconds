import { signal } from '@preact/signals';
import { markTraitSeen } from '../core/progress';
import { advanceNight, createRun, type Run } from '../core/run';
import { caseById } from '../data/cases';
import { updateProgress } from './progress';

/** The case being played right now (null outside a case). */
export const run = signal<Run | null>(null);

export function startRun(caseId: number): void {
  const info = caseById(caseId);
  run.value = createRun(info, `${caseId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);
  if (info.hint) {
    const { layer, trait } = info.hint;
    updateProgress((p) => markTraitSeen(p, layer, trait));
  }
}

export function nextNight(): void {
  if (run.value) run.value = advanceNight(run.value);
}

export function endRun(): void {
  run.value = null;
}
