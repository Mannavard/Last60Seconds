import type { JSX } from 'preact';
import { caseById } from '../../src/data/cases';
import { CasePhoto } from '../../src/ui/components/CasePhoto';
import { CASE, KILLER, NEW_VICTIMS, NEXT, PENALTY, REWARD, SERVICE_LOST, STARS, stars, VICTIMS, WRONG } from '../case/data';
import { Btn, Clip, Debrief, Field, Mug, NoPhoto, Panic, Perks, Photo, Stamp } from './parts';

export type State = 'cover' | 'brief' | 'closed' | 'lost';
const info = caseById(1);
const rot = (d: number) => ({ '--r': `${d}deg` }) as JSX.CSSProperties;
const short = (n: string) => { const [a, b, c] = n.split(' '); return `${a} ${b[0]}. ${c ? `${c[0]}.` : ''}`; };

const Facts = () => (
  <p class="f-facts">Подозреваемых <b>{CASE.suspects}</b> · Ночей до отъезда <b>{CASE.nights}</b> · С собой <b>{CASE.loadout}</b></p>
);
const Back = () => <span class="f-back">◀ В ОФИС</span>;
const LostLine = () => (
  <p class="f-facts">Паника <Panic n={SERVICE_LOST.panic} max={SERVICE_LOST.panicMax} /> · служба №{SERVICE_LOST.number}: дело {SERVICE_LOST.cases} из {SERVICE_LOST.of}, упущено {SERVICE_LOST.lost}</p>
);
const Clipping = ({ cls = '' }: { cls?: string }) => (
  <div class={`f-news ${cls}`}>
    <b>ВЕЧЕРНИЙ ВЕСТНИК</b>
    <p>УБИЙЦА ПОКИНУЛ СОСНОВКУ. НОВЫЕ ЖЕРТВЫ — В ВЕРХНЕДОНСКЕ</p>
  </div>
);
const Wanted = ({ cls = '', k = 5 }: { cls?: string; k?: number }) => (
  <div class={`f-paper f-wanted ${cls}`}>
    <h4>ОРИЕНТИРОВКА</h4>
    <div class="f-wanted__row">
      <Mug k={k} wanted />
      <div>
        <p class="f-strong">{KILLER.name}</p>
        <p>{KILLER.job}, {KILLER.height}.</p>
        <p class="f-hand">Установлен после отъезда. Вернётся.</p>
      </div>
    </div>
  </div>
);
const Reward = () => (
  <div class="f-reward">
    <span>Премия</span><b>${REWARD.total}</b>
    <small>$1000 + $250 × 3 сэкономленные ночи</small>
  </div>
);

// =====================================================================================
// A · «ДЕЛО» С ЗАВЯЗКАМИ: the archive cardboard cover with its printed form, and the stitched sheets inside.
// =====================================================================================
function ACover({ s, cls = '' }: { s: State; cls?: string }) {
  return (
    <div class={`a-cover ${cls}`}>
      <p class="a-org">ОТДЕЛ 60 · БЮРО ПОСМЕРТНЫХ ПОКАЗАНИЙ</p>
      <Stamp cls="a-secret">СОВ. СЕКРЕТНО</Stamp>
      <p class="a-delo">Д Е Л О <span class="f-hand a-num">№ 1</span></p>
      <p class="a-nick f-pencil">«Плотник»</p>
      <Field label="По факту" hand>убийств, Сосновка, частный сектор</Field>
      <Field label="Потерпевшие" hand>
        {VICTIMS.map((v) => short(v.name)).join(', ')}
        {s === 'lost' && <span class="f-red"> + 2 (Верхнедонск)</span>}
      </Field>
      <Field label="Обвиняемый" hand={s === 'closed'}>{s === 'closed' ? KILLER.name : undefined}</Field>
      <div class="a-grid">
        <Field label="Начато" hand>{CASE.opened}</Field>
        <Field label={s === 'lost' ? 'Приостановлено' : 'Окончено'} hand>{s === 'closed' ? '18.11' : s === 'lost' ? '20.11' : undefined}</Field>
        <Field label="На" hand>{s === 'brief' || s === 'cover' ? '14' : '31'}<span class="f-field__tail">листах</span></Field>
        <Field label="Хранить" hand>постоянно</Field>
      </div>
      <div class="a-arch"><span>Ф. 60</span><span>Оп. 1</span><span>Д. 1</span></div>
      <div class="a-vol">ТОМ<br />1</div>
      <div class="a-sticker">Вещдоки — пакет № 1/1, камера хранения</div>
      <span class={`a-tie a-tie--top${s === 'closed' || s === 'lost' ? ' a-tie--knot' : ''}`} />
      <span class={`a-tie a-tie--bot${s === 'closed' || s === 'lost' ? ' a-tie--knot' : ''}`} />
      {s === 'closed' && <Stamp cls="a-big">ЗАКРЫТО</Stamp>}
      {s === 'lost' && <Stamp cls="a-big" color="blue">ГЛУХАРЬ</Stamp>}
    </div>
  );
}

