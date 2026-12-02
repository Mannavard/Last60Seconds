import { toggleSuspect } from '../../../src/state/run';
import { SignsChips, type Variant } from './round1';
import { Chip, DayBar, Foot, Head, NightNotes, Notes, Papers, Rumors, SuspectCard, type SuspectVM, type VM } from './shared';

const LAYER_COLS = ['sense', 'pattern', 'phobia'] as const;
const fitsLabel = (v: VM) => <span class="xcount">подходят {v.fits} из {v.suspects.length}</span>;
const shortLooks = (s: string) => s.replace('среднего роста', 'средн.').replace('мужчина', 'м').replace('женщина', 'ж');

/** The deduction grid: columns are layers, the header row picks the sign, cells light up. */
function Matrix({ v, icons, sel, short }: { v: VM; icons?: boolean; sel?: number; short?: boolean }) {
  const cell = (cls: string, text: string) => {
    if (!icons) return text;
    if (cls === 'ok' || cls === 'guess-ok') return <span class="mxi mxi--ok" title={text}>●</span>;
    if (cls === 'bad' || cls === 'guess-bad') return <span class="mxi mxi--bad" title={text}>✕</span>;
    if (cls === 'unknown') return <span class="mxi">?</span>;
    return <span class="mxi mxi--plain">{text}</span>;
  };
  return (
    <table class={`mx${icons ? ' mx--icons' : ''}`}>
      <thead>
        <tr>
          <th class="mx__who">{fitsLabel(v)}</th>
          <th>Облик{v.seenText && <div class="mx__opts"><span class="xchip xchip--yes xchip--locked">✓ средн.</span></div>}</th>
          {LAYER_COLS.map((l) => {
            const g = v.signs.find((s) => s.layer === l)!;
            return <th key={l}>{g.head}<div class="mx__opts">{g.items.map((it) => <Chip key={it.id} it={it} />)}</div></th>;
          })}
          <th>Оружие<div class="mx__opts">{v.signs.find((s) => s.layer === 'tool')!.items.map((it) => <Chip key={it.id} it={it} />)}</div></th>
        </tr>
      </thead>
      <tbody>
        {v.suspects.map((x) => (
          <tr key={x.s.index} class={`${x.off ? 'mx--off' : ''}${x.struck ? ' mx--struck' : ''}${sel === x.s.index ? ' mx--sel' : ''}`} onClick={() => toggleSuspect(x.s.index)}>
            <td class="mx__who"><img class="px" src={x.face} alt="" /><span>{x.s.name}<small>{x.s.job}</small></span></td>
            <td class={x.looksCls}>{cell(x.looksCls, short ? shortLooks(x.looks) : x.looks)}</td>
            {x.traits.map((t) => <td key={t.layer} class={t.cls}>{cell(t.cls, t.name)}</td>)}
            <td class="dim">{x.weapon ? '⚑ найдено' : x.status ? x.status.replace('допрошен: ', '') : x.hints ? '⚑ намёк' : '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Polaroid({ x, i, big }: { x: SuspectVM; i: number; big?: boolean }) {
  return (
    <button type="button" class={`polar${big ? ' polar--big' : ''}${x.off ? ' polar--off' : ''}${x.struck ? ' polar--struck' : ''}`} style={{ transform: `rotate(${((i * 37) % 7) - 3}deg)` }} onClick={() => toggleSuspect(x.s.index)}>
      <span class="polar__pin" />
      <img class="px" src={x.face} alt="" />
      <b>{x.s.name}</b>
      <small>{x.s.job}</small>
      <span class={`polar__t ${x.looksCls}`}>{x.looks}</span>
      {x.traits.map((t) => <span key={t.layer} class={`polar__t ${t.cls}`}>{t.unknown ? `${t.head}: ?` : t.name}</span>)}
      {x.status && <span class="polar__stamp">{x.status.replace('допрошен: ', '')}</span>}
      {x.hints > 0 && <span class="polar__flag">⚑</span>}
    </button>
  );
}

const Drawer = ({ v, side = 'right', label = 'ЗАМЕТКИ' }: { v: VM; side?: 'left' | 'right'; label?: string }) => (
  <aside class={`drawer-tab${side === 'left' ? ' drawer-tab--left' : ''}`}>{side === 'left' ? `▶ ${label}` : `${label} ◀`}<b>{v.papers.length}</b></aside>
);

/** Signs in one line: each layer a segmented group. */
function SignsLine({ v }: { v: VM }) {
  return (
    <div class="sline">
      {v.signs.map((g) => (
        <div key={g.layer} class="sline__g"><span class="signs__head">{g.head}</span><span class="sline__opts">{g.items.map((it) => <Chip key={it.id} it={it} />)}</span></div>
      ))}
      {v.seenText && <div class="sline__g"><span class="signs__head">Облик</span><span class="sline__opts"><span class="xchip xchip--yes xchip--locked">✓ средн. рост</span></span></div>}
    </div>
  );
}

export const ROUND2: Variant[] = [
  // ---------- from the matrix ----------
  {
    id: 'r2-01',
    title: 'Матрица на всю ширину',
    idea: 'Матрица дедукции занимает весь экран, заметки уходят в ящик справа (клавиша Tab). Шрифт крупнее, все 12 строк и все признаки видны сразу.',
    render: (v) => (
      <div class="L L--mxfull">
        <Head v={v}><DayBar v={v} /></Head>
        <main class="L__body">
          <section class="xp xp--wide"><Matrix v={v} /></section>
          <Drawer v={v} />
        </main>
        <Foot v={v} />
      </div>
    ),
  },
  {
    id: 'r2-02',
    title: 'Логическая сетка',
    idea: 'Классическая сетка из логических головоломок: в клетках ● совпало, ✕ противоречит, слово — пока неизвестно. Видно с одного взгляда, кто остаётся. Заметки слева.',
    render: (v) => (
      <div class="L L--matrix">
        <Head v={v}><DayBar v={v} /></Head>
        <main class="L__body">
          <section class="xp"><h3>ЗАМЕТКИ</h3><div class="xp__scroll journal__notes"><Notes v={v} /></div></section>
          <section class="xp xp--wide"><Matrix v={v} icons /></section>
        </main>
        <Foot v={v} />
      </div>
    ),
  },
  {
    id: 'r2-03',
    title: 'Матрица + досье строки',
    idea: 'Матрица слева, справа — карточка выбранной строки: допрос, обыск, арест и все бумаги о нём. Действия дня — прямо в досье, а не отдельным режимом «нажми на карточку».',
    render: (v) => {
      const sel = v.suspects[11];
      return (
        <div class="L L--mxside">
          <Head v={v}><DayBar v={v} /></Head>
          <main class="L__body">
            <section class="xp xp--wide"><Matrix v={v} sel={sel.s.index} short /></section>
            <section class="xp side">
              <div class="dz__top"><img class="px" src={sel.face} alt="" /><div><h2>{sel.s.name}</h2><p class="dim">{sel.s.job}</p></div></div>
              <div class="dz__acts"><button class="btn btn--small" type="button">ДОПРОС +{v.costs.ask}%</button><button class="btn btn--small" type="button">ОБЫСК +{v.costs.search}%</button><button class="btn btn--small btn--danger" type="button">АРЕСТ</button></div>
              <h3>БУМАГИ О НЁМ</h3>
              <div class="xp__scroll"><Papers v={v} /></div>
            </section>
          </main>
          <Foot v={v} />
        </div>
      );
    },
  },
  {
    id: 'r2-04',
    title: 'Матрица + плёнка ночей',
    idea: 'Матрица сверху, под ней горизонтальная лента заметок: улики и ночи — кадры. Читаешь ночь — и тут же отмечаешь признак в шапке столбца.',
    render: (v) => (
      <div class="L L--mxfilm">
        <Head v={v}><DayBar v={v} /></Head>
        <main class="L__body">
          <section class="xp xp--wide"><Matrix v={v} short /></section>
          <div class="film">
            {v.nights.map((n) => <div key={n} class="frame"><b>НОЧЬ {n}</b><NightNotes v={v} night={n} /></div>)}
            <div class="frame frame--paper"><b>УЛИКИ</b><Papers v={v} /></div>
            <div class="frame"><b>ЗА ДВЕРЬЮ</b><Rumors v={v} /></div>
          </div>
        </main>
        <Foot v={v} />
      </div>
    ),
  },
  // ---------- from the filter strip ----------
  {
    id: 'r2-05',
    title: 'Фильтр в одну строку',
    idea: 'Все признаки — одна строка сегментов, подозреваемые — сетка 6×2, заметки — лента справа. Самый плотный вариант с карточками.',
    render: (v) => (
      <div class="L L--filter">
        <Head v={v}><DayBar v={v} /></Head>
        <main class="L__body">
          <div class="filter-main">
            <SignsLine v={v} />
            <div class="xgrid6">{v.suspects.map((x) => <SuspectCard key={x.s.index} x={x} compact />)}</div>
          </div>
          <section class="xp xp--rail"><h3>ЗАМЕТКИ</h3><div class="xp__scroll journal__notes"><Notes v={v} /></div></section>
        </main>
        <Foot v={v} />
      </div>
    ),
  },
  {
    id: 'r2-06',
    title: 'Фильтр + «кто остался»',
    idea: 'Кто ещё подходит — крупные карточки наверху; исключённые схлопываются в полоску лиц внизу. Чем дальше расследование, тем меньше и крупнее доска.',
    render: (v) => {
      const inPlay = v.suspects.filter((x) => !x.off && !x.struck);
      const out = v.suspects.filter((x) => x.off || x.struck);
      return (
        <div class="L L--left">
          <Head v={v}><DayBar v={v} /></Head>
          <main class="L__body">
            <div class="filter-main">
              <SignsChips v={v} />
              <h3 class="left__h">ПОДХОДЯТ · {inPlay.length}</h3>
              <div class="left__in">{inPlay.map((x) => <SuspectCard key={x.s.index} x={x} />)}</div>
              <div class="left__out"><span class="signs__head">ИСКЛЮЧЕНЫ · {out.length}</span>{out.map((x) => <span key={x.s.index} class="left__face" title={x.s.name}><img class="px" src={x.face} alt="" />{x.s.name.split(' ')[1]}</span>)}</div>
            </div>
            <section class="xp xp--rail"><h3>ЗАМЕТКИ</h3><div class="xp__scroll journal__notes"><Notes v={v} /></div></section>
          </main>
          <Foot v={v} />
        </div>
      );
    },
  },
  {
    id: 'r2-07',
    title: 'Фильтр + фотодоска',
    idea: 'Гибрид: фишки-признаки над пробковой доской с фотокарточками. Заметки — ящик слева. Карточки сразу гаснут под фильтром.',
    render: (v) => (
      <div class="L L--fcork">
        <Head v={v}><DayBar v={v} /></Head>
        <main class="L__body">
          <Drawer v={v} side="left" />
          <div class="filter-main">
            <SignsLine v={v} />
            <section class="cork">{v.suspects.map((x, i) => <Polaroid key={x.s.index} x={x} i={i} />)}</section>
          </div>
        </main>
        <Foot v={v} />
      </div>
    ),
  },
  // ---------- from the cork board ----------
  {
    id: 'r2-08',
    title: 'Доска с уликами и нитью',
    idea: 'На одной пробковой доске: справа приколоты бумаги и ночи, к намёку тянется красная нить до человека. Признаки — фишки слева. Самый «игровой» вариант.',
    render: (v) => (
      <div class="L L--string">
        <Head v={v}><DayBar v={v} /></Head>
        <main class="L__body">
          <section class="xp xp--narrow"><h3>ПРИЗНАКИ</h3><div class="xp__scroll"><SignsChips v={v} vertical /></div></section>
          <section class="cork cork--wide">
            <div class="cork__people">{v.suspects.map((x, i) => <Polaroid key={x.s.index} x={x} i={i} />)}</div>
            <div class="cork__papers xp__scroll">
              {v.nights.map((n) => <div key={n} class="pinned"><span class="polar__pin" /><b>НОЧЬ {n}</b><NightNotes v={v} night={n} /></div>)}
              <div class="pinned pinned--paper"><span class="polar__pin" /><Papers v={v} /></div>
            </div>
            <svg class="string" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M72 38 C 58 70, 44 78, 33 69" /></svg>
          </section>
        </main>
        <Foot v={v} />
      </div>
    ),
  },
  {
    id: 'r2-09',
    title: 'Доска крупно',
    idea: 'Фотокарточки крупнее (лица 64px), 6×2. Признаки — фишки на «полке» над доской, заметки — ящик справа. Хорошо читается даже с дивана.',
    render: (v) => (
      <div class="L L--bigcork">
        <Head v={v}><DayBar v={v} /></Head>
        <main class="L__body">
          <div class="filter-main">
            <SignsLine v={v} />
            <section class="cork cork--4">{v.suspects.map((x, i) => <Polaroid key={x.s.index} x={x} i={i} big />)}</section>
          </div>
          <Drawer v={v} />
        </main>
        <Foot v={v} />
      </div>
    ),
  },
  {
    id: 'r2-10',
    title: 'Папка-закладки + доска',
    idea: 'Слева папка с двумя закладками (ЗАМЕТКИ / ПРИЗНАКИ), справа фотодоска. На скриншоте открыты заметки; признаки — одна закладка, не отдельный экран.',
    render: (v) => (
      <div class="L L--folder">
        <Head v={v}><DayBar v={v} /></Head>
        <main class="L__body">
          <section class="folder">
            <nav class="folder__tabs"><button class="folder__tab folder__tab--on" type="button">ЗАМЕТКИ</button><button class="folder__tab" type="button">ПРИЗНАКИ <b>1</b></button></nav>
            <div class="xp__scroll journal__notes"><Notes v={v} /></div>
          </section>
          <section class="cork">{v.suspects.map((x, i) => <Polaroid key={x.s.index} x={x} i={i} />)}</section>
        </main>
        <Foot v={v} />
      </div>
    ),
  },
];
