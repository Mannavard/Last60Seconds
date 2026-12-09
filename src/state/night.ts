import { signal } from '@preact/signals';
import { sfx, rumorSound } from '../audio/sfx';
import { allFound, createNight, findAt, hide, noticeOdd, runPurge, search, tracesRoom, type NightOutcome, type NightState, type PurgeStep, type Rumor } from '../core/night';
import { killerLooks, noteLeft } from '../core/caseGen';
import { fearedSafeSpot, type PurgePlan } from '../core/killer';
import type { Observation } from '../core/observe';
import type { FireResult } from '../core/fire';
import { LESSON_SCENE, nightKey, nightRng } from '../core/run';
import type { Orientation } from '../core/types';
import { BALANCE } from '../data/balance';
import { TUTORIAL_TIME } from '../data/tutorial';
import { nightMods, type NightMods } from '../core/mods';
import type { GadgetId } from '../data/office';
import { seenFrom, visibleRooms } from '../core/observe';
import { progress, updateProgress } from './progress';
import { difficultyOf, gadgetsAtHand, spendGadget, talents } from '../core/progress';
import { markUvUsed, recordRumor, run } from './run';
import { beside, courtOn, pickScene, pieceRef, victimBlood } from '../core/court';
import { SCENE_PIECES } from '../data/court';
import { placeLures } from '../core/lures';
import { tvOff, tvOn } from '../audio/tv';

/**
 * Night controller (Part 36): four phases —
 *  recon (quiet: search the house, get ready) → door (he comes up: signs behind the door, hide)
 *  → purge (he's inside: you only watch) → morning (`finished`: what you saw, what you found).
 * UI components only read these signals and call the exported actions.
 */
export type Phase = 'recon' | 'door' | 'purge';

export interface PurgeResult {
  plan: PurgePlan;
  script: PurgeStep[];
  outcome: NightOutcome;
  observations: Observation[];
  /** The arsonist's fire (null on other nights). */
  fire: FireResult | null;
}

export const night = signal<NightState | null>(null);
/** Which night of which case attempt `night` belongs to (see nightKey). */
export const nightOf = signal('');
export const phase = signal<Phase>('recon');
export const timeLeft = signal(0);
export const phaseTotal = signal(1);
export const chosen = signal<number | null>(null);
/** Spot under the pointer/finger, shared by map and strip. */
export const hovered = signal<number | null>(null);
export const bubble = signal<Rumor | null>(null);
/** Room the UV lamp lit up (traces of the evidence), or null. */
export const uvRoom = signal<number | null>(null);
/** Search in progress: which spot and how far along (0..1). */
export const searching = signal<{ spot: number; progress: number } | null>(null);
/** Bumped after each search so the UI re-reads night.searched / foundEvidence. */
export const searchTick = signal(0);
export const uvCharges = signal(0);
/** The gadgets taken into tonight (the lamp, and the passive ones already spent for this night). */
export const gadgetsTonight = signal<GadgetId[]>([]);
/** Memories that came back tonight (from dying or an empty search). */
export const nightMemories = signal<string[]>([]);
export const purge = signal<PurgeResult | null>(null);
/** The dive screen before a night: the house is ready, the clock hasn't started. */
export const diving = signal(false);
/** Short feedback line, e.g. "too early". */
export const notice = signal<string | null>(null);
/** The prologue (state/prologue.ts) is playing this night: no case behind it, every room in view. */
export const prologueOn = signal(false);

let timer: number | undefined;
let bubbleTimer: number | undefined;
let noticeTimer: number | undefined;
let phaseStart = 0;
let elapsedBeforePause = 0;
let lastWholeSecond = 0;
let heartbeatAt = 0;
let rumorsShown = 0;
let handleTurned = false;
let mods: NightMods = nightMods([], ['uv']);

function preferredOrientation(): Orientation {
  return window.innerWidth < 760 && window.innerHeight > window.innerWidth ? 'portrait' : 'landscape';
}