function A(s: State) {
  if (s === 'cover') {
    return (
      <div class="a">
        <Back />
        <ACover s={s} cls="a-cover--solo" />
        <div class="f-rail f-rail--bottom"><Btn>ОТКРЫТЬ ДЕЛО ▶</Btn></div>
      </div>
    );
  }
  if (s === 'brief') {
    return (
      <div class="a">
        <Back />
        <div class="a-open">
          <div class="a-inner">
            <h4>ОПИСЬ ДОКУМЕНТОВ</h4>
            <table class="a-opis">
              <tbody>
                <tr><td>1</td><td>Постановление о возбуждении дела</td><td>1</td></tr>
                {VICTIMS.map((v, i) => <tr key={v.name}><td>{i + 2}</td><td>Протокол осмотра: {v.addr}</td><td>{2 + i * 3}–{4 + i * 3}</td></tr>)}
                <tr><td>5</td><td>Справка об орудии</td><td>11</td></tr>
                <tr><td>6</td><td>Список лиц для проверки ({CASE.suspects})</td><td>12–14</td></tr>
              </tbody>
            </table>
            <div class="a-photo" style={rot(-2)}><Clip /><CasePhoto info={info} large /></div>
            <p class="f-hand a-note">{CASE.plot[0]}</p>
          </div>
          <div class="a-sheets">
            <div class="f-paper a-sheet a-sheet--under" style={rot(1.6)} />
            <div class="f-paper a-sheet a-sheet--under2" style={rot(-0.8)} />
            <div class="f-paper a-sheet">
              <span class="a-holes" />
              <p class="f-lst">л. 2</p>
              <h4>СВЕДЕНИЯ О ПОТЕРПЕВШИХ</h4>
              {VICTIMS.map((v, i) => (
                <div key={v.name} class="a-victim">
                  <Photo v={v} k={5} />
                  <div>
                    <p class="f-strong">{i + 1}. {v.name}, {v.age} л.</p>
                    <p>{v.who}; {v.addr}. Обнаружен(а) {v.date}.</p>
                    <p>{v.found}</p>
                    <p class="f-hand">{v.detail}</p>
                  </div>
                </div>
              ))}
              <p class="a-known">УСТАНОВЛЕНО: {CASE.known.text} <u>Орудие — топор.</u></p>
            </div>
          </div>
        </div>
        <div class="f-foot"><Facts /><Btn>ПОГРУЗИТЬСЯ ▶</Btn></div>
      </div>
    );
  }
  return (
    <div class="a">
      <Back />
      <ACover s={s} cls="a-cover--side" />
      {s === 'closed' ? (
        <div class="f-paper a-concl" style={rot(1.5)}>
          <Clip cls="a-concl__clip" />
          <h4>ЗАКЛЮЧЕНИЕ</h4>
          <div class="a-concl__row">
            <Mug k={6} plate={`${CASE.num} · 18.11`} />
            <div>
              <p class="f-strong">Задержан: {KILLER.name}</p>
              <p>{KILLER.job}. {KILLER.found}</p>
              <Reward />
            </div>
          </div>
          <p class="f-hand">Против него ничего — взяли по чутью. Отдел заплатил гроши.</p>
          <h5>РАЗБОР</h5>
          <Debrief />
        </div>
      ) : (
        <div class="a-lostpile">
          <Wanted cls="a-wanted" />
          <Clipping cls="a-news" />
          <div class="f-paper a-memo" style={rot(-1)}>
            <h5>РАЗБОР</h5>
            <Debrief />
            <p class="a-memo__pen">Арестован ошибочно: {WRONG.name}, {WRONG.job}. Бюджет −${PENALTY}. Репутация <span class="f-stars">{stars(STARS.lost, STARS.max)}</span></p>
          </div>
        </div>
      )}
      <div class="f-rail">
        {s === 'closed' ? <><Perks /><p class="f-next">Открыто новое дело: <b>{NEXT}</b></p></> : <LostLine />}
        <Btn kind={s === 'lost' ? 'default' : 'danger'}>В ОФИС ▶</Btn>
      </div>
    </div>
  );
}

