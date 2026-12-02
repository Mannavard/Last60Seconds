/**
 * "g": the cinematic finalist (f3) through a whole night, on three difficulties.
 * The screen is the same everywhere; difficulty only decides how much of the reasoning is said out loud:
 *  easy   — the sign's meaning in words, the house painted by every sign;
 *  normal — the meaning as pictures only, the house painted by the signs you marked;
 *  hard   — only the sound; the house painted by marks of your own, if you make any.
 */
import { TAG_NAMES, type TagId } from '../../src/data/tags';
import { LAYER_NAMES } from '../../src/data/traits';
import { EvidenceCard } from '../../src/ui/components/EvidenceCard';
import { PaperIcon } from '../../src/ui/components/PaperIcon';
import { blackout, finished, ghost, log, nightClues, nightSeen, revealed, speed } from '../../src/state/purgePlayer';
import { nightMemories, purge } from '../../src/state/night';
import type { Observation } from '../../src/core/observe';
import type { NightSpot } from '../../src/core/types';
import {
  AtSpot, chosen, DIFF, KEYS, Glyph, heardSigns, hot, isEmpty, Map, N, phase, phaseTotal, run, secs, STATE, Tag, tagsOf, timeLeft, uvCharges, uvRoom,
  type Pull, type Sign,
} from './shared';

const Kbd = ({ k }: { k: string }) => (KEYS ? <kbd class="kb">{k}</kbd> : null);
const DIFF_NAME = { easy: 'ЛЕГКО', normal: 'СРЕДНЕ', hard: 'ТЯЖЕЛО' } as const;

/** Marks that paint the house: on easy every sign; on normal the signs you marked; on hard your own. */
interface Mark { tag: TagId; pull: Pull; mine?: boolean }
export function marks(): Mark[] {
  const signs = heardSigns();
  if (DIFF === 'easy') return signs.flatMap((s) => s.tags.map((t) => ({ tag: t, pull: s.pull! })));
  // Normal: the last sound has just come and isn't marked yet.
  if (DIFF === 'normal') return signs.slice(0, -1).flatMap((s) => s.tags.map((t) => ({ tag: t, pull: s.pull! })));
  // Hard: the player decided on his own that the torch under the door means light is dangerous, the puddle that water is safe.
  return [{ tag: 'light', pull: 'danger', mine: true }, { tag: 'water', pull: 'safe', mine: true }];
}
const markedSign = (s: Sign) => DIFF === 'normal' && s.i < heardSigns().length - 1;

export function verdictBy(s: NightSpot, ms: Mark[]) {
  const bad = tagsOf(s).filter((t) => ms.some((m) => m.tag === t && m.pull === 'danger'));
  const good = tagsOf(s).filter((t) => ms.some((m) => m.tag === t && m.pull === 'safe'));
  return { bad, good, kind: bad.length && good.length ? 'mixed' : bad.length ? 'bad' : good.length ? 'good' : 'none' };
}

const pct = (v: number, of: number) => `${(v / of) * 100}%`;
function Outlines() {
  const ms = marks();
  const h = N().house;
  return (
    <>
      {N().spots.map((s) => {
        const v = verdictBy(s, ms);
        if (v.kind === 'none') return null;
        return (
          <span key={s.index} class={`pb pb--${v.kind}`} style={{ left: pct(s.x, h.w), top: pct(s.y, h.h), width: pct(s.w, h.w), height: pct(s.h, h.h) }}>
            <span class="pb__mark">{v.kind === 'bad' ? '✗' : v.kind === 'good' ? '✓' : '±'}</span>
          </span>
        );
      })}
    </>
  );
}

export function Card() {
  if (chosen.value === null) return null;
  const s = N().spots[chosen.value];
  const v = verdictBy(s, phase.value === 'door' ? marks() : []);
  const below = s.y + s.h + 4 < N().house.h;
  return (
    <AtSpot s={s} below={below} dy={below ? 0.9 : -4.2} cls="fc">
      <div class="fc__card">
        <div class="fc__head"><span class="fc__num">{s.index + 1}</span><b>{s.template.name}</b></div>
        <div class="fc__tags">
          {tagsOf(s).map((t) => <Tag key={t} tag={t} size={11} pull={v.bad.includes(t) ? 'danger' : v.good.includes(t) ? 'safe' : null} />)}
        </div>
        {phase.value === 'recon'
          ? isEmpty(s) ? <span class="fc__act fc__act--off">ПУСТО</span> : <span class="fc__act"><Kbd k="E" /> ОБЫСКАТЬ</span>
          : <span class="fc__act fc__act--here">ТЫ ЗДЕСЬ</span>}
      </div>
    </AtSpot>
  );
}

