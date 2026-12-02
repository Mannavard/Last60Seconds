/**
 * Journal redesign lab (dev only, not part of the build): one real case, frozen, rendered by
 * several layouts side by side. Everything shown comes from the game's own state and helpers.
 */
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/press-start-2p/cyrillic-400.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/cyrillic-400.css';
import '@fontsource/ibm-plex-mono/latin-600.css';
import '@fontsource/ibm-plex-mono/cyrillic-600.css';
import '../../../src/styles/theme.css';
import '../../../src/styles/components.css';
import '../../../src/styles/scenes.css';
import '../../../src/styles/encyclopedia.css';
import '../../../src/styles/night.css';
import '../../../src/styles/dossier.css';
import '../../../src/styles/office.css';
import type { ComponentChildren } from 'preact';
import { contradicts, fitsJournal, foundNotes, hintsAt, inPlay, isCleared, isLocked, knownTrait, looksWrong, markOf, pickedTrait, seenLooks, weaponAt, type Suspect } from '../../../src/core/caseGen';
import { actionsLeft, alertWord, statementOf } from '../../../src/core/day';
import { BALANCE } from '../../../src/data/balance';
import { looksLine, SILHOUETTE_HEIGHT } from '../../../src/data/suspects';
import { LAYERS, LAYER_NAMES, SUSPECT_LAYERS, TRAITS, type LayerId, type SuspectLayer, type TraitDef } from '../../../src/data/traits';
import { spriteUrl } from '../../../src/render/sprites';
import { awardClues, currentDayCosts, dayAsk, nextNight, recordObservations, run, startRun, toggleMark, toggleSuspect } from '../../../src/state/run';
import { EvidenceCard } from '../../../src/ui/components/EvidenceCard';
import { Observations } from '../../../src/ui/components/Observations';
import type { Observation } from '../../../src/core/observe';

// ---------- A frozen case: same people and the same nights for every layout ----------
let seed = 7;
Math.random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const T0 = 1_760_000_000_000;
Date.now = () => T0;
localStorage.clear();

const spot = (index: number, name: string, tags: string[]) => ({ index, name, tags }) as unknown as Observation['spot'];
startRun(3);
recordObservations([
  { kind: 'looks', text: 'Силуэт в балахоне: среднего роста.' } as Observation,
  { kind: 'drawn', text: '№9 «Подпол» он проверил без колебаний.', spot: spot(9, 'Подпол', ['wood', 'noise', 'tight']) } as Observation,
  { kind: 'avoided', text: '№6 «Люк на чердак» обошёл стороной — даже не взглянул.', spot: spot(6, 'Люк', ['wood', 'high', 'dark']) } as Observation,
  { kind: 'drawn', text: '№4 «За котлом» он тоже проверил без колебаний.', spot: spot(4, 'Котёл', ['metal', 'noise', 'dark']) } as Observation,
  { kind: 'untouched', text: 'Не тронул: №5 «За коробками», №7 «За трубами в подвале», №8 «Душевая», №10 «Под столом со скатертью».', spots: [spot(5, 'За коробками', ['dark', 'tight']), spot(7, 'За трубами в подвале', ['metal', 'dark', 'water']), spot(8, 'Душевая', ['water', 'light']), spot(10, 'Под столом со скатертью', ['cloth', 'open'])].map((x, i) => ({ ...x, num: [5, 7, 8, 10][i] })) } as Observation,
  { kind: 'behavior', text: 'У №5 «За коробками» замер и повернул голову — прислушивался.', spot: spot(5, 'Коробки', ['dark', 'tight']) } as Observation,
  { kind: 'pattern', text: 'Шаркал и волочил ногу. Наверх даже не посмотрел.' } as Observation,
  { kind: 'trace', text: 'Прихожая разнесена, дальше — почти нетронуто.' } as Observation,
  { kind: 'trace', text: 'Радио выдернуто из розетки, часы остановлены — ему мешал любой звук.' } as Observation,
]);
run.value = { ...run.value!, rumors: [{ night: 1, layer: 'sense', traitId: 'ear', text: 'Шаги замерли на площадке. Ни звука — он прислушивается к квартире.', hint: '', sure: false } as never] };
nextNight();
recordObservations([
  { kind: 'drawn', text: '№2 «Шкаф в спальне» распахнул сразу.', spot: spot(2, 'Шкаф', ['wood', 'cloth', 'tight']) } as Observation,
  { kind: 'pattern', text: 'Начал от порога и пошёл вглубь.' } as Observation,
]);
awardClues(2);
toggleMark('sense', 'ear');
dayAsk(3);
toggleSuspect(7);

