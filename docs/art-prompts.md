# Промпты для ChatGPT

Всё делаем в **одном чате** ChatGPT, по порядку: 1 → 2 → 3.
Готовые картинки кидай в `art/incoming/` под любыми именами. Дальше обрезка, сжатие и замена в игре на мне.
Если вариант почти хорош, попроси правку в том же чате («то же самое, но …») — так дешевле, чем генерировать заново.

Промпты на английском: модель так точнее держит детали.

---

## 0. Стиль (вставить первым сообщением, отдельно)

```
For this whole chat we're making art for a detective horror game. Keep ONE consistent style
in every image:
- detailed pixel art, crisp visible pixels, no blur, no painterly smoothing
- night, rain, noir mood; palette of deep indigo and violet, cold cyan accents,
  rare neon red as the only warm "danger" color; warm amber only for lamps
- 1990s small-town America, slightly worn and lived-in, grounded and realistic, not cartoonish
- no text, letters, logos, watermarks or UI anywhere in the image
- landscape 16:9 unless I say otherwise
Reply "ok" and wait for my first request.
```

---

## 1. Фон главного меню

Слева на картинке нарисована пустая рамка «окна», и меню игры встаёт ровно в неё.
Поэтому загрузи в чат текущую `art/menu-background.jpg` вместе с промптом: рамка должна остаться на том же месте и того же размера.

```
I attached the current main menu picture. Make a new version in our style, 16:9 landscape.
Keep the empty retro window frame on the left EXACTLY where it is and the same size:
thin light-grey border, a title bar strip at the top with a small [x] box, a bar at the bottom,
a thin divider line near the top, and a completely empty, almost black inside
(the game menu text is drawn into it later). Nothing inside the frame.
Center: a lonely two-story wooden house at the end of a muddy path, bare twisted trees,
heavy rain. Most windows are pale; two or three windows glow neon red.
On the path, a faceless dark silhouette of a person in a long cloak walking toward the house,
seen from behind, no visible face or details.
Right third: a tired detective in a fedora and trench coat, half-turned, face in shadow,
cigarette in hand, a faint cold cyan rim light around his silhouette.
```

Если детектив выходит «мультяшным», допиши: `more mature, gritty, realistic proportions`.

---

## 2. Офис (Отдел 60)

Тут важна **раскладка**: на картинке есть кликабельные зоны, и их положение я подгоню под новую картинку.
Чтобы подгонять было проще, загрузи в чат текущую `art/office.jpg` и вставь промпт ниже.
Если пойдёт плохо, можно и без загрузки, тогда просто переразмечу зоны заново.

```
I attached the current office picture. Redraw this office as a new image in our style,
keeping the SAME layout and the SAME positions of every object and person (left to right):
- far left: an exit door with a red glowing exit sign above it (no letters on the sign, just a glowing red box),
  a coat stand with a fedora and a trench coat
- an evidence corkboard with photos and red string
- an office door with a frosted window: the silhouette of a police chief in a cap behind the glass
- the detective's desk in the foreground: stacks of case folders, green banker's lamp,
  rotary phone, reel-to-reel tape recorder, ashtray, coffee mug
- a tall metal locker, door open: flashlight, tools, rope inside
- grey filing cabinets, one drawer glowing faint violet
- a small framed checklist on the wall (no readable text), an old radio with a green dial on a shelf
- a woman therapist in her 40s sitting in a brown leather armchair, a floor lamp beside her, a worn sofa
- an open doorway on the right with cold cyan light: a young female forensic expert in a white lab coat
- far right: shelves of archive boxes, an old male archivist with glasses reading a folder, a library ladder
- a big window behind everything: rain and a night city skyline
16:9 landscape, no text anywhere.
```

---

## 3. Иконка приложения

```
App icon, square 1:1, simple and readable at small size.
Bold chunky pixel art, low resolution look (about 32x32 pixels scaled up), crisp edges.
A small dark hooded figure, pure black silhouette, with just two small glowing red dots for eyes,
holding a small neon red knife at its side. Dark indigo background, thin cyan square border.
Nothing else, no text.
```

Глаза — только две точки, как у убийцы в игре, без рта и бровей.
