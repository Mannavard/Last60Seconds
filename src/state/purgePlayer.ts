import { signal } from '@preact/signals';
import { sfx } from '../audio/sfx';
import type { Clue } from '../core/caseGen';
import type { Observation } from '../core/observe';
import type { Point } from '../core/types';
import type { FireResult } from '../core/fire';
import { BALANCE } from '../data/balance';
import { limitedViewRooms, night, purge } from './night';
import { awardClues, awardNotes, recordDeath, recordObservations, run } from './run';
import { difficultyOf, gainShards } from '../core/progress';
import { SHARDS } from '../data/memories';
import { progress, updateProgress } from './progress';
import { nightMemories } from './night';

/**
 * Plays the purge script produced by core: the killer walks tile by tile,
 * stops at fake-out spots, strikes, then leaves. Purely presentation —
 * the outcome was decided before the first step.
 */
export const hunter = signal<Point | null>(null);
export const hunterMark = signal<'' | '?' | '!'>('');
export const struck = signal<number[]>([]);
export const sniffing = signal<number | null>(null);
export const targeting = signal<number | null>(null);
export const trail = signal<Point[]>([]);
export const ghost = signal(false);
/** Dead on normal/hard: the screen goes dark until the night is over (Part 38). */
export const blackout = signal(false);
export const finished = signal(false);
export const speed = signal(1);
export const flash = signal(0);
export const log = signal<string[]>([]);
export const nightClues = signal<Clue[]>([]);
export const nightSeen = signal<Observation[]>([]);
/** The fire clock (fire.ts ticks), or null while nothing burns. */
export const fireTick = signal<number | null>(null);
/** You, running out of the burning house. */
export const runner = signal<Point | null>(null);
/** His hiding place, once he's climbed out of it (a lair night). */
export const lairOpen = signal<number | null>(null);

let token = 0;

const wait = (ms: number, my: number) =>
  new Promise<boolean>((resolve) => window.setTimeout(() => resolve(my === token), ms / speed.value));

function vibrate(ms: number): void {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* not supported */
  }
}

function say(line: string): void {
  if (blackout.value) return;
  log.value = [line, ...log.value].slice(0, 4);
}

export function resetPurge(): void {
  token++;
  hunter.value = null;
  hunterMark.value = '';
  struck.value = [];
  sniffing.value = null;
  targeting.value = null;
  trail.value = [];
  ghost.value = false;
  blackout.value = false;
  finished.value = false;
  speed.value = 1;
  log.value = [];
  nightClues.value = [];
  nightSeen.value = [];
  fireTick.value = null;
  runner.value = null;
  lairOpen.value = null;
}

export function toggleSpeed(): void {
  speed.value = speed.value === 1 ? 3 : 1;
}

