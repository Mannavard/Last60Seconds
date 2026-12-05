import type { ComponentChildren, JSX } from 'preact';
import { caseById } from '../../src/data/cases';
import { CasePhoto } from '../../src/ui/components/CasePhoto';
import { arrows } from '../../src/ui/components/Button';
import { spriteCanvas } from '../../src/render/sprites';
import {
  CASE, DEBRIEF, debriefNote, img, KILLER, NEW_VICTIMS, NEXT, PENALTY, PERKS, REWARD, SERVICE, SERVICE_LOST, STARS, stars, VICTIMS, WRONG,
  type Victim,
} from './data';

export type State = 'brief' | 'closed' | 'lost';
const info = caseById(1);

const Btn = ({ children, kind = 'danger' }: { children: ComponentChildren; kind?: string }) => (
  <button type="button" class={`btn btn--${kind} lab-btn`}>{arrows(children)}</button>
);

const Face = ({ s, tint, size = 64, cls = '' }: { s: Parameters<typeof img>[0]; tint?: string; size?: number; cls?: string }) => (
  <img class={`lab-sprite ${cls}`} src={img(s, tint)} style={{ height: `${size}px` }} alt="" />
);

const Debrief = ({ compact }: { compact?: boolean }) => (
  <ul class={`lab-debrief${compact ? ' lab-debrief--compact' : ''}`}>
    {DEBRIEF.map((d) => (
      <li key={d.layer} class={`is-${d.status}`}>
        <span class="k">{d.layer}</span>
        <b>{d.real}</b>
        <span class="n">{debriefNote(d)}</span>
      </li>
    ))}
  </ul>
);

const Perks = ({ cls = '' }: { cls?: string }) => (
  <div class={`lab-perks ${cls}`}>
    {PERKS.map((p) => (
      <button key={p.name} type="button">
        <b>{p.name}</b>
        <span>{p.desc}</span>
      </button>
    ))}
  </div>
);

const Panic = ({ n, max }: { n: number; max: number }) => (
  <span class="lab-panic">{Array.from({ length: max }, (_, i) => <i key={i} class={i < n ? 'on' : ''} />)}</span>
);

/** A victim's photo: head and shoulders from the case file, faded. */
const Photo = ({ v, cls = '', k = 5 }: { v: Victim; cls?: string; k?: number }) => (
  <div class={`lab-photo ${cls}`}><img class="lab-sprite" src={img('face', v.tint)} style={{ width: `${12 * k}px` }} alt="" /></div>
);

/** Mugshot against a height chart: the same three heights the night reads off his silhouette. */
const Mug = ({ k = 6, cls = '', plate, wanted }: { k?: number; cls?: string; plate?: string; wanted?: boolean }) => {
  const h = spriteCanvas(KILLER.sprite).height * k;
  return (
    <div class={`lab-mug${wanted ? ' lab-mug--wanted' : ''} ${cls}`}>
      <span class="lab-mug__mark" style={{ bottom: `${spriteCanvas('plainManTall').height * k}px` }}>высокий</span>
      <span class="lab-mug__mark" style={{ bottom: `${h}px` }}>средний</span>
      <span class="lab-mug__mark" style={{ bottom: `${spriteCanvas('plainManLow').height * k}px` }}>низкий</span>
      <img class="lab-sprite" src={img(KILLER.sprite, KILLER.tint)} style={{ height: `${h}px` }} alt="" />
      {plate && <span class="lab-mug__plate">{plate}</span>}
    </div>
  );
};

// =====================================================================================
// V1 · ПАПКА: an open case folder, two pages. Victims on the right page.
// =====================================================================================
function V1VictimCard({ v, n }: { v: Victim; n: number }) {
  return (
    <article class="v1-victim">
      <Photo v={v} cls="v1-victim__photo" k={5} />
      <div class="v1-victim__text">
        <p class="v1-victim__name"><span class="v1-victim__n">{n}.</span> {v.name}, {v.age}</p>
        <p class="v1-victim__who">{v.who} · {v.addr}</p>
        <p>{v.found}</p>
        <p class="v1-victim__detail">{v.detail}</p>
      </div>
      <span class="v1-victim__date">{v.date}</span>
    </article>
  );
}

