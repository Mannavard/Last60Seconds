import { signal } from '@preact/signals';
import { sfx } from '../audio/sfx';
import { createRun } from '../core/run';
import { placeLures } from '../core/lures';
import { PROLOGUE_KILLER, prologueHunt, prologueNight } from '../core/prologue';
import { Rng } from '../core/rng';
import { TRAINING_CASE } from '../data/cases';
import { BASE_POOL } from '../data/traits';
import { reset } from '../ui/router';
import { chosen, clearNight, hovered, night, nightOf, phase, prologueOn, purge } from './night';
import { ghost, playPurge, resetPurge } from './purgePlayer';
import { run } from './run';
import { hide } from '../core/night';

/**
 * The prologue (core/prologue.ts) as it plays:
 *  gate — a black screen and one button (a browser plays no sound before a click);
 *  bang — he is breaking the door in, the thought comes;
 *  pick — the hiding places light up, pick one;
 *  hunt — he is in; nothing to do but watch;
 *  red → dark — the blow, then black; then the title screen.
 */
export type Stage = 'gate' | 'bang' | 'pick' | 'hunt' | 'red' | 'dark';
export const stage = signal<Stage>('gate');
/** The thought, word group by word group, as it comes. */
export const thought = signal<string[]>([]);
/** Bumped on every blow at the door: the screen shakes. */
export const bang = signal(0);

const SEEN_KEY = 'hi.prologue';
export function prologueSeen(): boolean {
  try {
    return window.localStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
}
function markSeen(): void {
  try {
    window.localStorage.setItem(SEEN_KEY, '1');
  } catch {
    /* private mode */
  }
}

let timers: number[] = [];
const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
const clearTimers = () => {
  timers.forEach((t) => window.clearTimeout(t));
  timers = [];
};

const orientation = () => (window.innerWidth < 760 && window.innerHeight > window.innerWidth ? 'portrait' : 'landscape');

/** Open the prologue. `gate`: wait for a click first (the very first launch: no sound before one). */
export function startPrologue(gate: boolean): void {
  clearTimers();
  resetPurge();
  const made = createRun(TRAINING_CASE, 'prologue', BASE_POOL);
  const suspects = made.cs.suspects.map((s, i) => (i === made.cs.killerIndex ? { ...s, height: 'tall' as const, she: false } : s));
  run.value = {
    ...made,
    cs: { ...made.cs, killer: PROLOGUE_KILLER, suspects, plain: false, mo: made.cs.mo ? { ...made.cs.mo, entry: 'force' } : { gloves: true, entry: 'force', habits: [] } },
    token: 'prologue',
    tutorial: false,
    coachSeen: [],
    knew: [],
  };
  const n = prologueNight(orientation());
  n.lures = placeLures(new Rng('prologue-lures'), n.house, PROLOGUE_KILLER);
  night.value = n;
  nightOf.value = 'prologue';
  chosen.value = null;
  hovered.value = null;
  purge.value = null;
  // The house is lit, the clock stands: only the door is being broken.
  phase.value = 'door';
  prologueOn.value = true;
  thought.value = [];
  reset('prologue');
  if (gate) stage.value = 'gate';
  else begin();
}

/** The door: blows, the thought, then the hiding places. */
export function begin(): void {
  stage.value = 'bang';
  const blow = (at: number, v = 1) => later(at, () => {
    sfx.bang(v);
    bang.value++;
  });
  blow(300);
  blow(1100, 0.8);
  blow(1550);
  blow(2700, 1.1);
  blow(3150, 0.9);
  later(2000, () => (thought.value = ['О нет…']));
  later(3500, () => (thought.value = ['О нет…', 'он уже здесь…']));
  later(5000, () => (thought.value = ['О нет…', 'он уже здесь…', 'Мне нужно спрятаться!']));
  later(5600, () => {
    stage.value = 'pick';
    // While you choose, the door keeps taking blows — faster, then on and on, until you hide.
    let gap = 1500;
    const next = () => later(gap, () => {
      if (stage.value !== 'pick') return;
      sfx.bang(0.8 + Math.random() * 0.35);
      bang.value++;
      gap = Math.max(700, gap * 0.88) * (0.8 + Math.random() * 0.5);
      next();
    });
    next();
  });
}

/** A hiding place picked: he breaks in, and the hunt plays itself. */
export function pickSpot(index: number): void {
  const n = night.value;
  if (stage.value !== 'pick' || !n) return;
  clearTimers();
  hide(n, index);
  chosen.value = index;
  sfx.step(0.4);
  stage.value = 'hunt';
  thought.value = [];
  later(900, () => {
    const hunt = prologueHunt(n, PROLOGUE_KILLER, `prologue-${Date.now()}`);
    phase.value = 'purge';
    purge.value = { ...hunt, observations: [], fire: null };
    void playPurge({ prologue: true });
  });
}

/** He struck you: red, then black, then the title screen. */
export function onStruck(): void {
  if (stage.value !== 'hunt') return;
  stage.value = 'red';
  later(900, () => (stage.value = 'dark'));
  later(3400, finishPrologue);
}

/** Done (or skipped): leave no trace of the prologue's house and run. */
export function finishPrologue(): void {
  clearTimers();
  markSeen();
  resetPurge();
  clearNight();
  prologueOn.value = false;
  phase.value = 'recon';
  chosen.value = null;
  run.value = null;
  thought.value = [];
  stage.value = 'gate';
  reset('menu');
}

/** Watches for the blow on you (ghost: the line breaks). */
export function watchStrike(): () => void {
  const id = window.setInterval(() => {
    if (stage.value === 'hunt' && ghost.value) onStruck();
  }, 50);
  return () => window.clearInterval(id);
}
