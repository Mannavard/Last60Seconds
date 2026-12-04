/**
 * Coach card lab: /lab/archive/coach-card.html shows five looks of the welcome card side by side over the office,
 * under the real CRT overlay. `?v=3` shows one variant alone, centred like in the game.
 */
import { render } from 'preact';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/press-start-2p/cyrillic-400.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/cyrillic-400.css';
import '@fontsource/ibm-plex-mono/latin-600.css';
import '@fontsource/ibm-plex-mono/cyrillic-600.css';
import '../../../src/styles/theme.css';
import '../../../src/styles/components.css';
import '../../../src/styles/office.css';
import '../../../src/styles/crt.css';
import '@fontsource/pixelify-sans/cyrillic-400.css';
import '@fontsource/pixelify-sans/latin-400.css';
import '@fontsource/pixelify-sans/cyrillic-600.css';
import '@fontsource/pixelify-sans/latin-600.css';
import '@fontsource/tiny5/cyrillic-400.css';
import '@fontsource/tiny5/latin-400.css';
import '@fontsource/handjet/cyrillic-400.css';
import '@fontsource/handjet/latin-400.css';
import '@fontsource/handjet/cyrillic-600.css';
import '@fontsource/handjet/latin-600.css';
import '@fontsource/rubik-pixels/cyrillic-400.css';
import '@fontsource/rubik-pixels/latin-400.css';
import './coach.css';
import { useState } from 'preact/hooks';
import officeArt from '../../../src/assets/office.webp';
import { Portrait } from '../../../src/ui/office/panels';

const TEXT = 'Добро пожаловать в Отдел 60. Я доктор Вельц. Вы будете входить в чужую память, прятаться от убийцы и по его повадкам вычислять, кто он. Показать, как всё устроено? Это недолго.';

const Actions = () => (
  <div class="coach__actions">
    <button type="button" class="coach__skip">Пропустить</button>
    <button type="button" class="btn btn--small">ПРОЙТИ ОБУЧЕНИЕ ▶</button>
  </div>
);

const VARIANTS = [
  {
    id: 1,
    name: 'Чистая бумага',
    note: 'Та же карточка, но над CRT-полосками, бумага теплее и мягче. Имя 11px, портрет 56.',
    card: () => (
      <div class="coach v1">
        <div class="coach__head">
          <Portrait id="doctor" size={56} />
          <div>
            <div class="coach__who">ДОКТОР ВЕЛЬЦ</div>
            <div class="v-role">психотерапевт · Отдел 60</div>
          </div>
        </div>
        <p class="coach__line">{TEXT}</p>
        <Actions />
      </div>
    ),
  },
  {
    id: 2,
    name: 'Ночной терминал',
    note: 'Тёмная карточка, светлый текст, янтарная рамка. Полоски CRT на тёмном почти не видны — атмосфера остаётся. Имя 12px янтарём.',
    card: () => (
      <div class="coach v2">
        <div class="coach__head">
          <Portrait id="doctor" size={52} />
          <div>
            <div class="coach__who">ДОКТОР ВЕЛЬЦ</div>
            <div class="v-role">психотерапевт</div>
          </div>
        </div>
        <p class="coach__line">{TEXT}</p>
        <Actions />
      </div>
    ),
  },
  {
    id: 3,
    name: 'Досье с ярлыком',
    note: 'Имя на красном ярлыке-закладке над листом, как у папки. Крупный портрет слева, текст справа. Над CRT.',
    card: () => (
      <div class="coach v3">
        <div class="v3__tab">ДОКТОР ВЕЛЬЦ</div>
        <div class="v3__body">
          <Portrait id="doctor" size={72} />
          <p class="coach__line">{TEXT}</p>
        </div>
        <Actions />
      </div>
    ),
  },
  {
    id: 4,
    name: 'Тёмная шапка',
    note: 'Тёмная полоса-шапка с портретом и белым именем 13px, ниже мягкая бумага. Шапка держит имя, бумага — текст.',
    card: () => (
      <div class="coach v4">
        <div class="v4__head">
          <Portrait id="doctor" size={48} />
          <div>
            <div class="v4__name">ДОКТОР ВЕЛЬЦ</div>
            <div class="v-role">психотерапевт · Отдел 60</div>
          </div>
        </div>
        <div class="v4__body">
          <p class="coach__line">{TEXT}</p>
          <Actions />
        </div>
      </div>
    ),
  },
  {
    id: 5,
    name: 'Визуальная новелла',
    note: 'Большой портрет вылезает за край, имя — отдельная плашка на рамке. Тело тёмное полупрозрачное. Самый «персонажный».',
    card: () => (
      <div class="coach v5">
        <div class="v5__face"><Portrait id="doctor" size={96} /></div>
        <div class="v5__name">ДОКТОР ВЕЛЬЦ</div>
        <p class="coach__line">{TEXT}</p>
        <Actions />
      </div>
    ),
  },
];

/** Heading font candidates: scale keeps the cap height close to Press Start 2P's. */
const FONTS = [
  { id: 'press', name: 'Press Start 2P (сейчас)', css: "'Press Start 2P', monospace", scale: 1 },
  { id: 'pixelify', name: 'Pixelify Sans', css: "'Pixelify Sans', monospace", scale: 1.75, weight: 600 },
  { id: 'tiny5', name: 'Tiny5', css: "'Tiny5', monospace", scale: 1.9 },
  { id: 'handjet', name: 'Handjet', css: "'Handjet', monospace", scale: 2.1, weight: 600 },
  { id: 'rubik', name: 'Rubik Pixels', css: "'Rubik Pixels', monospace", scale: 1.6 },
];

const q = new URLSearchParams(location.search);
const one = Number(new URLSearchParams(location.search).get('v'));

function App() {
  const [fontId, setFont] = useState(q.get('f') ?? 'press');
  const font = FONTS.find((f) => f.id === fontId) ?? FONTS[0];
  const list = one ? VARIANTS.filter((v) => v.id === one) : VARIANTS;
  return (
    <div
      class={`lab${one ? ' lab--one' : ''}`}
      style={{ backgroundImage: `url(${officeArt})`, '--font-head': font.css, '--hs': String(font.scale), '--hw': String(font.weight ?? 400) }}
    >
      <div class="lab__fonts">
        {FONTS.map((f) => (
          <button type="button" class={`lab__font${f.id === fontId ? ' lab__font--on' : ''}`} key={f.id} onClick={() => setFont(f.id)}>
            <span class="lab__fname">{f.name}</span>
            <span class="lab__fsample" style={{ fontFamily: f.css, fontSize: `${11 * f.scale}px`, fontWeight: f.weight ?? 400 }}>
              ДОКТОР ВЕЛЬЦ · ПРОЙТИ ОБУЧЕНИЕ · ЙОД, ЁЖ, ЩИ
            </span>
          </button>
        ))}
      </div>
      <div class="lab__grid">
        {list.map((v) => (
          <section class="lab__cell" key={v.id}>
            {!one && (
              <a class="lab__label" href={`?v=${v.id}&f=${fontId}`}>
                <b>{v.id}. {v.name}</b>
                <span>{v.note}</span>
              </a>
            )}
            <v.card />
          </section>
        ))}
      </div>
      <div class="crt" />
    </div>
  );
}

render(<App />, document.getElementById('app')!);
