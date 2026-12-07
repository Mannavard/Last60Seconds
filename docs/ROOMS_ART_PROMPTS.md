# Фоны трёх комнат — промпты для генератора

Как в `OFFICE_ART_PROMPT.md`: прикрепить `art/menu-background.jpg` как образец стиля, размер **2752×1536 (16:9)**, 3–4 варианта на комнату, выбрать по читаемости зон. Зоны не перекрываются: из них потом делаются кнопки. Тот же негатив, что в офисе. Для телефона отдельный кадр 9:16 с теми же зонами в столбик.

Общий префикс (вставлять в начало каждого):

```
Detailed pixel art, 16:9 wide interior scene, same style and palette as the reference image:
deep indigo and purple shadows, muted violet walls, accents of neon red and cold cyan glow,
subtle CRT scanlines, crisp hand-placed pixels, no anti-aliasing blur. Slight high
three-quarter angle, every object clearly separated and readable. Quiet, tense, melancholic
noir. No readable text, no letters, no logos, no UI, no watermark.
```

## 1. Зал суда

```
A small, plain courtroom at night, empty, lit by a few cold lamps. Neutral, international
look: no flags, no emblems, no national symbols.
Zones, left to right:
1. LEFT: the defendant's bench with a low wooden railing and one empty chair, a faint cyan
   light from a high window.
2. The prosecutor's table with a stack of case folders and a single open file.
3. CENTER: the judge's high wooden bench with a gavel and a small scale, a dark carved panel
   behind it, one warm lamp above.
4. The defence table, a notepad and a water glass.
5. RIGHT: a clerk's desk with a typewriter and a reel-to-reel recorder.
6. FAR RIGHT: rows of empty public benches and a heavy double door with a red lamp above it
   (the way out of the courtroom).
Neon red only on the lamp above the door; the judge's bench is the warmest light.
```

## 2. Комната допроса

```
A bare interrogation room, concrete walls, one hanging lamp with a cone of light, a large
one-way mirror on the back wall with a faint cyan glow behind it.
Zones:
1. CENTER: a steel table bolted to the floor, two chairs facing each other (one empty on the
   far side, one on the near side), an ashtray, a glass of water, a closed case folder, a
   reel-to-reel tape recorder with a tiny red light.
2. LEFT: a wall hook with a coat, a shelf with a thermos and a stack of folders.
3. RIGHT: a heavy steel door with a small barred window, a switch panel next to it.
4. The one-way mirror, silhouette of a figure just visible behind it.
Chairs and table are free of people so that characters can be placed on them as sprites.
```

## 3. Лаборатория

```
A cramped forensic lab with cold cyan light, tiled walls, a low ceiling with pipes.
Zones, left to right:
1. LEFT: a steel autopsy table with a sheet, an overhead lamp, drain in the floor.
2. A microscope station with slides and a notebook.
3. CENTER: a fingerprint bench with powder, brushes, a UV lamp glowing violet and photos
   drying on a line.
4. A shelf of labelled-by-colour jars, test tubes and a small centrifuge.
5. RIGHT: a refrigerator-style evidence locker with a few drawers, one slightly open.
6. FAR RIGHT: a desk with a lab coat on the chair and a green banker's lamp, where the
   medical examiner sits (leave the chair empty, a character goes there as a sprite).
Spare room on the wall for future equipment: a clear empty wall section above the bench
(upgrades will be added as separate layers).
```

## Советы

- Людей лучше не просить в кадре: судью, допрашиваемого, судмедэксперта делаем отдельными портретами 1:1 в том же стиле и ставим на пустые места.
- Для лаборатории потом нужны отдельные слои апгрейдов (новый микроскоп, камера отпечатков, холодильник): тот же ракурс, прозрачный фон.
