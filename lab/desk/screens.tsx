import type { ComponentChildren, JSX } from 'preact';
import { caseById } from '../../src/data/cases';
import { CasePhoto } from '../../src/ui/components/CasePhoto';
import { ICONS } from '../../src/ui/icons';
import { Btn, Clip, Debrief, Mug, NoPhoto, Panic, Photo, Stamp } from '../folder/parts';
import {
  CASE5, DIVE_WORD, EXHIBITS, FOUND, KILLER, NEW_VICTIMS, NEXT, OWNED_PERKS, PAY, PENALTY, PERKS, STARS, stars, VICTIMS5, WRONG,
  type Exhibit, type Victim5,
} from './data';

export const info = caseById(1);
export const rot = (d: number) => ({ '--r': `${d}deg` }) as JSX.CSSProperties;
const short = (n: string) => { const [a, b, c] = n.split(' '); return `${a} ${b[0]}. ${c ? `${c[0]}.` : ''}`.trim(); };
type End = 'closed' | 'lost';

// ---------------------------------------------------------------- shared desk pieces
export const Desk = ({ children, lamp = true }: { children: ComponentChildren; lamp?: boolean }) => (
  <div class={`k-desk${lamp ? '' : ' k-desk--dim'}`}>
    <span class="k-cup" /><span class="k-pen" />
    {children}
  </div>
);
const Back = () => <span class="f-back">◀ В ОФИС</span>;