// ---------- View model ----------
export const traitDef = (layer: LayerId, id: string): TraitDef => (TRAITS[layer] as Record<string, TraitDef>)[id];
export const cap = (t: string) => t[0].toUpperCase() + t.slice(1);

export interface SignItem { layer: LayerId; id: string; desc: string; name: string; mark: 'yes' | 'no' | null; locked: boolean }
export interface SuspectTrait { layer: SuspectLayer; head: string; name: string; cls: string; unknown: boolean }
export interface SuspectVM {
  s: Suspect;
  face: string;
  looks: string;
  looksCls: string;
  traits: SuspectTrait[];
  off: boolean;
  struck: boolean;
  cleared: boolean;
  status: string | null;
  hints: number;
  weapon: boolean;
  score: number;
}

export function vm() {
  const r = run.value!;
  const cs = r.cs;
  const seen = seenLooks(cs);
  const signs = LAYERS.map((l) => ({
    layer: l,
    head: LAYER_NAMES[l],
    items: (r.pool[l] as readonly string[]).map((id): SignItem => {
      const def = traitDef(l, id);
      return { layer: l, id, desc: cap(def.desc), name: def.name, mark: markOf(cs, l, id) as SignItem['mark'], locked: isLocked(cs, l) };
    }),
  }));
  const suspects = cs.suspects.map((s): SuspectVM => {
    const cleared = isCleared(cs, s.index);
    const st = statementOf(r, s.index);
    const traits = SUSPECT_LAYERS.map((l): SuspectTrait => {
      const own = knownTrait(cs, s, l);
      if (own === null) return { layer: l, head: LAYER_NAMES[l], name: '?', cls: 'unknown', unknown: true };
      const picked = pickedTrait(cs, l);
      const bad = contradicts(cs, s, l);
      const fits = picked !== null && own === picked;
      const cls = bad ? (cs.revealed[l] ? 'bad' : 'guess-bad') : fits ? (cs.revealed[l] ? 'ok' : 'guess-ok') : '';
      return { layer: l, head: LAYER_NAMES[l], name: traitDef(l, own).name, cls, unknown: false };
    });
    const looksCls = seen.height ? (looksWrong(cs, s) ? 'bad' : 'ok') : '';
    const score = traits.filter((t) => t.cls === 'ok' || t.cls === 'guess-ok').length + (looksCls === 'ok' ? 1 : 0);
    return {
      s,
      face: spriteUrl('face', s.tint),
      looks: s.height ? looksLine(s.height, Boolean(s.she)) : '',
      looksCls,
      traits,
      off: !fitsJournal(cs, s) || cleared,
      struck: cs.struck.includes(s.index),
      cleared,
      status: cleared ? 'алиби подтверждено' : st === 'story' ? 'допрошен: история' : st === 'none' ? 'допрошен: алиби нет' : r.searched.includes(s.index) ? 'обыскан' : null,
      hints: hintsAt(cs, s.index),
      weapon: weaponAt(cs, s.index),
      score,
    };
  });
  const costs = currentDayCosts();
  return {
    r,
    cs,
    signs,
    seenText: seen.height ? cap(`рост: ${SILHOUETTE_HEIGHT[seen.height]}${seen.she === undefined ? '' : seen.she ? ', женщина' : ', мужчина'}`) : null,
    suspects,
    fits: cs.suspects.filter((x) => inPlay(cs, x)).length,
    alert: Math.min(r.alert, BALANCE.alert.flee),
    hot: r.alert >= BALANCE.alert.thresholds[1],
    alertWord: alertWord(r.alert),
    costs,
    left: actionsLeft(r, costs),
    nights: [...new Set(r.observations.map((o) => o.night))].sort((a, b) => b - a),
    papers: [...cs.deck.filter((e) => cs.found.includes(e.id)), ...foundNotes(cs), ...cs.notes],
  };
}
export type VM = ReturnType<typeof vm>;

// ---------- Shared parts ----------
export function Papers({ v }: { v: VM }) {
  return <>{v.papers.map((e) => <EvidenceCard key={e.id} evidence={e} suspects={v.cs.suspects} />)}</>;
}

export function NightNotes({ v, night }: { v: VM; night: number }) {
  return <Observations items={v.r.observations.filter((o) => o.night === night)} />;
}

export function Rumors({ v }: { v: VM }) {
  return (
    <ul class="x-rumors">
      {v.r.rumors.map((x, i) => <li key={i}><span class="dim">н{x.night}:</span> {x.text}</li>)}
    </ul>
  );
}

