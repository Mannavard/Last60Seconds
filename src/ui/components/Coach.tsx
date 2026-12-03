import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { COACH, type CoachCtx } from '../../data/tutorial';
import { statementOf } from '../../core/day';
import { contradicts, foundNotes, inPlay, isCleared, looksWrong, pickedLook } from '../../core/caseGen';
import { run } from '../../state/run';
import { TAG_IDS, type TagId } from '../../data/tags';
import { TagChip } from './TagChip';
import { answerWelcome, coach, coachDone, skipTutorial } from '../../state/tutorial';
import { TRAINING_CASE } from '../../data/cases';
import { go } from '../router';
import { Portrait } from '../office/panels';

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Room left around a highlighted thing inside its cut-out. */
const PAD = 6;
const GAP = 12;
const EDGE = 8;

const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/**
 * Where the tip goes: the middle of the screen, where the player is looking anyway —
 * unless that covers what it talks about; then the nearest place beside it that doesn't.
 */
function placeTip(bw: number, bh: number, vw: number, vh: number, holes: Box[]): { left: number; top: number } {
  const clampX = (x: number) => Math.min(Math.max(EDGE, x), Math.max(EDGE, vw - bw - EDGE));
  const clampY = (y: number) => Math.min(Math.max(EDGE, y), Math.max(EDGE, vh - bh - EDGE));
  const cx = (vw - bw) / 2;
  const cy = (vh - bh) / 2;
  const spots = [{ left: cx, top: cy }];
  for (const h of holes) {
    spots.push(
      { left: cx, top: h.y + h.h + GAP },
      { left: cx, top: h.y - bh - GAP },
      { left: h.x + h.w + GAP, top: cy },
      { left: h.x - bw - GAP, top: cy },
    );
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
  return best;
}

const sameBoxes = (a: Box[], b: Box[]) =>
  a.length === b.length && a.every((r, i) => Math.abs(r.x - b[i].x) < 1 && Math.abs(r.y - b[i].y) < 1 && Math.abs(r.w - b[i].w) < 1 && Math.abs(r.h - b[i].h) < 1);

/**
 * The tutorial coach: a tip in the middle of the screen, everything dimmed except what it talks about.
 * Sits on top of every screen; the night clock is stopped while a (non-passive) tip is open.
 * The dimming lets clicks through, so the highlighted thing can be used right away.
 */
export function Coach() {
  const id = coach.value;
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const [holes, setHoles] = useState<Box[]>([]);
  const [view, setView] = useState({ w: 0, h: 0 });

  // Follow the targets every frame (they move: scrolling, resizing, the night redrawing).
  useLayoutEffect(() => {
    if (!id) return;
    const step = COACH[id];
    let marked: Element[] = [];
    let raf = 0;
    setPos(null);
    const place = () => {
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
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const next = targets.map((t) => {
        const r = t.getBoundingClientRect();
        return { x: r.left - PAD, y: r.top - PAD, w: r.width + PAD * 2, h: r.height + PAD * 2 };
      });
      setHoles((h) => (sameBoxes(h, next) ? h : next));
      setView((v) => (v.w === vw && v.h === vh ? v : { w: vw, h: vh }));
      const b = box.current;
      if (b) {
        const p = placeTip(b.offsetWidth, b.offsetHeight, vw, vh, next);
        setPos((o) => (o && Math.abs(o.left - p.left) < 1 && Math.abs(o.top - p.top) < 1 ? o : p));
      }
      raf = requestAnimationFrame(place);
    };
    raf = requestAnimationFrame(place);
    return () => {
      cancelAnimationFrame(raf);
      marked.forEach((m) => m.classList.remove('coach-target'));
    };
  }, [id]);

  useEffect(() => {
    if (!id) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !COACH[id].choice) {
        e.preventDefault();
        coachDone();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [id]);

  if (!id) return null;
  const step = COACH[id];
  // The dimmed screen with a hole cut out around each target (even-odd fill).
  const shade = `M0 0H${view.w}V${view.h}H0Z` + holes.map((h) => `M${h.x} ${h.y}h${h.w}v${h.h}h${-h.w}Z`).join('');
  return (
    <>
      {view.w > 0 && (
        <svg class={`coach-shade${step.passive ? ' coach-shade--passive' : ''}`} width={view.w} height={view.h} aria-hidden="true">
          <path d={shade} fill-rule="evenodd" />
        </svg>
      )}
      <div
        ref={box}
        class={`coach${step.passive ? ' coach--passive' : ''}`}
        style={pos ? { left: `${pos.left}px`, top: `${pos.top}px` } : { left: '0px', top: '0px', visibility: 'hidden' }}
        role="dialog"
        aria-label="Подсказка"
      >
        <div class="coach__head">
          <Portrait id="doctor" size={44} />
          <span class="coach__who">ДОКТОР ВЕЛЬЦ</span>
        </div>
        <p>{coachText(typeof step.text === 'string' ? step.text : step.text(coachCtx()), step.tags)}</p>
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
            <button type="button" class="coach__skip" onClick={skipTutorial}>Пропустить обучение</button>
            <button type="button" class="btn btn--small" onClick={coachDone}>ПОНЯТНО ▶</button>
          </div>
        )}
      </div>
    </>
  );
}

/** Who is still in the case: the names a tip may mention. */
function coachCtx(): CoachCtx {
  const cs = run.value?.cs;
  const r = run.value;
  if (!cs || !r) return { left: [], cleared: null };
  const left = cs.suspects.filter((s) => inPlay(cs, s));
  const last = cs.cleared?.[cs.cleared.length - 1];
  const said = (kind: 'story' | 'none') => left.find((s) => statementOf(r, s.index) === kind)?.name ?? null;
  const walker = cs.suspects.find((s) => r.interrogated.includes(s.index) && !isCleared(cs, s.index) && contradicts(cs, s, 'phobia'))?.name ?? null;
  const note = foundNotes(cs).at(-1);
  const noted = note ? cs.suspects[note.about].name : null;
  const sawHeight = pickedLook(cs, 'height') === cs.suspects[cs.killerIndex].height;
  const eyed = cs.suspects.find((s) => looksWrong(cs, s))?.name ?? null;
  const heightFact = r.observations.some((o) => o.kind === 'looks');
  return { left: left.map((s) => s.name), cleared: last === undefined ? null : cs.suspects[last].name, story: said('story'), silent: said('none'), walker, noted, sawHeight, eyed, heightFact };
}

/** The tip's text with `{wood}`-style words drawn as the same chips the spot cards show. */
function coachText(text: string, marks?: Partial<Record<TagId, 'bad' | 'good'>>) {
  return text.split(/\{(\w+)\}/).map((part, i) =>
    i % 2 === 1 && (TAG_IDS as readonly string[]).includes(part) ? <TagChip key={i} tag={part as TagId} mark={marks?.[part as TagId]} /> : part,
  );
}
