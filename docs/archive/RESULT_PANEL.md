# Dive result panel looks (archived)

Playtest 09.12: the experts' places sat inside the scrolling summary and looked like one more section of it; the summary itself read poorly (thin coloured stripes down the side, group heads in the same weight as the entries, faint section heads). Looks were built in the real game behind dev switches and shot on one dive (`result/*.png`).

## Experts' places (`result/experts-variants.png`)

- **0: as it was.** A section «МЕСТА ДЛЯ ЭКСПЕРТОВ» at the top of the summary, dashed slots in a column.
- **1: Лоток.** A tray pinned under the summary, above the way out: amber rule on top, «НА ЭКСПЕРТИЗУ» and a 1/2 counter, slots side by side.
- **2: Пакеты.** The same place; slots as evidence bags with a zip strip and a №-tag, the filled one sealed red.
- **3: Направление.** A paper referral form («Направление на экспертизу»), the piece written in blue ink on a ruled line.
- **4: Слоты.** Square inventory cells and pips for the count; an empty cell blinks.
- **5: Карточка.** Kept at the top, but as a card in an amber frame with a tab.

**Chosen: 1, Лоток**, without the «лаборатория · Эмма Корн» line.

## Summary (`result/summary-variants.png`, `result/summary-headings.png`)

- **1: Плашки.** The group as a coloured chip, each group in its own boxed card, the section on a dark bar.
- **2: Рубрики.** The group name in a left column, entries on the right, dashed lines between.
- **3: Маркеры.** A colour square and the group name in its colour; tags as quiet text with dots.
- **4: Рамки.** Each section in a frame titled in its border; underlined group tabs; banded rows.

Then chips without the cards, with two section heads: **A** a dark bar, **B** amber with a rule to the edge. Chips in a left column (rubrics) wrapped to two lines and were dropped.

**Chosen: chips + B.** Also: sections in the order things happened — СЛЫШАЛ, then ВИДЕЛ ИЗ УКРЫТИЯ, then ОСТАЛОСЬ ПОСЛЕ НЕГО (the board's Notes tab too).

Live code: `src/ui/screens/Night.tsx` (`Inspection`, `.xp`), `src/ui/screens/journal/DeskJournal.tsx` (`PHASES`, `NightNotes`), `src/styles/night.css`, `src/styles/night-desk.css`.