// =====================================================================================
// B · ПАПКА С РАЗДЕЛАМИ (murder book): a ring binder with tabbed sections.
// =====================================================================================
const TABS = ['ХРОНОЛОГИЯ', 'ПОТЕРПЕВШИЕ', 'ПОДОЗРЕВАЕМЫЕ', 'УЛИКИ'];
const CHRONO = [
  ['02.11', 'Ул. Лесная, 12 — Кольцова А. С. Нашла соседка.'],
  ['08.11', 'Ул. Садовая, 3 — Громов П. И. Нашёл почтальон.'],
  ['14.11', 'Ул. Сосновая, 27 — Лукина В. Н. Нашёл муж.'],
  ['15.11', 'Дело передано в Отдел 60. Составлен список: 12 человек.'],
];

function BTabs({ active, extra }: { active: string; extra?: [string, string] }) {
  return (
    <div class="b-tabs">
      {TABS.map((t, i) => <span key={t} class={`b-tab b-tab--${i}${t === active ? ' is-on' : ''}`}>{t}</span>)}
      {extra && <span class={`b-tab b-tab--${extra[1]} is-on`}>{extra[0]}</span>}
    </div>
  );
}

function B(s: State) {
  if (s === 'cover') {
    return (
      <div class="b">
        <Back />
        <div class="b-binder">
          <div class="b-spine"><span>ОТДЕЛ 60 · ДЕЛО №1 · «ПЛОТНИК»</span></div>
          <div class="b-front">
            <div class="b-sleeve">
              <p class="b-ins__org">ОТДЕЛ 60 · СЕРИЙНЫЕ УБИЙСТВА</p>
              <p class="b-ins__num">ДЕЛО № 1</p>
              <p class="b-ins__name">«ПЛОТНИК»</p>
              <p>{CASE.district}</p>
              <p>Потерпевших: 3 · открыто {CASE.opened}</p>
              <p class="b-ins__lead">Ведёт: детектив Отдела 60</p>
            </div>
            <Stamp cls="b-cstamp">ОСОБО ВАЖНОЕ</Stamp>
          </div>
          <div class="b-tabs b-tabs--cover">{TABS.map((t, i) => <span key={t} class={`b-tab b-tab--${i}`}>{t}</span>)}</div>
        </div>
        <div class="f-rail f-rail--bottom"><Btn>ОТКРЫТЬ ДЕЛО ▶</Btn></div>
      </div>
    );
  }
  const chrono = s === 'closed'
    ? [...CHRONO, ['16.11', 'Первая ночь в Сосновке.'], ['18.11', 'Задержан Рябинин Ф. Г., истопник. Изъят топор.']]
    : s === 'lost'
      ? [...CHRONO, ['20.11', `Арестован ${WRONG.name} — ошибочно. Убийца уехал.`], ['21.11', 'Верхнедонск, ул. Мира — неизвестная, ~30 лет.'], ['23.11', 'Верхнедонск, пер. Речной — Сазонов Г. А.']]
      : CHRONO;
  return (
    <div class="b">
      <Back />
      <div class="b-open">
        <div class="b-page b-page--l">
          <h4>ХРОНОЛОГИЯ</h4>
          {s === 'brief' && <div class="b-photo"><CasePhoto info={info} large /></div>}
          <ul class="b-chrono">
            {chrono.map(([d, t], i) => <li key={d + t} class={i >= CHRONO.length ? (s === 'lost' && i > CHRONO.length ? 'is-bad' : 'is-new') : ''}><b>{d}</b><span>{t}</span></li>)}
          </ul>
          {s === 'brief' && <p class="f-hand b-plot">{CASE.plot[1]}</p>}
          {s !== 'brief' && (
            <div class="b-mini">
              {VICTIMS.map((v) => <figure key={v.name}><Photo v={v} k={4} /><figcaption>{short(v.name)}</figcaption></figure>)}
              {s === 'lost' && NEW_VICTIMS.map((v) => <figure key={v.name} class="is-new"><NoPhoto /><figcaption>{v.date} Верхнедонск</figcaption></figure>)}
            </div>
          )}
        </div>
        <div class="b-rings"><i /><i /><i /></div>
        <div class="b-page b-page--r">
          {s === 'brief' && (
            <>
              <h4>ПОТЕРПЕВШИЕ</h4>
              {VICTIMS.map((v) => (
                <div key={v.name} class="b-victim">
                  <Photo v={v} k={5} />
                  <div>
                    <p class="f-strong">{v.name}, {v.age}</p>
                    <p class="f-dim">{v.who} · {v.addr}</p>
                    <p>{v.found}</p>
                    <p class="f-hand">{v.detail}</p>
                  </div>
                  <span class="b-date">{v.date}</span>
                </div>
              ))}
              <p class="b-known"><b>Известно:</b> {CASE.known.text} → <u>Оружие: Топор</u></p>
            </>
          )}
          {s === 'closed' && (
            <>
              <h4 class="b-h-red">ЗАКЛЮЧЕНИЕ</h4>
              <div class="b-arrest">
                <Mug k={6} plate={`${CASE.num} · 18.11`} />
                <div>
                  <p class="f-strong">{KILLER.name}</p>
                  <p class="f-dim">{KILLER.job}, {KILLER.height}</p>
                  <p>{KILLER.found}</p>
                  <Reward />
                </div>
              </div>
              <p class="f-hand">Против него ничего — взяли по чутью.</p>
              <h5>РАЗБОР</h5>
              <Debrief />
              <Stamp cls="b-pstamp">ЗАКРЫТО</Stamp>
            </>
          )}
          {s === 'lost' && (
            <>
              <h4 class="b-h-violet">ПРИОСТАНОВЛЕНО</h4>
              <Wanted cls="b-wanted" k={4} />
              <Clipping cls="b-news" />
              <h5>РАЗБОР</h5>
              <Debrief />
            </>
          )}
        </div>
        <BTabs active={s === 'brief' ? 'ПОТЕРПЕВШИЕ' : ''} extra={s === 'closed' ? ['ЗАКЛЮЧЕНИЕ', 'red'] : s === 'lost' ? ['ПРИОСТАНОВЛЕНО', 'violet'] : undefined} />
      </div>
      {s === 'brief' && <div class="f-foot"><Facts /><Btn>ПОГРУЗИТЬСЯ ▶</Btn></div>}
      {s === 'closed' && <div class="f-foot b-foot"><Perks cls="f-perks--row" /><div class="b-foot__go"><p class="f-next">Новое дело: <b>{NEXT}</b></p><Btn>В ОФИС ▶</Btn></div></div>}
      {s === 'lost' && <div class="f-foot"><p class="f-facts">Бюджет <b class="f-red">−${PENALTY}</b> · репутация <span class="f-stars">{stars(STARS.lost, STARS.max)}</span> · паника <Panic n={2} max={6} /></p><Btn kind="default">В ОФИС ▶</Btn></div>}
    </div>
  );
}