/** 13×13 pixel icon from the game's set, as crisp SVG. */
const PixIcon = ({ id, color, size = 39 }: { id: string; color: string; size?: number }) => (
  <svg class="k-icon" width={size} height={size} viewBox="0 0 13 13" shape-rendering="crispEdges">
    {ICONS[id].flatMap((row, y) => [...row].map((c, x) => (c === '.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={c === '+' ? '#fff' : c === '=' ? '#000' : color} opacity={c === '=' ? 0.35 : 1} />)))}
  </svg>
);

/** A row about one victim: whose house, which night. */
function VictimRow({ v, i, end, compact }: { v: Victim5; i: number; end?: End; compact?: boolean }) {
  const dive = end ? v[end] : null;
  return (
    <div class={`k-victim${compact ? ' k-victim--compact' : ''}${dive === 'unused' ? ' is-unused' : ''}`}>
      <Photo v={v} k={compact ? 3 : 4} />
      <div class="k-victim__text">
        <p class="f-strong">{compact ? short(v.name) : v.name}, {v.age}</p>
        {!compact && <p class="f-dim">{v.who} · {v.addr}</p>}
        {!compact && <p class="f-hand">{v.detail}</p>}
        {compact && <p class="f-dim">{v.addr}</p>}
      </div>
      <div class="k-victim__side">
        <span class="k-date">{v.date}</span>
        {dive ? <span class={`k-dive k-dive--${dive}`}>{dive === 'unused' ? '—' : `ночь ${i + 1}: ${DIVE_WORD[dive]}`}</span> : <span class="k-night">ночь {i + 1}</span>}
      </div>
    </div>
  );
}

/** The open case folder: brief on the left flap, victims on the right. */
function CaseOpen({ cls = '' }: { cls?: string }) {
  return (
    <div class={`k-manila k-manila--open ${cls}`}>
      <span class="k-tab">1 · ПЛОТНИК</span>
      <div class="k-flap">
        <div class="f-paper k-brief" style={rot(-0.6)}>
          <p class="k-small">ОТДЕЛ 60 · ДЕЛО {CASE5.num} · ОТКРЫТО {CASE5.opened}</p>
          <h1 class="k-title">«{CASE5.title.toUpperCase()}»</h1>
          <p class="f-dim">{CASE5.district}</p>
          <div class="k-scene"><CasePhoto info={info} large /></div>
          {CASE5.plot.map((l) => <p key={l}>{l}</p>)}
          <p class="k-known">Известно: щепки и следы лезвия на каждом пороге. <u>Оружие — топор.</u></p>
        </div>
      </div>
      <div class="k-fold" />
      <div class="k-flap">
        <span class="c-prong" />
        <div class="f-paper k-sheet">
          <h4>ПОТЕРПЕВШИЕ · {VICTIMS5.length}</h4>
          {VICTIMS5.map((v, i) => <VictimRow key={v.name} v={v} i={i} />)}
        </div>
      </div>
    </div>
  );
}

/** One exhibit as it lies on the desk. */
function Item({ e, cls = '', style }: { e: Exhibit; cls?: string; style?: JSX.CSSProperties }) {
  return (
    <div class={`k-item k-item--${e.kind} ${cls}`} style={style}>
      {e.kind === 'bag' && (e.title === 'Топор'
        ? <span class="d-axe k-axe"><i class="d-axe__head" /><i class="d-axe__handle" /></span>
        : <span class="d-chips">{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 70 + 8}%`, top: `${(i * 53) % 55 + 12}%`, transform: `rotate(${(i * 41) % 90}deg)` }} />)}</span>)}
      {e.kind === 'photo' && <span class="k-notch"><i /></span>}
      {e.kind === 'paper' && <span class="k-lines" />}
      <span class="k-tag"><b>№{e.n}</b> {e.title}<small>{e.note}</small></span>
    </div>
  );
}

/** The evidence: what police sent, laid out; the inventory with empty lines for what the nights will add. */
function Evidence({ cls = '', withFound }: { cls?: string; withFound?: boolean }) {
  const all = withFound ? [...EXHIBITS, ...FOUND] : EXHIBITS;
  return (
    <div class={`k-ev ${cls}`}>
      <div class="k-ev__lid"><span>ВЕЩДОКИ · ДЕЛО №1</span></div>
      <div class="k-ev__floor">
        <Item e={EXHIBITS[0]} cls="k-p0" style={rot(-6)} />
        <Item e={EXHIBITS[1]} cls="k-p1" style={rot(4)} />
        <Item e={EXHIBITS[2]} cls="k-p2" style={rot(-2)} />
        <Item e={EXHIBITS[3]} cls="k-p3" style={rot(3)} />
        <div class="f-paper k-opis" style={rot(1)}>
          <h4>ОПИСЬ</h4>
          <table>
            <thead><tr><th>№</th><th>Предмет</th><th>Откуда</th></tr></thead>
            <tbody>
              {all.map((e) => <tr key={e.n}><td>{e.n}</td><td>{e.title}</td><td class="f-hand">{e.from}</td></tr>)}
              {Array.from({ length: 7 - all.length }, (_, i) => <tr key={`b${i}`}><td>{all.length + i + 1}</td><td /><td /></tr>)}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/** A closed folder or envelope at the edge of the desk: the other half of the case. */
const Peek = ({ kind, count }: { kind: 'case' | 'ev'; count?: number }) => (
  <button type="button" class={`k-peek k-peek--${kind}`}>
    {kind === 'case' ? <><span class="k-peek__tab">1 · ПЛОТНИК</span><b>ДЕЛО №1</b><span>«Плотник» · 5 потерпевших</span></> : <><b>ВЕЩДОКИ</b><span>пакет №1/1 · {count} предм.</span><i class="k-peek__tape" /></>}
  </button>
);

const BriefFoot = () => (
  <div class="f-foot k-foot">
    <p class="f-facts">Подозреваемых <b>{CASE5.suspects}</b> · Ночей до отъезда <b>{CASE5.nights}</b> · С собой <b>{CASE5.loadout}</b></p>
    <Btn>ПОГРУЗИТЬСЯ ▶</Btn>
  </div>
);

// ================================================================ BRIEFING
/** B1 · Two things on the desk: the one you look at lies in front, the other waits at the edge. */
const B1 = (active: 'case' | 'ev') => () => (
  <div class="k">
    <Back />
    <Desk>
      {active === 'case' ? <CaseOpen cls="k-b1" /> : <Evidence cls="k-b1ev" />}
      <Peek kind={active === 'case' ? 'ev' : 'case'} count={EXHIBITS.length} />
    </Desk>
    <BriefFoot />
  </div>
);

/** B2 · One stack, two physical dividers on top: manila «ДЕЛО», kraft «ВЕЩДОКИ». */
const B2 = (active: 'case' | 'ev') => () => (
  <div class="k">
    <Back />
    <Desk>
      <div class={`k-b2 k-b2--${active}`}>
        <div class="k-b2__tabs">
          <span class={`k-b2__tab k-b2__tab--case${active === 'case' ? ' is-on' : ''}`}>ДЕЛО №1</span>
          <span class={`k-b2__tab k-b2__tab--ev${active === 'ev' ? ' is-on' : ''}`}>ВЕЩДОКИ · {EXHIBITS.length}</span>
        </div>
        {active === 'case' ? <CaseOpen cls="k-b2c" /> : <Evidence cls="k-b2ev" />}
      </div>
    </Desk>
    <BriefFoot />
  </div>
);

/** B3 · Everything at once: the folder and the evidence tray side by side, no switching. */
const B3 = () => (
  <div class="k">
    <Back />
    <Desk>
      <div class="k-manila k-manila--open k-b3f">
        <span class="k-tab">1 · ПЛОТНИК</span>
        <div class="k-flap k-flap--one">
          <div class="f-paper k-sheet k-sheet--b3">
            <p class="k-small">ОТДЕЛ 60 · ДЕЛО {CASE5.num} · ОТКРЫТО {CASE5.opened}</p>
            <h1 class="k-title">«{CASE5.title.toUpperCase()}»</h1>
            <p>{CASE5.plot[0]} {CASE5.plot[1]}</p>
            <h4>ПОТЕРПЕВШИЕ · 5</h4>
            {VICTIMS5.map((v, i) => <VictimRow key={v.name} v={v} i={i} compact />)}
          </div>
        </div>
      </div>
      <div class="k-tray">
        <span class="k-tray__label">ВЕЩДОКИ · ПАКЕТ №1/1</span>
        <div class="k-tray__grid">
          {EXHIBITS.map((e, i) => <Item key={e.n} e={e} cls="k-cell" style={rot([-3, 2, -1, 3][i])} />)}
          {[5, 6, 7].map((n) => <div key={n} class="k-cell k-cell--empty">№{n}</div>)}
        </div>
      </div>
    </Desk>
    <BriefFoot />
  </div>
);

// ================================================================ AFTER: 1 · THE CASE
/** The case cover, filled in by the end: who, when, where it went. */
function CaseCover({ end, cls = '' }: { end: End; cls?: string }) {
  return (
    <div class={`k-manila k-cover ${cls}`}>
      <span class="k-tab">1 · ПЛОТНИК</span>
      <div class="c-label k-label">
        <p class="c-label__num">ДЕЛО № 1–60</p>
        <p class="c-label__name">«ПЛОТНИК»</p>
        <p>Убийство, серия · {CASE5.district}</p>
        <div class="k-fields">
          <p><span>Потерпевших</span><b class="f-hand">5{end === 'lost' && <em class="k-plus"> + 2</em>}</b></p>
          <p><span>Обвиняемый</span><b class="f-hand">{end === 'closed' ? KILLER.name : '—'}</b></p>
          <p><span>Начато</span><b class="f-hand">{CASE5.opened}</b></p>
          <p><span>{end === 'closed' ? 'Окончено' : 'Приостановлено'}</span><b class="f-hand">{end === 'closed' ? CASE5.closed : CASE5.paused}</b></p>
        </div>
      </div>
      <table class="c-route k-route">
        <thead><tr><th>Дата</th><th>Откуда</th><th>Кому</th></tr></thead>
        <tbody>
          <tr><td>15.11</td><td>Сосновский РОВД</td><td>Отдел 60</td></tr>
          <tr><td class="f-hand">{end === 'closed' ? CASE5.closed : CASE5.paused}</td><td class="f-hand">Отдел 60</td><td class="f-hand">{end === 'closed' ? 'Прокуратура' : 'Архив, стелл. 4'}</td></tr>
        </tbody>
      </table>
      {end === 'closed' ? <Stamp cls="k-cstamp">ДЕЛО ЗАКРЫТО</Stamp> : <Stamp cls="k-cstamp" color="blue">ГЛУХАРЬ</Stamp>}
    </div>
  );
}

const Dives = ({ end }: { end: End }) => (
  <div class="k-dives">
    {VICTIMS5.map((v, i) => (
      <div key={v.name} class={`k-dives__row is-${v[end]}`}>
        <Photo v={v} k={2} />
        <span>{short(v.name)}</span>
        <i>{v[end] === 'unused' ? 'не понадобилось' : `ночь ${i + 1} · ${DIVE_WORD[v[end]]}`}</i>
      </div>
    ))}
    {end === 'lost' && NEW_VICTIMS.map((v) => (
      <div key={v.name} class="k-dives__row is-new"><NoPhoto /><span>{v.name}</span><i>{v.date} · Верхнедонск</i></div>
    ))}
  </div>
);

/** R1 · The closed cover with the last sheet on top of it. */
const R1 = (end: End) => () => (
  <div class="k">
    <Desk>
      <CaseCover end={end} cls="k-r1cover" />
      <div class="f-paper k-concl" style={rot(1.4)}>
        <Clip cls="k-concl__clip" />
        <h4>{end === 'closed' ? 'ЗАКЛЮЧЕНИЕ' : 'ПОСТАНОВЛЕНИЕ О ПРИОСТАНОВЛЕНИИ'}</h4>
        {end === 'closed' ? (
          <div class="k-concl__who">
            <Mug k={5} plate={CASE5.closed} />
            <div><p class="f-strong">{KILLER.name}</p><p>{KILLER.job}, {KILLER.height}.</p><p>{KILLER.found}</p></div>
          </div>
        ) : (
          <div class="k-concl__who">
            <Mug k={5} wanted />
            <div><p class="f-strong">Установлен после отъезда: {KILLER.name}</p><p>{KILLER.job}. В розыске.</p><p class="f-dim">Арестован ошибочно: {WRONG.name}</p></div>
          </div>
        )}
        <h5>ПОГРУЖЕНИЯ</h5>
        <Dives end={end} />
        <h5>РАЗБОР</h5>
        <Debrief />
      </div>
    </Desk>
    <div class="f-foot k-foot k-foot--end"><Btn kind={end === 'closed' ? 'danger' : 'default'}>ДАЛЕЕ ▶</Btn></div>
  </div>
);

/** R2 · The folder open on its last spread: who they were on the left, who he was on the right. */
const R2 = (end: End) => () => (
  <div class="k">
    <Desk>
      <div class="k-manila k-manila--open k-r2">
        <span class="k-tab">1 · ПЛОТНИК</span>
        <div class="k-flap">
          <div class="f-paper k-sheet">
            <h4>ПОТЕРПЕВШИЕ · {end === 'lost' ? <span class="f-red-ink">5 + 2</span> : 5}</h4>
            {VICTIMS5.map((v, i) => <VictimRow key={v.name} v={v} i={i} end={end} compact />)}
            {end === 'lost' && NEW_VICTIMS.map((v) => (
              <div key={v.name} class="k-victim k-victim--compact is-new"><NoPhoto /><div class="k-victim__text"><p class="f-strong">{v.name}</p><p class="f-dim">{v.addr}</p></div><div class="k-victim__side"><span class="k-date">{v.date}</span><span class="k-dive k-dive--dead">после отъезда</span></div></div>
            ))}
          </div>
        </div>
        <div class="k-fold" />
        <div class="k-flap">
          <span class="c-prong" />
          <div class="f-paper k-sheet">
            <h4>{end === 'closed' ? `ЗАКЛЮЧЕНИЕ · ${CASE5.closed}` : `ПРИОСТАНОВЛЕНО · ${CASE5.paused}`}</h4>
            <div class="k-concl__who k-concl__who--big">
              <Mug k={6} plate={end === 'closed' ? `№1 · ${CASE5.closed}` : undefined} wanted={end === 'lost'} />
              <div>
                <p class="k-small">{end === 'closed' ? 'ОБВИНЯЕМЫЙ' : 'В РОЗЫСКЕ'}</p>
                <p class="f-strong k-name">{KILLER.name}</p>
                <p>{KILLER.job}, {KILLER.height}.</p>
                <p>{end === 'closed' ? KILLER.found : `Арестован ошибочно ${WRONG.name} Убийца уехал.`}</p>
              </div>
            </div>
            <h5>РАЗБОР: ЧТО ДУМАЛИ — ЧТО ОКАЗАЛОСЬ</h5>
            <Debrief />
            {end === 'closed' ? <Stamp cls="k-r2stamp">ДЕЛО ЗАКРЫТО</Stamp> : <Stamp cls="k-r2stamp" color="blue">ГЛУХАРЬ</Stamp>}
          </div>
        </div>
      </div>
    </Desk>
    <div class="f-foot k-foot k-foot--end"><Btn kind={end === 'closed' ? 'danger' : 'default'}>ДАЛЕЕ ▶</Btn></div>
  </div>
);

// ================================================================ AFTER: 2 · THE PLAYER'S RESULT
export const Pips = ({ n, max, cls = '' }: { n: number; max: number; cls?: string }) => (
  <span class={`k-pips ${cls}`}>{Array.from({ length: max }, (_, i) => <i key={i} class={i < n ? 'on' : ''} />)}</span>
);

/** I1 · Game UI, not paper: the ledger line by line, then where you stand. */
const I1 = (end: End) => () => (
  <div class="k k-void">
    <div class="k-ledger">
      <h2 class="k-ledger__h">{end === 'closed' ? 'ИТОГ ДЕЛА №1' : 'ИТОГ ДЕЛА №1 · УПУЩЕН'}</h2>
      <div class="k-ledger__cols">
        <div class="k-ledger__money">
          {end === 'closed' ? (
            <>
              <p><span>Премия за поимку</span><b>${PAY.base}</b></p>
              <p><span>Сэкономлено ночей: {PAY.saved} × ${PAY.perNight}</span><b>+${PAY.perNight * PAY.saved}</b></p>
              <p class="is-bad"><span>Доказательств 0 из 3 — суд сомневается</span><b>× 0.3</b></p>
              <p class="k-ledger__sum"><span>На счёт</span><b>${PAY.total}</b></p>
            </>
          ) : (
            <>
              <p class="is-bad"><span>Арестован невиновный</span><b>−${PENALTY}</b></p>
              <p class="is-bad"><span>Убийца уехал: новые жертвы</span><b>+2</b></p>
              <p class="k-ledger__sum is-bad"><span>Со счёта</span><b>−${PENALTY}</b></p>
            </>
          )}
        </div>
        <div class="k-ledger__stand">
          <p><span>Репутация</span><b class="k-stars">{stars(end === 'closed' ? STARS.closed : STARS.lost, STARS.max)}</b>{end === 'lost' && <em class="is-bad">−1</em>}</p>
          <p><span>Паника в городе</span><Pips n={end === 'closed' ? 0 : 2} max={6} cls="k-pips--red" />{end === 'lost' && <em class="is-bad">+2</em>}</p>
          <p><span>Служба №1</span><Pips n={1} max={6} cls={end === 'closed' ? 'k-pips--ok' : 'k-pips--bad'} /><em>дело 1 из 6</em></p>
        </div>
      </div>
      {end === 'closed' ? (
        <div class="k-nextcase"><CasePhoto info={caseById(2)} /><div><p class="k-small k-small--cy">ОТКРЫТО НОВОЕ ДЕЛО</p><p class="k-nextcase__t">{NEXT}</p><p class="f-facts">Многоэтажки на Заводской</p></div></div>
      ) : (
        <div class="k-nextcase k-nextcase--bad"><Mug k={3} wanted /><div><p class="k-small k-small--red">ОН ВЕРНЁТСЯ</p><p class="k-nextcase__t">«Плотник»: возвращение</p><p class="f-facts">через одно-два дела · твои записи о нём сохранены</p></div></div>
      )}
      <div class="k-ledger__go"><Btn kind={end === 'closed' ? 'danger' : 'default'}>ДАЛЕЕ ▶</Btn></div>
    </div>
  </div>
);

/** I2 · What happened next, as the world tells it: the morning paper, and the Department's envelope or reprimand. */
const I2 = (end: End) => () => (
  <div class="k">
    <Desk>
      <div class="k-paper" style={rot(-2)}>
        <div class="k-paper__mast">ВЕЧЕРНИЙ ВЕСТНИК</div>
        <div class="k-paper__date">19.11 · цена 3 коп.</div>
        <h2 class="k-paper__head">{end === 'closed' ? '«ПЛОТНИК» ЗА РЕШЁТКОЙ' : 'УБИЙЦА ПОКИНУЛ СОСНОВКУ'}</h2>
        <div class="k-paper__body">
          {end === 'closed' ? <Mug k={4} cls="k-paper__photo" /> : <div class="k-paper__photo k-paper__photo--house"><CasePhoto info={info} /></div>}
          <div>
            {end === 'closed' ? (
              <>
                <p>В Сосновке задержан истопник котельной. При обыске изъят топор.</p>
                <p>Жители частного сектора впервые за три недели не запирают калитки на ночь.</p>
              </>
            ) : (
              <>
                <p>Пока в СИЗО сидел невиновный сторож, убийца уехал. В Верхнедонске — две новые жертвы, почерк тот же.</p>
                <p>Отдел 60 от комментариев отказался.</p>
              </>
            )}
          </div>
        </div>
      </div>
      {end === 'closed' ? (
        <div class="e-env k-env" style={rot(5)}><p>ОТДЕЛ 60 · ПРЕМИЯ</p><b>${PAY.total}</b><small>в конверте</small></div>
      ) : (
        <div class="f-paper k-memo" style={rot(4)}><h5>ВЫГОВОР</h5><p>Арестован невиновный. Бюджет отдела урезан на <b>${PENALTY}</b>.</p><p class="f-hand">— полк. Харрис</p></div>
      )}
    </Desk>
    <div class="k-side">
      <h3 class="k-side__h">{end === 'closed' ? 'ИТОГ ДЕЛА №1' : 'ДЕЛО №1 · УПУЩЕН'}</h3>
      <p class="k-side__row"><span>Счёт</span><b class={end === 'closed' ? 'k-ok' : 'k-bad'}>{end === 'closed' ? `+$${PAY.total}` : `−$${PENALTY}`}</b></p>
      <p class="k-side__sub">{end === 'closed' ? `$${PAY.base} + $${PAY.perNight} × ${PAY.saved} ночи · без улик × 0.3` : 'штраф за ошибочный арест'}</p>
      <p class="k-side__row"><span>Репутация</span><b class="k-stars">{stars(end === 'closed' ? STARS.closed : STARS.lost, STARS.max)}</b></p>
      <p class="k-side__row"><span>Паника</span><Pips n={end === 'closed' ? 0 : 2} max={6} cls="k-pips--red" /></p>
      <p class="k-side__row"><span>Служба №1</span><Pips n={1} max={6} cls={end === 'closed' ? 'k-pips--ok' : 'k-pips--bad'} /></p>
      {end === 'closed' ? <p class="f-next">Открыто новое дело: <b>{NEXT}</b></p> : <p class="k-side__sub k-bad">Он вернётся через одно-два дела.</p>}
      <Btn kind={end === 'closed' ? 'danger' : 'default'}>ДАЛЕЕ ▶</Btn>
    </div>
  </div>
);

// ================================================================ AFTER: 3 · INTUITION FLASH
const PERK_LOOK = [
  { icon: 'noise', color: '#f2954c', from: 'Допрос Мельникова, день 2', crop: { x: 55, y: 45, zoom: 3 } },
  { icon: 'tight', color: '#9fd78c', from: 'Ночь 1 · дом Шиловой', crop: { x: 60, y: 60, zoom: 3.2 } },
  { icon: 'dark', color: '#a08ae0', from: 'Ночь 2 · дом Кольцовой', crop: { x: 80, y: 30, zoom: 2.8 } },
];

/** V1 · Pure game: three glowing cards in the dark, what you already carry below. */
const V1 = () => (
  <div class="k k-void k-void--violet">
    <div class="k-flash">
      <h2 class="k-flash__h">ВСПЫШКА ИНТУИЦИИ</h2>
      <div class="k-flash__cards">
        {PERKS.map((p, i) => (
          <button key={p.name} type="button" class="k-perk" style={{ '--c': PERK_LOOK[i].color } as JSX.CSSProperties}>
            <PixIcon id={PERK_LOOK[i].icon} color={PERK_LOOK[i].color} size={65} />
            <b>{p.name}</b>
            <span>{p.desc}</span>
          </button>
        ))}
      </div>
      <p class="k-flash__own">С тобой: {OWNED_PERKS.map((o) => <b key={o}>{o}</b>)}</p>
    </div>
  </div>
);

/** V2 · Each card is a moment of this case that taught you something. */
const V2 = () => (
  <div class="k k-void k-void--violet">
    <div class="k-flash">
      <h2 class="k-flash__h">ВСПЫШКА ИНТУИЦИИ</h2>
      <div class="k-flash__cards">
        {PERKS.map((p, i) => (
          <button key={p.name} type="button" class="k-perk k-perk--mem" style={{ '--c': PERK_LOOK[i].color } as JSX.CSSProperties}>
            <div class="k-perk__mem"><CasePhoto info={{ ...info, photo: PERK_LOOK[i].crop }} large /><span data-overlap-ok>{PERK_LOOK[i].from}</span></div>
            <div class="k-perk__body">
              <PixIcon id={PERK_LOOK[i].icon} color={PERK_LOOK[i].color} size={26} />
              <b>{p.name}</b>
            </div>
            <span>{p.desc}</span>
          </button>
        ))}
      </div>
      <p class="k-flash__own">С тобой: {OWNED_PERKS.map((o) => <b key={o}>{o}</b>)}</p>
    </div>
  </div>
);

export const SCREENS: { id: string; group: string; title: string; render: () => JSX.Element }[] = [
  { id: 'b1-case', group: 'Брифинг', title: 'B1 · Два предмета на столе: дело спереди, вещдоки у края', render: B1('case') },
  { id: 'b1-ev', group: 'Брифинг', title: 'B1 · …переключено на вещдоки', render: B1('ev') },
  { id: 'b2-case', group: 'Брифинг', title: 'B2 · Разделители сверху: ДЕЛО / ВЕЩДОКИ', render: B2('case') },
  { id: 'b2-ev', group: 'Брифинг', title: 'B2 · …вкладка ВЕЩДОКИ', render: B2('ev') },
  { id: 'b3', group: 'Брифинг', title: 'B3 · Всё сразу: папка и лоток вещдоков рядом', render: B3 },
  { id: 'r1-closed', group: '1 · Дело', title: 'R1 · Обложка заполнена + заключение · закрыто', render: R1('closed') },
  { id: 'r1-lost', group: '1 · Дело', title: 'R1 · …упущен', render: R1('lost') },
  { id: 'r2-closed', group: '1 · Дело', title: 'R2 · Последний разворот папки · закрыто', render: R2('closed') },
  { id: 'r2-lost', group: '1 · Дело', title: 'R2 · …упущен', render: R2('lost') },
  { id: 'i1-closed', group: '2 · Итог', title: 'I1 · Ведомость (интерфейс игры) · закрыто', render: I1('closed') },
  { id: 'i1-lost', group: '2 · Итог', title: 'I1 · …упущен', render: I1('lost') },
  { id: 'i2-closed', group: '2 · Итог', title: 'I2 · Газета и конверт на столе + цифры сбоку · закрыто', render: I2('closed') },
  { id: 'i2-lost', group: '2 · Итог', title: 'I2 · …упущен (выговор)', render: I2('lost') },
  { id: 'v1', group: '3 · Интуиция', title: 'V1 · Три карты в темноте', render: V1 },
  { id: 'v2', group: '3 · Интуиция', title: 'V2 · Карты — моменты этого дела', render: V2 },
];
