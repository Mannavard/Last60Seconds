import { signal } from '@preact/signals';
import { sfx, rumorSound } from '../audio/sfx';
import { createNight, hide, mostDangerous, runPurge, type NightOutcome, type NightState, type PurgeStep, type Rumor } from '../core/night';
import type { PurgePlan } from '../core/killer';
import type { Observation } from '../core/observe';
import { nightRng } from '../core/run';
import type { Orientation } from '../core/types';
import { BALANCE } from '../data/balance';
import { recordRumor, run } from './run';

/**
 * Night controller: phases, timer, rumours, gadget and the hiding choice.
 * UI components only read these signals and call the exported actions.
 */
export type Phase = 'recon' | 'hide' | 'purge';

export interface PurgeResult {
  plan: PurgePlan;
  script: PurgeStep[];
  outcome: NightOutcome;
  observations: Observation[];
}

export const night = signal<NightState | null>(null);
/** Which run night `night` belongs to (to detect a new night). */
export const nightNumber = signal(0);
export const phase = signal<Phase>('recon');
export const timeLeft = signal(0);
export const phaseTotal = signal(1);
export const chosen = signal<number | null>(null);
/** Spot under the pointer/finger, shared by map and strip. */
export const hovered = signal<number | null>(null);
export const bubble = signal<Rumor | null>(null);
export const uvSpots = signal<number[]>([]);
export const uvCharges = signal(0);
export const purge = signal<PurgeResult | null>(null);
/** Short feedback line, e.g. "too early". */
export const notice = signal<string | null>(null);

let timer: number | undefined;
let bubbleTimer: number | undefined;
let noticeTimer: number | undefined;
let phaseStart = 0;
let elapsedBeforePause = 0;
let lastWholeSecond = 0;
let heartbeatAt = 0;
let rumorsShown = 0;

function preferredOrientation(): Orientation {
  return window.innerWidth < 760 && window.innerHeight > window.innerWidth ? 'portrait' : 'landscape';
}

/** Generate tonight's house and start the recon phase. */
export function beginNight(): void {
  const r = run.value;
  if (!r) return;
  stopTimer();
  night.value = createNight(nightRng(r), r.cs.killer, { orientation: preferredOrientation(), night: r.cs.night });
  nightNumber.value = r.cs.night;
  chosen.value = null;
  hovered.value = null;
  bubble.value = null;
  uvSpots.value = [];
  uvCharges.value = BALANCE.uvChargesPerNight;
  purge.value = null;
  rumorsShown = 0;
  startPhase('recon', BALANCE.reconSeconds);
}

function startPhase(p: Phase, seconds: number): void {
  phase.value = p;
  phaseTotal.value = seconds;
  timeLeft.value = seconds;
  elapsedBeforePause = 0;
  lastWholeSecond = Math.ceil(seconds);
  heartbeatAt = 0;
  runTimer();
}

function runTimer(): void {
  stopTimer();
  phaseStart = performance.now();
  timer = window.setInterval(tick, 100);
}

function stopTimer(): void {
  if (timer !== undefined) window.clearInterval(timer);
  timer = undefined;
}

function tick(): void {
  const elapsed = elapsedBeforePause + (performance.now() - phaseStart) / 1000;
  const left = Math.max(0, phaseTotal.value - elapsed);
  timeLeft.value = left;

  const whole = Math.ceil(left);
  if (whole < lastWholeSecond) {
    lastWholeSecond = whole;
    if (whole > 0 && whole <= 3) sfx.tick();
  }

  if (phase.value === 'recon') {
    const n = night.value!;
    while (rumorsShown < n.rumors.length && elapsed >= BALANCE.rumorTimes[Math.min(rumorsShown, BALANCE.rumorTimes.length - 1)]) {
      showRumor(n.rumors[rumorsShown++]);
    }
    if (left <= 0) startHide();
  } else if (phase.value === 'hide') {
    if (elapsed >= heartbeatAt) {
      heartbeatAt += 0.85;
      sfx.heart(0.7);
    }
    if (left <= 0) endHide();
  }
}

function showRumor(r: Rumor): void {
  recordRumor(r);
  bubble.value = r;
  rumorSound(r.layer, r.traitId);
  window.clearTimeout(bubbleTimer);
  bubbleTimer = window.setTimeout(() => (bubble.value = null), 3800);
}

function say(text: string): void {
  notice.value = text;
  window.clearTimeout(noticeTimer);
  noticeTimer = window.setTimeout(() => (notice.value = null), 2500);
}

/** Recon → hide (also the "skip" button). Unheard rumours are still heard. */
export function startHide(): void {
  const n = night.value;
  if (!n || phase.value !== 'recon') return;
  while (rumorsShown < n.rumors.length) showRumor(n.rumors[rumorsShown++]);
  sfx.step();
  startPhase('hide', BALANCE.hideSeconds);
}

export function choose(index: number): void {
  const n = night.value;
  if (!n) return;
  if (phase.value === 'recon') {
    say('Рано. Прятаться можно, когда он подойдёт к двери.');
    return;
  }
  if (phase.value !== 'hide') return;
  hide(n, index);
  chosen.value = index;
  sfx.blip();
}

/** "I'm ready" — or the timer ran out. */
export function endHide(): void {
  const n = night.value;
  const r = run.value;
  if (!n || !r || phase.value !== 'hide') return;
  stopTimer();
  phase.value = 'purge';
  timeLeft.value = 0;
  purge.value = runPurge(nightRng(r).fork('purge'), n, r.cs.killer);
}

export function useUv(): void {
  const n = night.value;
  const r = run.value;
  if (!n || !r || uvCharges.value <= 0 || phase.value === 'purge') return;
  uvCharges.value -= 1;
  uvSpots.value = mostDangerous(n, r.cs.killer, 2);
  sfx.zap();
}

/** Opening the dossier mid-night freezes the clock. */
export function pauseNight(): void {
  if (timer === undefined) return;
  elapsedBeforePause += (performance.now() - phaseStart) / 1000;
  stopTimer();
}

export function resumeNight(): void {
  if (timer !== undefined || !night.value || phase.value === 'purge') return;
  runTimer();
}

export function clearNight(): void {
  stopTimer();
  night.value = null;
  purge.value = null;
  nightNumber.value = 0;
}
