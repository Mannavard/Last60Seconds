/**
 * Round 4: the notes tab, structured. Each night's notes are sorted by how the player learned them:
 * seen from the hiding spot, heard through the door, found in the morning. Nights read left to right.
 * Paper sheets on the cork board (the look picked in round 3).
 */
import type { Observation } from '../../../src/core/observe';
import { TAG_NAMES, type TagId } from '../../../src/data/tags';
import { EvidenceCard } from '../../../src/ui/components/EvidenceCard';
import type { Variant } from './round1';
import { Alert, Foot3, Head3, Signs3, Tabs } from './round3';
import type { VM } from './shared';

type Kind = Observation['kind'] | 'rumor';
interface Group { id: string; head: string; kinds: Kind[]; tone: string }
interface Phase { id: string; head: string; groups: Group[] }

/** By how he learned it. Inside a phase, by what it tells. */
const PHASES: Phase[] = [
  {
    id: 'seen', head: 'ВИДЕЛ ИЗ УКРЫТИЯ', groups: [
      { id: 'looks', head: 'Облик', kinds: ['looks'], tone: 'cyan' },
      { id: 'drawn', head: 'Сразу пошёл к', kinds: ['drawn', 'aimless'], tone: 'red' },
      { id: 'avoided', head: 'Обошёл стороной', kinds: ['avoided', 'fearless'], tone: 'blue' },
      { id: 'untouched', head: 'Не тронул', kinds: ['untouched'], tone: 'grey' },
      { id: 'move', head: 'Как шёл', kinds: ['pattern'], tone: 'violet' },
      { id: 'behavior', head: 'Что делал', kinds: ['behavior', 'weapon', 'blind'], tone: 'violet' },
    ],
  },
  { id: 'heard', head: 'СЛЫШАЛ ЗА ДВЕРЬЮ', groups: [{ id: 'rumor', head: 'На слух', kinds: ['rumor'], tone: 'warn' }] },
  { id: 'morning', head: 'НАШЁЛ УТРОМ', groups: [{ id: 'trace', head: 'Следы', kinds: ['trace'], tone: 'warn' }] },
];
const GROUPS = PHASES.flatMap((p) => p.groups);

interface Item { night: number; kind: Kind; text: string; spots?: { num: number; name: string; tags: TagId[] }[]; tags?: TagId[] }

const fullName = (text: string, fallback: string) => /«(.+?)»/.exec(text)?.[1] ?? fallback;
function items(v: VM, night: number): Item[] {
  const obs: Item[] = v.r.observations.filter((o) => o.night === night).map((o) => {
    const sp = o.spot as unknown as { num?: number; index?: number; name: string; tags: TagId[] } | undefined;
    if (o.kind === 'untouched' && o.spots) return { night, kind: o.kind, text: o.text, spots: o.spots.map((s) => ({ ...s, tags: [...s.tags] })) };
    if ((o.kind === 'drawn' || o.kind === 'avoided') && sp) return { night, kind: o.kind, text: o.text, spots: [{ num: sp.num ?? sp.index ?? 0, name: fullName(o.text, sp.name), tags: sp.tags }] };
    return { night, kind: o.kind, text: o.text, tags: sp?.tags };
  });
  const rumors: Item[] = v.r.rumors.filter((r) => r.night === night).map((r) => ({ night, kind: 'rumor', text: r.text }));
  return [...obs, ...rumors];
}
const inGroup = (list: Item[], g: Group) => list.filter((i) => g.kinds.includes(i.kind));

// ---------- Parts ----------
const Tag = ({ t }: { t: TagId }) => <span class={`t4 chip--${t}`}>{TAG_NAMES[t]}</span>;

function Entry({ it, nightMark }: { it: Item; nightMark?: boolean }) {
  return (
    <>
      {it.spots ? it.spots.map((s) => (
        <li key={s.num} class="e4 e4--spot" title={it.text}>
          {nightMark && <span class="e4__n">н{it.night}</span>}
          <span class="e4__num">№{s.num}</span><span class="e4__name">{s.name}</span>
          <span class="e4__tags">{s.tags.map((t) => <Tag key={t} t={t} />)}</span>
        </li>
      )) : (
        <li class="e4">
          {nightMark && <span class="e4__n">н{it.night}</span>}
          <span class="e4__text">{it.text}</span>
          {it.tags && <span class="e4__tags">{it.tags.map((t) => <Tag key={t} t={t} />)}</span>}
        </li>
      )}
    </>
  );
}

function GroupBlock({ g, list, nightMark, empty }: { g: Group; list: Item[]; nightMark?: boolean; empty?: boolean }) {
  if (!list.length && !empty) return null;
  return (
    <div class={`g4 g4--${g.tone}`}>
      <h5>{g.head}{g.id !== 'looks' && list.length > 1 && <i> · {list.reduce((n, i) => n + (i.spots?.length ?? 1), 0)}</i>}</h5>
      {list.length ? <ul>{list.map((it, k) => <Entry key={k} it={it} nightMark={nightMark} />)}</ul> : <p class="g4__none">—</p>}
    </div>
  );
}

