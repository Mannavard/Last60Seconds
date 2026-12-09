/**
 * The journal on a desktop: drawn for a 1280×720 canvas and scaled whole, so a laptop, an HD
 * monitor and a 4K screen all see the same page without scrolling it.
 * Two tabs: the suspects on a cork board (with the picked person's file beside it) and the notes,
 * one card per kind of note, every night together.
 */
import { courtOn } from '../../../core/court';
import { Fragment } from 'preact';
import { useEffect } from 'preact/hooks';
import { contradicts, fitsJournal, hintsAt, isCleared, isLocked, knownTrait, lookContradicts, lookMark, lookOf, LOOKS, markOf, papers, pickedLook, pickedTrait, weaponAt, type Evidence, type LookId, type Mark, type Suspect } from '../../../core/caseGen';
import { archiveOn, statementOf } from '../../../core/day';
import type { Observation } from '../../../core/observe';
import { protocols, shown, witnessOf, type Protocol } from '../../../core/witness';
import type { Run } from '../../../core/run';
import { BALANCE } from '../../../data/balance';
import { LOOK_HEADS, LOOK_NAMES, looksLine } from '../../../data/suspects';
import { TAG_NAMES, type TagId } from '../../../data/tags';
import { LAYERS, LAYER_NAMES, SUSPECT_LAYERS, TRAITS, type LayerId, type TraitDef } from '../../../data/traits';
import { spriteUrl } from '../../../render/sprites';
import { toggleLook, toggleMark } from '../../../state/run';
import { lessonHeld } from '../../../state/tutorial';
import { EvidenceCard } from '../../components/EvidenceCard';
import { labShort } from '../../components/LabPaper';

export type DeskTab = 'board' | 'signs' | 'notes' | 'court';

const traitDef = (layer: LayerId, id: string): TraitDef => (TRAITS[layer] as Record<string, TraitDef>)[id];
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);

/** Scale the 1280×720 page to the window (never below 1: smaller windows get the phone layout). */
export function useDeskZoom() {
  useEffect(() => {
    const root = document.documentElement;
    const fit = () => root.style.setProperty('--jz', String(Math.max(1, Math.min(innerWidth / 1280, innerHeight / 720))));
    fit();
    addEventListener('resize', fit);
    return () => {
      removeEventListener('resize', fit);
      root.style.removeProperty('--jz');
    };
  }, []);
}

const LOOK_IDS: readonly LookId[] = ['height', 'sex'];

/** His looks as the journal has them (a fact or the player's ✓), or null when nothing is picked. */
export function journalLooks(r: Run): string | null {
  const parts = LOOK_IDS.map((l) => pickedLook(r.cs, l)).map((v, i) => (v ? LOOK_NAMES[LOOK_IDS[i]][v] : null)).filter(Boolean);
  return parts.length ? cap(parts.join(', ')) : null;
}

/** A person's looks against the journal (always the player's marks): ✗ when they contradict it, ✓ when they fit. */
export function looksCls(r: Run, s: Suspect): string {
  const { cs } = r;
  if (LOOK_IDS.some((l) => lookContradicts(cs, s, l))) return 'guess-bad';
  return LOOK_IDS.some((l) => { const p = pickedLook(cs, l); return p !== null && p === lookOf(s, l); }) ? 'guess-ok' : '';
}

/** Lines of the journal with something written in them (a fact or the player's ✓/✗). */
const marked = (r: Run) =>
  LAYERS.reduce((n, l) => n + (r.pool[l] as readonly string[]).filter((id) => markOf(r.cs, l, id)).length, 0) +
  LOOK_IDS.reduce((n, l) => n + LOOKS[l].filter((v) => lookMark(r.cs, l, v)).length, 0);

const markWord = (m: Mark | null) => (m === 'yes' ? 'видел' : m === 'no' ? 'исключено' : 'не отмечено');

const noteCount = (r: Run) => papers(r.cs).length + r.observations.length + r.rumors.length + protocols(r).length;