/** What a sign means, as much as the difficulty says out loud. */
export function Meaning({ s, big = false }: { s: Sign; big?: boolean }) {
  if (!s.tags.length) return DIFF === 'easy' ? <span class="mn mn--route">{s.hint}</span> : null;
  if (DIFF === 'hard') return null;
  return (
    <span class={`mn${big ? ' mn--big' : ''}`}>
      {s.tags.map((t) => (
        <span key={t} class={`mn__one mn__one--${s.pull}${DIFF === 'normal' && !markedSign(s) ? ' mn__one--unmarked' : ''}`}>
          {DIFF === 'easy' ? (
            <>
              <Glyph tag={t} size={big ? 13 : 11} />
              <span>{cap(TAG_NAMES[t])} — {s.pull === 'danger' ? 'опасно' : 'безопасно'}</span>
            </>
          ) : (
            <>
              <span class="mn__sign">{s.pull === 'danger' ? '✗' : '✓'}</span>
              <Glyph tag={t} size={big ? 13 : 11} />
            </>
          )}
        </span>
      ))}
    </span>
  );
}
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);

function Subtitles() {
  const signs = heardSigns();
  const last = signs[signs.length - 1];
  const older = signs.slice(0, -1);
  return (
    <div class="bar__sub">
      {older.length > 0 && (
        <div class="sub__old">
          {older.map((s) => (
            <span key={s.i} class="sub__chip">
              {DIFF === 'hard' ? <span class="sub__q">«{short(s.text)}»</span> : <Meaning s={s} />}
            </span>
          ))}
        </div>
      )}
      <p class="sub__now">«{last.text}» <span class="dim">· {last.sure ? 'точно' : 'можно ослышаться'}</span></p>
      {DIFF === 'hard' ? <MyMarks /> : <Meaning s={last} big />}
    </div>
  );
}
const short = (t: string) => (t.length > 34 ? `${t.slice(0, 32).trimEnd()}…` : t);

/** Hard: no meaning is given — only a place to note your own. */
export function MyMarks() {
  const ms = marks();
  return (
    <span class="my">
      {ms.map((m) => (
        <span key={m.tag} class={`mn__one mn__one--${m.pull}`}><span class="mn__sign">{m.pull === 'danger' ? '✗' : '✓'}</span><Glyph tag={m.tag} size={13} /></span>
      ))}
      <button type="button" class="my__add">+</button>
    </span>
  );
}

export function Lamp() {
  return (
    <button type="button" class={`slot slot--c slot--uv${uvRoom.value !== null ? ' slot--on' : ''}`} disabled={phase.value !== 'recon'}>
      <Kbd k="Q" /><span class="slot__name">УФ-ЛАМПА</span><span class="slot__n">×{uvCharges.value}</span>
    </button>
  );
}

function PurgeLines() {
  return (
    <div class="bar__sub bar__sub--log">
      {log.value.slice(0, 3).reverse().map((l, i, a) => <p key={l + i} class={i === a.length - 1 ? 'sub__now' : 'sub__was'}>{l}</p>)}
    </div>
  );
}

// ---------- Morning ----------
const OBS_PULL: Partial<Record<Observation['kind'], Pull>> = { drawn: 'danger', behavior: 'danger', avoided: 'safe', untouched: 'safe' };