// =====================================================================================
// C · МАНИЛЬСКАЯ ПАПКА: a tabbed manila folder, label sticker, routing box; photos clipped inside.
// =====================================================================================
function CCover({ s, cls = '' }: { s: State; cls?: string }) {
  return (
    <div class={`c-cover ${cls}`}>
      <span class="c-tabtop">1 · ПЛОТНИК</span>
      <div class="c-label">
        <p class="c-label__num">ДЕЛО № 1–60</p>
        <p class="c-label__name">«ПЛОТНИК»</p>
        <p>Вид: убийство, серия · жертв: {s === 'lost' ? <b class="f-red">5</b> : 3}</p>
        <p>{CASE.district}</p>
      </div>
      <table class="c-route">
        <thead><tr><th>Дата</th><th>Откуда</th><th>Кому</th></tr></thead>
        <tbody>
          <tr><td>15.11</td><td>Сосновский РОВД</td><td>Отдел 60</td></tr>
          <tr><td class="f-hand">{s === 'closed' ? '18.11' : s === 'lost' ? '20.11' : ''}</td><td class="f-hand">{s === 'closed' || s === 'lost' ? 'Отдел 60' : ''}</td><td class="f-hand">{s === 'closed' ? 'Прокуратура' : s === 'lost' ? 'Архив' : ''}</td></tr>
        </tbody>
      </table>
      <Stamp cls="c-vazhno">УБИЙСТВО</Stamp>
      <div class="c-sticky f-hand">Три дома за две недели. Двери целы. Взять до отъезда! — Х.</div>
      <span class="c-ring" />
      {s === 'closed' && <Stamp cls="c-big">ДЕЛО ЗАКРЫТО</Stamp>}
      {s === 'lost' && <Stamp cls="c-big" color="violet">НЕ РАСКРЫТО</Stamp>}
      {s === 'closed' && <div class="c-mugclip" style={rot(4)}><Clip /><Mug k={5} /><p>{KILLER.short}</p></div>}
    </div>
  );
}

