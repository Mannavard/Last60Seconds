import { computed, signal } from '@preact/signals';
import { sfx } from '../audio/sfx';
import { finalBoom, setDread } from '../audio/music';
import type { Clue } from '../core/caseGen';
import type { Observation } from '../core/observe';
import type { Point } from '../core/types';
import type { FireResult } from '../core/fire';
import { BALANCE } from '../data/balance';
import { BALK_PAUSE, BLOCK_PAUSE, EAR_HALT, EAR_LISTEN, GAIT, LIGHT_PAUSE, LOOKBACK, OUT_PAUSE, OVER_SHOULDER, SURVEY, SURVEY_MARKS, SUSPICION } from '../data/gait';
import type { BeatKind } from '../core/night';
import { ENTRY_LOG, type SceneKind, type ScenePiece } from '../data/court';
import { HOST_AT, LURE_BRUSH, LURE_SOUND, type LureState } from '../data/lures';
import type { LureAnim } from '../render/lures';
import { tvOff } from '../audio/tv';
import type { LabResult } from '../core/court';
import { limitedViewRooms, night, purge } from './night';
import { awardClues, awardNotes, keepScene, recordDeath, recordObservations, run } from './run';
import { difficultyOf } from '../core/progress';
import { progress } from './progress';

/**
 * Plays the purge script produced by core: the killer walks tile by tile,
 * stops at fake-out spots, strikes, then leaves. Purely presentation —
 * the outcome was decided before the first step.
 */
export const hunter = signal<Point | null>(null);
/**
 * What he is doing right now. No marks over his head: a stop at a spot looks the same
 * whether he strikes or walks on — only the short windup ('raise') gives the blow away.
 * 'halt': stopped dead, stiff; 'lean': leaning in toward a hiding place, eyes narrowed.
 */
export type Pose = '' | 'stop' | 'raise' | 'look' | 'twitch' | 'halt' | 'lean';
/** How hard he peers, 0..1: the torch beam narrows and reaches further. */
export const focus = signal(0);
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

/** What he did before leaving (core/court.ts), once he did it: the map shows it, the morning looks at it. */
export const scenePlayed = signal<{ what: SceneKind; piece: ScenePiece } | null>(null);
/** How the things about the house (core/lures.ts) are now (index as in the night's lures; empty — as they were). */
export const lureStates = signal<LureState[]>([]);
/** The thing he is handling right now, part-way from how it was. */
export const lureAnim = signal<LureAnim | null>(null);
/** The morning inspection: the pieces picked for the lab's envelopes, and the lab's paper once it came back. */
export const envelopes = signal<ScenePiece[]>([]);
export const labPaper = signal<LabResult[] | null>(null);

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
  focus.value = 0;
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
  scenePlayed.value = null;
  lureStates.value = [];
  lureAnim.value = null;
  envelopes.value = [];
  labPaper.value = null;
}

export function toggleSpeed(): void {
  speed.value = speed.value === 1 ? 3 : 1;
}

