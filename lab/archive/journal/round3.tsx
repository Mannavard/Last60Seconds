/**
 * Round 3: the filter + photo board (r2-07), grown into a whole screen. Two tabs (suspects / notes),
 * a dossier for the picked person, the day's actions at the bottom next to the arrest, no weapon filter.
 * Every layout is shown in three states: the board, a picked suspect, the notes tab.
 */
import { EvidenceCard } from '../../../src/ui/components/EvidenceCard';
import type { Variant } from './round1';
import { Chip, NightNotes, Papers, Rumors, type SuspectVM, type VM } from './shared';

type State = 'board' | 'sel' | 'notes';
const pickSel = (v: VM) => v.suspects.find((x) => x.hints > 0 && !x.off) ?? v.suspects[0];
const papersAbout = (v: VM, x: SuspectVM) => v.papers.filter((e) => e.about === x.s.index);
const noteCount = (v: VM) => v.papers.length + v.r.observations.length + v.r.rumors.length;

// ---------- Parts ----------
export function Tabs({ v, state, sel, closable }: { v: VM; state: State; sel?: SuspectVM; closable?: boolean }) {
  return (
    <nav class="tabs3">
      <button type="button" class={`tabs3__t${state === 'board' || (state === 'sel' && !closable) ? ' tabs3__t--on' : ''}`}>ПОДОЗРЕВАЕМЫЕ <b>{v.fits}/{v.suspects.length}</b></button>
      <button type="button" class={`tabs3__t${state === 'notes' ? ' tabs3__t--on' : ''}`}>ЗАМЕТКИ <b>{noteCount(v)}</b></button>
      {closable && state === 'sel' && sel && <button type="button" class="tabs3__t tabs3__t--on tabs3__t--case"><img class="px" src={sel.face} alt="" />{sel.s.name} <i>✕</i></button>}
    </nav>
  );
}

/** His alertness: a bar, with the cost of the next loud step ghosted on top. */
export function Alert({ v, ghost = 0 }: { v: VM; ghost?: number }) {
  return (
    <div class="am">
      <span class="am__label">он {v.alertWord}</span>
      <div class="alert-bar am__bar">
        <div class={`alert-bar__fill${v.hot ? ' alert-bar__fill--hot' : ''}`} style={{ width: `${v.alert}%` }} />
        {ghost > 0 && <div class="am__ghost" style={{ left: `${v.alert}%`, width: `${Math.min(ghost, 100 - v.alert)}%` }} />}
        <span class="alert-bar__label">{v.alert}%{ghost > 0 ? ` → ${Math.min(100, v.alert + ghost)}%` : ''}</span>
      </div>
    </div>
  );
}

/** The same, standing up: a thermometer on the screen's edge. */
function AlertV({ v }: { v: VM }) {
  return (
    <aside class="amv">
      <span class="amv__pct">{v.alert}%</span>
      <div class="amv__bar"><div class={`amv__fill${v.hot ? ' amv__fill--hot' : ''}`} style={{ height: `${v.alert}%` }} /><i style={{ bottom: '50%' }} /><i style={{ bottom: '80%' }} /></div>
      <span class="amv__word">ОН {v.alertWord.toUpperCase()}</span>
    </aside>
  );
}

export function Head3({ v, children }: { v: VM; children?: preact.ComponentChildren }) {
  return (
    <header class="xhead xhead3">
      <h2>ЖУРНАЛ</h2>
      {children}
      <span class="dossier__nights">Ночь {v.cs.night}/{v.cs.maxNights}</span>
    </header>
  );
}