/** The whole notes column, newest first, in the game's order. */
export function Notes({ v, papersOpen = true }: { v: VM; papersOpen?: boolean }) {
  return (
    <>
      <details open={papersOpen}><summary>Улики ({v.papers.length})</summary><Papers v={v} /></details>
      {v.nights.map((n, i) => (
        <details key={n} open={i === 0 || !papersOpen}><summary>Ночь {n}</summary><NightNotes v={v} night={n} /></details>
      ))}
      <details><summary>За дверью ({v.r.rumors.length})</summary><Rumors v={v} /></details>
    </>
  );
}

export const markGlyph = (m: SignItem['mark']) => (m === 'yes' ? '✓' : m === 'no' ? '✗' : '');

export function Sign({ it, showName = true }: { it: SignItem; showName?: boolean }) {
  return (
    <button type="button" class={`sign${it.mark ? ` sign--${it.mark}` : ''}${it.locked ? ' sign--locked' : ''}`} disabled={it.locked} onClick={() => toggleMark(it.layer, it.id)}>
      <span class="sign__box">{markGlyph(it.mark)}</span>
      <span class="sign__text">{it.desc}</span>
      {showName && <span class="sign__name">{it.locked && it.mark === 'yes' ? 'факт · ' : ''}{it.name}</span>}
    </button>
  );
}

/** A trait chip: name only, coloured by how it sits with the journal. */
export function Chip({ it, label }: { it: SignItem; label?: string }) {
  return (
    <button type="button" class={`xchip${it.mark ? ` xchip--${it.mark}` : ''}${it.locked ? ' xchip--locked' : ''}`} title={it.desc} disabled={it.locked} onClick={() => toggleMark(it.layer, it.id)}>
      {it.mark === 'yes' ? '✓ ' : it.mark === 'no' ? '✗ ' : ''}{label ?? it.name}
    </button>
  );
}

export function SuspectCard({ x, compact }: { x: SuspectVM; compact?: boolean }) {
  return (
    <button type="button" class={`suspect${x.struck ? ' suspect--struck' : ''}${x.off ? ' suspect--off' : ''}${compact ? ' suspect--compact' : ''}`} onClick={() => toggleSuspect(x.s.index)}>
      <img class="px suspect__face" src={x.face} alt="" />
      <span class="suspect__info">
        <span class="suspect__name">{x.s.name}</span>
        <span class="suspect__job">{x.s.job}</span>
        {x.looks && <span class={`suspect__trait ${x.looksCls}`}>{x.looks}</span>}
        {x.status && <span class={`alibi ${x.cleared ? 'alibi--clear' : 'alibi--none'}`}>{x.status}</span>}
        {x.traits.map((t) => (t.unknown ? <span key={t.layer} class="suspect__trait suspect__trait--unknown">{t.head}: ?</span> : <span key={t.layer} class={`suspect__trait ${t.cls}`}>{t.name}</span>))}
        {x.hints > 0 && <span class="suspect__hint">⚑ намёк{x.hints > 1 ? ` ×${x.hints}` : ''}</span>}
      </span>
    </button>
  );
}

/** Day controls in one line: his alertness and the two loud actions. */
export function DayBar({ v, vertical }: { v: VM; vertical?: boolean }) {
  return (
    <div class={`xday${vertical ? ' xday--v' : ''}`}>
      <span class="xday__label">ДЕНЬ · он {v.alertWord}</span>
      <div class="alert-bar xday__bar">
        <div class={`alert-bar__fill${v.hot ? ' alert-bar__fill--hot' : ''}`} style={{ width: `${v.alert}%` }} />
        <span class="alert-bar__label">{v.alert}%</span>
      </div>
      <button class="btn btn--small" type="button">ДОПРОС +{v.costs.ask}%</button>
      <button class="btn btn--small" type="button">ОБЫСК +{v.costs.search}%</button>
    </div>
  );
}

export function Head({ v, children }: { v: VM; children?: ComponentChildren }) {
  return (
    <header class="xhead">
      <h2>ЖУРНАЛ</h2>
      {children}
      <span class="dossier__nights">Ночь {v.cs.night}/{v.cs.maxNights}</span>
    </header>
  );
}

export function Foot({ v, children }: { v: VM; children?: ComponentChildren }) {
  return (
    <footer class="xfoot">
      {children}
      <span class="xfoot__spacer" />
      <button class="btn btn--danger" type="button">АРЕСТОВАТЬ</button>
      <button class="btn" type="button">ПОГРУЗИТЬСЯ · НОЧЬ {v.cs.night + 1} ▶</button>
    </footer>
  );
}

export const FACE_ONLY = (x: SuspectVM) => <img class="px" src={x.face} alt="" />;
