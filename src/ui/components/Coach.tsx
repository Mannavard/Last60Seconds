import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { COACH } from '../../data/tutorial';
import { coach, coachDone, skipTutorial } from '../../state/tutorial';

/**
 * The tutorial coach: a bubble next to what it talks about, the thing itself outlined.
 * Sits on top of every screen; the night clock is stopped while a (non-passive) tip is open.
 */
export function Coach() {
  const id = coach.value;
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; arrow: 'up' | 'down' | 'none' }>({ left: 0, top: 0, arrow: 'none' });

  // Outline the target and keep the bubble next to it (it can move: scrolling, resizing).
  useLayoutEffect(() => {
    if (!id) return;
    const step = COACH[id];
    let el: Element | null = null;
    let raf = 0;
    const place = () => {
      const target = step.target ? document.querySelector(step.target) : null;
      if (target !== el) {
        el?.classList.remove('coach-target');
        el = target;
        el?.classList.add('coach-target');
      }
      const b = box.current;
      if (b) {
        const bw = b.offsetWidth;
        const bh = b.offsetHeight;
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        if (!el) {
          setPos({ left: (vw - bw) / 2, top: vh - bh - 90, arrow: 'none' });
        } else {
          const r = el.getBoundingClientRect();
          const below = r.bottom + 14 + bh < vh - 8;
          const top = below ? r.bottom + 14 : Math.max(8, r.top - bh - 14);
          const left = Math.min(Math.max(8, r.left + r.width / 2 - bw / 2), vw - bw - 8);
          setPos((p) => (Math.abs(p.left - left) > 1 || Math.abs(p.top - top) > 1 ? { left, top, arrow: below ? 'up' : 'down' } : p));
        }
      }
      raf = requestAnimationFrame(place);
    };
    raf = requestAnimationFrame(place);
    return () => {
      cancelAnimationFrame(raf);
      el?.classList.remove('coach-target');
    };
  }, [id]);

  useEffect(() => {
    if (!id) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        coachDone();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [id]);

  if (!id) return null;
  const step = COACH[id];
  return (
    <div
      ref={box}
      class={`coach coach--${pos.arrow}${step.passive ? ' coach--passive' : ''}`}
      style={{ left: `${pos.left}px`, top: `${pos.top}px` }}
      role="dialog"
      aria-label="Подсказка"
    >
      <span class="coach__who">ОБУЧЕНИЕ</span>
      <p>{step.text}</p>
      <div class="coach__actions">
        <button type="button" class="coach__skip" onClick={skipTutorial}>Пропустить обучение</button>
        <button type="button" class="btn btn--small" onClick={coachDone}>ПОНЯТНО ▶</button>
      </div>
    </div>
  );
}