function Seen({ items }: { items: readonly Observation[] }) {
  return (
    <ul class="ms__obs">
      {items.map((o, i) => {
        const pull = OBS_PULL[o.kind];
        const spots = o.spot ? [o.spot] : (o as { spots?: { tags: TagId[] }[] }).spots ?? [];
        return (
          <li key={i} class={`ms__o${pull && DIFF === 'easy' ? ` ms__o--${pull}` : ''}`}>
            <span>{o.text}</span>
            {DIFF !== 'hard' && spots.length === 1 && (
              <span class="ms__tags">
                {spots[0].tags.map((t) => <Tag key={t} tag={t} size={11} pull={DIFF === 'easy' ? pull : null} />)}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Morning() {
  const p = purge.value!;
  const o = p.outcome;
  const dead = !o.survived;
  const seen = nightSeen.value;
  const clues = nightClues.value;
  const lost = dead && o.foundEvidence && o.clues === 0;
  const detail = o.survived
    ? 'Он прошёл в шаге от тебя и ушёл.'
    : blackout.value
      ? `Он нашёл тебя ${o.killedAtOrder}-м по счёту. Дальше — темнота.`
      : `Он нашёл тебя ${o.killedAtOrder}-м по счёту. Ты досмотрел ночь со стороны.`;
  return (
    <aside class={`ms${dead ? ' ms--dead' : ''}`}>
      <header class="ms__head">
        <h2>{dead ? 'СВЯЗЬ ПРЕРВАНА' : 'ОН УШЁЛ'}</h2>
        <p>{detail}</p>
      </header>
      {(clues.length > 0 || lost) && (
        <section>
          <h3>С СОБОЙ</h3>
          {clues.map((c, i) =>
            c.kind === 'evidence' ? <EvidenceCard key={i} evidence={c.evidence} suspects={run.value!.cs.suspects} />
              : c.kind === 'trait' ? (
                <div key={i} class="found">
                  <span class="found__tag"><PaperIcon /> УЛИКА</span>
                  <p class="found__title">«{c.trait.clue}»</p>
                  <span class="quote__fact" style="padding: 0 10px">→ {LAYER_NAMES[c.layer]}: <b>{c.trait.name}</b> — {c.trait.desc}</span>
                </div>
              ) : null,
          )}
          {lost && <p class="ms__lost"><PaperIcon size={12} /> Бумага осталась в доме.</p>}
        </section>
      )}
      {seen.length > 0 && (
        <section class="ms__seen">
          <h3>ЧТО ТЫ ВИДЕЛ</h3>
          <Seen items={seen} />
        </section>
      )}
      {nightMemories.value.map((m) => <div key={m} class="quote quote--memory"><span class="quote__head">Осколок памяти:</span> {m}</div>)}
      <button type="button" class={`go${dead ? ' go--hot' : ''}`}><span>В ЖУРНАЛ</span><Kbd k="J" /></button>
    </aside>
  );
}

export function G() {
  const ph = phase.value;
  const hunt = ph === 'purge';
  const morning = hunt && finished.value;
  const label = morning ? 'УТРО' : hunt ? (ghost.value ? 'ПРИЗРАК' : 'ОХОТА') : ph === 'recon' ? 'ПОДГОТОВКА' : 'ТРЕВОГА';
  return (
    <div class={`L f3 g${hot() ? ' L--hot' : ''}${morning ? ' g--morning' : ''}`}>
      <header class="top">
        <span class="ck__night">НОЧЬ 2/5</span>
        <span class="top__phase">{label}</span>
        <div class="top__bar"><div style={{ width: hunt ? '0%' : `${(timeLeft.value / phaseTotal.value) * 100}%` }} /></div>
        <span class="top__secs">{hunt ? '' : secs()}</span>
        <span class="top__diff">{DIFF_NAME[DIFF]}</span>
      </header>
      <main class="g__body">
        <div class="mapcol">
          <Map cls="map--nobubble">
            {ph === 'door' && <Outlines />}
            {!hunt && <Card />}
          </Map>
        </div>
        {morning && <Morning />}
      </main>
      {!morning && (
        <footer class="bar">
          <div class="bar__l">
            <Lamp />
            <button type="button" class="slot slot--c" disabled={hunt}><Kbd k="J" /><span class="slot__name">ЖУРНАЛ</span></button>
          </div>
          {ph === 'door' ? <Subtitles /> : hunt ? <PurgeLines /> : <div class="bar__sub"><p class="sub__quiet">Тихо. Только дождь.</p></div>}
          <div class="bar__r">
            {hunt ? (
              <button type="button" class="go go--c go--hot"><span>{speed.value === 1 ? 'УСКОРИТЬ ×3' : 'ОБЫЧНО ×1'}</span></button>
            ) : (
              <button type="button" class={`go go--c${hot() ? ' go--hot' : ''}`}><span>{ph === 'recon' ? 'ДАЛЬШЕ' : 'Я ГОТОВ'}</span><Kbd k="␣" /></button>
            )}
          </div>
        </footer>
      )}
    </div>
  );
}
export const G_STATE = STATE;
void revealed;
