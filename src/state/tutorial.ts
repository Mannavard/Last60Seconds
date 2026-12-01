import { computed, effect, signal } from '@preact/signals';
import { fearedSafeSpot, planPurge } from '../core/killer';
import { COACH, TOUR } from '../data/tutorial';
import { progress } from './progress';
import { route } from '../ui/router';
import { night, pauseNight, resumeNight } from './night';
import { updateProgress } from './progress';
import { needsTutorial } from '../core/progress';
import { run } from './run';

/** The tutorial tip on screen (id in COACH), or null. */
export const coach = signal<string | null>(null);
/** Night 1 of the tutorial: the one spot he won't check, lit up for the hide phase. */
const safeHintRaw = signal<number[]>([]);
/** What the screens may light up: only in the tutorial case, night 1 — never in a real case, whatever was computed before. */
export const safeHint = computed<number[]>(() => {
  const r = run.value;
  return r?.tutorial && r.cs.night === 1 ? safeHintRaw.value : [];
});

const isTour = (id: string) => id === 'o-hello' || (TOUR as readonly string[]).includes(id);

/** Show a tip if it belongs to what's going on (the training case, or the office tour), nothing else is open and it wasn't shown yet. */
export function coachTry(id: string): boolean {
  if (coach.value) return false;
  if (isTour(id)) {
    const p = progress.value;
    if (id === 'o-hello' ? p.welcomed : !p.tourPending || p.coachSeen.includes(id)) return false;
    coach.value = id;
    return true;
  }
  const r = run.value;
  if (!r?.tutorial || r.coachSeen?.includes(id)) return false;
  coach.value = id;
  if (!COACH[id].passive) pauseNight();
  return true;
}

export function coachDone(): void {
  const r = run.value;
  const id = coach.value;
  coach.value = null;
  if (id && isTour(id)) {
    updateProgress((p) => {
      if (!p.coachSeen.includes(id)) p.coachSeen.push(id);
      if (id === TOUR[TOUR.length - 1]) p.tourPending = false;
    });
    return;
  }
  if (r && id) run.value = { ...r, coachSeen: [...(r.coachSeen ?? []), id] };
  if (route.value.id === 'night') resumeNight();
}

/** A tip about the case closes by itself once you leave the case's screens (e.g. arrest from the journal). */
export function initCoach(): void {
  effect(() => {
    const id = coach.value;
    const screen = route.value.id;
    if (id && !isTour(id) && screen !== 'night' && screen !== 'dossier') coachDone();
  });
}

/** The next office-tour tip, if the tour is on; for a brand-new player, the welcome offer first. */
export function tourNext(): void {
  const p = progress.value;
  if (coach.value) return;
  if (!p.welcomed && needsTutorial(p)) {
    if (p.introSeen) coachTry('o-hello');
    return;
  }
  if (!p.tourPending) return;
  const next = TOUR.find((id) => !p.coachSeen.includes(id));
  if (next) coachTry(next);
  else updateProgress((x) => (x.tourPending = false));
}

/** The welcome offer: show the office and the trial case, or skip it all (the office button brings the tour back). */
export function answerWelcome(accept: boolean): void {
  coach.value = null;
  updateProgress((p) => {
    p.welcomed = true;
    if (accept) startTour(p);
    else {
      p.tutorialDone = true;
      p.tourPending = false;
    }
  });
}

/** Start the office tour from the top (also from the office's "Обучение" button). */
export function startTour(p: { tourPending: boolean; coachSeen: string[] }): void {
  p.tourPending = true;
  p.coachSeen = p.coachSeen.filter((id) => !(TOUR as readonly string[]).includes(id));
}

/** Replay the tour from the office. */
export function replayTour(): void {
  coach.value = null;
  updateProgress((p) => {
    p.welcomed = true;
    startTour(p);
  });
}

/** Turn the tutorial off for good (this case keeps its normal rules from now on). */
export function skipTutorial(): void {
  const r = run.value;
  coach.value = null;
  safeHintRaw.value = [];
  if (r) run.value = { ...r, tutorial: false };
  updateProgress((p) => {
    p.tutorialDone = true;
    p.tourPending = false;
  });
  if (route.value.id === 'night') resumeNight();
}

/**
 * One spot he won't check tonight — he walks a fixed plan, so this is exact. Prefer the one his fear
 * keeps him from (the lame leg → somewhere high): that's the one the tip can explain.
 */
export function computeSafeHint(): void {
  const n = night.value;
  const r = run.value;
  if (!n || !r?.tutorial) {
    safeHintRaw.value = [];
    return;
  }
  const feared = fearedSafeSpot(n, r.cs.killer);
  const plan = planPurge(n.spots, r.cs.killer, { clearCount: n.clearCount, house: n.house });
  const fallback = [...plan.ranking].reverse().find((x) => !plan.targets.includes(x.index))?.index;
  safeHintRaw.value = [feared ?? fallback].filter((i): i is number => i !== undefined);
}