/** The training case's second night teaches the UV lamp, so it always has one, and it costs the stock nothing. */
const lendsUv = (r: { tutorial?: boolean; cs: { night: number } } | null) => Boolean(r?.tutorial && r.cs.night === 2);

/** Generate tonight's house and start the recon phase. */
export function beginNight(): void {
  const r = run.value;
  if (!r) return;
  stopTimer();
  // Passive gadgets (peephole, camera, baby monitor) work for one night and are spent when it starts;
  // the UV lamp is spent only when switched on.
  // The lesson is the same for everyone: what the agent owns stays in the locker (nothing is spent either).
  const atHand = r.tutorial ? [] : gadgetsAtHand(progress.value);
  // The lesson's second night is about the lamp: the Department lends one, whatever is left in stock.
  const lent = lendsUv(r);
  gadgetsTonight.value = lent && !atHand.includes('uv') ? [...atHand, 'uv'] : atHand;
  mods = r.tutorial ? nightMods([], [], []) : nightMods(progress.value.perks, atHand, talents(progress.value));
  const passive = atHand.filter((g) => g !== 'uv');
  if (passive.length) updateProgress((p) => passive.forEach((g) => spendGadget(p, g)));
  const opts: Parameters<typeof createNight>[2] = {
    orientation: preferredOrientation(),
    night: r.cs.night,
    // A panicking city talks less: one rumour fewer.
    extraRumors: mods.extraRumors - (r.pact.includes('mute') ? 1 : 0) - (!r.tutorial && progress.value.panic >= BALANCE.panic.muteFrom ? 1 : 0),
    // The lesson's first night: you hear his limp and his listening — what the tips talk about; the second
    // opens on his habit (he can't wait at the door), the last sign the board lacks but the sex.
    signLayers: r.tutorial && r.cs.night === 1 ? ['phobia', 'sense'] : r.tutorial && r.cs.night === 2 ? ['pattern'] : undefined,
    keepEvidence: difficultyOf(progress.value, r.tutorial).keepEvidence,
    note: noteLeft(r.cs),
    sureRumors: mods.sureRumors,
    sureLayers: mods.sureLayers,
    deadSeen: mods.deadSeen,
    pool: r.pool,
    rumorTruth: mods.clearSigns || r.tutorial ? 1 : r.pact.includes('liars') ? 0.6 : BALANCE.rumorTruth,
    extraChecks: (r.pact.includes('thorough') ? 1 : 0) + r.extraChecks,
    inside: Boolean(r.inside),
  };
  let n = createNight(nightRng(r), r.cs.killer, opts);
  // The lesson's dives show one habit each (core/run.ts LESSON_SCENE): the house must have the furniture for it.
  const want = r.cs.lesson ? LESSON_SCENE[r.cs.night] : undefined;
  const ritual = (x: NightState) =>
    !want || !courtOn(r) || x.house.decor.some((d) => d.blocks && SCENE_PIECES[want].includes(d.id) && beside(x.house, pieceRef(d)).length > 0);
  // The lesson's first night must have the place the tip explains: somewhere high he won't climb to.
  for (let i = 1; r.tutorial && r.cs.night === 1 && i <= 30 && !(fearedSafeSpot(n, r.cs.killer) && ritual(n)); i++) {
    n = createNight(nightRng(r).fork(`lesson-${i}`), r.cs.killer, opts);
  }
  // The lesson's second night: the note lies in the room the lamp lights up, next to the paper.
  if (r.tutorial && r.cs.night === 2) {
    const next = (x: NightState) => x.spots.find((s) => s.roomId === x.spots[x.evidenceIndex].roomId && s.index !== x.evidenceIndex);
    for (let i = 1; i <= 30 && !(next(n) && ritual(n)); i++) n = createNight(nightRng(r).fork(`lesson-${i}`), r.cs.killer, opts);
    const spot = next(n);
    if (spot && n.noteIndex !== null) n = { ...n, noteIndex: spot.index };
  }
  // «Знать ≠ доказать»: what he'll do in this house before leaving, and whose blood is whose.
  if (courtOn(r)) {
    const his = r.cs.bloods![r.cs.killerIndex];
    const taken = (r.cs.lab?.scenes ?? []).flatMap((t) => (t.item ? [t.item] : []));
    const power = r.cs.killer.sense !== 'night';
    const mo = want ? { ...r.cs.mo!, habits: [want] } : r.cs.mo!;
    const scene = pickScene(nightRng(r).fork('scene'), n.house, mo, taken, power);
    // Things about the house that may catch his eye on his way (never on his ritual's piece). The lesson's
    // first dive is only about hiding and the one thing he does before leaving: nothing else to look at.
    const lures = r.cs.lesson && r.cs.night === 1 ? [] : placeLures(nightRng(r).fork('lures'), n.house, r.cs.killer, scene?.piece ?? null);
    n = { ...n, scene, victim: victimBlood(nightRng(r).fork('victim'), his), lures };
  }
  night.value = n;
  nightOf.value = nightKey(r);
  chosen.value = null;
  hovered.value = null;
  bubble.value = null;
  uvRoom.value = null;
  searching.value = null;
  uvCharges.value = lent ? 1 : r.pact.includes('dark') ? 0 : Math.min(mods.uvCharges, progress.value.stock.uv ?? 0);
  if (r.pact.includes('rushed')) mods.reconSeconds = Math.max(5, mods.reconSeconds - 3);
  if (r.pact.includes('hasty')) mods.hideSeconds = Math.max(5, mods.hideSeconds - 2);
  purge.value = null;
  rumorsShown = 0;
  handleTurned = false;
  nightMemories.value = [];
  // Easier difficulties give more time to look around; the lesson more still.
  const scale = difficultyOf(progress.value, r.tutorial).timeScale * (r.tutorial ? TUTORIAL_TIME : 1);
  mods.reconSeconds = Math.round(mods.reconSeconds * scale);
  mods.hideSeconds = Math.round(mods.hideSeconds * scale);
  startPhase('recon', mods.reconSeconds);
  // Every night waits for the agent to be ready. The lesson's first two nights don't: Dr. Welz opens them
  // herself (and holds the clock while she talks).
  diving.value = !(r.tutorial && r.cs.night <= 2);
  tvOff();
  if (diving.value) stopTimer();
  else houseSounds();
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

let lastTickAt = 0;

function runTimer(): void {
  stopTimer();
  phaseStart = performance.now();
  lastTickAt = phaseStart;
  timer = window.setInterval(tick, 100);
}

function stopTimer(): void {
  if (timer !== undefined) window.clearInterval(timer);
  timer = undefined;
}

function tick(): void {
  const now = performance.now();
  const dt = (now - lastTickAt) / 1000;
  lastTickAt = now;
  advanceSearch(dt);
  // The lesson's second night: the recon clock waits until the paper is found.
  if (clockHeld()) {
    phaseStart += dt * 1000;
    return;
  }
  const elapsed = elapsedBeforePause + (performance.now() - phaseStart) / 1000;
  const left = Math.max(0, phaseTotal.value - elapsed);
  timeLeft.value = left;

  const whole = Math.ceil(left);
  if (whole < lastWholeSecond) {
    lastWholeSecond = whole;
    if (whole > 0 && whole <= 3) sfx.tick();
  }

  if (phase.value === 'recon') {
    if (left <= 0) startHide();
  } else if (phase.value === 'door') {
    const n = night.value!;
    while (rumorsShown < n.rumors.length && elapsed >= BALANCE.rumorTimes[Math.min(rumorsShown, BALANCE.rumorTimes.length - 1)]) {
      showRumor(n.rumors[rumorsShown++]);
    }
    if (!handleTurned && left <= 3) {
      handleTurned = true;
      sfx.handle();
    }
    if (elapsed >= heartbeatAt) {
      heartbeatAt += 0.85;
      sfx.heart(0.7);
    }
    if (left <= 0) endHide();
  }
}

function advanceSearch(dt: number): void {
  const cur = searching.value;
  const n = night.value;
  if (!cur || !n) return;
  const done = cur.progress + dt / mods.searchSeconds;
  if (done < 1) {
    searching.value = { ...cur, progress: done };
    return;
  }
  searching.value = null;
  const what = findAt(n, cur.spot);
  const found = search(n, cur.spot) || what === 'note';
  // A lair night: you opened his hiding place — he was in there.
  if (n.ambushed) {
    searchTick.value++;
    ambushNow();
    return;
  }
  // Something about him: in his room, what gives his spot away; elsewhere, that someone is in the house.
  const odd = found || !run.value ? null : noticeOdd(nightRng(run.value).fork(`odd-${cur.spot}`), n, cur.spot);
  if (odd) {
    searchTick.value++;
    sfx.rumor();
    const den = n.spots[n.lair!];
    say(odd.strong ? `№${cur.spot + 1} — пусто. Но рядом, у №${den.index + 1} «${den.template.name}»: ${odd.text}` : `№${cur.spot + 1} — пусто. ${odd.text}`, odd.strong ? 6000 : 4500);
    return;
  }
  searchTick.value++;
  if (what === 'note') {
    sfx.good();
    say(`№${cur.spot + 1} — чужая записка. Не про убийство, но про кого-то из них.`);
  } else if (found) {
    sfx.good();
    say(`Улика! В №${cur.spot + 1} что-то есть — бумага твоя.`);
  } else {
    sfx.blip();
    say(`№${cur.spot + 1} — пусто.`);
  }
}

/** Search the spot you're at. The clock keeps running. */
export function startSearch(): void {
  const n = night.value;
  const at = chosen.value;
  if (!n || at === null || phase.value === 'purge' || searching.value || allFound(n)) return;
  if (n.searched.includes(at)) {
    say('Здесь ты уже искал.');
    return;
  }
  searching.value = { spot: at, progress: 0 };
  sfx.step(0.5);
}

function showRumor(r: Rumor): void {
  recordRumor(r);
  bubble.value = r;
  rumorSound(r.layer, r.traitId);
  window.clearTimeout(bubbleTimer);
  bubbleTimer = window.setTimeout(() => (bubble.value = null), 4500);
}

function say(text: string, ms = 2500): void {
  notice.value = text;
  window.clearTimeout(noticeTimer);
  noticeTimer = window.setTimeout(() => (notice.value = null), ms);
}

/** You opened his hiding place mid-search: no door, no hiding — he's already out. */
function ambushNow(): void {
  const n = night.value;
  const r = run.value;
  if (!n || !r || phase.value === 'purge') return;
  stopTimer();
  searching.value = null;
  phase.value = 'purge';
  timeLeft.value = 0;
  uvRoom.value = null;
  purge.value = runPurge(nightRng(r).fork('purge'), n, r.cs.killer, looksFor(r));
}

/** What the player can make out of him (in the lesson too: it's robed, and the board is cast around his height). */
const looksFor = (r: NonNullable<typeof run.value>) => killerLooks(r.cs) ?? undefined;

/** Recon → the door: he's coming up the stairs (also the "next" button). */
export function startHide(): void {
  const n = night.value;
  if (!n || phase.value !== 'recon') return;
  sfx.step();
  // You're standing at the spot you were searching — that's where you hide unless you move.
  if (chosen.value !== null) hide(n, chosen.value);
  startPhase('door', mods.hideSeconds);
}

/**
 * Go to a spot. In recon that's where you'd search; once he's at the door it's where you hide.
 * Walking away cancels a search.
 */
export function choose(index: number): void {
  const n = night.value;
  if (!n || phase.value === 'purge') return;
  if (searching.value && searching.value.spot !== index) searching.value = null;
  chosen.value = index;
  if (phase.value === 'door') hide(n, index);
  sfx.blip();
}

/** "I'm ready" — or the timer ran out. */
export function endHide(): void {
  const n = night.value;
  const r = run.value;
  if (!n || !r || phase.value !== 'door') return;
  stopTimer();
  // Ready before he finished at the door: what he did there still goes into the journal.
  while (rumorsShown < n.rumors.length) recordRumor(n.rumors[rumorsShown++]);
  // Still rummaging when he walks in — you're out in the open.
  if (searching.value) {
    n.playerSpot = null;
    searching.value = null;
  }
  phase.value = 'purge';
  timeLeft.value = 0;
  // The UV glow fades once he's in the house.
  uvRoom.value = null;
  const result = runPurge(nightRng(r).fork('purge'), n, r.cs.killer, looksFor(r));
  // Hard: from inside a spot you only see your own room (and next door, from an open spot).
  const view = limitedViewRooms();
  if (view && result.outcome.survived) {
    result.observations = seenFrom(result.observations, n.spots, view);
    // His shape only if he ever walked through a room you could see.
    const passed = result.script.some((st) => st.kind === 'walk' && st.path.some((p) => view.has(n.house.roomOf[p.y]?.[p.x] ?? -1)));
    if (!passed) result.observations = result.observations.filter((o) => o.kind !== 'looks');
  }
  purge.value = result;
}

/** Rooms the hidden player can see, or null when every room is visible (easy, normal) / nobody is hidden. */
export function limitedViewRooms(): Set<number> | null {
  const n = night.value;
  if (prologueOn.value) return null;
  if (difficultyOf(progress.value, run.value?.tutorial).allRooms || !n || n.playerSpot === null) return null;
  return visibleRooms(n.house, n.spots[n.playerSpot]);
}

/** UV lamp: lights up traces in the room where the evidence is. */
export function useUv(): void {
  const n = night.value;
  if (!n || uvCharges.value <= 0 || phase.value === 'purge') return;
  uvCharges.value -= 1;
  if (!lendsUv(run.value)) updateProgress((p) => void spendGadget(p, 'uv'));
  markUvUsed();
  uvRoom.value = tracesRoom(n);
  sfx.zap();
  say('Под ультрафиолетом проступили следы — улика где-то в этой комнате. Свечение продержится до его прихода.');
}

/** Opening the dossier mid-night freezes the clock. */
export function pauseNight(): void {
  if (timer === undefined) return;
  elapsedBeforePause += (performance.now() - phaseStart) / 1000;
  stopTimer();
}

export function resumeNight(): void {
  if (timer !== undefined || !night.value || phase.value === 'purge' || diving.value) return;
  runTimer();
}

/** "Погрузиться": leave the dive screen, the night begins. */
export function startDive(): void {
  if (!diving.value) return;
  diving.value = false;
  sfx.step(0.5);
  houseSounds();
  runTimer();
}

/** The house's own sounds (court cases): a television left on, if there is one. */
function houseSounds(): void {
  const n = night.value;
  const r = run.value;
  tvOff();
  if (n && r && courtOn(r) && n.house.decor.some((d) => d.id === 'tv')) tvOn();
}

/** The lesson's second night: no hurry in recon until the victim's paper is found. */
export function clockHeld(): boolean {
  const r = run.value;
  const n = night.value;
  return Boolean(r?.tutorial && r.cs.night === 2 && n && !allFound(n) && phase.value === 'recon');
}

export function clearNight(): void {
  stopTimer();
  tvOff();
  night.value = null;
  purge.value = null;
  nightOf.value = '';
}

/** Whether "search" works right now (shared by the panel button and the one on the map). */
export function canSearch(): boolean {
  const n = night.value;
  const c = chosen.value;
  return Boolean(n) && c !== null && searching.value === null && !allFound(n!) && !n!.searched.includes(c);
}
