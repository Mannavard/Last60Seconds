import { toggleSuspect } from '../../../src/state/run';
import { Chip, DayBar, Foot, Head, Notes, NightNotes, Papers, Rumors, Sign, SuspectCard, type VM } from './shared';

export interface Variant { id: string; title: string; idea: string; render: (v: VM) => preact.JSX.Element }

/** Status letter for dense rows. */
const statusShort = (s: string | null) => (s ? s.replace('допрошен: ', '').replace('алиби подтверждено', 'алиби ✓') : '');

/** Dense table row: one person per line. */
export function SuspectRow({ x }: { x: VM['suspects'][number] }) {
  return (
    <button type="button" class={`srow${x.struck ? ' srow--struck' : ''}${x.off ? ' srow--off' : ''}`} onClick={() => toggleSuspect(x.s.index)}>
      <img class="px srow__face" src={x.face} alt="" />
      <span class="srow__name">{x.s.name}<small>{x.s.job}</small></span>
      <span class={`srow__cell ${x.looksCls}`}>{x.looks.replace('среднего роста', 'средн.').replace('мужчина', 'м').replace('женщина', 'ж')}</span>
      {x.traits.map((t) => <span key={t.layer} class={`srow__cell ${t.cls}`}>{t.name}</span>)}
      <span class="srow__cell srow__st">{statusShort(x.status)}{x.hints ? ' ⚑' : ''}</span>
    </button>
  );
}

export function SignsCompact({ v }: { v: VM }) {
  return (
    <>
      {v.signs.map((g) => (
        <div key={g.layer} class="xsg">
          <span class="signs__head">{g.head}</span>
          {g.items.map((it) => <Sign key={it.id} it={it} />)}
        </div>
      ))}
      {v.seenText && (
        <div class="xsg">
          <span class="signs__head">ПРИМЕТЫ</span>
          <span class="sign sign--yes sign--locked"><span class="sign__box">✓</span><span class="sign__text">{v.seenText}</span><span class="sign__name">факт</span></span>
        </div>
      )}
    </>
  );
}

/** Traits as chip rows, one row per layer. */
export function SignsChips({ v, vertical }: { v: VM; vertical?: boolean }) {
  return (
    <div class={`xchips${vertical ? ' xchips--v' : ''}`}>
      {v.signs.map((g) => (
        <div key={g.layer} class="xchips__row">
          <span class="signs__head">{g.head}</span>
          <span class="xchips__list">{g.items.map((it) => <Chip key={it.id} it={it} />)}</span>
        </div>
      ))}
      {v.seenText && (
        <div class="xchips__row"><span class="signs__head">ПРИМЕТЫ</span><span class="xchips__list"><span class="xchip xchip--yes xchip--locked">✓ {v.seenText}</span></span></div>
      )}
    </div>
  );
}

const fitsLabel = (v: VM) => <span class="xcount">подходят {v.fits} из {v.suspects.length}</span>;