export async function playPurge(): Promise<void> {
  const n = night.value;
  const p = purge.value;
  const r = run.value;
  if (!n || !p || !r) return;
  resetPurge();
  const my = token;
  const lame = r.cs.killer.phobia === 'lame';
  // Experiment: what you can't see from your spot, you only hear.
  const view = limitedViewRooms();
  const seen = (spot: number) => !view || ghost.value || view.has(n.spots[spot].roomId);
  const me = n.playerSpot !== null ? n.spots[n.playerSpot] : null;
  const dark = !difficultyOf(progress.value, r.tutorial).seeAfterDeath;
  // Dead on normal/hard: the line goes dead — nothing more is seen or heard, the hunt isn't played out.
  let cut = false;

  if (p.outcome.caughtInOpen) {
    ghost.value = true;
    flash.value++;
    sfx.stab();
    say('Ты не успел спрятаться.');
    if (dark) {
      blackout.value = true;
      cut = true;
    }
  }

  // Heartbeat: faster and louder as he gets closer to you. Stops dead while he listens at your spot.
  let beating = true;
  let holding = false;
  const dist = () => (me && hunter.value ? Math.abs(hunter.value.x - me.x) + Math.abs(hunter.value.y - me.y) : 99);
  void (async () => {
    while (beating && my === token) {
      const d = dist();
      if (!ghost.value && !holding) sfx.heart(d < 4 ? 1 : d < 9 ? 0.7 : 0.4);
      await wait(d < 3 ? 280 : d < 6 ? 420 : d < 10 ? 600 : 850, my);
    }
  })();

  let bloody = false;
  let steps = 0;
  // The fire clock runs one tick per tile he walks, the same as in core (fire.ts).
  const fire = p.fire;
  let clock: number | null = null;
  let burnt = false;
  const die = (line: string) => {
    if (ghost.value) return;
    ghost.value = true;
    flash.value++;
    sfx.stab();
    vibrate(400);
    say(line);
    if (dark) {
      blackout.value = true;
      cut = true;
    }
  };
  const tickFire = () => {
    if (clock === null) return;
    clock++;
    fireTick.value = clock;
    if (clock % 3 === 0) sfx.crackle();
    if (!burnt && fire?.fate === 'burned' && fire.burnedAt !== null && clock >= fire.burnedAt) {
      burnt = true;
      die('Огонь добрался до твоего укрытия.');
    }
  };
  // What you see him do inside (Part 37) is said the moment it happens.
  const sights = (k: number) => {
    for (const o of p.observations) if (o.moment === k && (o.kind === 'behavior' || o.kind === 'weapon')) say(o.text);
  };
  script: for (const [k, step] of p.script.entries()) {
    if (my !== token) return;
    if (cut) break;
    if (k > 0) sights(k - 1);
    switch (step.kind) {
      case 'enter':
        hunter.value = step.at;
        sfx.creak();
        say('Дверь открывается…');
        if (!(await wait(1100, my))) return;
        break;
      case 'emerge':
        hunter.value = step.at;
        lairOpen.value = step.spot;
        sfx.creak();
        say(step.spot === n.playerSpot ? 'Там кто-то есть…' : `Дверца №${step.spot + 1} открывается изнутри…`);
        if (!(await wait(1300, my))) return;
        break;
      case 'ignite': {
        clock = step.tick;
        fireTick.value = clock;
        sfx.whoosh();
        say(seen(step.spot) ? `Он плеснул из канистры на №${step.spot + 1} и чиркнул спичкой.` : 'Запахло бензином. Потом — треск огня.');
        for (let i = 0; i < BALANCE.fire.ignite; i++) {
          if (!(await wait(110, my))) return;
          tickFire();
        }
        break;
      }
      case 'walk':
        for (const pt of step.path) {
          hunter.value = pt;
          tickFire();
          if (cut) break script;
          if (bloody && steps % 3 === 0) trail.value = [...trail.value, pt];
          steps++;
          // Footsteps get louder as he comes closer to you.
          const near = Math.max(0.25, Math.min(1.2, 1.3 - dist() / 12));
          if (lame) {
            if (steps % 2) sfx.step(0.8 * near);
            else sfx.drag();
            if (!(await wait(steps % 2 ? 100 : 230, my))) return;
          } else {
            if (steps % 2) sfx.step(0.8 * near);
            if (!(await wait(110, my))) return;
          }
        }
        break;
      case 'sniff': {
        sniffing.value = step.spot;
        hunterMark.value = '?';
        sfx.sniff();
        const mine = step.spot === n.playerSpot;
        holding = mine;
        if (!(await wait(mine ? 2200 : 900, my))) return;
        holding = false;
        sniffing.value = null;
        hunterMark.value = '';
        say(mine ? `Он стоял прямо у твоего укрытия… и ушёл.` : seen(step.spot) ? `Он постоял у ${step.spot + 1}… и пошёл дальше.` : 'Шаги стихли где-то в доме… и снова пошли.');
        break;
      }
      case 'strike': {
        targeting.value = step.spot;
        hunterMark.value = '!';
        if (!(await wait(step.throughWall ? 450 : 600, my))) return;
        sfx.stab();
        vibrate(step.spot === n.playerSpot ? 400 : 60);
        struck.value = [...struck.value, step.spot];
        targeting.value = null;
        hunterMark.value = '';
        bloody = true;
        if (!seen(step.spot)) say('Удар где-то в доме.');
        else if (step.throughWall) say(`Удар сквозь стену — укрытие ${step.spot + 1}!`);
        if (step.spot === n.playerSpot && !ghost.value) {
          ghost.value = true;
          flash.value++;
          say(dark ? 'Связь рвётся. Темнота.' : 'Связь рвётся. Ты — призрак.');
          if (dark) {
            blackout.value = true;
            cut = true;
          }
        }
        if (cut) break script;
        if (!(await wait(320, my))) return;
        break;
      }
      case 'leave':
        hunter.value = null;
        sfx.creak();
        say(fire?.ignitions.length ? 'Он ушёл. А дом горит.' : 'Он ушёл.');
        break;
    }
  }
  beating = false;
  if (!(cut as boolean)) {
    sights(p.script.length - 1);
    if (fire?.ignitions.length && !(await playFire(fire, clock ?? fire.leaveTick, tickFire, (t) => (clock = t), die, my))) return;
  }
  // A dead line gets a long beat of black before the report.
  if (!(await wait((cut as boolean) ? 1800 : 700, my))) return;

  recordObservations(p.observations);
  if (!p.outcome.survived) {
    recordDeath();
    // Dying in the dive shakes a memory loose.
    updateProgress((x) => {
      nightMemories.value = [...nightMemories.value, ...gainShards(x, SHARDS.death)];
    });
  }
  nightSeen.value = p.observations;
  const clues = [...awardClues(p.outcome.clues), ...awardNotes(p.outcome.notes)];
  nightClues.value = clues;
  if (p.outcome.survived) sfx.good();
  else sfx.sting();
  finished.value = true;
}

/**
 * After he's gone the fire keeps spreading (same ticks as core): you wait a moment, then run —
 * for the door, a window, or the corner the fire won't reach. Returns false if interrupted.
 */
async function playFire(
  fire: FireResult, start: number, tick: () => void, set: (t: number) => void, die: (line: string) => void, my: number,
): Promise<boolean> {
  set(start);
  fireTick.value = start;
  const { climb, wait: pause } = BALANCE.fire;
  const esc = fire.escape;
  const end = fire.fate === 'burned'
    ? Math.max(fire.burnedAt ?? start, start) + 10
    : esc ? esc.from + esc.path.length + climb + 8 : start + pause + 14;
  const stop = Math.min(fire.outTick, end);
  if (fire.fate === 'outside') say('Ты снаружи, на карнизе. В комнатах — дым.');
  for (let t = start; t < stop; ) {
    if (!(await wait(110, my))) return false;
    tick();
    t++;
    if (!esc) continue;
    const i = t - esc.from;
    if (i === 0) say(esc.via === 'corner' ? 'Выход отрезан. Ты забиваешься в угол, подальше от огня…' : 'Ты выскочил из укрытия — и бежишь.');
    if (i >= 0 && i < esc.path.length) runner.value = esc.path[i];
  }
  if (fire.fate === 'escaped') {
    say(esc?.via === 'window' ? 'Ты выбрался через окно.' : 'Ты выбежал через дверь.');
    runner.value = null;
  } else if (fire.fate === 'saved') say('Сирены. Пожарные успели — до тебя огонь не дошёл.');
  else if (fire.fate === 'burned') die('Огонь добрался до тебя раньше, чем ты до выхода.');
  return true;
}
