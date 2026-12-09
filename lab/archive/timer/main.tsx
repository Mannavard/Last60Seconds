/**
 * Timer lab: /lab/archive/timer.html shows the dive's top strip (phase + time left) in several looks,
 * each in three states — Подготовка, Тревога (last seconds), Охота (no timer) — ticking live.
 * Every variant keeps the strip's height, so the three columns below don't move.
 */
import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/press-start-2p/cyrillic-400.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/cyrillic-400.css';
import '@fontsource/ibm-plex-mono/latin-600.css';
import '@fontsource/ibm-plex-mono/cyrillic-600.css';
import '../../../src/styles/fonts.css';
import '../../../src/styles/theme.css';
import '../../../src/styles/components.css';
import '../../../src/styles/crt.css';
import './timer.css';

type Phase = 'recon' | 'door' | 'purge';
type S = { ph: Phase; left: number; total: number };
const LABEL: Record<Phase, string> = { recon: 'ПОДГОТОВКА', door: 'ТРЕВОГА', purge: 'ОХОТА' };
const SEGS = 20;

const pct = (s: S) => (s.ph === 'purge' ? 0 : (s.left / s.total) * 100);
const secs = (s: S) => Math.ceil(s.left);
const mmss = (s: S) => {
  const t = secs(s);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};
const cls = (base: string, s: S) => `${base} t--${s.ph}${s.ph !== 'recon' ? ' t--hot' : ''}${s.ph !== 'purge' && s.left <= 5 ? ' t--last' : ''}`;

/* 0 — as now, for comparison */
const V0 = ({ s }: { s: S }) => (
  <div class={cls('t0', s)}>
    <span class="t0__phase">{LABEL[s.ph]}</span>
    <div class="t0__bar"><div style={{ width: `${pct(s)}%` }} /></div>
    <span class="t0__secs">{s.ph === 'purge' ? '' : secs(s)}</span>
  </div>
);

/* 1 — Табло: the bar breaks in the middle for a plate with the seconds; phase stays left */
const V1 = ({ s }: { s: S }) => (
  <div class={cls('t1', s)}>
    <span class="t1__phase">{LABEL[s.ph]}</span>
    <div class="t1__track">
      <div class="t1__bar"><div style={{ width: `${pct(s)}%` }} /></div>
    </div>
    <div class="t1__plate">
      <span class="t1__cap">{s.ph === 'purge' ? 'УБИЙЦА В ДОМЕ' : 'ТАЙМЕР'}</span>
      {s.ph !== 'purge' && <span class="t1__num">{mmss(s)}</span>}
    </div>
  </div>
);

/* 2 — Фитиль: the bar burns in from both ends toward the centre, where the time sits */
const V2 = ({ s }: { s: S }) => {
  return (
    <div class={cls('t2', s)}>
      <div class="t2__side t2__side--l"><div style={{ width: `${pct(s)}%` }} /></div>
      <div class="t2__core">
        <span class="t2__phase">{LABEL[s.ph]}</span>
        <span class="t2__num">{s.ph === 'purge' ? '—' : secs(s)}</span>
      </div>
      <div class="t2__side t2__side--r"><div style={{ width: `${pct(s)}%` }} /></div>
    </div>
  );
};

/* 3 — Капсула: no full-width line; one compact capsule in the centre, segmented, sides stay calm */
const V3 = ({ s }: { s: S }) => {
  const on = Math.ceil((pct(s) / 100) * SEGS);
  return (
    <div class={cls('t3', s)}>
      <div class="t3__cap">
        <span class="t3__phase">{LABEL[s.ph]}</span>
        <span class="t3__num">{s.ph === 'purge' ? '' : mmss(s)}</span>
        <div class="t3__segs">
          {Array.from({ length: SEGS }, (_, i) => <i class={i < on ? 'on' : ''} />)}
        </div>
      </div>
    </div>
  );
};

/* 4 — Шкала: thick segmented bar across; time in a notched plate hanging under its centre */
const V4 = ({ s }: { s: S }) => {
  const on = Math.ceil((pct(s) / 100) * 40);
  return (
    <div class={cls('t4', s)}>
      <span class="t4__phase">{LABEL[s.ph]}</span>
      <div class="t4__segs">{Array.from({ length: 40 }, (_, i) => <i class={i < on ? 'on' : ''} />)}</div>
      <div class="t4__plate">
        {s.ph === 'purge' ? <span class="t4__cap">ОН ИЩЕТ</span> : <><span class="t4__cap">ТАЙМЕР</span><span class="t4__num">{secs(s)}</span></>}
      </div>
    </div>
  );
};

const VARIANTS = [
  { id: 0, name: 'Сейчас', note: 'Как в игре: фаза слева, полоса, секунды в правом углу.', C: V0 },
  { id: 1, name: 'Табло', note: 'Полоса та же, но рвётся по центру: в разрыве — табличка «ТАЙМЕР 0:36». Фаза слева на месте. Минимум перемен.', C: V1 },
  { id: 2, name: 'Фитиль', note: 'Полоса сгорает с обоих концов к центру — взгляд сам идёт к цифре. Фаза и цифра — в центральном блоке.', C: V2 },
  { id: 3, name: 'Капсула', note: 'Вся информация в одной капсуле по центру: фаза, крупное 0:36, 20 делений. По бокам пусто — меньше шума над колонками.', C: V3 },
  { id: 4, name: 'Шкала', note: 'Толстая шкала из 40 делений во всю ширину; цифра — в скошенной табличке поверх центра шкалы.', C: V4 },
];

function useClock() {
  const [t, setT] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setT((x) => x + 0.1), 100);
    return () => clearInterval(id);
  }, []);
  return t;
}

function App() {
  const t = useClock();
  const only = Number(new URLSearchParams(location.search).get('v') ?? NaN);
  const states: S[] = [
    { ph: 'recon', total: 60, left: 60 - ((24 + t) % 60) },
    { ph: 'door', total: 15, left: 15 - ((7 + t) % 15) },
    { ph: 'purge', total: 1, left: 0 },
  ];
  const list = Number.isNaN(only) ? VARIANTS : VARIANTS.filter((v) => v.id === only);
  return (
    <main class="lab">
      <h1 class="lab__title">Таймер погружения — варианты</h1>
      {list.map(({ id, name, note, C }) => (
        <section class="lab__v">
          <h2 class="lab__name">{id}. {name}</h2>
          <p class="lab__note">{note}</p>
          {states.map((s) => (
            <div class="lab__frame">
              <C s={s} />
              <div class="lab__cols"><div>Звуки</div><div class="lab__map" /><div>Укрытия</div></div>
            </div>
          ))}
        </section>
      ))}
      <div class="crt" aria-hidden="true" />
    </main>
  );
}

render(<App />, document.getElementById('app')!);
