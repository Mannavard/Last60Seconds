/**
 * "h": the cinematic screen, round 4. Fixes asked for:
 *  - you are blue (red stays danger);
 *  - mouse first: every action is a button where you look; key caps only as an option (?keys=1);
 *  - hiding spots stand out from the furniture: a dotted frame on each, a high-contrast number plate;
 *  - three sounds in a row stay readable: a stack, newest on top, nothing scrolls away;
 *  - the list of spots is back in some variants, grouped by room, synced with the map.
 */
import { TAG_NAMES, type TagId } from '../../src/data/tags';
import { ROOM_NAMES } from '../../src/data/rooms';
import type { NightSpot } from '../../src/core/types';
import { hasSprite, spriteUrl } from '../../src/render/sprites';
import { Card, Lamp, marks, Meaning, verdictBy } from './full';
import { chosen, DIFF, Glyph, heardSigns, hot, isEmpty, Map, N, phase, phaseTotal, secs, tagsOf, timeLeft, uvRoom, type Sign } from './shared';

const pct = (v: number, of: number) => `${(v / of) * 100}%`;
const vNow = (s: NightSpot) => verdictBy(s, phase.value === 'door' ? marks() : []);
const roomName = (id: number) => ROOM_NAMES[N().house.rooms[id].type];
const roomsWithSpots = () => N().house.rooms.filter((r) => N().spots.some((s) => s.roomId === r.id));
const SURE = (s: Sign) => (s.sure ? 'точно' : 'можно ослышаться');

function Top() {
  const ph = phase.value;
  return (
    <header class="top">
      <span class="ck__night">НОЧЬ 2/5</span>
      <span class="top__phase">{ph === 'recon' ? 'ПОДГОТОВКА' : 'ТРЕВОГА'}</span>
      <div class="top__bar"><div style={{ width: `${(timeLeft.value / phaseTotal.value) * 100}%` }} /></div>
      <span class="top__secs">{secs()}</span>
      <span class="top__diff">{DIFF === 'easy' ? 'ЛЕГКО' : DIFF === 'hard' ? 'ТЯЖЕЛО' : 'СРЕДНЕ'}</span>
    </header>
  );
}

/** Our own pins over the game's: a dotted frame says "you can hide here", a plate says which one. */
function Pins({ names = false, focus = null as number | null }) {
  const h = N().house;
  return (
    <>
      {N().spots.map((s) => {
        const me = chosen.value === s.index;
        const v = vNow(s);
        const inFocus = focus === null || s.roomId === focus;
        return (
          <span key={s.index} class={`hp hp--${v.kind}${me ? ' hp--me' : ''}${isEmpty(s) ? ' hp--empty' : ''}${inFocus ? '' : ' hp--far'}`} style={{ left: pct(s.x, h.w), top: pct(s.y, h.h), width: pct(s.w, h.w), height: pct(s.h, h.h) }}>
            <span class="hp__plate">{me ? <><i class="hp__you" />{s.index + 1}</> : s.index + 1}</span>
            {names && inFocus && <span class="hp__name">{s.template.name}</span>}
          </span>
        );
      })}
    </>
  );
}

/** Zones: each room gets a plate with its spots; one room in focus, the rest dimmed. */
function Zones({ focus }: { focus: number | null }) {
  const h = N().house;
  return (
    <>
      {h.rooms.map((r) => (
        <span key={r.id} class={`zn${focus === r.id ? ' zn--on' : ''}${focus !== null && focus !== r.id ? ' zn--dim' : ''}${uvRoom.value === r.id ? ' zn--uv' : ''}`} style={{ left: pct(r.x, h.w), top: pct(r.y, h.h), width: pct(r.w, h.w), height: pct(r.h, h.h) }}>
          {N().spots.some((s) => s.roomId === r.id) && <span class="zn__plate">{ROOM_NAMES[r.type]} <b>{N().spots.filter((s) => s.roomId === r.id).map((s) => s.index + 1).join(' · ')}</b></span>}
        </span>
      ))}
    </>
  );
}

