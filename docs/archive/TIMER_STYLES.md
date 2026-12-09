# Dive timer looks (archived)

The desktop dive's top strip had the phase on the left, a bar, and the seconds in the far right corner, easy to miss. Four looks were built side by side, each in Подготовка, Тревога and Охота, ticking live (`lab/archive/timer.html`, `?v=N` for one):

- **1: Табло.** The same bar; a plate «ТАЙМЕР 0:36» sits over its middle, centred on the screen. Phase stays left.
- **2: Фитиль.** The bar burns in from both ends toward a centre block with the phase and the seconds.
- **3: Капсула.** No full-width bar; one capsule in the centre: phase, 0:36, 20 segments.
- **4: Шкала.** A thick 40-segment scale across; the seconds in a bevelled plate over its centre.

**Chosen: 1, Табло** (smallest change to the layout). In the hunt the plate reads «УБИЙЦА В ДОМЕ»; it goes once he has left. The last 5 seconds pulse. The mobile HUD keeps its seconds at the end of the row.

Live code: `src/ui/screens/Night.tsx` (`dsk-plate`) and `src/styles/night-desk.css`.