function V1(s: State) {
  const head = (
    <header class="v1-head">
      <span class="v1-tab">ОТДЕЛ 60 · УГОЛОВНОЕ ДЕЛО {CASE.num}</span>
      <span class="v1-back">◀ В ОФИС</span>
    </header>
  );
  if (s === 'brief') {
    return (
      <div class="v1">
        {head}
        <div class="v1-folder">
          <section class="v1-page v1-page--l">
            <h1 class="v1-title">«{CASE.title.toUpperCase()}»</h1>
            <p class="dim">{CASE.district} · открыто {CASE.opened}</p>
            <CasePhoto info={info} large />
            {CASE.plot.map((l) => <p key={l} class="v1-plot">{l}</p>)}
          </section>
          <section class="v1-page v1-page--r">
            <h3 class="v1-h">ПОТЕРПЕВШИЕ · {VICTIMS.length}</h3>
            {VICTIMS.map((v, i) => <V1VictimCard key={v.name} v={v} n={i + 1} />)}
            <div class="v1-known">
              <h3>ЧТО ИЗВЕСТНО</h3>
              <p>{CASE.known.text} <b>→ {CASE.known.layer}: {CASE.known.trait}</b></p>
            </div>
          </section>
        </div>
        <footer class="v1-foot">
          <p class="v1-facts">Подозреваемых <b>{CASE.suspects}</b> · Ночей до отъезда <b>{CASE.nights}</b> · С собой <b>{CASE.loadout}</b></p>
          <Btn>ПОГРУЗИТЬСЯ ▶</Btn>
        </footer>
      </div>
    );
  }
  if (s === 'closed') {
    return (
      <div class="v1">
        {head}
        <div class="v1-folder">
          <section class="v1-page v1-page--l">
            <h1 class="v1-title">«{CASE.title.toUpperCase()}»</h1>
            <p class="dim">{CASE.district} · открыто {CASE.opened} · закрыто 18.11</p>
            <div class="v1-arrest">
              <Mug k={7} plate={`${CASE.num} · 18.11`} />
              <div class="v1-arrest__text">
                <h3 class="v1-h">ЗАДЕРЖАН</h3>
                <p class="v1-arrest__name">{KILLER.name}</p>
                <p class="dim">{KILLER.job}, {KILLER.height}</p>
                <p>{KILLER.found}</p>
              </div>
            </div>
            <div class="v1-row">
              {VICTIMS.map((v) => (
                <figure key={v.name} class="v1-mini">
                  <Photo v={v} k={3} />
                  <figcaption>{v.name.split(' ')[0]} {v.name.split(' ')[1][0]}.<br /><span>{v.date}</span></figcaption>
                </figure>
              ))}
            </div>
            <div class="lab-stamp v1-stamp">ДЕЛО ЗАКРЫТО</div>
          </section>
          <section class="v1-page v1-page--r">
            <h3 class="v1-h">ИТОГ</h3>
            <p class="v1-reward">Награда <b>${REWARD.total}</b> <span class="dim">{REWARD.formula}</span></p>
            <p class="v1-proof">{REWARD.proof}</p>
            <h3 class="v1-h">РАЗБОР</h3>
            <Debrief />
            <h3 class="v1-h v1-h--cyan">ВСПЫШКА ИНТУИЦИИ · выбери одну</h3>
            <Perks cls="v1-perks" />
          </section>
        </div>
        <footer class="v1-foot">
          <p class="v1-facts">Открыто новое дело: <b class="cy">{NEXT}</b> · Служба №{SERVICE.number}: дело {SERVICE.cases} из {SERVICE.of} · паника <Panic n={SERVICE.panic} max={SERVICE.panicMax} /></p>
          <Btn>В ОФИС ▶</Btn>
        </footer>
      </div>
    );
  }
  return (
    <div class="v1">
      {head}
      <div class="v1-folder v1-folder--cold">
        <section class="v1-page v1-page--l">
          <h1 class="v1-title">«{CASE.title.toUpperCase()}»</h1>
          <p class="dim">{CASE.district} · открыто {CASE.opened} · приостановлено 20.11</p>
          <div class="v1-wanted">
            <h3>РАЗЫСКИВАЕТСЯ</h3>
            <div class="v1-arrest">
              <Mug k={7} wanted />
              <div class="v1-arrest__text">
                <p class="v1-arrest__name">{KILLER.name}</p>
                <p class="dim">{KILLER.job}, {KILLER.height}</p>
                <p>Установлен после отъезда. Ориентировка разослана — он ещё вернётся.</p>
              </div>
            </div>
          </div>
          <p class="v1-wrong">Арестован не тот: {WRONG.name}, {WRONG.job} — ночь в камере, обвинение снято.</p>
          <div class="lab-stamp v1-stamp v1-stamp--cold">ПРИОСТАНОВЛЕНО</div>
        </section>
        <section class="v1-page v1-page--r">
          <h3 class="v1-h">ПОТЕРПЕВШИЕ · {VICTIMS.length} <span class="red">+ {NEW_VICTIMS.length}</span></h3>
          <ul class="v1-list">
            {VICTIMS.map((v, i) => <li key={v.name}><Photo v={v} cls="lab-photo--xs" k={2} /><span>{i + 1}.</span> {v.name}, {v.age} <i>{v.addr} · {v.date}</i></li>)}
            {NEW_VICTIMS.map((v, i) => <li key={v.name} class="is-new"><div class="lab-photo lab-photo--xs lab-photo--none">?</div><span>{VICTIMS.length + i + 1}.</span> {v.name} <i>{v.addr} · {v.date}</i></li>)}
          </ul>
          <div class="v1-clip">
            <b>ВЕЧЕРНИЙ ВЕСТНИК</b>
            <p>УБИЙЦА ПОКИНУЛ СОСНОВКУ. НОВЫЕ ЖЕРТВЫ — В ВЕРХНЕДОНСКЕ</p>
          </div>
          <p class="v1-penalty">Бюджет отдела урезан на <b>${PENALTY}</b> · репутация <span class="lab-stars">{stars(STARS.lost, STARS.max)}</span></p>
          <h3 class="v1-h">РАЗБОР</h3>
          <Debrief />
        </section>
      </div>
      <footer class="v1-foot">
        <p class="v1-facts">Служба №{SERVICE_LOST.number}: дело {SERVICE_LOST.cases} из {SERVICE_LOST.of} · упущено {SERVICE_LOST.lost} · паника <Panic n={SERVICE_LOST.panic} max={SERVICE_LOST.panicMax} /></p>
        <Btn kind="default">В ОФИС ▶</Btn>
      </footer>
    </div>
  );
}