/** Every sound heard, newest on top; older ones stay full-size — they matter as much. */
function Sounds({ dense = false }: { dense?: boolean }) {
  const signs = heardSigns();
  if (phase.value !== 'door') return <div class="snd snd--quiet"><p>Тихо. Только дождь.</p></div>;
  return (
    <div class={`snd${dense ? ' snd--dense' : ''}`}>
      {[...signs].reverse().map((s, i) => (
        <div key={s.i} class={`snd__one${i === 0 ? ' snd__one--new' : ''}`}>
          <span class="snd__n">{s.i + 1}</span>
          <div class="snd__body">
            <p>«{s.text}» <span class="dim">· {SURE(s)}</span></p>
            <Meaning s={s} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** The list, grouped by room; same hover/selection as the map. */
function Rail({ compact = false }: { compact?: boolean }) {
  return (
    <div class={`rl${compact ? ' rl--c' : ''}`}>
      {roomsWithSpots().map((r) => (
        <section key={r.id} class={`rl__room${uvRoom.value === r.id ? ' rl__room--uv' : ''}`}>
          <h4>{roomName(r.id)}{uvRoom.value === r.id && <span class="rl__uv">следы</span>}</h4>
          {N().spots.filter((s) => s.roomId === r.id).map((s) => {
            const v = vNow(s);
            const me = chosen.value === s.index;
            return (
              <button type="button" key={s.index} class={`rl__s rl__s--${v.kind}${me ? ' rl__s--me' : ''}${isEmpty(s) ? ' rl__s--empty' : ''}`}>
                <span class="rl__n">{s.index + 1}</span>
                <span class="rl__name">{s.template.name}</span>
                <span class="rl__t">
                  {tagsOf(s).map((t) => (
                    <span key={t} class={v.bad.includes(t) ? 'rl__g--bad' : v.good.includes(t) ? 'rl__g--good' : ''} title={TAG_NAMES[t]}>
                      <Glyph tag={t} size={10} color={phase.value === 'door' && !v.bad.includes(t) && !v.good.includes(t) ? '#5a5480' : undefined} />
                    </span>
                  ))}
                </span>
                {isEmpty(s) && <span class="rl__st">пусто</span>}
              </button>
            );
          })}
        </section>
      ))}
    </div>
  );
}

/** Bottom strip of spot tiles, like a party bar. */
function Strip() {
  return (
    <div class="st">
      {N().spots.map((s) => {
        const v = vNow(s);
        const me = chosen.value === s.index;
        return (
          <button type="button" key={s.index} class={`st__s st__s--${v.kind}${me ? ' st__s--me' : ''}${isEmpty(s) ? ' st__s--empty' : ''}${uvRoom.value === s.roomId ? ' st__s--uv' : ''}`}>
            <span class="st__n">{s.index + 1}</span>
            {hasSprite(s.template.sprite) && <img class="px st__img" src={spriteUrl(s.template.sprite)} alt="" />}
            <span class="st__name">{s.template.name}</span>
            <span class="st__t">{tagsOf(s).map((t) => <span key={t} class={v.bad.includes(t) ? 'rl__g--bad' : v.good.includes(t) ? 'rl__g--good' : ''}><Glyph tag={t} size={10} color={phase.value === 'door' && !v.bad.includes(t) && !v.good.includes(t) ? '#5a5480' : undefined} /></span>)}</span>
          </button>
        );
      })}
    </div>
  );
}

function Ready({ wide = false }) {
  return <button type="button" class={`go go--c${hot() ? ' go--hot' : ''}${wide ? ' go--w' : ''}`}><span>{phase.value === 'recon' ? 'ДАЛЬШЕ ▶' : 'Я ГОТОВ ▶'}</span></button>;
}
function Tools() {
  return (
    <div class="tl">
      <Lamp />
      <button type="button" class="slot slot--c"><span class="slot__name">ЖУРНАЛ</span></button>
    </div>
  );
}

/** Door callouts: the sounds hang off the front door, in the margin beside the map. */
function DoorStack() {
  const signs = heardSigns();
  const h = N().house;
  if (phase.value !== 'door') return null;
  return (
    <div class="ds" style={{ top: pct(h.entry.y, h.h) }}>
      {[...signs].reverse().map((s, i) => (
        <div key={s.i} class={`ds__one${i === 0 ? ' ds__one--new' : ''}`}>
          <p>«{s.text}»</p>
          <div class="ds__row"><Meaning s={s} /><span class="dim">{SURE(s)}</span></div>
        </div>
      ))}
    </div>
  );
}

export interface HV { id: string; title: string; idea: string; render: () => preact.JSX.Element }
const focusRoom = () => (chosen.value !== null ? N().spots[chosen.value].roomId : null);

export const HS: HV[] = [
  {
    id: 'h1',
    title: 'Две колонки',
    idea: 'Слева — все звуки стопкой, справа — укрытия по комнатам, в центре карта. Ничего не теряется, список снова есть, но тонкий.',
    render: () => (
      <div class={`L h h1${hot() ? ' L--hot' : ''}`}>
        <Top />
        <div class="h1__body">
          <aside class="h1__l">
            <h3>{phase.value === 'door' ? 'ЗА ДВЕРЬЮ' : 'ТИШИНА'}</h3>
            <Sounds />
            <div class="grow" />
            <Tools />
          </aside>
          <main class="mapcol"><Map cls="map--nobubble h-map"><Pins />{<Card />}</Map></main>
          <aside class="h1__r">
            <h3>УКРЫТИЯ</h3>
            <Rail />
            <div class="grow" />
            <Ready wide />
          </aside>
        </div>
      </div>
    ),
  },
  {
    id: 'h2',
    title: 'Зоны',
    idea: 'Без списка: комнаты сами становятся «списком». У каждой — табличка с номерами её укрытий; комната, где ты стоишь (или над которой мышь), в фокусе — остальные приглушены, у её укрытий появляются названия. Звуки — стопкой внизу.',
    render: () => (
      <div class={`L f3 h h2${hot() ? ' L--hot' : ''}`}>
        <Top />
        <main class="mapcol"><Map cls="map--nobubble h-map"><Zones focus={focusRoom()} /><Pins names focus={focusRoom()} /><Card /></Map></main>
        <footer class="bar h2__bar">
          <Tools />
          <Sounds dense />
          <Ready />
        </footer>
      </div>
    ),
  },
  {
    id: 'h3',
    title: 'Полоса укрытий',
    idea: 'Звуки — полосой карточек сверху, как реплики. Укрытия — полосой плиток снизу, как отряд в тактике: номер, картинка, значки. Карта между ними — без единой подписи, кроме номеров.',
    render: () => (
      <div class={`L h h3${hot() ? ' L--hot' : ''}`}>
        <Top />
        <div class="h3__snd"><Sounds dense /></div>
        <main class="mapcol"><Map cls="map--nobubble h-map"><Pins /><Card /></Map></main>
        <footer class="h3__foot">
          <Tools />
          <Strip />
          <Ready />
        </footer>
      </div>
    ),
  },
  {
    id: 'h4',
    title: 'Звуки у двери',
    idea: 'Звуки висят на самой входной двери — выносками на поле рядом с картой: видно, откуда они. Справа — список укрытий по комнатам. Связь «за дверью → в доме» читается без слов.',
    render: () => (
      <div class={`L h h4${hot() ? ' L--hot' : ''}`}>
        <Top />
        <div class="h4__body">
          <div class="h4__door"><DoorStack />{phase.value === 'recon' && <div class="ds ds--quiet"><p>Тихо. Только дождь.</p></div>}</div>
          <main class="mapcol"><Map cls="map--nobubble h-map"><Pins /><Card /></Map></main>
          <aside class="h1__r">
            <h3>УКРЫТИЯ</h3>
            <Rail compact />
            <div class="grow" />
            <Tools />
            <Ready wide />
          </aside>
        </div>
      </div>
    ),
  },
];
void ([] as TagId[]);
