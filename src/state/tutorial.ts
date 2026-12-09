import { computed, effect, signal } from '@preact/signals';
import { fearedSafeSpot, planPurge } from '../core/killer';
import { inPlay, knownTrait, lookMark, markOf, pickedLook, type CaseState } from '../core/caseGen';
import type { LayerId } from '../data/traits';
import { COACH, TOUR } from '../data/tutorial';
import { progress } from './progress';
import { route } from '../ui/router';
import { chosen, night, pauseNight, phase, resumeNight, searching, uvRoom } from './night';
import { envelopes, held, labPaper } from './purgePlayer';
import { samePiece } from '../core/court';
import { archiveOn } from '../core/day';
import { lineupsOf } from '../core/witness';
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

/** The journal tab in front (phones and desktop alike), so a tip can wait for the player to open one. */
export const journalTab = signal<'notes' | 'signs' | 'board' | 'court' | null>(null);

/* ---------- Tasks: a tip that asks for something closes itself once it's done ---------- */
/** What things looked like when the task opened (counts it waits to grow). */
let base = 0;
const searchedNow = () => night.value?.searched.length ?? 0;
const watchedNow = () => run.value?.watched.length ?? 0;
const sampled = () => run.value?.cs.samples?.length ?? 0;
const lineups = () => (run.value ? lineupsOf(run.value.cs).length : 0);
/** Papers put on his table so far (the interrogation room). */
const shownToHim = () => {
  const cs = run.value?.cs;
  return cs ? cs.room?.[cs.killerIndex]?.shown.length ?? 0 : 0;
};
/** The places marked for the experts, or already sent (leaving the dive sends them). */
const marked = () => envelopes.value.length > 0 || Boolean(labPaper.value?.length);
/** He put out the light / took his thing in this house, and that piece is marked for the experts. */
const ritualMarked = () => {
  const sc = night.value?.scene;
  return Boolean(labPaper.value?.length) || Boolean(sc && envelopes.value.some((p) => samePiece(p, sc.piece)));
};
/** The person across the table in the interrogation room. */
const inTheRoom = () => (route.value.id === 'interrogation' ? (route.value.params?.index as number | undefined) : undefined);
const inLitRoom = () => {
  const n = night.value;
  return Boolean(n && chosen.value !== null && uvRoom.value !== null && n.spots[chosen.value].roomId === uvRoom.value);
};
const BASE: Record<string, () => number> = {
  'n2-search': searchedNow,
  'n2-again': searchedNow,
  'd-watch': watchedNow,
  'd-photo': lineups,
  'c-sample': sampled,
  'c-table': shownToHim,
};
const UNTIL: Record<string, () => boolean> = {
  'n1-touch': () => chosen.value !== null,
  'n1-next': () => phase.value !== 'recon',
  'n1-hide': () => phase.value === 'purge',
  'j-notes': () => journalTab.value === 'notes',
  'j-signs': () => journalTab.value === 'signs',
  'j-mark': () => {
    const cs = run.value?.cs;
    return Boolean(cs && markOf(cs, 'sense', 'ear') === 'yes' && markOf(cs, 'phobia', 'lame') === 'yes');
  },
  'j-height': () => {
    const cs = run.value?.cs;
    return Boolean(cs && pickedLook(cs, 'height') === cs.suspects[cs.killerIndex].height);
  },
  'j-board': () => journalTab.value === 'board',
  'j-next': () => route.value.id === 'night',
  'n2-uv': () => uvRoom.value !== null,
  'n2-pick': inLitRoom,
  'n2-search': () => searching.value !== null || searchedNow() > base,
  'n2-again': () => searching.value !== null || searchedNow() > base,
  'n2-paper': () => Boolean(night.value?.foundNote),
  'n2-note': () => Boolean(night.value?.foundEvidence),
  'n2-found': () => phase.value !== 'recon',
  'j-habit': () => {
    const cs = run.value?.cs;
    return Boolean(cs && markOf(cs, 'pattern', cs.killer.pattern) === 'yes');
  },
  'd-watch': () => watchedNow() > base,
  'd-watch2': () => {
    const cs = run.value?.cs;
    return Boolean(cs && cs.suspects.filter((s) => inPlay(cs, s)).every((s) => knownTrait(cs, s, 'phobia') !== null));
  },
  'd-ask': () => {
    const r = run.value;
    return Boolean(r && r.cs.suspects.filter((s) => inPlay(r.cs, s)).every((s) => r.interrogated.includes(s.index)));
  },
  'c-back': () => inTheRoom() === run.value?.cs.killerIndex,
  'n1-experts': ritualMarked,
  'n2-experts': marked,
  'r-room': () => {
    const i = inTheRoom();
    return i === undefined || run.value?.cs.room?.[i]?.consent !== undefined;
  },
  'd-archive': () => Boolean(run.value && archiveOn(run.value, run.value.cs.killerIndex).length),
  'd-witness': () => journalTab.value === 'notes',
  'd-photo': () => lineups() > base,
  'c-court': () => journalTab.value === 'court',
  'c-file': () => journalTab.value === 'court',
  'c-sample': () => sampled() > base,
  'c-sample2': () => {
    const cs = run.value?.cs;
    return Boolean(cs && (cs.samples ?? []).includes(cs.killerIndex));
  },
  'c-table': () => {
    const cs = run.value?.cs;
    return Boolean(cs && (shownToHim() > base || cs.room?.[cs.killerIndex]?.slip));
  },
  'c-warrant': () => {
    const r = run.value;
    return Boolean(r && r.searched.includes(r.cs.killerIndex));
  },
  'j-arrest': () => route.value.id !== 'dossier' && route.value.id !== 'interrogation',
};
/** Tips that ask for exact marks on the signs: [layer, line] pairs. While one is open, only those lines take a tap. */
const WANT: Record<string, (cs: CaseState) => readonly (readonly [string, string])[]> = {
  'j-mark': () => [['sense', 'ear'], ['phobia', 'lame']],
  'j-height': (cs) => [['height', cs.suspects[cs.killerIndex].height ?? '']],
};
/**
 * The lesson holds this sign line still: a tip asks for other marks (a wrong tap would break the lesson),
 * or this one is already marked as asked.
 */
