# Coach styles tried for the training case (archived)

Three ways to present the in-case tips were built and compared side by side (screenshots: `docs/archive/coach/`, page `index.html`):

- **A: Записка.** A short note pinned to the thing it talks about, with an arrow. One line, and it closes by itself once done.
- **B: Экскурсия.** Pages (`1 / 3`, ◀ ДАЛЬШЕ) that explain, then a task slip that ticks itself off.
- **C: Наставник.** A larger card with a portrait, a dimmed screen and «Понятно» on every tip.

**Chosen: A + B merged.** Every case tip is a pinned note with an arrow (from A). It can have several pages (from B), and on its last page it either asks for one action (a task slip with no button that ticks itself and closes after 650 ms) or ends with ПОНЯТНО. A step never both explains and waits. A waiting note lets clicks through to what it covers. The office tour keeps its free-standing card.

C was dropped: a «Понятно» on every tip is the stale-popup problem the rework set out to fix.

The code of all three lives in `lab/archive/coach/`: `tutorial.three-styles.ts`, `Coach.three-styles.tsx` and `coach-styles.css`. The live code is in `src/data/tutorial.ts` and `src/ui/components/Coach.tsx`.