function C(s: State) {
  if (s === 'cover') {
    return (
      <div class="c">
        <Back />
        <CCover s={s} cls="c-cover--solo" />
        <div class="f-rail f-rail--bottom"><Btn>ОТКРЫТЬ ДЕЛО ▶</Btn></div>
      </div>
    );
  }
  if (s === 'brief') {
    return (
      <div class="c">
        <Back />
        <div class="c-open">
          <span class="c-tabtop c-tabtop--open">1 · ПЛОТНИК</span>
          <div class="c-flap">
            <div class="c-scene" style={rot(-1.5)}><Clip /><CasePhoto info={info} large /></div>
            {VICTIMS.map((v, i) => (
              <figure key={v.name} class={`c-pol c-pol--${i}`} style={rot([-5, 3, -2][i])}>
                <Clip />
                <Photo v={v} k={9} />
                <figcaption>{short(v.name)}, {v.age}<br /><span>{v.date}</span></figcaption>
              </figure>
            ))}
          </div>
          <div class="c-fold" />
          <div class="c-right">
            <span class="c-prong" />
            <div class="f-paper c-sheet">
              <h4>СПРАВКА ПО ДЕЛУ</h4>
              {CASE.plot.map((l) => <p key={l}>{l}</p>)}
              <ol class="c-list">
                {VICTIMS.map((v) => <li key={v.name}><b>{v.date}</b> {v.name}, {v.age}, {v.who}. {v.found} <i class="f-hand">{v.detail}</i></li>)}
              </ol>
              <p class="c-known">ИЗВЕСТНО: {CASE.known.text} <u>Оружие — топор.</u></p>
            </div>
          </div>
        </div>
        <div class="f-foot"><Facts /><Btn>ПОГРУЗИТЬСЯ ▶</Btn></div>
      </div>
    );
  }
  return (
    <div class="c">
      <Back />
      {s === 'lost' && <div class="c-box"><span>АРХИВ · ПРИОСТАНОВЛЕННЫЕ</span></div>}
      <CCover s={s} cls={`c-cover--side${s === 'lost' ? ' c-cover--sink' : ''}`} />
      {s === 'closed' ? (
        <div class="f-paper c-report" style={rot(-1.2)}>
          <h4>РАПОРТ О ЗАКРЫТИИ</h4>
          <p>Задержан <b>{KILLER.name}</b>, {KILLER.job}. {KILLER.found}</p>
          <Reward />
          <p class="f-hand">Против него ничего — взяли по чутью.</p>
          <h5>РАЗБОР</h5>
          <Debrief />
        </div>
      ) : (
        <div class="c-lostside">
          <Clipping />
          <Wanted k={4} />
          <div class="f-paper c-report c-report--lost" style={rot(1)}><h5>РАЗБОР</h5><Debrief /></div>
        </div>
      )}
      <div class="f-rail">
        {s === 'closed' ? <><Perks /><p class="f-next">Открыто новое дело: <b>{NEXT}</b></p></> : <><p class="f-facts">Бюджет <b class="f-red">−${PENALTY}</b> · <span class="f-stars">{stars(STARS.lost, STARS.max)}</span></p><LostLine /></>}
        <Btn kind={s === 'lost' ? 'default' : 'danger'}>В ОФИС ▶</Btn>
      </div>
    </div>
  );
}