/** `prologue`: the prologue's hunt (state/prologue.ts) — shown only; nothing is recorded after. */
export async function playPurge(opts: { prologue?: boolean } = {}): Promise<void> {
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
  /** An angle in -180..180, so nothing downstream ever counts a turn the long way. */
  const norm = (a: number) => ((((a % 360) + 540) % 360) - 180);
  /** Swings the torch to `to` degrees over `ms`, the short way round. */
  const turnTo = async (to: number, ms: number): Promise<boolean> => {
    const from = facing.value;
    const delta = ((((to - from) % 360) + 540) % 360) - 180;
    const n = Math.max(1, Math.round(ms / 45));
    for (let i = 1; i <= n; i++) {
      facing.value = norm(from + (delta * i) / n);
      if (!(await wait(ms / n, my))) return false;
    }
    return true;
  };
  const angleTo = (spot: number) => {
    const h = hunter.value!;
    const c = centre(spot);
    return (Math.atan2(c.y - h.y, c.x - h.x) * 180) / Math.PI;
  };
  /**
   * In a doorway he looks the room over, each in his own way (data/gait.ts SURVEY): the pedant's torch
   * goes slowly from hiding place to hiding place; the brawler's jerks hop-hop-hop over the room; the
   * sadist's darts and comes back to one; the returner looks it over — then back over his shoulder.
   */
  const survey = async (room: number | undefined): Promise<boolean> => {
    const sv = SURVEY[killer.pattern];
    const base = facing.value;
    const rel = (a: number) => ((((a - base) % 360) + 540) % 360) - 180;
    // The hiding places in front of him, left to right; an empty room gets looked over in quarters.
    let marks = (room === undefined ? [] : n.spots.filter((s) => s.roomId === room).map((s) => rel(angleTo(s.index))))
      .filter((a) => Math.abs(a) < 135)
      .sort((a, b) => a - b);
    if (marks.length > SURVEY_MARKS) marks = Array.from({ length: SURVEY_MARKS }, (_, i) => marks[Math.round((i * (marks.length - 1)) / (SURVEY_MARKS - 1))]);
    // Hop-hop: one side, the other, back across; the others go over it left to right.
    if (sv.style === 'snap') marks = [-70, 55, -25, 30];
    else if (marks.length < 2) marks = [-65, -20, 25, 65];
    if (sv.style === 'jerk') {
      marks = [...marks].sort(() => Math.random() - 0.5);
      marks.push(marks[Math.floor(Math.random() * marks.length)]);
    }
    hunterPose.value = sv.style === 'snap' ? 'halt' : 'look';
    for (const a of marks) {
      const dwell = sv.style === 'jerk' ? sv.dwell * (0.4 + Math.random() * 1.4) : sv.dwell;
      if (!(await turnTo(base + a, sv.move)) || !(await wait(dwell, my))) return false;
    }
    if (sv.style === 'over') {
      // Over his shoulder: the way he came.
      if (!(await turnTo(base + 180, OVER_SHOULDER[0])) || !(await wait(OVER_SHOULDER[1], my))) return false;
    }
    if (!(await turnTo(base, sv.style === 'sweep' ? sv.move : 90))) return false;
    hunterPose.value = '';
    return true;
  };
  const beam = killer.sense !== 'night';
  // Experiment: what you can't see from your spot, you only hear.
  const view = limitedViewRooms();
  /** How the log names a spot: by what it is, never by its number (the map has the numbers). */
  const as = (spot: number) => n.spots[spot].template.say;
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
      // In the prologue the heart is the loudest thing in the house once he is close.
      if (!ghost.value && (!holding || opts.prologue)) sfx.heart(opts.prologue ? (d < 4 ? 2.6 : d < 7 ? 1.9 : d < 11 ? 1.1 : 0.5) : d < 4 ? 1 : d < 9 ? 0.7 : 0.4);
      // In the prologue, while his torch is on your place the heart quickens a little: 5%, 10% up close.
      const onMe = opts.prologue && holding;
      await wait((d < 3 ? 280 : d < 6 ? 420 : d < 10 ? 600 : 850) * (onMe ? (d < 6 ? 0.9 : 0.95) : 1), my);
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
        return survey(room);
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
   * With `doubt` he leans in, narrows his eyes and thinks — longer the more he doubts (a «Подозрение»);
   * `sure`: back from a double take, he barely stops. Returns false if interrupted.
   */
  const stopAt = async (spot: number, strike: boolean, doubt?: number, sure = false): Promise<boolean> => {
    sniffing.value = spot;
    hunterPose.value = 'stop';
    const c = centre(spot);
    face({ x: Math.round(c.x), y: Math.round(c.y) });
    const mine = spot === n.playerSpot;
    holding = mine;
    if (doubt !== undefined) {
      const sus = SUSPICION[killer.pattern];
      let total = sus.think[0] + (sus.think[1] - sus.think[0]) * doubt;
      if (killer.sense === 'sharp') total *= 1.25;
      hunterPose.value = 'lean';
      focus.value = 1;
      if (killer.sense === 'smell') sfx.sniff();
      const base = facing.value;
      if (killer.sense === 'ear') facing.value = base + (Math.random() < 0.5 ? -14 : 14);
      if (!(await wait(total * 0.5, my))) return false;
      if (killer.pattern === 'sadist') sfx.knock();
      if (killer.sense === 'ear') facing.value = base;
      if (!(await wait(total * 0.5, my))) return false;
    } else if (sure) {
      if (!(await wait(260, my))) return false;
    } else {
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
      } else if (!(await wait(total, my))) return false;
    }
    if (strike) {
      hunterPose.value = 'raise';
      targeting.value = spot;
      if (!(await wait(gait.windup, my))) return false;
    }
    focus.value = 0;
    holding = false;
    return true;
  };
  const walkedOn = (spot: number) => {
    sniffing.value = null;
    hunterPose.value = '';
    focus.value = 0;
    say(spot === n.playerSpot ? `Он стоял прямо у твоего укрытия… и ушёл.` : seen(spot) ? `Он постоял ${as(spot).at}… и пошёл дальше.` : 'Шаги стихли где-то в доме… и снова пошли.');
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
      case 'enter': {
        // How he gets in is his own, every night: a key, a pick, a shoulder.
        const entry = r.cs.mo?.entry;
        if (entry === 'pick') {
          for (let i = 0; i < 3; i++) {
            sfx.scrape();
            if (!(await wait(420, my))) return;
          }
          sfx.click();
        } else if (entry === 'force') {
          sfx.knock();
          if (!(await wait(260, my))) return;
          sfx.stab();
        } else if (entry === 'key') sfx.handle();
        if (entry && !(await wait(300, my))) return;
        hunter.value = step.at;
        sfx.creak();
        say(entry ? ENTRY_LOG[entry] : 'Дверь открывается…');
        if (!(await wait(1100, my))) return;
        break;
      }
      case 'scene': {
        // Done with the hunt, he does his thing before leaving. Most of it is small and quiet: seen, it's a
        // man lingering at a piece of furniture, said like any other stop; out of sight — a sound, or nothing.
        // It's said once and never put on the board: the player marks it himself, if he caught it.
        const pc = step.piece;
        face({ x: Math.round(pc.x + pc.w / 2 - 0.5), y: Math.round(pc.y + pc.h / 2 - 0.5) });
        hunterPose.value = 'stop';
        focus.value = 0;
        if (!(await wait(600, my))) return;
        const inView = !view || ghost.value || view.has(pc.roomId);
        const tv = pc.kind === 'tv';
        const from = pc.kind === 'nightstand' ? 'тумбочки' : pc.kind === 'desk' ? 'стола' : 'комода';
        // What's left of it is only the paint of things a morning would really see (a glass, a cigarette end).
        scenePlayed.value = { what: step.what, piece: pc };
        let line = '';
        switch (step.what) {
          case 'switch':
            sfx.click();
            if (tv) tvOff();
            line = inView ? (tv ? 'Он выключил телевизор.' : 'Погас торшер.') : tv ? 'Где-то в доме смолк телевизор.' : 'Где-то щёлкнул выключатель.';
            break;
          case 'drink':
            sfx.exhale();
            if (!(await wait(900, my))) return;
            sfx.tick();
            line = inView ? 'Он попил воды из-под крана.' : 'Где-то шумит вода. Потом звякнул стакан.';
            break;
          case 'smoke':
            sfx.click();
            if (!(await wait(500, my))) return;
            sfx.exhale();
            line = inView ? 'Он постоял у окна. Потянуло табачным дымом.' : 'Чиркнула зажигалка. Потянуло табачным дымом.';
            break;
          case 'trophy':
            sfx.tidy();
            if (!(await wait(400, my))) return;
            sfx.tidy();
            line = inView ? `Он задержался у ${from}. Скрипнул ящик.` : 'Где-то выдвинули ящик. Потом задвинули.';
            break;
          case 'book':
            sfx.pages();
            line = inView ? 'Он задержался у книжной полки.' : 'Где-то тихо зашуршали страницы.';
            break;
          case 'piano':
            sfx.note();
            line = inView ? 'Он задержался у пианино. Одна нота.' : 'Где-то в доме прозвучала одна нота.';
            break;
          case 'fridge':
            sfx.fridge();
            if (!(await wait(700, my))) return;
            sfx.fridge();
            line = inView ? 'Он заглянул в холодильник.' : 'Где-то мягко хлопнула дверца холодильника.';
            break;
          case 'mirror':
            // No sound at all: from the hiding place only his steps stopping.
            line = inView ? 'Он постоял у зеркала.' : 'Шаги стихли. Он где-то стоит — и не уходит.';
            break;
        }
        say(line);
        if (!(await wait(1300, my))) return;
        hunterPose.value = '';
        break;
      }
      case 'lure': {
        // Something about the house caught him on his way (core/lures.ts). Seen, the log only says where he
        // stopped — a look and a hand read the same; what changed, the map shows. A sound that stops is told.
        const l = n.lures?.[step.lure];
        if (!l) break;
        const pc = l.piece;
        const inView = !view || ghost.value || view.has(pc.roomId);
        const was = lureStates.value[step.lure] ?? l.start;
        const change = async (ms: number): Promise<boolean> => {
          if (!step.after) return true;
          const frames = Math.max(1, Math.round(ms / 40));
          for (let i = 1; i <= frames; i++) {
            lureAnim.value = { index: step.lure, from: was, k: i / frames };
            if (i === 1) {
              const next = [...lureStates.value];
              for (let j = next.length; j < (n.lures?.length ?? 0); j++) next[j] = n.lures![j].start;
              next[step.lure] = step.after;
              lureStates.value = next;
            }
            if (!(await wait(ms / frames, my))) return false;
          }
          lureAnim.value = null;
          return true;
        };
        const at = `Он задержался у ${HOST_AT[pc.kind] ?? 'мебели'}.`;
        if (step.act === 'brush') {
          // He doesn't stop: a jolt, and it goes over.
          hunterPose.value = 'twitch';
          sfx.tidy();
          if (!(await change(220))) return;
          hunterPose.value = '';
          const [seen, heard] = LURE_BRUSH[l.kind] ?? ['', ''];
          const line = inView ? seen : heard;
          if (line) say(line);
          break;
        }
        face({ x: Math.round(pc.x + pc.w / 2 - 0.5), y: Math.round(pc.y + pc.h / 2 - 0.5) });
        hunterPose.value = 'stop';
        focus.value = 0.6;
        if (!(await wait(between([450, 700]), my))) return;
        if (step.act === 'look') {
          hunterPose.value = 'look';
          if (!(await wait(between([700, 1100]), my))) return;
          if (inView) say(at);
        } else {
          // He reaches for it: a lean, the sound of it, and it changes under his hand.
          hunterPose.value = 'lean';
          if (l.kind === 'radio') sfx.click();
          else if (l.kind === 'gap') sfx.curtain();
          else if (l.kind === 'letters') sfx.pages();
          else if (l.kind === 'tap') sfx.tick();
          else sfx.tidy();
          if (!(await change(l.kind === 'picture' ? 520 : 320))) return;
          if (!(await wait(between([350, 600]), my))) return;
          const [tail, heard] = LURE_SOUND[`${l.kind}:${step.after}`] ?? ['', ''];
          const line = inView ? at + tail : heard;
          if (line) say(line);
        }
        hunterPose.value = '';
        focus.value = 0;
        break;
      }
      case 'emerge':
        hunter.value = step.at;
        lairOpen.value = step.spot;
        sfx.creak();
        say(step.spot === n.playerSpot ? 'Там кто-то есть…' : `${as(step.spot).from} кто-то выходит…`);
        if (!(await wait(1300, my))) return;
        break;
      case 'ignite': {
        clock = step.tick;
        fireTick.value = clock;
        sfx.whoosh();
        say(seen(step.spot) ? `Он плеснул из канистры на ${as(step.spot).acc} и чиркнул спичкой.` : 'Запахло бензином. Потом — треск огня.');
        for (let i = 0; i < BALANCE.fire.ignite; i++) {
          if (!(await wait(110, my))) return;
          tickFire();
        }
        break;
      }
      case 'walk': {
        const beats = new Map((step.beats ?? []).map((b) => [b.at, b]));
        // With the house alight behind him he runs the whole way (the brawler only the last tiles).
        const rushFrom = clock !== null || step.dash ? 0 : step.rush ? step.path.length - 4 : Infinity;
        const creep = step.creep ? SUSPICION[killer.pattern].creep : 1;
        const toward = typeof step.toward === 'number' ? step.toward : null;
        if (step.creep) focus.value = 0.5;
        for (const [i, pt] of step.path.entries()) {
          const b = beats.get(i);
          if (b && !(await beat(b.what, b.room))) return;
          const fast = i >= rushFrom;
          const from = hunter.value;
          const diagonal = Boolean(from && from.x !== pt.x && from.y !== pt.y);
          let ms = fast ? gait.rush : gait.tile * (1 + (Math.random() * 2 - 1) * gait.jitter) * (typeof creep === 'number' ? creep : 1);
          // A diagonal step is longer: the same pace, not a faster one.
          if (diagonal) ms *= Math.SQRT2;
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
          // Creeping up, his eyes stay on it; walking, he looks a couple of steps ahead, not at his feet.
          if (step.creep && toward !== null) {
            const c = centre(toward);
            face({ x: Math.round(c.x), y: Math.round(c.y) });
          } else face(step.path[Math.min(i + 2, step.path.length - 1)]);
          // Passing close by, his eyes (and the torch) drift toward where you are — and move on.
          if (me && !fast && !step.creep && !ghost.value && dist() < 5 && Math.random() < 0.3) face({ x: Math.round(me.x + me.w / 2 - 0.5), y: Math.round(me.y + me.h / 2 - 0.5) });
          hunter.value = pt;
          tickFire();
          if (cut) break script;
          if (bloody && steps % 3 === 0) trail.value = [...trail.value, pt];
          if (killer.pattern === 'arson' && steps % 4 === 0) petrol.value = [...petrol.value, pt];
          // Footsteps get louder as he comes closer to you.
          const near = Math.max(0.25, Math.min(1.2, 1.3 - dist() / 12));
          if (lame && !(steps % 2)) sfx.drag();
          else if (step.creep) sfx.step(0.4 * near);
          else if (fast || steps % 2 || killer.pattern === 'pedant') sfx.step((fast ? 1 : 0.8) * near);
          if (!(await wait(ms, my))) return;
        }
        limp.value = false;
        break;
      }
      case 'block':
        // Between you and the door: he stands in the hall and looks the house over.
        say('Он встал в прихожей — между тобой и дверью.');
        // He looks the hall over his way (the brawler: hop-hop-hop), then stands.
        if (!(await survey(hunter.value ? roomAt(hunter.value) : undefined)) || !(await wait(BLOCK_PAUSE * 0.5, my))) return;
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
      case 'notice': {
        // Passing by, he stops dead: the torch snaps onto it (the pedant only turns to it, slowly).
        const sus = SUSPICION[killer.pattern];
        const mine = step.spot === n.playerSpot;
        holding = mine;
        sniffing.value = step.spot;
        focus.value = 0.35;
        const to = angleTo(step.spot);
        if (step.startle) {
          hunterPose.value = 'halt';
          sfx.board();
          if (!(await turnTo(to, 60))) return;
        } else {
          hunterPose.value = 'look';
          if (!(await turnTo(to, 520))) return;
        }
        const it = as(step.spot);
        say(!seen(step.spot) ? 'Шаги оборвались.'
          : !step.startle ? (mine ? 'Он медленно повернулся к твоему укрытию.' : `Он медленно повернулся ${it.to}.`)
          : beam ? (mine ? 'Он замер. Луч — на твоём укрытии.' : `Он замер и посветил ${it.into}.`)
          : (mine ? 'Он замер — лицом к твоему укрытию.' : `Он замер — лицом ${it.to}.`));
        const ms = between(killer.sense === 'ear' ? EAR_HALT : sus.halt);
        if (killer.sense === 'ear') {
          // He heard something: the head tilts, listening.
          if (!(await wait(ms * 0.5, my))) return;
          facing.value = to + 12;
          if (!(await wait(ms * 0.5, my))) return;
          facing.value = to;
        } else if (!(await wait(ms, my))) return;
        hunterPose.value = 'stop';
        break;
      }
      case 'sniff': {
        if (!(await stopAt(step.spot, false, step.doubt))) return;
        walkedOn(step.spot);
        if (!(await tidy())) return;
        break;
      }
      case 'doubt': {
        // At a spot he will hit, it looks the same: he leans in, thinks — and walks off.
        if (!(await stopAt(step.spot, false, step.doubt))) return;
        walkedOn(step.spot);
        break;
      }
      case 'lookback': {
        // The double take: a few steps off, he turns back to it.
        const mine = step.spot === n.playerSpot;
        holding = mine;
        sniffing.value = step.spot;
        hunterPose.value = 'halt';
        focus.value = 0.6;
        if (step.slow) {
          // Stopped dead, back to you — a breath — then he turns round, slowly, and narrows his eyes.
          const to = angleTo(step.spot);
          // Already facing it (a dead end): first he looks the other way, over the room.
          // (The prologue's turn always starts from where he was looking: he stops inside your room on his way out.)
          if (!opts.prologue && Math.abs(norm(facing.value - to)) < 70 && !(await turnTo(to + 160, 800))) return;
          if (!(await wait(900, my))) return;
          sfx.board();
          if (!(await turnTo(to, 1800))) return;
          // The torch is on your hiding place: now the music starts to race.
          if (opts.prologue && mine) setDread(true);
          hunterPose.value = 'lean';
          focus.value = 1;
          if (!(await wait(1300, my))) return;
          break;
        }
        sfx.board();
        if (!(await turnTo(angleTo(step.spot), 110))) return;
        if (opts.prologue && mine) {
          // The prologue's quick turn: the torch snaps onto you, a beat — and he comes.
          setDread(true);
          hunterPose.value = 'lean';
          focus.value = 1;
          if (!(await wait(700, my))) return;
          break;
        }
        say(!seen(step.spot) ? 'Шаги снова стихли.'
          : mine ? (beam ? 'Он обернулся. Луч — снова на тебе.' : 'Он обернулся — снова к тебе.')
          : `Он обернулся ${as(step.spot).to}.`);
        if (!(await wait(between(LOOKBACK), my))) return;
        hunterPose.value = '';
        sniffing.value = null;
        focus.value = 0;
        holding = false;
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
        } else if (!(await stopAt(step.spot, true, step.doubt, step.sure))) return;
        sfx.stab();
        vibrate(step.spot === n.playerSpot ? 400 : 60);
        struck.value = [...struck.value, step.spot];
        targeting.value = null;
        sniffing.value = null;
        hunterPose.value = '';
        focus.value = 0;
        bloody = true;
        if (!seen(step.spot)) say('Удар где-то в доме.');
        else if (step.rage) say(rageLine ? `…и ${as(step.spot).acc}!` : `Он в ярости — крушит всё подряд: и ${as(step.spot).acc}!`);
        if (step.rage) rageLine = true;
        if (step.spot === n.playerSpot && !ghost.value) {
          if (opts.prologue) finalBoom();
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
      case 'idle':
        hunterPose.value = 'stop';
        if (!(await wait(step.ms, my))) return;
        // A stand after a look (notice): the torch leaves it, he goes on.
        hunterPose.value = '';
        sniffing.value = null;
        focus.value = 0;
        holding = false;
        break;
      case 'leave':
        hunter.value = null;
        sfx.creak();
        say(fire?.ignitions.length ? 'Он ушёл. А дом горит.' : 'Он ушёл.');
        break;
    }
  }
  beating = false;
  if (opts.prologue) return;
  if (!(cut as boolean)) {
    sights(p.script.length - 1);
    if (fire?.ignitions.length && !(await playFire(fire, clock ?? fire.leaveTick, tickFire, (t) => (clock = t), die, my))) return;
  }
  // A dead line gets a long beat of black before the report.
  if (!(await wait((cut as boolean) ? 1800 : 700, my))) return;

  recordObservations(p.observations);
  // He did his thing whether or not you lived to see it.
  if (n.scene && n.victim && p.script.some((st) => st.kind === 'scene')) keepScene(n.house, n.scene, n.victim);
  if (!p.outcome.survived) recordDeath();
  nightSeen.value = p.observations;
  const clues = [...awardClues(p.outcome.clues), ...awardNotes(p.outcome.notes)];
  nightClues.value = clues;
  if (p.outcome.survived) sfx.good();
  else sfx.sting();
  tvOff();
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
