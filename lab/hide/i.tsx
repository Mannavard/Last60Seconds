/**
 * "i": round 5 — the cinematic screen + h1's two columns.
 *  - you: a little pixel person, blue;
 *  - a sound says "точно слышал" / "не уверен" (and where a sure one came from: the peephole);
 *  - danger / safe are shapes, not only colours: a warning triangle, a shield, a question mark;
 *  - tag icons keep their own colours (what it is), the shape says what it means for you;
 *  - a legend of the house's icons where icons stand alone;
 *  - items are a bar: tonight a lamp and a peephole, there may be more.
 */
import { TAG_NAMES, type TagId } from '../../src/data/tags';
import { ROOM_NAMES } from '../../src/data/rooms';
import type { NightSpot } from '../../src/core/types';
import { Card, marks, verdictBy } from './full';
import { chosen, DIFF, Glyph, Pix, Tag, TAG_COLOR, heardSigns, hot, isEmpty, Map, N, phase, phaseTotal, secs, tagsOf, timeLeft, uvCharges, uvRoom, type Sign } from './shared';

const pct = (v: number, of: number) => `${(v / of) * 100}%`;
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
const door = () => phase.value === 'door';
const vNow = (s: NightSpot) => verdictBy(s, door() ? marks() : []);
const roomsWithSpots = () => N().house.rooms.filter((r) => N().spots.some((s) => s.roomId === r.id));
const unmarked = (s: Sign) => DIFF === 'normal' && s.i === heardSigns().length - 1;

// ---------- Shapes ----------
type Shape = 'warn' | 'safe' | 'mixed' | 'you';
const Px = ({ k, size = 13, color }: { k: Shape; size?: number; color: string }) => <Pix k={k} size={size} color={color} />;
type Kind = 'bad' | 'good' | 'mixed' | 'none';
const SHAPE: Record<Exclude<Kind, 'none'>, { k: Shape; c: string; word: string }> = {
  bad: { k: 'warn', c: '#ff3d55', word: 'опасно' },
  good: { k: 'safe', c: '#a8d67c', word: 'безопасно' },
  mixed: { k: 'mixed', c: '#f0c050', word: 'спорно' },
};
function Badge({ kind, size = 13, word = false }: { kind: Kind; size?: number; word?: boolean }) {
  if (kind === 'none') return null;
  const s = SHAPE[kind];
  return <span class={`vb vb--${kind}`}><Px k={s.k} size={size} color={s.c} />{word && <span>{s.word}</span>}</span>;
}

/** A tag in its own colour: icon, and the word when there's room. */
function T({ tag, word = true, size = 13, pull = null }: { tag: TagId; word?: boolean; size?: number; pull?: 'danger' | 'safe' | null }) {
  if (word) return <Tag tag={tag} size={size} pull={pull} />;
  return <span class="it" title={TAG_NAMES[tag]}><Glyph tag={tag} size={size} /></span>;
}

/** What a sound means: easy — a sentence; normal — shape + icon + word; hard — nothing. */
function Means({ s }: { s: Sign }) {
  if (DIFF === 'hard' || !s.tags.length) return null;
  const kind: Kind = s.pull === 'danger' ? 'bad' : 'good';
  return (
    <span class={`im${unmarked(s) ? ' im--new' : ''}`}>
      {s.tags.map((t) => (
        <span key={t} class={`tg tg--${kind === 'bad' ? 'danger' : 'safe'} im__one`} style={{ '--tag': TAG_COLOR[t] }}>
          <Px k={SHAPE[kind].k} size={13} color={SHAPE[kind].c} />
          <Glyph tag={t} size={13} />
          <span>{TAG_NAMES[t]}</span>
          {DIFF === 'easy' && <span class="im__word">— {SHAPE[kind].word}</span>}
        </span>
      ))}
    </span>
  );
}

function Sound({ s, isNew }: { s: Sign; isNew: boolean }) {
  return (
    <div class={`is${isNew ? ' is--new' : ''}`}>
      <span class="is__n">{s.i + 1}</span>
      <div class="is__body">
        <p>«{s.text}»</p>
        <span class={`is__sure${s.sure ? ' is__sure--yes' : ''}`}>{s.sure ? (s.layer === 'tool' ? 'точно видел — глазок' : 'точно слышал') : 'не уверен'}</span>
        <Means s={s} />
      </div>
    </div>
  );
}

function Sounds() {
  const signs = heardSigns();
  return (
    <aside class="icol">
      <h3>{door() ? 'ЗА ДВЕРЬЮ' : 'ТИШИНА'}</h3>
      {door() ? [...signs].reverse().map((s, i) => <Sound key={s.i} s={s} isNew={i === 0} />) : <p class="iq">Тихо. Только дождь.</p>}
    </aside>
  );
}

/** One spot in the list: number, name, its tags, and what the signs make of it. */
function Row({ s, words }: { s: NightSpot; words: boolean }) {
  const v = vNow(s);
  const me = chosen.value === s.index;
  return (
    <button type="button" class={`ir ir--${v.kind}${me ? ' ir--me' : ''}${isEmpty(s) ? ' ir--empty' : ''}${words ? ' ir--words' : ''}`}>
      <span class="ir__n">{me ? <Px k="you" size={11} color="#fff" /> : null}{s.index + 1}</span>
      <span class="ir__name">{s.template.name}</span>
      <span class="ir__tags">{tagsOf(s).map((t) => <T key={t} tag={t} word={words} size={13} pull={v.bad.includes(t) ? 'danger' : v.good.includes(t) ? 'safe' : null} />)}</span>
      <span class="ir__v">{isEmpty(s) ? <span class="ir__empty">пусто</span> : <Badge kind={v.kind as Kind} size={13} />}</span>
    </button>
  );
}

