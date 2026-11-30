# Картинка офиса «Отдел 60» — промпт для генератора

К генератору прикрепить `art/menu-background.jpg` как образец стиля (style reference). Размер — как у ключевого арта: **2752×1536 (16:9)**. Потом нарежем зоны и повесим на них кнопки.

## Основной промпт (EN)

```
Detailed pixel art, 16:9 wide interior scene, same style and palette as the reference image:
night, deep indigo and purple shadows, muted violet walls, accents of neon red and cold cyan
glow, subtle CRT scanlines, crisp hand-placed pixels, no anti-aliasing blur.

A cramped 1970s-style police bureau office at night, "Department 60", seen from a slight
high three-quarter angle so that every object is clearly separated and readable.
Rain streaks on a big window at the back with a dark city skyline and a few lit windows.

Clearly separated zones, left to right, each a distinct readable object:
1. LEFT: a coat rack with a trench coat and fedora next to a heavy exit door with a red EXIT lamp.
2. A cork evidence board on the wall covered with photos, pinned notes and red strings
   connecting them, a small desk lamp below it.
3. CENTER: the detective's wooden desk under a green banker's lamp: a tall stack of
   cardboard case files with red tabs, an old rotary telephone, a reel-to-reel tape recorder,
   an ashtray with a thin wisp of smoke, an empty chair facing the viewer.
4. Behind the desk: a glass-paneled door to the chief's private office, warm light behind
   frosted glass, the silhouette of a broad-shouldered man in a uniform cap behind it.
5. RIGHT-CENTER: a therapy corner: a worn leather armchair and a couch, a floor lamp with a
   fringed shade, a small table with a notebook and a pair of round glasses; a woman in a
   grey cardigan sits in the armchair, face in soft shadow.
6. A tall grey metal filing cabinet with many small drawers, one drawer slightly open and
   glowing faint violet from inside (the "memory cabinet").
7. RIGHT: a narrow doorway to a forensic lab with a steel table and a cold cyan light;
   a young woman in a lab coat and rubber gloves leans on the door frame.
8. FAR RIGHT: floor-to-ceiling archive shelves full of boxes and folders, a rolling ladder,
   an old man in a knitted vest and sleeve garters reading a folder by a dim bulb;
   a narrow staircase going down into darkness (to the basement archive).
9. A grey equipment locker with an open door: a UV flashlight, a tape recorder, chalk,
   and a small shelf of odd trophies (an axe, a knife, a hammer, a chain, a ring of keys).
10. A framed sheet on the wall with a handwritten checklist (illegible scribbles, no letters).
11. A small radio on a shelf with a faint green dial glow.

Mood: quiet, tense, melancholic noir; lived-in and slightly messy; the only strong lights are
the green desk lamp, the warm chief's door, the cyan lab and the violet drawer.
No readable text anywhere, no letters, no logos, no UI, no watermark.
```

## Негатив (если генератор поддерживает)

```
text, letters, words, numbers, signage, logo, watermark, UI, frame, border, blurry,
smooth gradients, 3d render, photo, anime, cartoon, extra limbs, distorted faces,
cluttered overlapping objects, fisheye
```

## Советы

- Если люди получаются плохо — сгенерируй вариант **без людей** (убери персонажей из пунктов 4, 5, 7, 8), а их отдельно портретами 1:1 в том же стиле: «pixel art portrait, same style as reference, [описание], dark indigo background». Портреты пригодятся для диалогов.
- Важно, чтобы зоны не перекрывались: так их проще сделать кнопками и подсвечивать при наведении.
- Сделай 3–4 варианта, выберем лучший по читаемости зон.
- Плюс отдельный кадр для телефона — **9:16** с теми же зонами, поставленными в столбик (стол и доска сверху, кресло и шкаф посередине, архив и шкафчик снизу).