// ---------- Header ----------
export function DeskTabs({ r, tab, onTab, fits }: { r: Run; tab: DeskTab; onTab: (t: DeskTab) => void; fits: number }) {
  return (
    <nav class="jd-tabs" role="tablist">
      <button type="button" role="tab" data-tab="board" aria-selected={tab === 'board'} class={`jd-tab${tab === 'board' ? ' jd-tab--on' : ''}`} onClick={() => onTab('board')}>
        ПОДОЗРЕВАЕМЫЕ <b>{fits}/{r.cs.suspects.length}</b>
      </button>
      <button type="button" role="tab" data-tab="signs" aria-selected={tab === 'signs'} class={`jd-tab${tab === 'signs' ? ' jd-tab--on' : ''}`} onClick={() => onTab('signs')}>
        ПРИЗНАКИ <b>{marked(r)}</b>
      </button>
      <button type="button" role="tab" data-tab="notes" aria-selected={tab === 'notes'} class={`jd-tab${tab === 'notes' ? ' jd-tab--on' : ''}`} onClick={() => onTab('notes')}>
        ЗАМЕТКИ <b>{noteCount(r)}</b>
      </button>
      {courtOn(r) && (
        <button type="button" role="tab" data-tab="court" aria-selected={tab === 'court'} class={`jd-tab${tab === 'court' ? ' jd-tab--on' : ''}`} onClick={() => onTab('court')}>
          ДЕЛО ДЛЯ СУДА <b>{(r.cs.lab?.results ?? []).filter((x) => x.kind !== 'none').length}</b>
        </button>
      )}
    </nav>
  );
}

/** His alertness; the cost of the step under the cursor is ghosted on top. */
export function DeskAlert({ r, word, ghost }: { r: Run; word: string; ghost: number }) {
  const now = Math.min(r.alert, BALANCE.alert.flee);
  const add = Math.min(ghost, BALANCE.alert.flee - now);
  return (
    <div class="day jd-alert" aria-label={`Настороженность: ${now}%`}>
      <span class="jd-alert__word">он {word}</span>
      <div class="alert-bar jd-alert__bar">
        <div class={`alert-bar__fill${r.alert >= BALANCE.alert.thresholds[1] ? ' alert-bar__fill--hot' : ''}`} style={{ width: `${now}%` }} />
        {add > 0 && <div class="jd-alert__ghost" style={{ left: `${now}%`, width: `${add}%` }} />}
        <span class="alert-bar__label">{now}%{add > 0 ? ` → ${now + add}%` : ''}</span>
      </div>
    </div>
  );
}

// ---------- Signs: one strip over both tabs ----------
export function DeskSigns({ r }: { r: Run }) {
  const { cs } = r;
  return (
    <div class="journal__signs jd-signs">
      {LOOK_IDS.map((l) => (
        <div key={l} class="jd-signs__g jd-signs__g--looks">
          <span class="signs__head">{LOOK_HEADS[l]}</span>
          <span class="jd-signs__opts">
            {LOOKS[l].map((v) => {
              const m = lookMark(cs, l, v);
              return (
                <button
                  key={v}
                  type="button"
                  class={`jd-chip${m ? ` jd-chip--${m}` : ''}`}
                  aria-label={`${cap(LOOK_NAMES[l][v])}: ${markWord(m)}`}
                  onClick={() => toggleLook(l, v)}
                >
                  {m === 'yes' ? '✓ ' : m === 'no' ? '✗ ' : ''}{cap(LOOK_NAMES[l][v])}
                </button>
              );
            })}
          </span>
        </div>
      ))}
      {LAYERS.map((l) => (
        <div key={l} class={`jd-signs__g${l === 'tool' ? ' jd-signs__g--tool' : ''}`}>
          <span class="signs__head">{LAYER_NAMES[l]}</span>
          <span class="jd-signs__opts">
            {(r.pool[l] as readonly string[]).map((id) => {
              const m = markOf(cs, l, id);
              const locked = isLocked(cs, l);
              const def = traitDef(l, id);
              return (
                <button
                  key={id}
                  type="button"
                  class={`jd-chip${m ? ` jd-chip--${m}` : ''}${locked ? ' jd-chip--locked' : ''}`}
                  title={cap(def.desc)}
                  disabled={locked}
                  aria-label={`${def.name}: ${m === 'yes' ? 'видел' : m === 'no' ? 'исключено' : 'не отмечено'}`}
                  onClick={() => toggleMark(l, id)}
                >
                  {m === 'yes' ? '✓ ' : m === 'no' ? '✗ ' : ''}{def.name}
                </button>
              );
            })}
          </span>
        </div>
      ))}
    </div>
  );
}