function Spots({ words }: { words: boolean }) {
  return (
    <div class="ispots">
      {roomsWithSpots().map((r) => (
        <section key={r.id} class={`iroom${uvRoom.value === r.id ? ' iroom--uv' : ''}`}>
          <h4>{ROOM_NAMES[r.type]}{uvRoom.value === r.id && <span>следы под лампой</span>}</h4>
          {N().spots.filter((s) => s.roomId === r.id).map((s) => <Row key={s.index} s={s} words={words} />)}
        </section>
      ))}
    </div>
  );
}

function Legend() {
  const present = [...new Set(N().spots.flatMap((s) => tagsOf(s)))] as TagId[];
  return (
    <section class="ilg">
      <div class="ilg__tags">{present.map((t) => <T key={t} tag={t} />)}</div>
      {door() && <div class="ilg__v"><Badge kind="bad" word /><Badge kind="good" word /><Badge kind="mixed" word /></div>}
    </section>
  );
}

/** Map layer: a dotted frame on each spot, a number plate, the verdict as a shape; you — blue, with a figure. */
function Pins({ tags = false }: { tags?: boolean }) {
  const h = N().house;
  return (
    <>
      {N().spots.map((s) => {
        const v = vNow(s);
        const me = chosen.value === s.index;
        return (
          <span key={s.index} class={`ip ip--${v.kind}${me ? ' ip--me' : ''}${isEmpty(s) ? ' ip--empty' : ''}`} style={{ left: pct(s.x, h.w), top: pct(s.y, h.h), width: pct(s.w, h.w), height: pct(s.h, h.h) }}>
            <span class="ip__plate">{me && <Px k="you" size={11} color="#fff" />}{s.index + 1}</span>
            {v.kind !== 'none' && <span class="ip__v"><Badge kind={v.kind as Kind} size={13} /></span>}
            {tags && <span class="ip__tags">{tagsOf(s).map((t) => <Glyph key={t} tag={t} size={13} />)}</span>}
          </span>
        );
      })}
    </>
  );
}

function Items() {
  return (
    <div class="ii">
      <button type="button" class={`ii__s ii__s--use${uvRoom.value !== null ? ' ii__s--on' : ''}`} disabled={!(phase.value === 'recon')}>
        <span class="ii__name">УФ-лампа</span><span class="ii__n">×{uvCharges.value}</span>
        <span class="ii__st">{uvRoom.value !== null ? 'горит' : 'включить'}</span>
      </button>
      <div class="ii__s ii__s--passive">
        <span class="ii__name">Широкий глазок</span>
        <span class="ii__st">на эту ночь</span>
      </div>
      <button type="button" class="ii__s ii__s--empty" disabled><span class="ii__name">—</span></button>
    </div>
  );
}

function Top() {
  return (
    <header class="top">
      <span class="ck__night">НОЧЬ 2/5</span>
      <span class="top__phase">{phase.value === 'recon' ? 'ПОДГОТОВКА' : 'ТРЕВОГА'}</span>
      <div class="top__bar"><div style={{ width: `${(timeLeft.value / phaseTotal.value) * 100}%` }} /></div>
      <span class="top__secs">{secs()}</span>
      <span class="top__diff">{DIFF === 'easy' ? 'ЛЕГКО' : DIFF === 'hard' ? 'ТЯЖЕЛО' : 'СРЕДНЕ'}</span>
    </header>
  );
}

function Frame({ cls, right, mapTags = false }: { cls: string; right: preact.ComponentChildren; mapTags?: boolean }) {
  return (
    <div class={`L h i ${cls}${hot() ? ' L--hot' : ''}`}>
      <Top />
      <div class="i__body">
        <Sounds />
        <main class="mapcol"><Map cls="map--nobubble h-map"><Pins tags={mapTags} /><Card /></Map></main>
        <aside class="icol icol--r">{right}</aside>
      </div>
      <footer class="ibar">
        <Items />
        <div class="grow" />
        <button type="button" class="slot slot--c"><span class="slot__name">ЖУРНАЛ</span></button>
        <button type="button" class={`go go--c${hot() ? ' go--hot' : ''}`}><span>{phase.value === 'recon' ? 'ДАЛЬШЕ ▶' : 'Я ГОТОВ ▶'}</span></button>
      </footer>
    </div>
  );
}

export const IS = [
  {
    id: 'i1',
    title: 'Кино + колонки, теги словами',
    idea: 'Звуки слева, укрытия по комнатам справа, внизу — полоса предметов. В списке каждый тег — цветной значок и слово, поэтому легенда не нужна. Вывод — фигурой: треугольник, щит, вопрос.',
    render: () => <Frame cls="i1" right={<><h3>УКРЫТИЯ</h3><Spots words /></>} />,
  },
  {
    id: 'i2',
    title: 'Кино + колонки, значки + легенда',
    idea: 'То же, но в строках только цветные значки — список короче, карта крупнее. Под списком легенда: какие значки есть в этом доме и что значат фигуры.',
    render: () => <Frame cls="i2" right={<><h3>УКРЫТИЯ</h3><Spots words={false} /><div class="grow" /><Legend /></>} />,
  },
  {
    id: 'i3',
    title: 'Кино + колонки, значки на карте',
    idea: 'Цветные значки тегов стоят прямо под мебелью на карте, вывод — фигурой у её угла. Справа — список и легенда. Глаз находит ответ на карте, а список — для проверки.',
    render: () => <Frame cls="i3" mapTags right={<><h3>УКРЫТИЯ</h3><Spots words={false} /><div class="grow" /><Legend /></>} />,
  },
];