// =====================================================================================
// D · ПАКЕТ ВЕЩДОКОВ: a kraft evidence envelope with the transfer form, sealed with tape; its contents laid out.
// =====================================================================================
function DEnvelope({ s, cls = '' }: { s: State; cls?: string }) {
  const rows: [string, string, string][] = [['14.11', 'Сосн. РОВД', 'эксперт Лаптев']];
  rows.push(['15.11', 'эксп. Лаптев', 'Отдел 60']);
  if (s === 'closed') rows.push(['18.11', 'Отдел 60', 'Прокуратура']);
  if (s === 'lost') rows.push(['20.11', 'Отдел 60', 'Архив, стелл. 4']);
  return (
    <div class={`d-env ${cls}`}>
      <div class={`d-flap${s === 'brief' ? ' d-flap--open' : ''}`} />
      {s !== 'brief' && <div class={`d-tape${s === 'cover' ? '' : ' d-tape--new'}`}><span>{s === 'cover' ? 'ВЕЩДОК · НЕ ВСКРЫВАТЬ' : s === 'closed' ? 'ОПЕЧАТАНО 18.11' : 'ОПЕЧАТАНО 20.11'}</span><i class="f-hand">подп.</i></div>}
      <div class="d-form">
        <p class="d-title">ВЕЩЕСТВЕННЫЕ ДОКАЗАТЕЛЬСТВА</p>
        <p class="d-sub">ОТДЕЛ 60 · ПАКЕТ № 1/1</p>
        <Field label="Дело" hand>№ 1 «Плотник»</Field>
        <Field label="Где изъято" hand>Сосновка: Лесная 12, Садовая 3, Сосновая 27</Field>
        <Field label="Содержимое" hand>{s === 'closed' ? 'фото (3), щепки (3 пак.), топор' : 'фото потерпевших (3), щепки с порогов (3 пак.)'}</Field>
        <table class="d-chain">
          <thead><tr><th>Дата</th><th>Передал</th><th>Принял</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i} class="f-hand">{c}</td>)}</tr>)}
            {rows.length < 4 && Array.from({ length: 4 - rows.length }, (_, i) => <tr key={`e${i}`}><td /><td /><td /></tr>)}
          </tbody>
        </table>
      </div>
      {s === 'closed' && <Stamp cls="d-big">ДЕЛО ЗАКРЫТО</Stamp>}
      {s === 'lost' && <Stamp cls="d-big" color="violet">ПРИОСТАНОВЛЕНО</Stamp>}
    </div>
  );
}