// ---------- Signs in full: a sheet per layer, each line what he does and what that's called ----------
export function DeskSignSheets({ r }: { r: Run }) {
  const { cs } = r;
  return (
    <section class="journal__signs jd-board-bg jd-sheets">
      {LAYERS.map((l, k) => {
        const locked = isLocked(cs, l);
        return (
          <div key={l} data-layer={l} class={`jd-sheet jd-ss${l === 'tool' ? ' jd-ss--tool' : ''}`} style={{ '--tilt': `${[-0.6, 0.4, -0.3, 0.5][k % 4]}deg` }}>
            <span class="jd-pin" />
            <h4>{LAYER_NAMES[l]}{locked && <span class="jd-ss__fact">ФАКТ</span>}</h4>
            {(r.pool[l] as readonly string[]).map((id) => {
              const m = markOf(cs, l, id);
              const def = traitDef(l, id);
              const held = !locked && lessonHeld(cs, l, id);
              return (
                <button
                  key={id}
                  type="button"
                  class={`jd-line${m ? ` jd-line--${m}` : ''}${locked ? ' jd-line--locked' : ''}${held ? ' jd-line--held' : ''}`}
                  disabled={locked || held}
                  aria-label={`${cap(def.desc)}: ${m === 'yes' ? 'видел' : m === 'no' ? 'исключено' : 'не отмечено'}`}
                  onClick={() => toggleMark(l, id)}
                >
                  <span class="jd-line__box">{m === 'yes' ? '✓' : m === 'no' ? '✗' : ''}</span>
                  <span class="jd-line__text">{cap(def.desc)}</span>
                  <span class="jd-line__name">{def.name}</span>
                </button>
              );
            })}
          </div>
        );
      })}
      <div class="jd-sheet jd-ss jd-ss--looks" style={{ '--tilt': '0.7deg' }}>
        <span class="jd-pin" />
        {LOOK_IDS.map((l) => {
          return (
            <div key={l} class="jd-ss__look" data-layer={l}>
              <h4>{LOOK_HEADS[l]}</h4>
              {LOOKS[l].map((v) => {
                const m = lookMark(cs, l, v);
                const held = lessonHeld(cs, l, v);
                return (
                  <button
                    key={v}
                    type="button"
                    class={`jd-line${m ? ` jd-line--${m}` : ''}${held ? ' jd-line--held' : ''}`}
                    disabled={held}
                    aria-label={`${cap(LOOK_NAMES[l][v])}: ${markWord(m)}`}
                    onClick={() => toggleLook(l, v)}
                  >
                    <span class="jd-line__box">{m === 'yes' ? '✓' : m === 'no' ? '✗' : ''}</span>
                    <span class="jd-line__text">{cap(LOOK_NAMES[l][v])}</span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ---------- The board ----------
interface Facts { cls: string; name: string; head: string; unknown: boolean; layer: LayerId }
function traitsOf(r: Run, s: Suspect): Facts[] {
  const { cs } = r;
  return SUSPECT_LAYERS.map((l) => {
    const own = knownTrait(cs, s, l);
    if (own === null) return { layer: l, head: LAYER_NAMES[l], name: '?', cls: 'unknown', unknown: true };
    const picked = pickedTrait(cs, l);
    const fits = picked !== null && own === picked;
    const cls = contradicts(cs, s, l) ? (cs.revealed[l] ? 'bad' : 'guess-bad') : fits ? (cs.revealed[l] ? 'ok' : 'guess-ok') : '';
    return { layer: l, head: LAYER_NAMES[l], name: traitDef(l, own).name, cls, unknown: false };
  });
}
/** The stamp on a card (`text`) and the line in his file (`file`). */
function statusOf(r: Run, s: Suspect): { text: string; file: string; clear: boolean } | null {
  if (isCleared(r.cs, s.index)) return { text: 'алиби подтверждено', file: 'алиби подтверждено', clear: true };
  // The archive caught his story out (core/day.ts askArchive): that outweighs anything he said.
  if (archiveOn(r, s.index).some((f) => f.lie)) return { text: s.she ? 'солгала' : 'солгал', file: `архив: ${s.she ? 'солгала' : 'солгал'} о той ночи`, clear: false };
  const st = statementOf(r, s.index);
  if (st === 'story') return { text: 'история', file: `допрошен${s.she ? 'а' : ''}: история`, clear: false };
  if (st === 'none') return { text: 'алиби нет', file: `допрошен${s.she ? 'а' : ''}: алиби нет`, clear: false };
  if (r.searched.includes(s.index)) return { text: 'обыскан', file: s.she ? 'обыскана' : 'обыскан', clear: false };
  return null;
}

export function DeskBoard({ r, sel, picking, onCard, onStrike }: { r: Run; sel: number | null; picking: boolean; onCard: (s: Suspect) => void; onStrike: (s: Suspect) => void }) {
  const { cs } = r;
  const n = cs.suspects.length;
  const cols = sel !== null ? Math.min(4, Math.ceil(n / 2)) : Math.min(6, Math.ceil(n / 2));
  return (
    <section class={`journal__board jd-cork${picking ? ' jd-cork--pick' : ''}`} style={{ '--cols': cols }}>
      {cs.suspects.map((s, i) => {
        const off = !fitsJournal(cs, s) || isCleared(cs, s.index);
        const struck = cs.struck.includes(s.index);
        const st = statusOf(r, s);
        const hints = hintsAt(cs, s.index);
        const on = sel === s.index;
        return (
          <button
            key={s.index}
            type="button"
            class={`jd-card${off ? ' jd-card--off' : ''}${struck ? ' jd-card--struck' : ''}${on ? ' jd-card--sel' : ''}`}
            style={{ '--tilt': `${((i * 37) % 7) - 3}deg` }}
            aria-pressed={on}
            onClick={() => onCard(s)}
            onContextMenu={(e) => { e.preventDefault(); onStrike(s); }}
          >
            <span class="jd-pin" />
            <img class="px" src={spriteUrl('face', s.tint)} alt="" />
            <b>{s.name}</b>
            <small>{s.job}</small>
            {s.height && <span class={`jd-card__t ${looksCls(r, s)}`}>{looksLine(s.height, Boolean(s.she))}</span>}
            {traitsOf(r, s).map((t) => <span key={t.layer} class={`jd-card__t ${t.cls}`}>{t.unknown ? `${t.head}: ?` : t.name}</span>)}
            {st && <span class={`jd-stamp${st.clear ? ' jd-stamp--clear' : ''}`}>{st.text}</span>}
            {(hints > 0 || weaponAt(cs, s.index)) && <span class="jd-flag">⚑</span>}
          </button>
        );
      })}
    </section>
  );
}

// ---------- The picked person's file ----------
export function SuspectFile({ r, s, onClose, onStrike }: { r: Run; s: Suspect; onClose: () => void; onStrike: () => void }) {
  const { cs } = r;
  const st = statusOf(r, s);
  const hints = hintsAt(cs, s.index);
  const named = (l: LayerId) => { const p = pickedTrait(cs, l); return p ? traitDef(l, p).name : '—'; };
  const rows = [
    ...(s.height ? [{ head: 'Облик', journal: journalLooks(r) ?? '—', his: looksLine(s.height, Boolean(s.she)), cls: looksCls(r, s) }] : []),
    ...traitsOf(r, s).map((t) => ({ head: t.head, journal: named(t.layer), his: t.name, cls: t.cls })),
  ];
  const mentions = papers(cs).filter((e) => e.about === s.index);
  const struck = cs.struck.includes(s.index);
  return (
    <section class="jd-file">
      <div class="jd-file__top">
        <img class="px" src={spriteUrl('face', s.tint)} alt="" />
        <div>
          <h3>{s.name}</h3>
          <p class="dim">{s.job}</p>
          {st && <span class={`alibi ${st.clear ? 'alibi--clear' : 'alibi--none'}`}>{st.file}</span>}
          {hints > 0 && <span class="suspect__hint">⚑ намёк{hints > 1 ? ` ×${hints}` : ''}</span>}
          {weaponAt(cs, s.index) && <span class="suspect__hint">⚑ орудие найдено</span>}
        </div>
        <button class="jd-file__x" type="button" aria-label="Закрыть" onClick={onClose}>✕</button>
      </div>
      <table class="jd-cmp">
        <thead><tr><th /><th>НА ДОСКЕ</th><th>{s.she ? 'У НЕЁ' : 'У НЕГО'}</th><th /></tr></thead>
        <tbody>
          {rows.map((x) => (
            <tr key={x.head}>
              <td class="jd-cmp__head">{x.head}</td>
              <td class={x.journal === '—' ? 'dim' : ''}>{x.journal}</td>
              <td class={x.cls}>{x.his}</td>
              <td class={`jd-cmp__g ${x.cls}`}>{x.cls === 'ok' || x.cls === 'guess-ok' ? '✓' : x.cls === 'bad' || x.cls === 'guess-bad' ? '✗' : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h4>УПОМИНАНИЯ · {mentions.length}</h4>
      <div class="jd-file__papers">
        {mentions.length ? mentions.map((e) => <EvidenceCard key={e.id} evidence={e} suspects={cs.suspects} />) : <p class="dim">Упоминаний нет.</p>}
      </div>
      <button class="btn btn--small jd-file__strike" type="button" onClick={onStrike}>{struck ? 'ВЕРНУТЬ' : 'ВЫЧЕРКНУТЬ'}</button>
    </section>
  );
}

// ---------- Notes: a card per kind of note, every night in it ----------
type Kind = Observation['kind'] | 'rumor' | 'rumor-sure';
interface Group { id: string; head: string; kinds: Kind[]; tone: string }
// In the order it happened: heard him at the door, then saw him from the hiding place, then what he left.
const PHASES: { id: string; head: string; groups: Group[] }[] = [
  {
    id: 'heard', head: 'СЛЫШАЛ', groups: [
      { id: 'sure', head: 'Точно слышал', kinds: ['rumor-sure'], tone: 'warn' },
      { id: 'rumor', head: 'Не уверен — мог ослышаться', kinds: ['rumor'], tone: 'grey' },
    ],
  },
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
  { id: 'morning', head: 'ОСТАЛОСЬ ПОСЛЕ НЕГО', groups: [{ id: 'trace', head: 'Следы', kinds: ['trace'], tone: 'warn' }] },
];

interface Item { night: number; kind: Kind; text: string; spots?: { num: number; name: string; tags: readonly TagId[] }[]; tags?: readonly TagId[] }

const quoted = (text: string, fallback: string) => /«(.+?)»/.exec(text)?.[1] ?? fallback;
function itemsOf(r: Run): Item[] {
  const nights = [...new Set([...r.observations.map((o) => o.night), ...r.rumors.map((x) => x.night)])].sort((a, b) => a - b);
  return nights.flatMap((night) => [
    ...r.observations.filter((o) => o.night === night).map((o): Item => {
      if (o.kind === 'untouched' && o.spots?.length) return { night, kind: o.kind, text: o.text, spots: o.spots };
      if ((o.kind === 'drawn' || o.kind === 'avoided') && o.spot) return { night, kind: o.kind, text: o.text, spots: [{ ...o.spot, name: quoted(o.text, o.spot.name) }] };
      return { night, kind: o.kind, text: o.text, tags: o.kind === 'fearless' ? o.tags : o.spot?.tags };
    }),
    ...r.rumors.filter((x) => x.night === night).map((x): Item => ({ night, kind: x.sure ? 'rumor-sure' : 'rumor', text: x.text })),
  ]);
}

const Tag = ({ t }: { t: TagId }) => <span class="jd-tag">{TAG_NAMES[t]}</span>;

function Entry({ it }: { it: Item }) {
  if (it.spots) {
    return (
      <>
        {it.spots.map((s) => (
          <li key={s.num} class="jd-e" title={it.text}>
            <span class="jd-e__spot"><b>№{s.num}</b> {s.name}</span>
            <span class="jd-e__tags">{s.tags.map((t) => <Tag key={t} t={t} />)}</span>
          </li>
        ))}
      </>
    );
  }
  return (
    <li class="jd-e jd-e--text">
      <span>{it.text}</span>
      {it.tags && it.tags.length > 0 && <span class="jd-e__tags">{it.tags.map((t) => <Tag key={t} t={t} />)}</span>}
    </li>
  );
}

function PaperPile({ list, suspects }: { list: Evidence[]; suspects: readonly Suspect[] }) {
  return <>{list.map((e) => <div key={e.id} class="jd-paper"><span class="jd-pin" /><EvidenceCard evidence={e} suspects={suspects} /></div>)}</>;
}

/** Under a protocol: the photos shown to that witness and the answer, or the button to show them. */
export function Lineup({ r, p, onShow }: { r: Run; p: Protocol; onShow?: (p: Protocol) => void }) {
  const done = shown(r.cs, p);
  if (done) {
    const name = r.cs.suspects[done.person].name;
    const a = witnessOf(p.who)?.she ? 'а' : '';
    const word = done.answer === 'yes' ? `опознал${a}` : done.answer === 'like' ? '«похож», но не поручится' : `не опознал${a}`;
    return <small class={`jd-proto__lineup jd-proto__lineup--${done.answer}`}>Фото: {name} — {word}</small>;
  }
  return onShow ? <button type="button" class="btn btn--small jd-proto__btn" onClick={() => onShow(p)}>ФОТО</button> : null;
}

export function DeskNotes({ r, onShow }: { r: Run; onShow?: (p: Protocol) => void }) {
  const all = itemsOf(r);
  const found = papers(r.cs);
  // The lab's paper: beside the papers — it came from outside, like them.
  const lab = r.cs.lab?.results ?? [];
  // The old files' witnesses (core/witness.ts): what they said back then, to be weighed, never marked for him.
  const said = protocols(r);
  if (!all.length && !found.length && !said.length) return <section class="jd-notes jd-notes--empty"><div class="jd-sheet"><span class="jd-pin" />Пока пусто.</div></section>;
  return (
    <section class="jd-notes">
      <div class="jd-notes__groups">
        {PHASES.map((p) => {
          const groups = p.groups.map((g) => ({ g, list: all.filter((i) => g.kinds.includes(i.kind)) })).filter((x) => x.list.length);
          if (!groups.length) return null;
          return (
            <div key={p.id} class={`jd-phase jd-phase--${p.id}`}>
              <b class="jd-lbl">{p.head}</b>
              <div class="jd-phase__cards">
                {groups.map(({ g, list }, k) => (
                  <div key={g.id} class={`jd-sheet jd-g jd-g--${g.tone}`} style={{ '--tilt': `${k % 2 ? 0.6 : -0.5}deg` }}>
                    <span class="jd-pin" />
                    <h5>{g.head}{g.id !== 'looks' && list.length > 1 && <i> · {list.reduce((m, i) => m + (i.spots?.length ?? 1), 0)}</i>}</h5>
                    <ul>
                      {list.map((it, j) => (
                        <Fragment key={j}>
                          {(j === 0 || list[j - 1].night !== it.night) && <li class="jd-night">Погружение {it.night}</li>}
                          <Entry it={it} />
                        </Fragment>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <div class="jd-notes__papers">
        {said.length > 0 && (
          <>
            <b class="jd-lbl">ПРОТОКОЛЫ ТЕХ ЛЕТ · {said.length}</b>
            <div class="jd-sheet jd-g jd-g--violet" style={{ '--tilt': '-0.4deg' }}>
              <span class="jd-pin" />
              <ul>
                {said.map((x, j) => (
                  <Fragment key={`${x.night}-${x.who}`}>
                    {(j === 0 || said[j - 1].night !== x.night) && <li class="jd-night">Погружение {x.night}</li>}
                    <li class="jd-e jd-e--text jd-proto">
                      <span><b>{x.who}</b>, {x.when}:<br />«{x.said}»</span>
                      <Lineup r={r} p={x} onShow={onShow} />
                    </li>
                  </Fragment>
                ))}
              </ul>
            </div>
          </>
        )}
        {lab.length > 0 && (
          <>
            <b class="jd-lbl">ЛАБОРАТОРИЯ · {lab.length}</b>
            <div class="jd-sheet jd-g jd-g--cyan jd-lab" style={{ '--tilt': '0.4deg' }}>
              <span class="jd-pin" />
              <ul>
                {lab.map((x, j) => (
                  <Fragment key={x.id}>
                    {(j === 0 || lab[j - 1].night !== x.night) && <li class="jd-night">Погружение {x.night}</li>}
                    <li class={`jd-e jd-e--text${x.kind === 'none' ? ' jd-court__trace--none' : ''}`} title={`${x.object} · ${x.room} — ${x.text}`}>
                      <span><b>{x.object}</b> · {labShort(x)}</span>
                    </li>
                  </Fragment>
                ))}
              </ul>
            </div>
          </>
        )}
        <b class="jd-lbl">УЛИКИ · {found.length}</b>
        <PaperPile list={found} suspects={r.cs.suspects} />
      </div>
    </section>
  );
}

/**
 * One night's notes, as they go onto the board: the summary at the end of a night. The same groups
 * as the Notes tab, so the player recognises them there.
 */
export function NightNotes({ r, night }: { r: Run; night: number }) {
  const all = itemsOf(r).filter((i) => i.night === night);
  if (!all.length) return null;
  return (
    <div class="nr-notes">
      {PHASES.map((p) => {
        const groups = p.groups.map((g) => ({ g, list: all.filter((i) => g.kinds.includes(i.kind)) })).filter((x) => x.list.length);
        if (!groups.length) return null;
        return (
          <section key={p.id} class="night-result__sec">
            <h3>{p.head}</h3>
            {groups.map(({ g, list }) => (
              <div key={g.id} class={`nr-notes__g jd-g--${g.tone}`}>
                <b>{g.head}</b>
                <ul>{list.map((it, j) => <Entry key={j} it={it} />)}</ul>
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}
