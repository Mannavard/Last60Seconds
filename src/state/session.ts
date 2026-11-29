import { signal } from '@preact/signals';

/**
 * Temporary session state for the skeleton flow.
 * Part 2 replaces this with real case/night state from `core/`.
 */
export const MAX_NIGHTS = 5;

export const currentCaseId = signal<number | null>(null);
export const night = signal(0);

export function startCase(caseId: number): void {
  currentCaseId.value = caseId;
  night.value = 1;
}

export function nextNight(): void {
  night.value = Math.min(MAX_NIGHTS, night.value + 1);
}