const Chips = ({ n = 7 }: { n?: number }) => (
  <span class="d-chips">{Array.from({ length: n }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 70 + 6}%`, top: `${(i * 53) % 60 + 14}%`, transform: `rotate(${(i * 41) % 90}deg)` }} />)}</span>
);

function D(s: State) {
  if (s === 'cover') {
    return (
      <div class="d">
        <Back />
        <DEnvelope s={s} cls="d-env--solo" />
        <div class="f-rail f-rail--bottom"><Btn>ВСКРЫТЬ ПАКЕТ ▶</Btn></div>
      </div>
    );
  }
  if (s === 'brief') {
    return (
      <div class="d">
        <Back />
        <DEnvelope s={s} cls="d-env--small" />
        {VICTIMS.map((v, i) => (
          <figure key={v.name} class={`d-pol d-pol--${i}`} style={rot([-6, 4, -2][i])}>
            <Photo v={v} k={9} />
            <figcaption><b>{v.name.split(' ').slice(0, 2).join(' ')}, {v.age}</b><span>{v.who}</span><span>{v.addr} · {v.date}</span><i class="f-hand">{v.detail}</i></figcaption>
          </figure>
        ))}
        {VICTIMS.map((v, i) => (
          <div key={v.addr} class={`d-bag d-bag--${i}`} style={rot([8, -5, 3][i])}>
            <span class="d-bag__zip" /><Chips />
            <span class="d-bag__tag">щепки · {v.addr}</span>
          </div>
        ))}
        <div class="f-paper d-card" style={rot(1.5)}>
          <h4>СОПРОВОДИТЕЛЬНАЯ</h4>
          {CASE.plot.map((l) => <p key={l}>{l}</p>)}
          <p class="d-known">Эксперт: {CASE.known.text} <u>Орудие — топор.</u></p>
        </div>
        <div class="f-foot d-foot"><Facts /><Btn>ПОГРУЗИТЬСЯ ▶</Btn></div>
      </div>
    );
  }
  return (
    <div class="d">
      <Back />
      <DEnvelope s={s} cls="d-env--side" />
      {s === 'closed' ? (
        <>
          <div class="d-bag d-bag--axe" style={rot(-8)}>
            <span class="d-bag__zip" /><span class="d-axe"><i class="d-axe__head" /><i class="d-axe__handle" /></span>
            <span class="d-bag__tag">топор · изъят у {short(KILLER.name)}</span>
          </div>
          <div class="f-paper d-result" style={rot(1.2)}>
            <h4>ПРОТОКОЛ ЗАДЕРЖАНИЯ</h4>
            <div class="d-result__row"><Mug k={5} plate="18.11" /><div><p class="f-strong">{KILLER.name}</p><p>{KILLER.job}, {KILLER.height}.</p><Reward /></div></div>
            <h5>РАЗБОР</h5>
            <Debrief />
          </div>
        </>
      ) : (
        <div class="d-lostside">
          <Wanted k={4} />
          <div class="f-paper d-req" style={rot(-1.5)}>
            <h5>ЗАПРОС № 214</h5>
            <p>В Верхнедонский РОВД: два убийства 21.11 и 23.11, почерк совпадает. Прошу сообщить при задержании.</p>
          </div>
          <div class="f-paper d-req" style={rot(1)}><h5>РАЗБОР</h5><Debrief /></div>
        </div>
      )}
      <div class="f-rail">
        {s === 'closed' ? <><Perks /><p class="f-next">Открыто новое дело: <b>{NEXT}</b></p></> : <><p class="f-facts">Бюджет <b class="f-red">−${PENALTY}</b> · <span class="f-stars">{stars(STARS.lost, STARS.max)}</span></p><LostLine /></>}
        <Btn kind={s === 'lost' ? 'default' : 'danger'}>В ОФИС ▶</Btn>
      </div>
    </div>
  );
}

// =====================================================================================
// E · СТОЛ: the folder lies on the detective's desk under the lamp. Reward and reprimand are papers too.
// =====================================================================================
function EFolder({ s, cls = '' }: { s: State; cls?: string }) {
  return (
    <div class={`e-folder ${cls}`}>
      <div class="e-folder__label">
        <p>ОТДЕЛ 60</p>
        <b>ДЕЛО № 1</b>
        <span class="f-pencil">«Плотник»</span>
      </div>
      <span class="e-string" />
      {s === 'closed' && <Stamp cls="e-big">ЗАКРЫТО</Stamp>}
      {s === 'lost' && <Stamp cls="e-big" color="blue">ГЛУХАРЬ</Stamp>}
    </div>
  );
}

function E(s: State) {
  const desk = (
    <>
      <span class="e-cup" />
      <span class="e-pen" />
      <span class="e-ring" />
    </>
  );
  if (s === 'cover') {
    return (
      <div class="e">
        <Back />
        <div class="e-desk">{desk}<EFolder s={s} cls="e-folder--center" />
          <div class="f-paper e-note" style={rot(-4)}><p class="f-hand">Сосновка. Три дома.<br />Сосед ничего не слышал.<br />— Х.</p></div>
        </div>
        <div class="f-rail f-rail--bottom"><Btn>ОТКРЫТЬ ДЕЛО ▶</Btn></div>
      </div>
    );
  }
  if (s === 'brief') {
    return (
      <div class="e">
        <Back />
        <div class="e-desk">{desk}
          <div class="e-open">
            <div class="e-open__l">
              <div class="e-scene" style={rot(-1)}><CasePhoto info={info} large /></div>
              {CASE.plot.map((l) => <p key={l}>{l}</p>)}
              <p class="e-known">{CASE.known.text} <u>Оружие — топор.</u></p>
            </div>
            <div class="e-open__r">
              <h4>ПОТЕРПЕВШИЕ</h4>
              {VICTIMS.map((v) => (
                <p key={v.name} class="e-row"><b>{v.date}</b> {v.name}, {v.age}. {v.found}</p>
              ))}
            </div>
          </div>
          {VICTIMS.map((v, i) => (
            <figure key={v.name} class={`e-pol e-pol--${i}`} style={rot([7, -4, 10][i])}>
              <Photo v={v} k={8} />
              <figcaption class="f-hand">{short(v.name)} · {v.date}</figcaption>
            </figure>
          ))}
        </div>
        <div class="f-foot"><Facts /><Btn>ПОГРУЗИТЬСЯ ▶</Btn></div>
      </div>
    );
  }
  return (
    <div class="e">
      <Back />
      <div class="e-desk">{desk}
        {s === 'closed' ? (
          <>
            <div class="e-stack"><i /><i /><span>ЗАКРЫТЫЕ</span></div>
            <EFolder s={s} cls="e-folder--stack" />
            <div class="e-env" style={rot(-6)}>
              <p>ОТДЕЛ 60 · ПРЕМИЯ</p>
              <b>${REWARD.total}</b>
              <small>$1000 + $250 × 3 ночи</small>
            </div>
            <div class="f-paper e-card" style={rot(2)}>
              <h5>РАЗБОР · {KILLER.short}, {KILLER.job}</h5>
              <Debrief />
              <p class="f-hand">Взяли по чутью — улик против него не было.</p>
            </div>
          </>
        ) : (
          <>
            <div class="e-box"><span>НЕРАСКРЫТЫЕ</span></div>
            <EFolder s={s} cls="e-folder--box" />
            <Clipping cls="e-news" />
            <div class="f-paper e-memo" style={rot(3)}>
              <h5>ВЫГОВОР</h5>
              <p>Арестован ошибочно {WRONG.name} Бюджет отдела урезан на <b>${PENALTY}</b>.</p>
              <p class="f-hand">— полк. Харрис</p>
            </div>
            <Wanted cls="e-wanted" k={4} />
          </>
        )}
      </div>
      <div class="f-rail f-rail--e">
        {s === 'closed' ? <><Perks /><p class="f-next">Открыто новое дело: <b>{NEXT}</b></p></> : <><div class="f-paper e-deb"><h5>РАЗБОР</h5><Debrief /></div><LostLine /></>}
        <Btn kind={s === 'lost' ? 'default' : 'danger'}>В ОФИС ▶</Btn>
      </div>
    </div>
  );
}

export const VARIANTS: { id: string; title: string; render: (s: State) => JSX.Element }[] = [
  { id: 'a', title: '«Дело» с завязками: архивная обложка, подшитые листы', render: A },
  { id: 'b', title: 'Папка с разделами (murder book): кольца и закладки', render: B },
  { id: 'c', title: 'Манильская папка: ярлык, маршрут, фото на скрепках', render: C },
  { id: 'd', title: 'Пакет вещдоков: бланк передачи, лента, содержимое на столе', render: D },
  { id: 'e', title: 'Стол: папка под лампой, премия и выговор — тоже бумаги', render: E },
];
