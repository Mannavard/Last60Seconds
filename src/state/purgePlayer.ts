import { computed, signal } from '@preact/signals';
import { sfx } from '../audio/sfx';
import type { Clue } from '../core/caseGen';
import type { Observation } from '../core/observe';
import type { Point } from '../core/types';
import type { FireResult } from '../core/fire';
import { BALANCE } from '../data/balance';
import { BALK_PAUSE, BLOCK_PAUSE, EAR_LISTEN, GAIT, LIGHT_PAUSE, OUT_PAUSE } from '../data/gait';
import type { BeatKind } from '../core/night';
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
/**
 * What he is doing right now. No marks over his head: a stop at a spot looks the same
 * whether he strikes or walks on — only the short windup ('raise') gives the blow away.
 */
export type Pose = '' | 'stop' | 'raise' | 'look' | 'twitch' | 'match';
export const hunterPose = signal<Pose>('');
/** Which way he faces, degrees (0 = right, 90 = down): his torch points there. */
export const facing = signal(0);
/** How long the current step takes (ms at ×1), so the sprite glides exactly one tile. */
export const stepMs = signal(110);
/** The lame leg: the sprite leans on every dragging step. */
export const limp = signal(false);
/** A sideways sway (smell: he goes where his nose leads), in tiles. */
export const sway = signal<Point>({ x: 0, y: 0 });
/** Rooms he switched the light on in (afraid of the dark). */
export const litRooms = signal<number[]>([]);
/** Petrol dripping from the arsonist's canister. */
export const petrol = signal<Point[]>([]);
export const struck = signal<number[]>([]);
export const sniffing = signal<number | null>(null);
export const targeting = signal<number | null>(null);
export const trail = signal<Point[]>([]);
export const ghost = signal(false);
/** Dead on normal/hard: the screen goes dark until the night is over (Part 38). */
export const blackout = signal(false);
export const finished = signal(false);
/**
 * After the night, may the map and the list show what he did (checked K-th, left alone, where the
 * paper was)? Yes if you lived or watched as a ghost; not when the line went dead (normal / hard):
 * you only know what you saw before the dark.
 */
export const revealed = computed(() => finished.value && !blackout.value);
export const speed = signal(1);
export const flash = signal(0);
/** The hunt's story feed, newest first; each line keeps its id so older ones only slide down and are never redrawn. */
export const log = signal<{ id: number; text: string }[]>([]);
let logId = 0;
export const nightClues = signal<Clue[]>([]);
export const nightSeen = signal<Observation[]>([]);
/** The fire clock (fire.ts ticks), or null while nothing burns. */
export const fireTick = signal<number | null>(null);
/** You, running out of the burning house. */
export const runner = signal<Point | null>(null);
/** His hiding place, once he's climbed out of it (a lair night). */
export const lairOpen = signal<number | null>(null);

/** The lesson holds the hunt still for a look at him (a freeze-frame): every pause waits it out. */
export const held = signal(false);

let token = 0;

const wait = (ms: number, my: number) =>
  new Promise<boolean>((resolve) =>
    window.setTimeout(function done() {
      if (held.value && my === token) window.setTimeout(done, 80);
      else resolve(my === token);
    }, ms / speed.value),
  );

function vibrate(ms: number): void {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* not supported */
  }
}

function say(line: string): void {
  if (blackout.value) return;
  log.value = [{ id: ++logId, text: line }, ...log.value].slice(0, 8);
}