/** Bottom bar: the three steps on the picked person, together; the night on the far right. */
export function Foot3({ v, sel, alert, notes }: { v: VM; sel?: SuspectVM; alert?: boolean; notes?: boolean }) {
  return (
    <footer class="xfoot foot3">
      {alert && <Alert v={v} ghost={sel ? v.costs.ask : 0} />}
      {!notes && <div class={`acts3${sel ? ' acts3--on' : ''}`}>
        <span class="acts3__who">{sel ? <><img class="px" src={sel.face} alt="" />{sel.s.name}</> : <span class="acts3__none">—</span>}</span>
        <button class="btn" type="button" disabled={!sel}>ДОПРОС <small>+{v.costs.ask}%</small></button>
        <button class="btn" type="button" disabled={!sel}>ОБЫСК <small>+{v.costs.search}%</small></button>
        <button class="btn btn--danger" type="button" disabled={!sel}>АРЕСТОВАТЬ</button>
      </div>}
      <span class="xfoot__spacer" />
      <button class="btn" type="button">ПОГРУЗИТЬСЯ · НОЧЬ {v.cs.night + 1} ▶</button>
    </footer>
  );
}

/** Signs in one line, without the weapon: it only tells you what wounds to avoid, nobody is filtered by it. */
export function Signs3({ v }: { v: VM }) {
  return (
    <div class="sline sline3">
      {v.seenText && <div class="sline__g"><span class="signs__head">Облик</span><span class="sline__opts"><span class="xchip xchip--yes xchip--locked">✓ средн. рост</span></span></div>}
      {v.signs.filter((g) => g.layer !== 'tool').map((g) => (
        <div key={g.layer} class="sline__g"><span class="signs__head">{g.head}</span><span class="sline__opts">{g.items.map((it) => <Chip key={it.id} it={it} />)}</span></div>
      ))}
    </div>
  );
}

function Polar3({ x, i, sel, mini }: { x: SuspectVM; i: number; sel?: boolean; mini?: boolean }) {
  return (
    <button type="button" class={`polar polar3${mini ? ' polar3--mini' : ''}${x.off ? ' polar--off' : ''}${x.struck ? ' polar--struck' : ''}${sel ? ' polar3--sel' : ''}`} style={{ transform: `rotate(${((i * 37) % 7) - 3}deg)${sel ? ' scale(1.05)' : ''}` }}>
      <span class="polar__pin" />
      <img class="px" src={x.face} alt="" />
      <b>{x.s.name}</b>
      <small>{x.s.job}</small>
      {!mini && <>
        <span class={`polar__t ${x.looksCls}`}>{x.looks}</span>
        {x.traits.map((t) => <span key={t.layer} class={`polar__t ${t.cls}`}>{t.unknown ? `${t.head}: ?` : t.name}</span>)}
      </>}
      {x.status && <span class="polar__stamp">{x.status.replace('допрошен: ', '')}</span>}
      {x.hints > 0 && <span class="polar__flag">⚑</span>}
    </button>
  );
}

function Board({ v, sel, mini, cls = '' }: { v: VM; sel?: SuspectVM; mini?: boolean; cls?: string }) {
  return <section class={`cork cork3 ${cls}`}>{v.suspects.map((x, i) => <Polar3 key={x.s.index} x={x} i={i} sel={sel?.s.index === x.s.index} mini={mini} />)}</section>;
}

const glyph = (cls: string) => (cls === 'ok' || cls === 'guess-ok' ? '✓' : cls === 'bad' || cls === 'guess-bad' ? '✗' : '');