/** One night as a structured report: phases, groups inside. */
function NightSheet({ v, night, cols }: { v: VM; night: number; cols?: boolean }) {
  const list = items(v, night);
  return (
    <div class={`ph4s${cols ? ' ph4s--cols' : ''}`}>
      {PHASES.map((p) => {
        const has = p.groups.some((g) => inGroup(list, g).length);
        if (!has) return null;
        return (
          <section key={p.id} class={`ph4 ph4--${p.id}`}>
            <h4>{p.head}</h4>
            {p.groups.map((g) => <GroupBlock key={g.id} g={g} list={inGroup(list, g)} />)}
          </section>
        );
      })}
    </div>
  );
}

const asc = (v: VM) => [...v.nights].sort((a, b) => a - b);

/** Papers sorted by what they do. */
const PAPER_KINDS = [
  { head: 'ОПРАВДЫВАЮТ', test: (e: VM['papers'][number]) => e.kind === 'alibi' },
  { head: 'УКАЗЫВАЮТ', test: (e: VM['papers'][number]) => e.kind === 'hint' || e.kind === 'proof' },
  { head: 'ДОПРОСЫ И ОБЫСКИ', test: (e: VM['papers'][number]) => e.id >= 1000 },
  { head: 'ЧУЖИЕ ЗАПИСКИ', test: (e: VM['papers'][number]) => e.kind === 'fact' },
];
function PapersSorted({ v }: { v: VM }) {
  const used = new Set<number>();
  return (
    <div class="pp4">
      {PAPER_KINDS.map((k) => {
        const list = v.papers.filter((e) => !used.has(e.id) && k.test(e));
        list.forEach((e) => used.add(e.id));
        return (
          <section key={k.head} class="pp4__col">
            <h4>{k.head} · {list.length}</h4>
            {list.length ? list.map((e) => <div key={e.id} class="pinned pinned--paper"><span class="polar__pin" /><EvidenceCard evidence={e} suspects={v.cs.suspects} /></div>) : <p class="g4__none">—</p>}
          </section>
        );
      })}
    </div>
  );
}

function Shell({ v, id, children }: { v: VM; id: string; children: preact.ComponentChildren }) {
  return (
    <div class={`L L3 L4 ${id}`}>
      <Head3 v={v}><Tabs v={v} state="notes" /><Alert v={v} /></Head3>
      <main class="L__body L4__body">{children}</main>
      <Foot3 v={v} notes />
    </div>
  );
}

const Pin = () => <span class="polar__pin" />;