export const ROUND1: Variant[] = [
  {
    id: 'r1-01',
    title: 'Плотные три колонки',
    idea: 'Та же доска, но без текстов-подсказок, ДЕНЬ сжат в верхнюю полосу, подозреваемые — строки таблицы. 12 человек влезают в один экран.',
    render: (v) => (
      <div class="L L--cols">
        <Head v={v}><DayBar v={v} /></Head>
        <main class="L__body">
          <section class="xp"><h3>ЗАМЕТКИ</h3><div class="xp__scroll journal__notes"><Notes v={v} /></div></section>
          <section class="xp"><h3>ПРИЗНАКИ</h3><div class="xp__scroll"><SignsCompact v={v} /></div></section>
          <section class="xp xp--wide"><h3>ПОДОЗРЕВАЕМЫЕ · {fitsLabel(v)}</h3>
            <div class="srow srow--head"><span /><span>имя</span><span>облик</span><span>чутьё</span><span>повадка</span><span>фобия</span><span /></div>
            <div class="xp__scroll">{v.suspects.map((x) => <SuspectRow key={x.s.index} x={x} />)}</div>
          </section>
        </main>
        <Foot v={v} />
      </div>
    ),
  },
  {
    id: 'r1-02',
    title: 'Три экрана-вкладки',
    idea: 'Журнал как папка с закладками 1·2·3 (клавиши). Каждый раздел на всю ширину. На скриншоте — вкладка подозреваемых: 12 карточек сеткой 4×3.',
    render: (v) => (
      <div class="L L--tabs">
        <Head v={v}>
          <nav class="xtabs">
            <button class="xtab" type="button"><kbd>1</kbd> ЗАМЕТКИ <b>{v.papers.length + v.r.observations.length}</b></button>
            <button class="xtab" type="button"><kbd>2</kbd> ПРИЗНАКИ</button>
            <button class="xtab xtab--on" type="button"><kbd>3</kbd> ПОДОЗРЕВАЕМЫЕ <b>{v.fits}/{v.suspects.length}</b></button>
          </nav>
        </Head>
        <main class="L__body">
          <div class="xtabs__day"><DayBar v={v} /></div>
          <div class="xgrid4">{v.suspects.map((x) => <SuspectCard key={x.s.index} x={x} />)}</div>
        </main>
        <Foot v={v} />
      </div>
    ),
  },
  {
    id: 'r1-03',
    title: 'Матрица дедукции',
    idea: 'Признаки и подозреваемые — одна таблица: столбцы = слои, в шапке столбца выбирается признак, клетки сразу горят ✓/✗. Заметки — колонка слева.',
    render: (v) => (
      <div class="L L--matrix">
        <Head v={v}><DayBar v={v} /></Head>
        <main class="L__body">
          <section class="xp"><h3>ЗАМЕТКИ</h3><div class="xp__scroll journal__notes"><Notes v={v} /></div></section>
          <section class="xp xp--wide">
            <table class="mx">
              <thead>
                <tr>
                  <th class="mx__who">{fitsLabel(v)}</th>
                  <th>Облик{v.seenText && <div class="mx__opts"><span class="xchip xchip--yes xchip--locked">✓ средн.</span></div>}</th>
                  {(['sense', 'pattern', 'phobia'] as const).map((l) => {
                    const g = v.signs.find((s) => s.layer === l)!;
                    return <th key={l}>{g.head}<div class="mx__opts">{g.items.map((it) => <Chip key={it.id} it={it} />)}</div></th>;
                  })}
                  <th>Оружие<div class="mx__opts">{v.signs.find((s) => s.layer === 'tool')!.items.map((it) => <Chip key={it.id} it={it} />)}</div></th>
                </tr>
              </thead>
              <tbody>
                {v.suspects.map((x) => (
                  <tr key={x.s.index} class={`${x.off ? 'mx--off' : ''}${x.struck ? ' mx--struck' : ''}`} onClick={() => toggleSuspect(x.s.index)}>
                    <td class="mx__who"><img class="px" src={x.face} alt="" /><span>{x.s.name}<small>{x.s.job}</small></span></td>
                    <td class={x.looksCls}>{x.looks}</td>
                    {x.traits.map((t) => <td key={t.layer} class={t.cls}>{t.name}</td>)}
                    <td class="dim">{x.weapon ? '⚑ найдено' : x.status ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </main>
        <Foot v={v} />
      </div>
    ),
  },
  {
    id: 'r1-04',
    title: 'Доска улик',
    idea: 'Подозреваемые — фотокарточки на доске 6×2, главное на экране. Признаки — узкая колонка слева, заметки спрятаны в выезжающий ящик справа (язычок).',
    render: (v) => (
      <div class="L L--cork">
        <Head v={v}><DayBar v={v} /></Head>
        <main class="L__body">
          <section class="xp xp--narrow"><h3>ПРИЗНАКИ</h3><div class="xp__scroll"><SignsChips v={v} vertical /></div></section>
          <section class="cork">
            {v.suspects.map((x, i) => (
              <button key={x.s.index} type="button" class={`polar${x.off ? ' polar--off' : ''}${x.struck ? ' polar--struck' : ''}`} style={{ transform: `rotate(${((i * 37) % 7) - 3}deg)` }} onClick={() => toggleSuspect(x.s.index)}>
                <span class="polar__pin" />
                <img class="px" src={x.face} alt="" />
                <b>{x.s.name}</b>
                <small>{x.s.job}</small>
                <span class={`polar__t ${x.looksCls}`}>{x.looks}</span>
                {x.traits.map((t) => <span key={t.layer} class={`polar__t ${t.cls}`}>{t.unknown ? `${t.head}: ?` : t.name}</span>)}
              </button>
            ))}
          </section>
          <aside class="drawer-tab">ЗАМЕТКИ ◀<b>{v.papers.length}</b></aside>
        </main>
        <Foot v={v} />
      </div>
    ),
  },
  {
    id: 'r1-05',
    title: 'Блокнот + линия лиц',
    idea: 'Разворот блокнота: слева заметки, справа признаки. Подозреваемые — лента портретов внизу; наведение раскрывает досье человека поверх.',
    render: (v) => (
      <div class="L L--book">
        <Head v={v}><DayBar v={v} /></Head>
        <main class="L__body">
          <div class="book">
            <section class="book__page"><h3>ЗАМЕТКИ</h3><div class="xp__scroll journal__notes"><Notes v={v} /></div></section>
            <section class="book__page"><h3>ПРИЗНАКИ</h3><div class="xp__scroll"><SignsCompact v={v} /></div></section>
          </div>
          <div class="strip">
            {v.suspects.map((x, i) => (
              <button key={x.s.index} type="button" class={`face${x.off ? ' face--off' : ''}${x.struck ? ' face--struck' : ''}${i === 2 ? ' face--hover' : ''}`}>
                <img class="px" src={x.face} alt="" />
                <span>{x.s.name.split(' ')[1]}</span>
                {i === 2 && <span class="face__pop"><SuspectCard x={x} /></span>}
              </button>
            ))}
          </div>
        </main>
        <Foot v={v} />
      </div>
    ),
  },
  {
    id: 'r1-06',
    title: 'Опознание',
    idea: 'Подозреваемые стоят в ряд у ростовой шкалы (рост — уже факт игры), фигура по высоте. Под каждым табличка с чертами. Признаки — фильтры сверху.',
    render: (v) => (
      <div class="L L--lineup">
        <Head v={v}><DayBar v={v} /></Head>
        <main class="L__body">
          <SignsChips v={v} />
          <section class="lineup">
            <div class="lineup__scale"><span>190</span><span>180</span><span>170</span><span>160</span><span>150</span></div>
            {v.suspects.map((x) => (
              <button key={x.s.index} type="button" class={`man${x.off ? ' man--off' : ''}${x.struck ? ' man--struck' : ''}`} onClick={() => toggleSuspect(x.s.index)}>
                <span class={`man__body man__body--${x.s.height ?? 'mid'}`}><img class="px" src={x.face} alt="" /></span>
                <span class="man__plate">
                  <b>{x.s.name}</b>
                  {x.traits.map((t) => <i key={t.layer} class={t.cls}>{t.unknown ? '?' : t.name}</i>)}
                </span>
              </button>
            ))}
          </section>
          <aside class="drawer-tab drawer-tab--left">▶ ЗАМЕТКИ<b>{v.papers.length}</b></aside>
        </main>
        <Foot v={v} />
      </div>
    ),
  },
  {
    id: 'r1-07',
    title: 'Список + досье',
    idea: 'Слева короткий список людей (имя + сколько совпало), в центре одно большое досье выбранного: каждая черта рядом с тем, что в журнале. Справа признаки.',
    render: (v) => {
      const sel = v.suspects[3];
      return (
        <div class="L L--md">
          <Head v={v}><DayBar v={v} /></Head>
          <main class="L__body">
            <section class="xp xp--list"><h3>{fitsLabel(v)}</h3>
              <div class="xp__scroll">
                {v.suspects.map((x) => (
                  <button key={x.s.index} type="button" class={`li${x === sel ? ' li--on' : ''}${x.off ? ' li--off' : ''}${x.struck ? ' li--struck' : ''}`}>
                    <img class="px" src={x.face} alt="" /><span>{x.s.name}</span><b>{'●'.repeat(x.score)}{'○'.repeat(4 - x.score)}</b>
                  </button>
                ))}
              </div>
            </section>
            <section class="xp xp--dossier">
              <div class="dz__top"><img class="px" src={sel.face} alt="" /><div><h2>{sel.s.name}</h2><p class="dim">{sel.s.job}</p>{sel.status && <p class="alibi alibi--none">{sel.status}</p>}</div></div>
              <table class="dz">
                <tbody>
                  <tr><th>Облик</th><td class={sel.looksCls}>{sel.looks}</td><td class="dim">в журнале: {v.seenText ?? '—'}</td></tr>
                  {sel.traits.map((t) => {
                    const g = v.signs.find((s) => s.layer === t.layer)!;
                    const yes = g.items.find((i) => i.mark === 'yes');
                    return <tr key={t.layer}><th>{t.head}</th><td class={t.cls}>{t.name}</td><td class="dim">в журнале: {yes ? yes.name : '—'}</td></tr>;
                  })}
                </tbody>
              </table>
              <div class="dz__acts"><button class="btn btn--small" type="button">ДОПРОСИТЬ</button><button class="btn btn--small" type="button">ОБЫСК</button><button class="btn btn--small btn--ghost" type="button">ВЫЧЕРКНУТЬ</button><button class="btn btn--small btn--danger" type="button">АРЕСТ</button></div>
              <h3>ЗАМЕТКИ ПРО НЕГО</h3>
              <div class="xp__scroll"><Papers v={v} /></div>
            </section>
            <section class="xp"><h3>ПРИЗНАКИ</h3><div class="xp__scroll"><SignsCompact v={v} /></div></section>
          </main>
          <Foot v={v} />
        </div>
      );
    },
  },
  {
    id: 'r1-08',
    title: 'Игровой HUD с ящиками',
    idea: 'Центр — сетка подозреваемых 4×3. Заметки и признаки — выезжающие панели по краям (Q / E), как инвентарь в играх. На скриншоте открыт левый ящик.',
    render: (v) => (
      <div class="L L--hud">
        <Head v={v}><DayBar v={v} /></Head>
        <main class="L__body">
          <div class="hud-rail"><button class="hud-rail__b hud-rail__b--on" type="button"><kbd>Q</kbd>ЗАМЕТКИ</button></div>
          <section class="hud-drawer"><h3>ЗАМЕТКИ</h3><div class="xp__scroll journal__notes"><Notes v={v} /></div></section>
          <div class="xgrid4 xgrid4--hud">{v.suspects.map((x) => <SuspectCard key={x.s.index} x={x} />)}</div>
          <div class="hud-rail hud-rail--r"><button class="hud-rail__b" type="button"><kbd>E</kbd>ПРИЗНАКИ</button></div>
        </main>
        <Foot v={v} />
      </div>
    ),
  },
  {
    id: 'r1-09',
    title: 'Фильтр-полоса',
    idea: 'Признаки — полоса фишек над доской (одна строка на слой), подозреваемые гаснут сразу под ней. Заметки — узкая лента справа.',
    render: (v) => (
      <div class="L L--filter">
        <Head v={v}><DayBar v={v} /></Head>
        <main class="L__body">
          <div class="filter-main">
            <SignsChips v={v} />
            <div class="xgrid4">{v.suspects.map((x) => <SuspectCard key={x.s.index} x={x} compact />)}</div>
          </div>
          <section class="xp xp--rail"><h3>ЗАМЕТКИ</h3><div class="xp__scroll journal__notes"><Notes v={v} /></div></section>
        </main>
        <Foot v={v} />
      </div>
    ),
  },
  {
    id: 'r1-10',
    title: 'Кадры ночей',
    idea: 'Заметки — горизонтальная плёнка внизу: каждая ночь и каждая улика — свой кадр. Сверху рабочая зона: признаки слева, подозреваемые справа.',
    render: (v) => (
      <div class="L L--film">
        <Head v={v}><DayBar v={v} /></Head>
        <main class="L__body">
          <div class="film-top">
            <section class="xp"><h3>ПРИЗНАКИ</h3><div class="xp__scroll"><SignsCompact v={v} /></div></section>
            <section class="xp xp--wide"><h3>ПОДОЗРЕВАЕМЫЕ · {fitsLabel(v)}</h3><div class="xp__scroll"><div class="xgrid3">{v.suspects.map((x) => <SuspectCard key={x.s.index} x={x} compact />)}</div></div></section>
          </div>
          <div class="film">
            <div class="frame frame--paper"><Papers v={v} /></div>
            {v.nights.map((n) => <div key={n} class="frame"><b>НОЧЬ {n}</b><NightNotes v={v} night={n} /></div>)}
            <div class="frame"><b>ЗА ДВЕРЬЮ</b><Rumors v={v} /></div>
          </div>
        </main>
        <Foot v={v} />
      </div>
    ),
  },
];
