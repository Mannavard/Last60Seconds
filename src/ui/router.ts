import { signal } from '@preact/signals';

/** Every screen of the game. The app renders exactly one at a time. */
export type ScreenId =
  | 'menu'
  | 'intro'
  | 'caseSelect'
  | 'briefing'
  | 'night'
  | 'dossier'
  | 'verdict'
  | 'encyclopedia';

export interface Route {
  id: ScreenId;
  params?: Record<string, unknown>;
}

export const route = signal<Route>({ id: 'menu' });
const history: Route[] = [];

/** Open a screen; `back()` returns to the current one. */
export function go(id: ScreenId, params?: Route['params']): void {
  history.push(route.value);
  route.value = { id, params };
  window.scrollTo(0, 0);
}

/** Return to the previous screen (no-op on the first screen). */
export function back(): void {
  const prev = history.pop();
  if (prev) route.value = prev;
}

/** Open a screen and forget the history (e.g. after a case ends). */
export function reset(id: ScreenId, params?: Route['params']): void {
  history.length = 0;
  route.value = { id, params };
  window.scrollTo(0, 0);
}