// =====================================================================================
// V2 · ДОСКА ЖЕРТВ: victims pinned in a row, a red thread runs to the one we don't know.
// =====================================================================================
function V2Polaroid({ v, i, cls = '' }: { v: Victim; i: number; cls?: string }) {
  return (
    <figure class={`v2-pol ${cls}`} style={{ '--r': `${[-3, 2, -1.5][i % 3]}deg` } as JSX.CSSProperties}>
      <span class="v2-pin" />
      <Photo v={v} cls="v2-pol__img" k={12} />
      <figcaption>
        <b>{v.name.split(' ').slice(0, 2).join(' ')}, {v.age}</b>
        <span>{v.who}</span>
        <span>{v.addr} · {v.date}</span>
      </figcaption>
    </figure>
  );
}

function V2(s: State) {
  const unknown = s === 'brief' || s === 'lost';
  return (
    <div class="v2">
      <header class="v2-head">
        <span class="v2-back">◀ В ОФИС</span>
        <h2>ДЕЛО {CASE.num} · «{CASE.title.toUpperCase()}»</h2>
        <span class="dim">{CASE.district} · жертв: {s === 'lost' ? <b class="red">5</b> : 3}</span>
      </header>
      <div class={`v2-cork v2-cork--${s}`}>
        <svg class="v2-thread" viewBox="0 0 1200 220" preserveAspectRatio="none">
          <polyline points={s === 'lost' ? '110,22 330,28 545,20 770,26 960,22 1110,28' : '120,22 345,28 570,20 815,26 1050,22'} />
        </svg>
        {VICTIMS.map((v, i) => <V2Polaroid key={v.name} v={v} i={i} />)}
        {s === 'lost' && NEW_VICTIMS.map((v, i) => (
          <figure key={v.name} class="v2-pol v2-pol--new" style={{ '--r': `${i ? 3 : -2}deg` } as JSX.CSSProperties}>
            <span class="v2-pin" />
            <div class="lab-photo lab-photo--none v2-pol__img">?</div>
            <figcaption><b>{v.name}</b><span>Верхнедонск</span><span>{v.addr.replace('Верхнедонск, ', '')} · {v.date}</span></figcaption>
          </figure>
        ))}
        {s !== 'lost' && (
          <figure class={`v2-pol v2-pol--him${unknown ? '' : ' v2-pol--caught'}`} style={{ '--r': '2deg' } as JSX.CSSProperties}>
            <span class="v2-pin v2-pin--red" />
            {unknown ? <div class="v2-pol__img v2-unknown">?</div> : <Mug k={6} cls="v2-pol__img" />}
            <figcaption>{unknown ? <><b>Он</b><span>один из {CASE.suspects}</span><span>уедет через {CASE.nights} ночей</span></> : <><b>{KILLER.short}</b><span>{KILLER.job}</span><span>задержан 18.11</span></>}</figcaption>
            {!unknown && <div class="lab-stamp v2-stamp">ПОЙМАН</div>}
          </figure>
        )}
        {s === 'lost' && <div class="lab-stamp v2-stamp v2-stamp--gone">УШЁЛ</div>}
      </div>

      {s === 'brief' && (
        <div class="v2-low">
          <div class="v2-col">
            {CASE.plot.map((l) => <p key={l}>{l}</p>)}
            <div class="v2-known"><h3>ЧТО ИЗВЕСТНО</h3><p>{CASE.known.text} <span class="ok">→ {CASE.known.layer}: <b>{CASE.known.trait}</b></span></p></div>
          </div>
          <div class="v2-col v2-col--side">
            <p>Подозреваемых <b>{CASE.suspects}</b> · Ночей <b>{CASE.nights}</b></p>
            <p>С собой <b>{CASE.loadout}</b></p>
            <Btn>ПОГРУЗИТЬСЯ ▶</Btn>
          </div>
        </div>
      )}
      {s === 'closed' && (
        <div class="v2-low v2-low--three">
          <div class="v2-col">
            <h3>ЗАКРЫТО</h3>
            <p>{KILLER.name}, {KILLER.job}. {KILLER.found}</p>
            <p class="v2-money">${REWARD.total}</p>
            <p class="dim small">{REWARD.formula}. Взяли по чутью — без улик Отдел платит гроши.</p>
          </div>
          <div class="v2-col"><h3>РАЗБОР</h3><Debrief compact /><p class="cy small v2-next">Открыто новое дело: {NEXT}</p></div>
          <div class="v2-col"><h3 class="cy">ВСПЫШКА ИНТУИЦИИ</h3><Perks cls="v2-perks" /><Btn>В ОФИС ▶</Btn></div>
        </div>
      )}
      {s === 'lost' && (
        <div class="v2-low v2-low--three">
          <div class="v2-col">
            <h3>ПРИОСТАНОВЛЕНО</h3>
            <p>Арестован не тот: {WRONG.name} Пока он сидел в камере, убийца уехал.</p>
            <p>Бюджет <b class="red">−${PENALTY}</b> · <span class="lab-stars">{stars(STARS.lost, STARS.max)}</span></p>
            <p class="dim small">Паника <Panic n={SERVICE_LOST.panic} max={SERVICE_LOST.panicMax} /> · служба №1: дело 1 из 6, упущено 1</p>
          </div>
          <div class="v2-col"><h3>РАЗБОР</h3><Debrief compact /></div>
          <div class="v2-col v2-wanted">
            <h3>РАЗЫСКИВАЕТСЯ</h3>
            <div class="v2-wanted__row"><Mug k={4} wanted /><div><b>{KILLER.name}</b><p class="dim small">{KILLER.job}. Установлен позже. Ещё вернётся.</p></div></div>
            <Btn kind="default">В ОФИС ▶</Btn>
          </div>
        </div>
      )}
    </div>
  );
}