export function resetPurge(): void {
  token++;
  held.value = false;
  hunter.value = null;
  hunterPose.value = '';
  facing.value = 0;
  stepMs.value = 110;
  limp.value = false;
  sway.value = { x: 0, y: 0 };
  litRooms.value = [];
  petrol.value = [];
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
  const killer = r.cs.killer;
  const lame = killer.phobia === 'lame';
  const gait = GAIT[killer.pattern];
  const between = (x: readonly [number, number]) => x[0] + Math.random() * (x[1] - x[0]);
  const roomAt = (pt: Point) => n.house.roomOf[pt.y]?.[pt.x] ?? -1;
  const centre = (spot: number) => ({ x: n.spots[spot].x + n.spots[spot].w / 2 - 0.5, y: n.spots[spot].y + n.spots[spot].h / 2 - 0.5 });
  const face = (to: Point) => {
    const h = hunter.value;
    if (h && (to.x !== h.x || to.y !== h.y)) facing.value = (Math.atan2(to.y - h.y, to.x - h.x) * 180) / Math.PI;
  };
  // Looking around: the torch swings one way, the other, and back.
  const lookAround = async (ms: number): Promise<boolean> => {
    const base = facing.value;
    hunterPose.value = 'look';
    for (const turn of [-80, 75, -30, 0]) {
      facing.value = base + turn;
      if (!(await wait(ms / 4, my))) return false;
    }
    hunterPose.value = '';
    return true;
  };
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
  let rageLine = false;
  /** Is the next blow after step k part of his fit of rage? */
  const rageNext = (k: number): boolean => {
    for (const st of p.script.slice(k + 1)) {
      if (st.kind === 'strike') return Boolean(st.rage);
      if (st.kind !== 'walk') return false;
    }
    return false;
  };
  if (killer.phobia === 'nycto') {
    const first = p.script[0];
    if (first.kind === 'enter' || first.kind === 'emerge') litRooms.value = [roomAt(first.at)];
  }

  /** A stop on his way (core decided where; here it's only shown). */
  const beat = async (what: BeatKind, room?: number): Promise<boolean> => {
    switch (what) {
      case 'threshold':
        return lookAround(between(gait.threshold));
      case 'light':
        sfx.click();
        if (room !== undefined) litRooms.value = [...litRooms.value, room];
        hunterPose.value = 'stop';
        if (!(await wait(LIGHT_PAUSE, my))) return false;
        hunterPose.value = '';
        return true;
      case 'balk': {
        // He stops in the doorway, half turns away — then makes himself go in.
        const base = facing.value;
        hunterPose.value = 'stop';
        sfx.exhale();
        if (!(await wait(BALK_PAUSE * 0.45, my))) return false;
        facing.value = base + 180;
        if (!(await wait(BALK_PAUSE * 0.3, my))) return false;
        facing.value = base;
        if (!(await wait(BALK_PAUSE * 0.25, my))) return false;
        hunterPose.value = '';
        return true;
      }
      case 'listen': {
        // The listener freezes and turns his head; the sadist only twitches.
        const ear = killer.sense === 'ear';
        hunterPose.value = killer.pattern === 'sadist' && !ear ? 'twitch' : 'look';
        if (ear) facing.value += Math.random() < 0.5 ? -50 : 50;
        if (!(await wait(between(ear ? EAR_LISTEN : gait.listen), my))) return false;
        hunterPose.value = '';
        return true;
      }
      case 'glance': {
        const base = facing.value;
        facing.value = base + 180;
        hunterPose.value = 'look';
        if (!(await wait(750, my))) return false;
        facing.value = base;
        hunterPose.value = '';
        return true;
      }
    }
  };

  /**
   * He stops at a spot: the same whether he hits it or walks on. Long at yours, always.
   * Returns false if interrupted.
   */
  const stopAt = async (spot: number, strike: boolean): Promise<boolean> => {
    sniffing.value = spot;
    hunterPose.value = 'stop';
    const c = centre(spot);
    face({ x: Math.round(c.x), y: Math.round(c.y) });
    const mine = spot === n.playerSpot;
    holding = mine;
    const total = between(mine ? gait.mine : gait.stop);
    // What each of them does while standing there.
    if (killer.sense === 'smell') sfx.sniff();
    if (killer.pattern === 'sadist') {
      sfx.knock();
      hunterPose.value = 'twitch';
      if (!(await wait(total * 0.45, my))) return false;
      hunterPose.value = 'stop';
      if (Math.random() < 0.6) sfx.knock();
      if (!(await wait(total * 0.55, my))) return false;
    } else if (killer.pattern === 'arson') {
      // He strikes a match, holds it… and shakes it out.
      sfx.match();
      hunterPose.value = 'match';
      if (!(await wait(total * 0.6, my))) return false;
      hunterPose.value = 'stop';
      if (!(await wait(total * 0.4, my))) return false;
    } else if (!(await wait(total, my))) return false;
    if (strike) {
      hunterPose.value = 'raise';
      targeting.value = spot;
      if (!(await wait(gait.windup, my))) return false;
    }
    holding = false;
    return true;
  };
  const tidy = async (): Promise<boolean> => {
    if (!gait.tidy) return true;
    hunterPose.value = 'stop';
    sfx.tidy();
    if (!(await wait(gait.tidy, my))) return false;
    hunterPose.value = '';
    return true;
  };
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
      case 'walk': {
        const beats = new Map((step.beats ?? []).map((b) => [b.at, b]));
        const rushFrom = step.rush ? step.path.length - 4 : Infinity;
        for (const [i, pt] of step.path.entries()) {
          const b = beats.get(i);
          if (b && !(await beat(b.what, b.room))) return;
          const fast = i >= rushFrom;
          let ms = fast ? gait.rush : gait.tile * (1 + (Math.random() * 2 - 1) * gait.jitter);
          steps++;
          if (lame) {
            // Step… drag. The dragging step is slow and the body leans.
            ms = steps % 2 ? ms * 0.85 : ms * 2.1;
            limp.value = !(steps % 2);
          }
          if (killer.sense === 'smell') {
            const k = Math.sin(steps * 0.9) * 0.22;
            sway.value = pt.x !== (hunter.value?.x ?? pt.x) ? { x: 0, y: k } : { x: k, y: 0 };
          }
          stepMs.value = ms;
          face(pt);
          // Passing close by, his eyes (and the torch) drift toward where you are — and move on.
          if (me && !fast && !ghost.value && dist() < 5 && Math.random() < 0.3) face({ x: Math.round(me.x + me.w / 2 - 0.5), y: Math.round(me.y + me.h / 2 - 0.5) });
          hunter.value = pt;
          tickFire();
          if (cut) break script;
          if (bloody && steps % 3 === 0) trail.value = [...trail.value, pt];
          if (killer.pattern === 'arson' && steps % 4 === 0) petrol.value = [...petrol.value, pt];
          // Footsteps get louder as he comes closer to you.
          const near = Math.max(0.25, Math.min(1.2, 1.3 - dist() / 12));
          if (lame && !(steps % 2)) sfx.drag();
          else if (fast || steps % 2 || killer.pattern === 'pedant') sfx.step((fast ? 1 : 0.8) * near);
          if (!(await wait(ms, my))) return;
        }
        limp.value = false;
        break;
      }
      case 'block':
        // Between you and the door: he stands in the hall and looks the house over.
        say('Он встал в прихожей — между тобой и дверью.');
        if (!(await lookAround(BLOCK_PAUSE))) return;
        break;
      case 'out':
        hunter.value = null;
        sniffing.value = null;
        sfx.creak();
        say('Дверь хлопнула. Тишина.');
        if (!(await wait(OUT_PAUSE, my))) return;
        break;
      case 'back':
        sfx.creak();
        hunter.value = step.at;
        say('Скрип. Он вернулся.');
        if (!(await wait(800, my))) return;
        break;
      case 'sniff': {
        if (!(await stopAt(step.spot, false))) return;
        sniffing.value = null;
        hunterPose.value = '';
        const mine = step.spot === n.playerSpot;
        say(mine ? `Он стоял прямо у твоего укрытия… и ушёл.` : seen(step.spot) ? `Он постоял у ${step.spot + 1}… и пошёл дальше.` : 'Шаги стихли где-то в доме… и снова пошли.');
        if (!(await tidy())) return;
        break;
      }
      case 'strike': {
        if (step.rage) {
          // His fit of rage: no standing and listening — he swings at once.
          sniffing.value = step.spot;
          const c = centre(step.spot);
          face({ x: Math.round(c.x), y: Math.round(c.y) });
          hunterPose.value = 'raise';
          targeting.value = step.spot;
          if (!(await wait(gait.windup, my))) return;
        } else if (!(await stopAt(step.spot, true))) return;
        sfx.stab();
        vibrate(step.spot === n.playerSpot ? 400 : 60);
        struck.value = [...struck.value, step.spot];
        targeting.value = null;
        sniffing.value = null;
        hunterPose.value = '';
        bloody = true;
        if (!seen(step.spot)) say('Удар где-то в доме.');
        else if (step.rage) say(rageLine ? `…и №${step.spot + 1}!` : `Он в ярости — крушит всё подряд: и №${step.spot + 1}!`);
        if (step.rage) rageLine = true;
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
        // In a rage the next blow comes almost at once.
        if (!(await wait(step.rage || rageNext(k) ? 120 : 320, my))) return;
        if (!(await tidy())) return;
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