export function lessonHeld(cs: CaseState, layer: string, id: string): boolean {
  const want = coach.value && run.value?.tutorial ? WANT[coach.value]?.(cs) : undefined;
  if (!want) return false;
  if (!want.some(([l, v]) => l === layer && v === id)) return true;
  const m = layer === 'height' || layer === 'sex' ? lookMark(cs, layer, id) : markOf(cs, layer as LayerId, id);
  return m === 'yes';
}

/** The open task is done (the coach ticks it off and moves on). */
export function taskDone(id: string): boolean {
  return Boolean(UNTIL[id]?.());
}

/** A step of the office tour (or its welcome offer), not of the case. */
export const isTourStep = (id: string) => id === 'o-hello' || (TOUR as readonly string[]).includes(id);
const isTour = isTourStep;

/**
 * Show a tip if it belongs to what's going on (the training case, or the office tour), nothing else is
 * open and it wasn't shown yet. A task that's already done is skipped (counted as seen). A passive
 * note gives way to anything that isn't.
 */
export function coachTry(id: string): boolean {
  const open = coach.value;
  if (open && !(COACH[open].passive && !COACH[id].passive)) return false;
  if (isTour(id)) {
    if (open) return false;
    const p = progress.value;
    if (id === 'o-hello' ? p.welcomed : !p.tourPending || p.coachSeen.includes(id)) return false;
    coach.value = id;
    return true;
  }
  const r = run.value;
  if (!r?.tutorial || r.coachSeen?.includes(id)) return false;
  if (open) markSeen(open);
  base = BASE[id]?.() ?? 0;
  if (UNTIL[id]?.()) {
    markSeen(id);
    return false;
  }
  coach.value = id;
  const step = COACH[id];
  if (step.freeze) held.value = true;
  if (!step.passive && !step.run) pauseNight();
  return true;
}

function markSeen(id: string): void {
  const r = run.value;
  if (r && !r.coachSeen?.includes(id)) run.value = { ...r, coachSeen: [...(r.coachSeen ?? []), id] };
}

/**
 * Put an open task aside without ticking it (the interrogation room has its own first words): it comes
 * back once its screen is in front again, as if never shown.
 */
export function coachSuspend(): void {
  if (coach.value) resumed.add(coach.value);
  coach.value = null;
  held.value = false;
}

/** Tasks put aside once: back on screen they open on their slip — what's asked was already explained. */
export const resumed = new Set<string>();

export function coachDone(): void {
  const id = coach.value;
  if (id) resumed.delete(id);
  coach.value = null;
  held.value = false;
  if (id && isTour(id)) {
    updateProgress((p) => {
      if (!p.coachSeen.includes(id)) p.coachSeen.push(id);
      if (id === TOUR[TOUR.length - 1]) p.tourPending = false;
    });
    return;
  }
  if (id) markSeen(id);
  if (route.value.id === 'night') resumeNight();
}

/** The case's screens a tip about it may stay open on: the house, the board, the interrogation room. */
const CASE_SCREENS: readonly string[] = ['night', 'dossier', 'interrogation'];

/** A tip about the case closes by itself once you leave the case's screens (e.g. arrest from the journal). */
export function initCoach(): void {
  effect(() => {
    const id = coach.value;
    const screen = route.value.id;
    if (id && !isTour(id) && !CASE_SCREENS.includes(screen)) coachDone();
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
  held.value = false;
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
