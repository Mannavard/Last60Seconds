import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { COACH, stepPages, type CoachCtx, type CoachStep } from '../../data/tutorial';
import { statementOf } from '../../core/day';
import { contradicts, foundNotes, inPlay, isCleared, knownTrait, looksWrong, pickedLook, weaponAt } from '../../core/caseGen';
import { run } from '../../state/run';
import { chosen, night, purge } from '../../state/night';
import { lureStates } from '../../state/purgePlayer';
import { caseVerdict, compareLines, comparable, COURT_WORDS, episodeWord, haulOf, pieceName } from '../../core/court';
import type { RoomType } from '../../data/rooms';
import { takenIllegally } from '../../core/warrant';
import { lineupsOf, protocols } from '../../core/witness';
import { archiveOn } from '../../core/day';
import { TRAITS } from '../../data/traits';
import { route } from '../router';
import { TAG_IDS, type TagId } from '../../data/tags';
import { TagChip } from './TagChip';
import { arrows } from './Button';
import { VerdictMark } from './Pix';
import { answerWelcome, coach, coachDone, isTourStep, resumed, safeHint, skipTutorial, taskDone } from '../../state/tutorial';
import { TRAINING_CASE } from '../../data/cases';
import { go } from '../router';
import { Portrait } from '../office/panels';
import { DESKTOP_QUERY } from '../useDesktop';
import { SILHOUETTE_HEIGHT, type Height } from '../../data/suspects';
import { lookFor } from '../../render/killerLook';
import { spriteUrl } from '../../render/sprites';

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Room left around a highlighted thing inside its cut-out. */
const PAD = 6;
const GAP = 14;
const EDGE = 8;

const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

type Side = 'up' | 'down' | 'left' | 'right' | null;
interface Spot { left: number; top: number; side: Side; arrow: number }

/**
 * Card or subtitle: the middle of the screen (or the band at the bottom), where the player is looking
 * anyway — unless that covers what it talks about; then the nearest place beside it that doesn't.
 */