// =====================================================================================
// V3 · ТЕРМИНАЛ: the case as a record in Department 60's machine.
// =====================================================================================
function V3(s: State) {
  const status = s === 'brief' ? 'ОТКРЫТО' : s === 'closed' ? 'ЗАКРЫТО' : 'ПРИОСТАНОВЛЕНО';
  return (
    <div class="v3">
      <div class="v3-win">
        <div class="v3-bar">
          <span>ОТДЕЛ 60 · КАРТОТЕКА</span>
          <span>ДЕЛО {CASE.num} «{CASE.title.toUpperCase()}»</span>
          <span class={`v3-status v3-status--${s}`}>■ {status}</span>
        </div>
        <div class="v3-body">
          <aside class="v3-side">
            <CasePhoto info={info} large />
            <dl>
              <dt>РАЙОН</dt><dd>{CASE.district}</dd>
              <dt>ОТКРЫТО</dt><dd>{CASE.opened}{s === 'closed' ? ' · закрыто 18.11' : s === 'lost' ? ' · приост. 20.11' : ''}</dd>
              <dt>ПОДОЗРЕВАЕМЫХ</dt><dd>{CASE.suspects}</dd>
              <dt>НОЧЕЙ</dt><dd>{CASE.nights}</dd>
              <dt>С СОБОЙ</dt><dd>{CASE.loadout}</dd>
            </dl>
          </aside>
          <main class="v3-main">
            {s === 'brief' && (
              <>
                <p class="v3-cmd">&gt; ПОТЕРПЕВШИЕ: {VICTIMS.length}</p>
                <div class="v3-rows">
                  {VICTIMS.map((v, i) => (
                    <div key={v.name} class="v3-row">
                      <span class="v3-n">0{i + 1}</span>
                      <Photo v={v} cls="v3-photo" k={5} />
                      <div><b>{v.name}, {v.age}</b><br /><span class="dim">{v.who} · {v.addr}</span><br />{v.found}<br /><span class="v3-detail">{v.detail}</span></div>
                      <span class="v3-date">{v.date}</span>
                    </div>
                  ))}
                </div>
                <p class="v3-cmd">&gt; ОБСТОЯТЕЛЬСТВА</p>
                {CASE.plot.map((l) => <p key={l} class="v3-p">{l}</p>)}
                <p class="v3-p v3-ok">ИЗВЕСТНО: {CASE.known.text} → {CASE.known.layer}: {CASE.known.trait}</p>
              </>
            )}
            {s === 'closed' && (
              <>
                <p class="v3-cmd">&gt; ЗАДЕРЖАН</p>
                <div class="v3-arrest">
                  <Mug k={5} />
                  <div><b class="v3-name">{KILLER.name}</b><br /><span class="dim">{KILLER.job}, {KILLER.height}</span><br />{KILLER.found}<p class="dim small v3-proof">{REWARD.proof}</p></div>
                  <div class="v3-money"><span class="dim">НАГРАДА</span><b>${REWARD.total}</b><span class="dim small">$1000 + $250 × 3 ночи</span></div>
                </div>
                <p class="v3-cmd">&gt; РАЗБОР</p>
                <Debrief />
                <p class="v3-cmd v3-cmd--cy">&gt; ВСПЫШКА ИНТУИЦИИ: ВЫБЕРИ ОДНУ</p>
                <Perks cls="v3-perks" />
              </>
            )}
            {s === 'lost' && (
              <>
                <p class="v3-cmd">&gt; ПОТЕРПЕВШИЕ: 3 → 5</p>
                <div class="v3-rows v3-rows--tight">
                  {VICTIMS.map((v, i) => <div key={v.name} class="v3-row"><span class="v3-n">0{i + 1}</span><Photo v={v} cls="v3-photo v3-photo--s" k={2} /><div>{v.name}, {v.age} <span class="dim">· {v.addr}</span></div><span class="v3-date">{v.date}</span></div>)}
                  {NEW_VICTIMS.map((v, i) => <div key={v.name} class="v3-row v3-new"><span class="v3-n">0{i + 4}</span><div class="lab-photo lab-photo--none v3-photo v3-photo--s">?</div><div>{v.name} <span>· {v.addr}</span></div><span class="v3-date">{v.date}</span></div>)}
                </div>
                <p class="v3-cmd">&gt; В РОЗЫСКЕ</p>
                <div class="v3-arrest">
                  <Mug k={4} wanted />
                  <div><b class="v3-name">{KILLER.name}</b><br /><span class="dim">{KILLER.job}</span><br />Арестован был {WRONG.name} — обвинение снято.</div>
                  <div class="v3-money v3-money--bad"><span class="dim">БЮДЖЕТ</span><b>−${PENALTY}</b><span class="lab-stars">{stars(STARS.lost, STARS.max)}</span></div>
                </div>
                <p class="v3-cmd">&gt; РАЗБОР</p>
                <Debrief compact />
              </>
            )}
          </main>
        </div>
        <div class="v3-foot">
          <span class="dim">{s === 'closed' ? <>Открыто новое дело: <b class="cy">{NEXT}</b></> : s === 'lost' ? <>Паника <Panic n={2} max={6} /> · служба №1: дело 1 из 6, упущено 1</> : '◀ В ОФИС'}</span>
          <Btn kind={s === 'lost' ? 'default' : 'danger'}>{s === 'brief' ? 'ПОГРУЗИТЬСЯ ▶' : 'В ОФИС ▶'}</Btn>
        </div>
      </div>
    </div>
  );
}