/** Him against the journal, layer by layer. */
function Compare({ v, x }: { v: VM; x: SuspectVM }) {
  const picked = (layer: string) => v.signs.find((g) => g.layer === layer)?.items.find((it) => it.mark === 'yes')?.name ?? '—';
  const rows = [
    { head: 'Облик', journal: v.seenText ? 'средн. рост' : '—', his: x.looks || '?', cls: x.looksCls },
    ...x.traits.map((t) => ({ head: t.head, journal: picked(t.layer), his: t.unknown ? '?' : t.name, cls: t.unknown ? 'unknown' : t.cls })),
  ];
  return (
    <table class="cmp">
      <thead><tr><th /><th>В ЖУРНАЛЕ</th><th>У НЕГО</th><th /></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.head}>
            <td class="cmp__head">{r.head}</td>
            <td class={r.journal === '—' ? 'dim' : ''}>{r.journal}</td>
            <td class={r.cls}>{r.his}</td>
            <td class={`cmp__g ${r.cls}`}>{glyph(r.cls)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function WhoTop({ x, big }: { x: SuspectVM; big?: boolean }) {
  return (
    <div class={`who3${big ? ' who3--big' : ''}`}>
      <img class="px" src={x.face} alt="" />
      <div>
        <h2>{x.s.name}</h2>
        <p class="dim">{x.s.job}</p>
        {x.status && <span class={`alibi ${x.cleared ? 'alibi--clear' : 'alibi--none'}`}>{x.status}</span>}
        {x.hints > 0 && <span class="suspect__hint">⚑ намёк{x.hints > 1 ? ` ×${x.hints}` : ''}</span>}
      </div>
    </div>
  );
}

function PapersAbout({ v, x }: { v: VM; x: SuspectVM }) {
  const list = papersAbout(v, x);
  return list.length ? <>{list.map((e) => <EvidenceCard key={e.id} evidence={e} suspects={v.cs.suspects} />)}</> : <p class="dim">Упоминаний нет.</p>;
}

/** The dossier as a side panel. */
function Side({ v, x }: { v: VM; x: SuspectVM }) {
  return (
    <section class="xp side3">
      <div class="side3__top"><WhoTop x={x} /><button class="side3__x" type="button">✕</button></div>
      <Compare v={v} x={x} />
      <h3>УПОМИНАНИЯ · {papersAbout(v, x).length}</h3>
      <div class="xp__scroll"><PapersAbout v={v} x={x} /></div>
      <button class="btn btn--small side3__strike" type="button">ВЫЧЕРКНУТЬ</button>
    </section>
  );
}

/** Notes as columns: papers, each night, what came through the door. */
function NotesCols({ v }: { v: VM }) {
  return (
    <div class="ncols">
      <section class="xp"><h3>УЛИКИ · {v.papers.length}</h3><div class="xp__scroll"><Papers v={v} /></div></section>
      {v.nights.map((n) => <section key={n} class="xp"><h3>НОЧЬ {n}</h3><div class="xp__scroll journal__notes"><NightNotes v={v} night={n} /></div></section>)}
      <section class="xp"><h3>ЗА ДВЕРЬЮ · {v.r.rumors.length}</h3><div class="xp__scroll"><Rumors v={v} /></div></section>
    </div>
  );
}

// ---------- Variants ----------
interface Layout { id: string; title: string; idea: string; states: Record<State, string>; render: (v: VM, s: State) => preact.JSX.Element }

const LAYOUTS: Layout[] = [
  {
    id: 'r3-1',
    title: 'Вкладки сверху, досье справа',
    idea: 'Две вкладки в шапке, шкала настороженности там же. Клик по карточке открывает досье справа, доска ужимается до 4 колонок. Допрос, обыск и арест — внизу, рядом с именем выбранного.',
    states: { board: 'доска, никто не выбран: кнопки внизу неактивны', sel: 'выбран Г. Ткаченко: досье справа, сверка с журналом, его бумаги', notes: 'вкладка ЗАМЕТКИ: признаки остаются сверху, ниже — колонки улик, ночей и слухов' },
    render: (v, s) => {
      const sel = s === 'sel' ? pickSel(v) : undefined;
      return (
        <div class={`L L3 L3--1 L3--${s}`}>
          <Head3 v={v}><Tabs v={v} state={s} /><Alert v={v} ghost={sel ? v.costs.ask : 0} /></Head3>
          <main class="L__body">
            <Signs3 v={v} />
            {s === 'notes' ? <NotesCols v={v} /> : (
              <div class="L3__row">
                <Board v={v} sel={sel} cls={sel ? 'cork3--4' : ''} />
                {sel && <Side v={v} x={sel} />}
              </div>
            )}
          </main>
          <Foot3 v={v} sel={sel} notes={s === 'notes'} />
        </div>
      );
    },
  },
  {
    id: 'r3-2',
    title: 'Закладки и папка поверх доски',
    idea: 'Вкладки — бумажные закладки над доской. Настороженность внизу, прямо у кнопок: видно, сколько добавит допрос. Выбранный открывается папкой поверх доски (разворот: сверка и бумаги), заметки — разворот блокнота.',
    states: { board: 'доска, никто не выбран', sel: 'папка Г. Ткаченко поверх затемнённой доски; на шкале призраком +25% за допрос', notes: 'вкладка ЗАМЕТКИ: разворот блокнота — ночи слева, улики и слухи справа' },
    render: (v, s) => {
      const sel = s === 'sel' ? pickSel(v) : undefined;
      return (
        <div class={`L L3 L3--2 L3--${s}`}>
          <Head3 v={v} />
          <main class="L__body">
            <div class="marks3"><Tabs v={v} state={s} /></div>
            <Signs3 v={v} />
            <div class="L3__stage">
              {s === 'notes' ? (
                <div class="book3">
                  <div class="book3__page">{v.nights.map((n) => <div key={n}><h3>НОЧЬ {n}</h3><div class="journal__notes"><NightNotes v={v} night={n} /></div></div>)}</div>
                  <div class="book3__page"><h3>УЛИКИ · {v.papers.length}</h3><Papers v={v} /><h3>ЗА ДВЕРЬЮ</h3><Rumors v={v} /></div>
                </div>
              ) : <Board v={v} sel={sel} />}
              {sel && (
                <div class="modal3">
                  <div class="folder3">
                    <span class="folder3__tab">ДЕЛО · {sel.s.name}</span>
                    <button class="side3__x" type="button">✕</button>
                    <div class="folder3__page"><WhoTop x={sel} big /><Compare v={v} x={sel} /><button class="btn btn--small side3__strike" type="button">ВЫЧЕРКНУТЬ</button></div>
                    <div class="folder3__page"><h3>УПОМИНАНИЯ</h3><PapersAbout v={v} x={sel} /></div>
                  </div>
                </div>
              )}
            </div>
          </main>
          <Foot3 v={v} sel={sel} alert notes={s === 'notes'} />
        </div>
      );
    },
  },
  {
    id: 'r3-3',
    title: 'Закладки сбоку, термометр, досье снизу',
    idea: 'Вкладки — корешки слева, настороженность — термометр справа во всю высоту. Выбранный: доска становится компактной (только лица), под ней полоса досье. Ничего не перекрывается.',
    states: { board: 'доска, никто не выбран', sel: 'выбран Г. Ткаченко: карточки сжались до лиц, под доской — его досье', notes: 'вкладка ЗАМЕТКИ: колонки улик, ночей и слухов' },
    render: (v, s) => {
      const sel = s === 'sel' ? pickSel(v) : undefined;
      return (
        <div class={`L L3 L3--3 L3--${s}`}>
          <Head3 v={v} />
          <main class="L__body">
            <nav class="spine3">
              <button type="button" class={`spine3__t${s !== 'notes' ? ' spine3__t--on' : ''}`}>ПОДОЗРЕВАЕМЫЕ <b>{v.fits}/{v.suspects.length}</b></button>
              <button type="button" class={`spine3__t${s === 'notes' ? ' spine3__t--on' : ''}`}>ЗАМЕТКИ <b>{noteCount(v)}</b></button>
            </nav>
            <div class="L3__col">
              <Signs3 v={v} />
              {s === 'notes' ? <NotesCols v={v} /> : <Board v={v} sel={sel} mini={Boolean(sel)} />}
              {sel && (
                <section class="xp strip3">
                  <WhoTop x={sel} />
                  <Compare v={v} x={sel} />
                  <div class="strip3__papers"><h3>УПОМИНАНИЯ</h3><div class="xp__scroll"><PapersAbout v={v} x={sel} /></div></div>
                </section>
              )}
            </div>
            <AlertV v={v} />
          </main>
          <Foot3 v={v} sel={sel} notes={s === 'notes'} />
        </div>
      );
    },
  },
  {
    id: 'r3-4',
    title: 'Дело — отдельной вкладкой, заметки на доске',
    idea: 'Клик по человеку открывает его дело третьей вкладкой (как вкладка браузера, закрывается ✕): крупное фото, сверка, бумаги, листать ◀ ▶ соседей. Заметки — листки, приколотые к той же пробковой доске.',
    states: { board: 'доска, никто не выбран', sel: 'вкладка «Г. Ткаченко»: дело на весь экран', notes: 'вкладка ЗАМЕТКИ: ночи, улики и слухи приколоты к доске' },
    render: (v, s) => {
      const sel = s === 'sel' ? pickSel(v) : undefined;
      return (
        <div class={`L L3 L3--4 L3--${s}`}>
          <Head3 v={v}><Tabs v={v} state={s} sel={pickSel(v)} closable /><Alert v={v} ghost={sel ? v.costs.ask : 0} /></Head3>
          <main class="L__body">
            {s === 'board' && <><Signs3 v={v} /><Board v={v} /></>}
            {s === 'notes' && (
              <section class="cork notes3">
                <div class="notes3__col">
                  <div class="pinned"><span class="polar__pin" /><b>НОЧЬ {v.nights[0]}</b><NightNotes v={v} night={v.nights[0]} /></div>
                  <div class="pinned"><span class="polar__pin" /><b>ЗА ДВЕРЬЮ</b><Rumors v={v} /></div>
                </div>
                <div class="notes3__col">{v.nights.slice(1).map((n) => <div key={n} class="pinned"><span class="polar__pin" /><b>НОЧЬ {n}</b><NightNotes v={v} night={n} /></div>)}</div>
                <div class="notes3__col pinned pinned--paper notes3__papers"><span class="polar__pin" /><Papers v={v} /></div>
              </section>
            )}
            {sel && (
              <div class="case3">
                <section class="xp case3__who">
                  <WhoTop x={sel} big />
                  <div class="case3__nav"><button class="btn btn--small" type="button">◀ З. Мельник</button><button class="btn btn--small" type="button">М. Шаталов ▶</button></div>
                  <button class="btn btn--small side3__strike" type="button">ВЫЧЕРКНУТЬ</button>
                </section>
                <section class="xp"><h3>СВЕРКА С ЖУРНАЛОМ</h3><Compare v={v} x={sel} /><h3 class="case3__h">ПРИЗНАКИ</h3><Signs3 v={v} /></section>
                <section class="xp"><h3>УПОМИНАНИЯ · {papersAbout(v, sel).length}</h3><div class="xp__scroll"><PapersAbout v={v} x={sel} /></div></section>
              </div>
            )}
          </main>
          <Foot3 v={v} sel={sel} notes={s === 'notes'} />
        </div>
      );
    },
  },
];

const STATE_NAMES: Record<State, string> = { board: 'доска', sel: 'выбран подозреваемый', notes: 'заметки' };
export const ROUND3: Variant[] = LAYOUTS.flatMap((l) =>
  (['board', 'sel', 'notes'] as State[]).map((s) => ({
    id: `${l.id}-${s}`,
    title: `${l.title} · ${STATE_NAMES[s]}`,
    idea: s === 'board' ? `${l.idea} — На снимке: ${l.states[s]}.` : `На снимке: ${l.states[s]}.`,
    render: (v: VM) => l.render(v, s),
  })),
);
