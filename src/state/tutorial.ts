import { signal } from '@preact/signals';
import { planPurge } from '../core/killer';
import { COACH } from '../data/tutorial';
import { route } from '../ui/router';
import { night, pauseNight, resumeNight } from './night';
import { updateProgress } from './progress';
import { run } from './run';

/** The tutorial tip on screen (id in COACH), or null. */
export const coach = signal<string | null>(null);
/** Night 1 of the tutorial: two spots he won't check, lit up for the hide phase. */
export const safeHint = signal<number[]>([]);

/** Show a tip if this is the tutorial, nothing else is open and it wasn't shown yet. */
export function coachTry(id: string): boolean {
  const r = run.value;
  if (!r?.tutorial || coach.value || r.coachSeen?.includes(id)) return false;
  coach.value = id;
  if (!COACH[id].passive) pauseNight();
  return true;
}

export function coachDone(): void {
  const r = run.value;
  const id = coach.value;
  coach.value = null;
  if (r && id) run.value = { ...r, coachSeen: [...(r.coachSeen ?? []), id] };
  if (route.value.id === 'night') resumeNight();
}

/** Turn the tutorial off for good (this case keeps its normal rules from now on). */
export function skipTutorial(): void {
  const r = run.value;
  coach.value = null;
  safeHint.value = [];
  if (r) run.value = { ...r, tutorial: false };
  updateProgress((p) => (p.tutorialDone = true));
  if (route.value.id === 'night') resumeNight();
}

/** The two spots he won't check tonight — he walks a fixed plan, so this is exact. */
export function computeSafeHint(): void {
  const n = night.value;
  const r = run.value;
  if (!n || !r) return;
  const plan = planPurge(n.spots, r.cs.killer, { clearCount: n.clearCount, house: n.house });
  safeHint.value = [...plan.ranking].reverse().map((x) => x.index).filter((i) => !plan.targets.includes(i)).slice(0, 2);
}