// =====================================================================================
// V4 · БУМАГА: a real manila folder on the desk, typed sheets, paper-clipped photos, stamps.
// =====================================================================================
function V4(s: State) {
  return (
    <div class="v4">
      <span class="v4-back">◀ В ОФИС</span>
      <div class={`v4-folder${s === 'lost' ? ' v4-folder--archive' : ''}`}>
        <div class="v4-label">ДЕЛО {CASE.num} · «{CASE.title.toUpperCase()}»</div>
        <div class="v4-sheet v4-sheet--a">
          <p class="v4-small">ОТДЕЛ 60 · СОВ. СЕКРЕТНО</p>
          <h1>«{CASE.title.toUpperCase()}»</h1>
          <p class="v4-small">{CASE.district} · открыто {CASE.opened}</p>
          <div class="v4-photo"><CasePhoto info={info} large /></div>
          {s === 'brief' && CASE.plot.map((l) => <p key={l}>{l}</p>)}
          {s === 'closed' && <><p><b>Задержан:</b> {KILLER.name}, {KILLER.job}.</p><p>{KILLER.found} Закрыто 18.11.</p></>}
          {s === 'lost' && <><p><b>Арестован ошибочно:</b> {WRONG.name}, {WRONG.job}.</p><p>Убийца — {KILLER.name}, {KILLER.job} — уехал. Ориентировка разослана.</p></>}
          {s === 'closed' && <div class="lab-stamp v4-stamp">ДЕЛО ЗАКРЫТО</div>}
          {s === 'lost' && <div class="lab-stamp v4-stamp v4-stamp--cold">ГЛУХАРЬ</div>}
        </div>
        <div class="v4-sheet v4-sheet--b">
          {s === 'brief' && (
            <>
              <p class="v4-small">ПОТЕРПЕВШИЕ</p>
              {VICTIMS.map((v, i) => (
                <div key={v.name} class="v4-victim">
                  <div class="v4-snap" style={{ '--r': `${[-4, 3, -2][i]}deg` } as JSX.CSSProperties}><span class="v4-clipper" /><Photo v={v} k={5} /></div>
                  <div>
                    <b>{v.name}, {v.age}</b>
                    <p>{v.who}, {v.addr}. {v.found}</p>
                    <p class="v4-hand">{v.detail}</p>
                  </div>
                </div>
              ))}
              <p class="v4-known">ИЗВЕСТНО: {CASE.known.text} <u>{CASE.known.layer}: {CASE.known.trait}</u></p>
            </>
          )}
          {s === 'closed' && (
            <>
              <p class="v4-small">РАПОРТ О ЗАКРЫТИИ</p>
              <div class="v4-mugrow"><div class="v4-mug"><span class="v4-clipper" /><Mug k={6} /></div>
                <div><p>Награда:</p><b class="v4-big">${REWARD.total}</b><p class="v4-small">$1000 + $250 × 3 ночи</p></div></div>
              <p class="v4-hand">Против него ничего — взяли по чутью. Отдел заплатил гроши.</p>
              <p class="v4-small">РАЗБОР</p>
              <Debrief />
            </>
          )}
          {s === 'lost' && (
            <>
              <p class="v4-small">ПОТЕРПЕВШИЕ — ДОПОЛНЕНИЕ</p>
              <ol class="v4-list">
                {VICTIMS.map((v) => <li key={v.name}>{v.name}, {v.age} — {v.date}</li>)}
                {NEW_VICTIMS.map((v) => <li key={v.name} class="is-new">{v.name} — {v.addr}, {v.date}</li>)}
              </ol>
              <div class="v4-clip"><b>ВЕЧЕРНИЙ ВЕСТНИК</b><p>УБИЙЦА ПОКИНУЛ ГОРОД. НОВЫЕ ЖЕРТВЫ — В ВЕРХНЕДОНСКЕ</p></div>
              <p>Бюджет урезан на <b>${PENALTY}</b>. Репутация: <span class="v4-stars">{stars(STARS.lost, STARS.max)}</span></p>
              <p class="v4-small">РАЗБОР</p>
              <Debrief />
            </>
          )}
        </div>
      </div>
      {s === 'closed' && (
        <div class="v4-side">
          <h3 class="cy">ВСПЫШКА ИНТУИЦИИ</h3>
          <Perks cls="v4-perks" />
          <p class="cy">Новое дело: {NEXT}</p>
        </div>
      )}
      {s === 'brief' && (
        <div class="v4-side">
          <p>Подозреваемых <b>{CASE.suspects}</b></p>
          <p>Ночей до отъезда <b>{CASE.nights}</b></p>
          <p>С собой <b>{CASE.loadout}</b></p>
        </div>
      )}
      {s === 'lost' && (
        <div class="v4-side">
          <div class="v4-wanted"><b>РАЗЫСКИВАЕТСЯ</b><Mug k={5} wanted /><p>{KILLER.name}</p><p class="small">{KILLER.job}, {KILLER.height}</p></div>
          <p>Паника <Panic n={2} max={6} /></p>
          <p class="small">Служба №1: дело 1 из 6 · упущено 1</p>
        </div>
      )}
      <div class="v4-go"><Btn kind={s === 'lost' ? 'default' : 'danger'}>{s === 'brief' ? 'ПОГРУЗИТЬСЯ ▶' : 'В ОФИС ▶'}</Btn></div>
    </div>
  );
}

export const VARIANTS: { id: string; title: string; render: (s: State) => JSX.Element }[] = [
  { id: '1', title: 'Папка: разворот, жертвы справа', render: V1 },
  { id: '2', title: 'Доска жертв: нитка к тому, кого не знаем', render: V2 },
  { id: '3', title: 'Терминал: запись в картотеке', render: V3 },
  { id: '4', title: 'Бумага: настоящая папка, печати', render: V4 },
];
