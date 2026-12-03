import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { COACH, stepLines, type CoachCtx, type CoachStep } from '../../data/tutorial';
import { statementOf } from '../../core/day';
import { contradicts, foundNotes, inPlay, isCleared, looksWrong, pickedLook, weaponAt } from '../../core/caseGen';
import { run } from '../../state/run';
import { chosen, night } from '../../state/night';
import { TAG_IDS, type TagId } from '../../data/tags';
import { TagChip } from './TagChip';
import { answerWelcome, coach, coachDone, coachStyle, safeHint, skipTutorial, taskDone } from '../../state/tutorial';
import { TRAINING_CASE } from '../../data/cases';
import { go } from '../router';
import { Portrait } from '../office/panels';
import { DESKTOP_QUERY } from '../useDesktop';
import { lookFor } from '../../render/killerLook';
import { spriteUrl } from '../../render/sprites';
import type { Height } from '../../data/suspects';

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
function placeFree(bw: number, bh: number, vw: number, vh: number, holes: Box[], band: boolean): Spot {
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
    const covered = holes.reduce((sum, h) => sum + overlap(tip, h), 0);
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
function placePinned(bw: number, bh: number, vw: number, vh: number, holes: Box[]): Spot {
  const t = holes[0];
  if (!t || t.w * t.h > vw * vh * 0.3) return placeFree(bw, bh, vw, vh, holes, false);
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
    const covered = holes.reduce((sum, h) => sum + overlap(tip, h), 0);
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
 * The tutorial coach, in one of three styles (state/tutorial.ts coachStyle):
 *  a — a note pinned beside its target, everything else dimmed while she explains;
 *  b — a card with pages, and a task slip that ticks itself off;
 *  c — her voice as subtitles at the bottom, a line at a time; nothing dimmed, an arrow over the target.
 * A tip that asks for something has no button: it closes the moment the player has done it.
 * Hidden while a modal is open (a question asked, a search done), so it never blocks one.
 */
export function Coach() {
  const id = coach.value;
  const style = coachStyle.value;
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<Spot | null>(null);
  const [holes, setHoles] = useState<Box[]>([]);
  const [view, setView] = useState({ w: 0, h: 0 });
  // The page belongs to its tip: a new tip starts on its first page on the very first render.
  const [paged, setPaged] = useState<{ id: string | null; n: number }>({ id: null, n: 0 });
  const page = paged.id === id ? paged.n : 0;
  const setPage = (n: number) => setPaged({ id, n });
  const [ticked, setTicked] = useState(false);
  const [modal, setModal] = useState(false);
  /** A task half done: the button she pointed at was pressed and is gone (now pick a card…) — she steps aside. */
  const [away, setAway] = useState(false);
  /** Width of his sprite on the map, for the height ruler. */
  const [unit, setUnit] = useState(0);
  const pageRef = useRef(0);
  pageRef.current = page;

  // Follow the targets every frame (they move: scrolling, resizing, the night redrawing); tick a task off once it's done.
  useLayoutEffect(() => {
    if (!id) return;
    const step = COACH[id];
    let marked: Element[] = [];
    let raf = 0;
    let closing = 0;
    let seen = false;
    setPos(null);
    setAway(false);
    setTicked(false);
    const place = () => {
      if (step.task && !closing && taskDone(id)) {
        if (coachStyle.value === 'b') {
          setTicked(true);
          closing = window.setTimeout(() => coach.value === id && coachDone(), 650);
        } else {
          coachDone();
          return;
        }
      }
      setModal(Boolean(document.querySelector('.modal')));
      // Every match that is actually on screen (phones hide some desktop-only parts).
      const targets = step.target
        ? [...document.querySelectorAll(step.target)].filter((x) => {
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
      setAway(Boolean(step.task && step.target && seen && !targets.length));
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const next = targets.map((t) => {
        const r = t.getBoundingClientRect();
        return { x: r.left - PAD, y: r.top - PAD, w: r.width + PAD * 2, h: r.height + PAD * 2 };
      });
      setHoles((h) => (sameBoxes(h, next) ? h : next));
      setView((v) => (v.w === vw && v.h === vh ? v : { w: vw, h: vh }));
      if (step.ruler) {
        const w = document.querySelector('.hunter')?.getBoundingClientRect().width ?? 0;
        setUnit((u) => (Math.abs(u - w) < 0.5 ? u : w));
      }
      const b = box.current;
      if (b) {
        const s = coachStyle.value;
        const p = s === 'a' ? placePinned(b.offsetWidth, b.offsetHeight, vw, vh, next) : placeFree(b.offsetWidth, b.offsetHeight, vw, vh, next, s === 'c');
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
  }, [id, style]);

  const lines = id ? stepLines(COACH[id], style, coachCtx()) : [];
  const last = Math.max(0, lines.length - 1);
  /** Info: the next page / line, or close. A task waits for the player, a passive note just closes. */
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
      if (document.querySelector('.modal')) return;
      if (e.key === 'Enter' || (style === 'c' && e.key === ' ')) {
        const step = COACH[id];
        if (step.choice || (step.task && pageRef.current >= last)) return;
        e.preventDefault();
        e.stopPropagation();
        advance();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [id, style, last]);

  if (!id || modal || away) return null;
  const step = COACH[id];
  const ctx = coachCtx();
  const task = step.task?.(ctx);
  const tour = step.choice !== undefined;
  // Dimming: a/b while she explains (a task leaves the screen free to use), never in c.
  const dim = style !== 'c' && !step.passive && (!step.task || style === 'b');
  const blocking = dim && !step.task;
  const shade = `M0 0H${view.w}V${view.h}H0Z` + holes.map((h) => `M${h.x} ${h.y}h${h.w}v${h.h}h${-h.w}Z`).join('');
  const placed = pos ? { left: `${pos.left}px`, top: `${pos.top}px` } : { left: '0px', top: '0px', visibility: 'hidden' };
  const skip = <button type="button" class="coach__skip" onClick={skipTutorial}>Пропустить обучение</button>;
  const ruler = step.ruler && <Ruler unit={unit} />;
  const shadeSvg = view.w > 0 && dim && (
    <svg class={`coach-shade${blocking ? '' : ' coach-shade--passive'}`} width={view.w} height={view.h} aria-hidden="true">
      <path d={shade} fill-rule="evenodd" />
    </svg>
  );

  // The office tour and its offers keep the plain card in every style.
  if (tour || style === 'b' || !lines.length) {
    const many = lines.length > 1;
    return (
      <>
        {shadeSvg}
        <div ref={box} class={`coach coach--b${step.passive ? ' coach--passive' : ''}`} style={placed} role="dialog" aria-label="Подсказка">
          <div class="coach__head">
            <Portrait id="doctor" size={44} />
            <span class="coach__who">ДОКТОР ВЕЛЬЦ</span>
            {many && <span class="coach__page">{page + 1} / {lines.length}</span>}
          </div>
          <p key={page} class="coach__line">{coachText(lines[page] ?? '', step.tags)}</p>
          {ruler}
          {task && page >= last && (
            <div class={`coach__task${ticked ? ' coach__task--done' : ''}`}>
              <span class="coach__box">{ticked ? '✓' : ''}</span>
              <span>{task}</span>
            </div>
          )}
          {step.choice === 'welcome' ? (
            <div class="coach__actions">
              <button type="button" class="coach__skip" onClick={() => answerWelcome(false)}>Пропустить</button>
              <button type="button" class="btn btn--small" onClick={() => answerWelcome(true)}>ПРОЙТИ ОБУЧЕНИЕ ▶</button>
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
              >К ПРОБНОМУ ДЕЛУ ▶</button>
            </div>
          ) : (
            <div class="coach__actions">
              {skip}
              <span class="coach__nav">
                {page > 0 && <button type="button" class="coach__back" aria-label="Назад" onClick={() => setPage(page - 1)}>◀</button>}
                {(page < last || !task) && (
                  <button type="button" class="btn btn--small" onClick={advance}>{page < last ? 'ДАЛЬШЕ ▶' : 'ПОНЯТНО ▶'}</button>
                )}
              </span>
            </div>
          )}
        </div>
      </>
    );
  }

  if (style === 'a') {
    return (
      <>
        {shadeSvg}
        <div
          ref={box}
          class={`coach coach--a${step.passive ? ' coach--passive' : ''}${step.task ? ' coach--task' : ''}${pos?.side ? ` coach--from-${pos.side}` : ''}`}
          style={{ ...placed, '--arrow': `${pos?.arrow ?? 0}px` }}
          role="dialog"
          aria-label="Подсказка"
        >
          <div class="coach__row">
            <Portrait id="doctor" size={36} />
            <p class="coach__line">{coachText(lines.join(' '), step.tags)}</p>
          </div>
          {ruler}
          <div class="coach__actions">
            {skip}
            {step.task ? <span class="coach__wait" aria-hidden="true">● ● ●</span> : <button type="button" class="btn btn--small" onClick={advance}>ДАЛЬШЕ ▶</button>}
          </div>
        </div>
      </>
    );
  }

  // c — her voice: the line now, the one before it fading above, an arrow over what she means.
  const t = holes[0];
  const arrowUp = t && t.y < 60;
  return (
    <>
      {t && (
        <span
          class={`coach-arrow${arrowUp ? ' coach-arrow--up' : ''}`}
          style={{ left: `${t.x + t.w / 2}px`, top: `${arrowUp ? t.y + t.h + 4 : t.y - 4}px` }}
          aria-hidden="true"
        >
          {arrowUp ? '▲' : '▼'}
        </span>
      )}
      <div
        ref={box}
        class={`coach coach--c${step.task && page >= last ? ' coach--task' : ''}`}
        style={placed}
        role="dialog"
        aria-label="Подсказка"
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          advance();
        }}
      >
        <Portrait id="doctor" size={40} />
        <div class="coach__voice">
          <span class="coach__who">ВЕЛЬЦ</span>
          {page > 0 && <p class="coach__prev">{coachText(lines[page - 1], step.tags)}</p>}
          <p key={page} class="coach__line">{coachText(lines[page] ?? '', step.tags)}</p>
          {ruler}
        </div>
        <span class="coach__more" aria-hidden="true">{page < last || !step.task ? '▸' : ''}</span>
        <button type="button" class="coach__skip coach__skip--c" onClick={skipTutorial} title="Пропустить обучение">пропустить</button>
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
      {heights.map(([h, name]) => {
        const look = lookFor(r.seed, { height: h, plain: r.cs.plain });
        return (
          <figure key={h}>
            <img class="px" src={spriteUrl(look.sprite)} alt="" style={{ width: `${w}px` }} />
            <figcaption>{name}</figcaption>
          </figure>
        );
      })}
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
  const walker = cs.suspects.find((s) => r.interrogated.includes(s.index) && !isCleared(cs, s.index) && contradicts(cs, s, 'phobia'))?.name ?? null;
  const note = foundNotes(cs).at(-1);
  const noted = note ? cs.suspects[note.about].name : null;
  const sawHeight = pickedLook(cs, 'height') === cs.suspects[cs.killerIndex].height;
  const eyed = cs.suspects.find((s) => looksWrong(cs, s))?.name ?? null;
  const lit = r.observations.some((o) => o.kind === 'looks') || Boolean(r.coachSeen?.includes('n1-light'));
  const n = night.value;
  const spotOf = (i: number | null | undefined) => (n && i !== null && i !== undefined && n.spots[i] ? { name: n.spots[i].template.name, tags: [...n.spots[i].tags] } : null);
  const she = Object.fromEntries(cs.suspects.map((s) => [s.name, Boolean(s.she)]));
  const armed = left.find((s) => weaponAt(cs, s.index))?.name ?? null;
  const asked = r.interrogated.length;
  const toAsk = asked + left.filter((s) => !r.interrogated.includes(s.index)).length;
  return {
    desk,
    left: left.map((s) => s.name),
    cleared: last === undefined ? null : cs.suspects[last].name,
    she,
    story: said('story'),
    silent: said('none'),
    walker,
    noted,
    sawHeight,
    eyed,
    lit,
    spot: spotOf(chosen.value),
    hint: spotOf(safeHint.value[0]),
    armed,
    asked,
    toAsk,
  };
}

/** The tip's text with `{wood}`-style words drawn as the same chips the spot cards show. */
function coachText(text: string, marks?: CoachStep['tags']) {
  return text.split(/\{(\w+)\}/).map((part, i) =>
    i % 2 === 1 && (TAG_IDS as readonly string[]).includes(part) ? <TagChip key={i} tag={part as TagId} mark={marks?.[part as TagId]} /> : part,
  );
}
