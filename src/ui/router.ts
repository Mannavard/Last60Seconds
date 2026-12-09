import { signal } from '@preact/signals';

/** Every screen of the game. The app renders exactly one at a time. */
export type ScreenId =
  | 'menu'
  | 'prologue'
  | 'intro'
  | 'cases'
  | 'briefing'
  | 'night'
  | 'dossier'
  | 'court'
  | 'interrogation'
  | 'lab'
  | 'verdict'
  | 'encyclopedia'
  | 'office';

export interface Route {
  id: ScreenId;
  params?: Record<string, unknown>;
}

export const route = signal<Route>({ id: 'menu' });
const stack: Route[] = [];

/** Screens where the phone's Back button must not leave (mid-night, results). */
const NO_BACK: ReadonlySet<ScreenId> = new Set(['night', 'court', 'verdict', 'prologue']);

function pushBrowserEntry(): void {
  try {
    window.history.pushState({ last60: stack.length }, '');
  } catch {
    /* sandboxed iframe etc. */
  }
}

/** Open a screen; `back()` (or the phone's Back button) returns to the current one. */
export function go(id: ScreenId, params?: Route['params']): void {
  stack.push(route.value);
  route.value = { id, params };
  pushBrowserEntry();
  window.scrollTo(0, 0);
}

/** Return to the previous screen (no-op on the first screen). */
export function back(): void {
  if (!stack.length) return;
  try {
    window.history.back(); // handled in popstate, keeps browser history in sync
  } catch {
    popScreen();
  }
}

function popScreen(): void {
  const prev = stack.pop();
  if (prev) {
    route.value = prev;
    window.scrollTo(0, 0);
  }
}

/** Open a screen and forget the history (e.g. after a case ends). */
export function reset(id: ScreenId, params?: Route['params']): void {
  stack.length = 0;
  route.value = { id, params };
  window.scrollTo(0, 0);
}

window.addEventListener('popstate', () => {
  if (NO_BACK.has(route.value.id) || !stack.length) {
    pushBrowserEntry(); // swallow Back here instead of leaving the game
    return;
  }
  popScreen();
});