function placeFree(bw: number, bh: number, vw: number, vh: number, holes: Box[], band: boolean, avoid: Box[] = []): Spot {
  const clampX = (x: number) => Math.min(Math.max(EDGE, x), Math.max(EDGE, vw - bw - EDGE));
  const clampY = (y: number) => Math.min(Math.max(EDGE, y), Math.max(EDGE, vh - bh - EDGE));
  const cx = (vw - bw) / 2;
  const cy = band ? vh - bh - 84 : (vh - bh) / 2;
  const spots = band ? [{ left: cx, top: cy }, { left: cx, top: 64 }, { left: cx, top: (vh - bh) / 2 }] : [{ left: cx, top: cy }];
  if (!band) {
    for (const h of holes) {
      spots.push({ left: cx, top: h.y + h.h + GAP }, { left: cx, top: h.y - bh - GAP }, { left: h.x + h.w + GAP, top: cy }, { left: h.x - bw - GAP, top: cy });
    }
  }
  let best = { left: clampX(cx), top: clampY(cy) };
  let bestScore = Infinity;
  for (const s of spots) {
    const c = { left: clampX(s.left), top: clampY(s.top) };
    const tip = { x: c.left, y: c.top, w: bw, h: bh };
    const covered = [...holes, ...avoid].reduce((sum, h) => sum + overlap(tip, h), 0);
    // Covering the target is far worse than being off-centre.
    const score = covered * 10 + Math.abs(c.left - cx) + Math.abs(c.top - cy);
    if (score < bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return { ...best, side: null, arrow: 0 };
}

/** A note pinned to the thing it talks about, with an arrow at it; a huge target gets the free spot instead. */
function placePinned(bw: number, bh: number, vw: number, vh: number, holes: Box[], avoid: Box[]): Spot {
  const t = holes[0];
  if (!t || t.w * t.h > vw * vh * 0.3) return placeFree(bw, bh, vw, vh, holes, false, avoid);
  const clampX = (x: number) => Math.min(Math.max(EDGE, x), Math.max(EDGE, vw - bw - EDGE));
  const clampY = (y: number) => Math.min(Math.max(EDGE, y), Math.max(EDGE, vh - bh - EDGE));
  const mx = t.x + t.w / 2;
  const my = t.y + t.h / 2;
  const tries: { left: number; top: number; side: Side }[] = [
    { left: mx - bw / 2, top: t.y + t.h + GAP, side: 'up' },
    { left: mx - bw / 2, top: t.y - bh - GAP, side: 'down' },
    { left: t.x + t.w + GAP, top: my - bh / 2, side: 'left' },
    { left: t.x - bw - GAP, top: my - bh / 2, side: 'right' },
  ];
  let best: Spot | null = null;
  let bestScore = Infinity;
  for (const s of tries) {
    const c = { left: clampX(s.left), top: clampY(s.top) };
    const tip = { x: c.left, y: c.top, w: bw, h: bh };
    const covered = [...holes, ...avoid].reduce((sum, h) => sum + overlap(tip, h), 0);
    // Pushed off its side by the screen edge: the arrow would point at nothing.
    const off = Math.abs(c.left - s.left) + Math.abs(c.top - s.top);
    const score = covered * 10 + off * 4;
    if (score < bestScore) {
      bestScore = score;
      const arrow = s.side === 'up' || s.side === 'down' ? Math.min(Math.max(18, mx - c.left), bw - 18) : Math.min(Math.max(18, my - c.top), bh - 18);
      best = { ...c, side: s.side, arrow };
    }
  }
  return best!;
}

const sameBoxes = (a: Box[], b: Box[]) =>
  a.length === b.length && a.every((r, i) => Math.abs(r.x - b[i].x) < 1 && Math.abs(r.y - b[i].y) < 1 && Math.abs(r.w - b[i].w) < 1 && Math.abs(r.h - b[i].h) < 1);

/**
 * The tutorial coach: Dr. Welz's note pinned beside what she talks about, an arrow at it. Pages while
 * she explains (everything else dimmed); a step that asks for something ends on a task slip with no
 * button, which ticks itself the moment the player has done it, and the note goes. The office tour
 * and its offers keep a plain card in the middle.
 * Hidden while a modal is open (a question asked, a search done), and while a task is half done (the
 * button she pointed at was pressed and is gone: now pick a card…), so it never covers what's next.
 */
export function Coach() {
  const id = coach.value;
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<Spot | null>(null);
  const [holes, setHoles] = useState<Box[]>([]);
  const [view, setView] = useState({ w: 0, h: 0 });
  const pages = id ? stepPages(COACH[id], coachCtx()) : [];
  // The page belongs to its tip: a new tip starts on its first page on the very first render.
  const [paged, setPaged] = useState<{ id: string | null; n: number }>({ id: null, n: 0 });
  // A task put aside (the interrogation room spoke first) comes back on its slip, not from the top.
  const page = paged.id === id ? paged.n : id && resumed.has(id) ? Math.max(0, pages.length - 1) : 0;
  const setPage = (n: number) => setPaged({ id, n });
  const [ticked, setTicked] = useState(false);
  const [modal, setModal] = useState(false);
  const [away, setAway] = useState(false);
  /** Width of his sprite on the map, for the height ruler. */
  const [unit, setUnit] = useState(0);
  const pageRef = useRef(0);
  pageRef.current = page;
  // What this page points at: its own target, the step's, or nothing (null: the middle of the screen).
  const at = pages[page]?.at;
  const aim = id ? (at === undefined ? COACH[id].target ?? null : at) : null;
  const aimRef = useRef<string | null>(null);
  aimRef.current = aim;

  // Follow the targets every frame (they move: scrolling, resizing, the night redrawing); tick a task off once it's done.
  useLayoutEffect(() => {
    if (!id) return;
    const step = COACH[id];
    const card = step.choice !== undefined || isTourStep(id);
    let marked: Element[] = [];
    let raf = 0;
    let closing = 0;
    let seen = false;
    setPos(null);
    setAway(false);
    setTicked(false);
    const place = () => {
      if (step.task && !closing && taskDone(id)) {
        setTicked(true);
        closing = window.setTimeout(() => coach.value === id && coachDone(), 650);
      }
      setModal(Boolean(document.querySelector('.modal')));
      // Every match that is actually on screen (phones hide some desktop-only parts).
      const sel = aimRef.current;
      const targets = sel
        ? [...document.querySelectorAll(sel)].filter((x) => {
            const r = x.getBoundingClientRect();
            return r.width > 0 && r.height > 0;
          })
        : [];
      if (targets.length !== marked.length || targets.some((t, i) => t !== marked[i])) {
        marked.forEach((m) => m.classList.remove('coach-target'));
        marked = targets;
        marked.forEach((m) => m.classList.add('coach-target'));
      }
      if (targets.length) seen = true;
      setAway(Boolean(step.task && sel && seen && !targets.length && !closing));
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const next = targets.map((t) => {
        const r = t.getBoundingClientRect();
        return { x: r.left - PAD, y: r.top - PAD, w: r.width + PAD * 2, h: r.height + PAD * 2 };
      });
      setHoles((h) => (sameBoxes(h, next) ? h : next));
      setView((v) => (v.w === vw && v.h === vh ? v : { w: vw, h: vh }));
      if (step.ruler !== undefined) {
        const w = document.querySelector('.hunter')?.getBoundingClientRect().width ?? 0;
        setUnit((u) => (Math.abs(u - w) < 0.5 ? u : w));
      }
      // Cards that pop up on the map (the chosen spot's) are never covered: they hold what the note asks for.
      const avoid = [...document.querySelectorAll('.spot-card, .pin-act, .court-paper__sheet')]
        .filter((x) => !targets.includes(x))
        .map((x) => x.getBoundingClientRect())
        .filter((r) => r.width > 0)
        .map((r) => ({ x: r.left - PAD, y: r.top - PAD, w: r.width + PAD * 2, h: r.height + PAD * 2 }));
      const b = box.current;
      if (b) {
        const bw = b.offsetWidth;
        const bh = b.offsetHeight;
        const p = card || !sel
          ? placeFree(bw, bh, vw, vh, next, false, avoid)
          : step.low && targets.length
            ? placeFree(bw, bh, vw, vh, next, true, avoid)
            : placePinned(bw, bh, vw, vh, next, avoid);
        setPos((o) => (o && Math.abs(o.left - p.left) < 1 && Math.abs(o.top - p.top) < 1 && o.side === p.side && Math.abs(o.arrow - p.arrow) < 1 ? o : p));
      }
      raf = requestAnimationFrame(place);
    };
    raf = requestAnimationFrame(place);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(closing);
      marked.forEach((m) => m.classList.remove('coach-target'));
    };
  }, [id]);

  // What a page points at is brought on screen once (a phone's board scrolls: the protocol, the lab sheet may sit below).
  useEffect(() => {
    if (!aim) return;
    const bring = () => {
      const t = [...document.querySelectorAll(aim)].find((x) => x.getBoundingClientRect().width > 0);
      const r = t?.getBoundingClientRect();
      if (!t || !r) return;
      // The visible window: the screen, narrowed by every scrolling box the target sits in (a sheet that scrolls inside the page).
      let top = 0;
      let bottom = window.innerHeight;
      for (let e = t.parentElement; e && e !== document.body; e = e.parentElement) {
        const o = getComputedStyle(e).overflowY;
        if ((o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight + 1) {
          const b = e.getBoundingClientRect();
          top = Math.max(top, b.top);
          bottom = Math.min(bottom, b.bottom);
        }
      }
      // A tall thing (a whole sheet) only if it's out of sight altogether, and then from its top.
      if (r.height > bottom - top) {
        if (r.top > bottom || r.bottom < top) t.scrollIntoView({ block: 'start', behavior: 'smooth' });
      } else if (r.top < top || r.bottom > bottom) t.scrollIntoView({ block: 'center', behavior: 'smooth' });
    };
    // Again a moment later: a sheet may fill in after the tip opens.
    const raf = requestAnimationFrame(bring);
    const later = window.setTimeout(bring, 350);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(later);
    };
  }, [id, aim]);

  const lines = pages.map((p) => p.text);
  const last = Math.max(0, lines.length - 1);
  /** The next page, or close. A task waits for the player on its last page. */
  const advance = () => {
    if (!id) return;
    const step = COACH[id];
    if (step.choice) return;
    if (pageRef.current < last) setPage(pageRef.current + 1);
    else if (!step.task) coachDone();
  };

  useEffect(() => {
    if (!id) return;
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('.modal') || e.key !== 'Enter') return;
      const step = COACH[id];
      if (step.choice || (step.task && pageRef.current >= last)) return;
      e.preventDefault();
      e.stopPropagation();
      advance();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [id, last]);

  if (!id || modal || away) return null;
  const step = COACH[id];
  const ctx = coachCtx();
  const onTask = Boolean(step.task) && page >= last;
  const task = onTask ? step.task?.(ctx) : undefined;
  const card = step.choice !== undefined || isTourStep(id);
  // Dimmed while she explains; a task leaves the screen free to use, a passive note never stops anything.
  const dim = !step.passive && !onTask;
  const shade = `M0 0H${view.w}V${view.h}H0Z` + holes.map((h) => `M${h.x} ${h.y}h${h.w}v${h.h}h${-h.w}Z`).join('');
  const placed = pos ? { left: `${pos.left}px`, top: `${pos.top}px` } : { left: '0px', top: '0px', visibility: 'hidden' };
  const many = lines.length > 1;
  const shadeSvg = view.w > 0 && dim && (
    <svg class="coach-shade" width={view.w} height={view.h} aria-hidden="true">
      <path d={shade} fill-rule="evenodd" />
    </svg>
  );
  const nav = (
    <span class="coach__nav">
      {page > 0 && <button type="button" class="btn btn--small btn--ghost coach__back" onClick={() => setPage(page - 1)}>НАЗАД</button>}
      {!onTask && <button type="button" class="btn btn--small" onClick={advance}>{arrows(page < last ? 'ДАЛЬШЕ ▶' : 'ПОНЯТНО ▶')}</button>}
    </span>
  );

  /** Her name plate, the same on cards and notes; the page count sits in its corner. */
  const head = (
    <div class="coach__head">
      <Portrait id="doctor" size={52} />
      <span>
        <span class="coach__who">ДОКТОР ВЕЛЬЦ</span>
        <span class="coach__role">психотерапевт</span>
      </span>
      {many && <span class="coach__page">{page + 1} / {lines.length}</span>}
    </div>
  );

  if (card) {
    return (
      <>
        {shadeSvg}
        <div ref={box} class="coach coach--card" style={placed} role="dialog" aria-label="Подсказка">
          {head}
          <p key={page} class="coach__line">{coachText(lines[page] ?? '', step.tags)}</p>
          {step.choice === 'welcome' ? (
            <div class="coach__actions">
              <button type="button" class="coach__skip" onClick={() => answerWelcome(false)}>Пропустить</button>
              <button type="button" class="btn btn--small" onClick={() => answerWelcome(true)}>{arrows('ПРОЙТИ ОБУЧЕНИЕ ▶')}</button>
            </div>
          ) : step.choice === 'trial' ? (
            <div class="coach__actions">
              <button type="button" class="coach__skip" onClick={coachDone}>Позже</button>
              <button
                type="button"
                class="btn btn--small"
                onClick={() => {
                  coachDone();
                  go('briefing', { caseId: TRAINING_CASE.id });
                }}
              >{arrows('К ПРОБНОМУ ДЕЛУ ▶')}</button>
            </div>
          ) : (
            <div class="coach__actions">
              <button type="button" class="coach__skip" onClick={skipTutorial}>Пропустить обучение</button>
              {nav}
            </div>
          )}
        </div>
      </>
    );
  }

  return (
    <>
      {shadeSvg}
      <div
        ref={box}
        class={`coach coach--note${step.passive ? ' coach--passive' : ''}${onTask ? ' coach--task' : ''}${pos?.side ? ` coach--from-${pos.side}` : ''}`}
        style={{ ...placed, '--arrow': `${pos?.arrow ?? 0}px` }}
        role="dialog"
        aria-label="Подсказка"
      >
        {head}
        <p key={page} class="coach__line">{coachText(lines[page] ?? '', step.tags)}</p>
        {step.ruler === page && <Ruler unit={unit} />}
        {task && (
          <div class={`coach__task${ticked ? ' coach__task--done' : ''}`}>
            <span class="coach__box">{ticked ? '✓' : ''}</span>
            <span>{task}</span>
          </div>
        )}
        <div class="coach__actions">
          <button type="button" class="coach__skip" onClick={skipTutorial}>Пропустить обучение</button>
          {nav}
        </div>
      </div>
    </>
  );
}

/** His three possible heights, drawn at the map's scale, for comparing with the shape under the lamp. */
function Ruler({ unit }: { unit: number }) {
  const r = run.value;
  if (!r) return null;
  const w = Math.max(14, Math.min(40, unit || 24));
  const heights: [Height, string][] = [['low', 'невысокий'], ['mid', 'средний'], ['tall', 'высокий']];
  return (
    <div class="coach__ruler" aria-hidden="true">
      {heights.map(([h, name]) => (
        <figure key={h}>
          <img class="px" src={spriteUrl(lookFor(r.seed, { height: h, plain: r.cs.plain }).sprite)} alt="" style={{ width: `${w}px` }} />
          <figcaption>{name}</figcaption>
        </figure>
      ))}
    </div>
  );
}

/** Who is in the case, what's on screen: the names and things a tip may mention. */
function coachCtx(): CoachCtx {
  const r = run.value;
  const desk = typeof window !== 'undefined' && window.matchMedia(DESKTOP_QUERY).matches;
  if (!r) return { left: [], cleared: null, desk };
  const cs = r.cs;
  const left = cs.suspects.filter((s) => inPlay(cs, s));
  const last = cs.cleared?.[cs.cleared.length - 1];
  const said = (kind: 'story' | 'none') => left.find((s) => statementOf(r, s.index) === kind)?.name ?? null;
  // The one only his habit put out: his sense and looks fit, the habit doesn't.
  const habitOut = cs.suspects.find((s) => !isCleared(cs, s.index) && contradicts(cs, s, 'pattern') && !contradicts(cs, s, 'sense') && !looksWrong(cs, s))?.name ?? null;
  const outByFear = (i: number) => contradicts(cs, cs.suspects[i], 'phobia');
  const firstWatched = r.watched[0];
  const limper = firstWatched === undefined || outByFear(firstWatched) ? null : cs.suspects[firstWatched].name;
  const walkers = r.watched.filter(outByFear).map((i) => cs.suspects[i].name);
  const toWatch = left.filter((s) => knownTrait(cs, s, 'phobia') === null).length;
  const note = foundNotes(cs).at(-1);
  const noted = note ? cs.suspects[note.about].name : null;
  const sawHeight = pickedLook(cs, 'height') === cs.suspects[cs.killerIndex].height;
  const eyed = cs.suspects.find((s) => looksWrong(cs, s))?.name ?? null;
  const lit = r.observations.some((o) => o.kind === 'looks') || Boolean(r.coachSeen?.includes('n1-light'));
  const n = night.value;
  const spotOf = (i: number | null | undefined) => (n && i !== null && i !== undefined && n.spots[i] ? { name: n.spots[i].template.name, tags: [...n.spots[i].tags] } : null);
  const she = Object.fromEntries(cs.suspects.map((s) => [s.name, Boolean(s.she)]));
  const armed = left.find((s) => weaponAt(cs, s.index))?.name ?? null;
  const toAsk = left.filter((s) => !r.interrogated.includes(s.index)).length;
  const kh = cs.suspects[cs.killerIndex].height;
  const height = kh ? SILHOUETTE_HEIGHT[kh] : null;
  // The court's side of the lesson: what he did in the house, what the lab said, the room, the archive, the file.
  const k = cs.killerIndex;
  const sc = n?.scene;
  const ritual = sc && n ? { name: `${pieceName(sc.piece).toLowerCase()} ${ROOM_IN[n.house.rooms[sc.piece.roomId]?.type] ?? ''}`.trim(), done: RITUAL_DONE[`${sc.kind}:${sc.piece.kind}`] ?? RITUAL_DONE[sc.kind] ?? 'Задержался' } : null;
  const lures = n?.lures ?? [];
  const touched = lures.findIndex((l, i) => lureStates.value[i] !== undefined && lureStates.value[i] !== l.start);
  const step = purge.value?.script.find((st) => st.kind === 'lure' && st.lure === touched);
  const lure = touched >= 0 ? { kind: lures[touched].kind, act: step && step.kind === 'lure' ? step.act : 'touch' } : null;
  const results = cs.lab?.results ?? [];
  const print = results.find((x) => x.kind === 'print' && x.timed)?.object.toLowerCase() ?? null;
  const took = results.find((x) => x.kind === 'trophy' && x.item);
  const trophy = took ? `${TAKEN_FROM[took.object] ?? `с места «${took.object.toLowerCase()}»`} унесли ${took.item}` : null;
  const inRoom = route.value.id === 'interrogation' ? (route.value.params?.index as number | undefined) : undefined;
  const roomName = inRoom === undefined ? null : cs.suspects[inRoom]?.name ?? null;
  const consent = inRoom === undefined ? null : cs.room?.[inRoom]?.consent ?? null;
  const lie = archiveOn(r, k).some((f) => f.lie);
  const ups = lineupsOf(cs);
  const lastUp = ups.at(-1);
  const samples = cs.samples ?? [];
  const matches = (i: number) => compareLines(cs, i).some((l) => l.match);
  const matched = samples.find(matches);
  const missed = comparable(cs).length ? samples.find((i) => !matches(i)) : undefined;
  const judged = caseVerdict(cs, r, k);
  const weapon = weaponAt(cs, k) ? [(TRAITS.tool[cs.killer.tool]?.name ?? 'орудие').toLowerCase()] : [];
  const haul = [...weapon, ...haulOf(cs, k)];
  return {
    desk,
    left: left.map((s) => s.name),
    cleared: last === undefined ? null : cs.suspects[last].name,
    she,
    story: said('story'),
    silent: said('none'),
    habitOut,
    limper,
    walkers,
    toWatch,
    noted,
    sawHeight,
    eyed,
    lit,
    spot: spotOf(chosen.value),
    hint: spotOf(safeHint.value[0]),
    armed,
    toAsk,
    height,
    ritual,
    lure,
    print,
    labLost: results.some((x) => x.lost),
    trophy,
    roomName,
    consent,
    lie,
    witness: protocols(r)[0]?.who.toLowerCase() ?? null,
    picked: lastUp ? cs.suspects[lastUp.person].name : null,
    lineup: lastUp?.answer ?? null,
    matched: matched === undefined ? null : cs.suspects[matched].name,
    missed: missed === undefined ? null : cs.suspects[missed].name,
    forecast: COURT_WORDS[judged.outcome],
    episodes: judged.proven ? `доказано ${episodeWord(judged.proven, judged.total)}` : null,
    haul: haul.length ? haul.join(', ') : null,
    lawless: takenIllegally(cs, k),
    blood: (cs.seized?.blood?.[k] ?? []).length,
  };
}

/** Where in the house, said in a sentence («торшер в гостиной»): a house may have two of a kind. */
const ROOM_IN: Record<RoomType, string> = {
  hall: 'в прихожей', living: 'в гостиной', kitchen: 'на кухне', bedroom: 'в спальне',
  kids: 'в детской', study: 'в кабинете', bathroom: 'в ванной', storage: 'в кладовке',
};
/** What he did before leaving, said in a word (the lesson's first dive). */
const RITUAL_DONE: Record<string, string> = {
  'switch:lamp': 'Погасил торшер',
  'switch:tv': 'Выключил телевизор',
  trophy: 'Выдвинул ящик',
};
/** Where a missing thing was taken from, as the family said («из комода унесли…»). */
const TAKEN_FROM: Record<string, string> = { Комод: 'из комода', Тумбочка: 'из тумбочки', 'Письменный стол': 'из ящика письменного стола' };

/** The tip's text with `{wood}`-style words drawn as the same chips the spot cards show. */
function coachText(text: string, marks?: CoachStep['tags']) {
  /* {tag} becomes a chip, **word** becomes bold. */
  return text.split(/(\{\w+\}|\*\*[^*]+\*\*)/).map((part, i) => {
    const tag = /^\{(\w+)\}$/.exec(part)?.[1];
    if (tag === 'danger' || tag === 'safe') return <VerdictMark key={i} kind={tag === 'danger' ? 'bad' : 'good'} size={16} />;
    if (tag && (TAG_IDS as readonly string[]).includes(tag)) return <TagChip key={i} tag={tag as TagId} mark={marks?.[tag as TagId]} />;
    if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={i}>{part.slice(2, -2)}</strong>;
    return part;
  });
}