// ---------- Variants ----------
export const ROUND4: Variant[] = [
  {
    id: 'r4-1',
    title: 'Ночи слева направо, листок на ночь',
    idea: 'Каждая ночь — свой листок, по порядку слева направо; следующая ночь ждёт пустым листком. Внутри листка всё разложено по тому, как узнал: ВИДЕЛ ИЗ УКРЫТИЯ (облик, куда пошёл, что обошёл, что не тронул, как шёл, что делал) → СЛЫШАЛ ЗА ДВЕРЬЮ → НАШЁЛ УТРОМ. Укрытия — строками «№ · название · свойства», без повторов «он проверил без колебаний». Цвет — только у заголовка группы. Улики — справа отдельной пачкой.',
    render: (v) => (
      <Shell v={v} id="L4--1">
        <Signs3 v={v} />
        <section class="cork c4">
          <div class="c4__nights">
            {asc(v).map((n) => <div key={n} class="pinned s4"><Pin /><b class="s4__h">НОЧЬ {n}</b><NightSheet v={v} night={n} /></div>)}
            <div class="pinned s4 s4--next"><Pin /><b class="s4__h">НОЧЬ {v.cs.night + 1}</b></div>
          </div>
          <div class="c4__papers"><b class="c4__lbl">УЛИКИ · {v.papers.length}</b>{v.papers.map((e) => <div key={e.id} class="pinned pinned--paper"><Pin /><EvidenceCard evidence={e} suspects={v.cs.suspects} /></div>)}</div>
        </section>
      </Shell>
    ),
  },
  {
    id: 'r4-2-night',
    title: 'Закладки ночей · открыта ночь 1',
    idea: 'Внутри заметок — бумажные закладки: НОЧЬ 1 · НОЧЬ 2 · … · УЛИКИ. Открытая ночь — один большой лист в три колонки по фазам: что видел из укрытия, что слышал за дверью, что нашёл утром. Ничего не прокручивается.',
    render: (v) => (
      <Shell v={v} id="L4--2">
        <Signs3 v={v} />
        <div class="b4">
          <nav class="b4__marks">
            {asc(v).map((n) => <button key={n} type="button" class={`b4__m${n === 1 ? ' b4__m--on' : ''}`}>НОЧЬ {n}</button>)}
            <button type="button" class="b4__m b4__m--off">НОЧЬ {v.cs.night + 1}</button>
            <button type="button" class="b4__m b4__m--papers">УЛИКИ <b>{v.papers.length}</b></button>
          </nav>
          <section class="cork b4__cork"><div class="pinned s4 s4--wide"><Pin /><NightSheet v={v} night={1} cols /></div></section>
        </div>
      </Shell>
    ),
  },
  {
    id: 'r4-2-papers',
    title: 'Закладки ночей · открыты улики',
    idea: 'Та же раскладка, открыта закладка УЛИКИ: бумаги разложены по тому, что они делают — оправдывают, указывают, допросы и обыски, чужие записки.',
    render: (v) => (
      <Shell v={v} id="L4--2">
        <Signs3 v={v} />
        <div class="b4">
          <nav class="b4__marks">
            {asc(v).map((n) => <button key={n} type="button" class="b4__m">НОЧЬ {n}</button>)}
            <button type="button" class="b4__m b4__m--off">НОЧЬ {v.cs.night + 1}</button>
            <button type="button" class="b4__m b4__m--papers b4__m--on">УЛИКИ <b>{v.papers.length}</b></button>
          </nav>
          <section class="cork b4__cork"><PapersSorted v={v} /></section>
        </div>
      </Shell>
    ),
  },
  {
    id: 'r4-3',
    title: 'Ведомость: группы × ночи',
    idea: 'Один большой лист-ведомость: строки — группы (облик, куда пошёл, обошёл, не тронул, как шёл, что делал, слышал, утром), столбцы — ночи. Сразу видно, что повторяется из ночи в ночь. Улики — пачкой справа.',
    render: (v) => {
      const nights = asc(v);
      const per = nights.map((n) => items(v, n));
      return (
        <Shell v={v} id="L4--3">
          <Signs3 v={v} />
          <section class="cork c4">
            <div class="pinned s4 led4"><Pin />
              <table class="led4__t">
                <thead><tr><th />{nights.map((n) => <th key={n}>НОЧЬ {n}</th>)}<th class="led4__next">НОЧЬ {v.cs.night + 1}</th></tr></thead>
                <tbody>
                  {PHASES.map((p) => [
                    <tr key={p.id} class="led4__ph"><td colSpan={nights.length + 2}>{p.head}</td></tr>,
                    ...p.groups.map((g) => (
                      <tr key={g.id} class={`g4--${g.tone}`}>
                        <th class="led4__g"><span>{g.head}</span></th>
                        {per.map((list, k) => { const l = inGroup(list, g); return <td key={k}>{l.length ? <ul>{l.map((it, j) => <Entry key={j} it={it} />)}</ul> : <span class="g4__none">—</span>}</td>; })}
                        <td class="led4__next" />
                      </tr>
                    )),
                  ])}
                </tbody>
              </table>
            </div>
            <div class="c4__papers"><b class="c4__lbl">УЛИКИ · {v.papers.length}</b>{v.papers.map((e) => <div key={e.id} class="pinned pinned--paper"><Pin /><EvidenceCard evidence={e} suspects={v.cs.suspects} /></div>)}</div>
          </section>
        </Shell>
      );
    },
  },
  {
    id: 'r4-4',
    title: 'Карточки по группам, все ночи вместе',
    idea: 'Наоборот: каждая группа — своя карточка на доске, внутри записи всех ночей с пометкой н1, н2. «Сразу пошёл к» за все ночи — в одном месте, удобно сверять с признаками наверху. Улики — отдельная колонка.',
    render: (v) => {
      const all = asc(v).flatMap((n) => items(v, n));
      return (
        <Shell v={v} id="L4--4">
          <Signs3 v={v} />
          <section class="cork c4">
            <div class="k4">
              {PHASES.map((p) => (
                <div key={p.id} class={`k4__ph k4__ph--${p.id}`}>
                  <b class="c4__lbl">{p.head}</b>
                  <div class="k4__cards">{p.groups.map((g) => inGroup(all, g).length ? <div key={g.id} class="pinned s4 k4__card"><Pin /><GroupBlock g={g} list={inGroup(all, g)} nightMark /></div> : null)}</div>
                </div>
              ))}
            </div>
            <div class="c4__papers"><b class="c4__lbl">УЛИКИ · {v.papers.length}</b>{v.papers.map((e) => <div key={e.id} class="pinned pinned--paper"><Pin /><EvidenceCard evidence={e} suspects={v.cs.suspects} /></div>)}</div>
          </section>
        </Shell>
      );
    },
  },
];
void GROUPS;
