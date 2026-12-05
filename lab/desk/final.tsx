/**
 * Final proposals for the two post-case screens after «Дело»:
 *  F-итог  — the world tells what happened (newspaper + envelope or reprimand on the desk),
 *            the panel on the right counts the player's result line by line.
 *  F-вспышка — three cards, no icons; colour says day work (interrogations) or night work (the dive),
 *            and each card names the moment of this case it grew from.
 * The reveal runs on a clock; ?t=<ms> freezes it at that moment (for screenshots).
 */
import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { caseById, TRAINING_CASE } from '../../src/data/cases';
import { CasePhoto } from '../../src/ui/components/CasePhoto';
import { Btn, Mug, Stamp } from '../folder/parts';
import { KILLER, PAY, PENALTY, PERKS, STARS } from './data';
import { Desk, info, Pips, rot } from './screens';

type End = 'closed' | 'lost';

const frozen = new URLSearchParams(location.search).get('t');
/** Milliseconds since the screen opened (or the frozen moment). */
function useClock(): number {
  const [t, setT] = useState(frozen ? +frozen : 0);
  useEffect(() => {
    if (frozen) return;
    const start = Date.now();
    const id = setInterval(() => setT(Date.now() - start), 40);
    return () => clearInterval(id);
  }, []);
  return t;
}
const on = (t: number, at: number) => (t >= at ? ' is-in' : '');

/** When each line of the result appears. */
const AT = { r1: 500, r2: 1300, r3: 2100, sum: 500, rep: 3000, panic: 4700, next: 5200, go: 5800 };
const STEP = 450;
const ease = (t: number, at: number) => Math.max(0, Math.min(1, (t - at) / STEP));

/** The running total follows the rows: each row changes it as it appears, so every step reads. */
function runningTotal(t: number, ok: boolean): number {
  if (!ok) return Math.round(ease(t, AT.r1) * PENALTY);
  const a = PAY.base, b = PAY.base + PAY.perNight * PAY.saved, c = PAY.total;
  if (t < AT.r2) return Math.round(ease(t, AT.r1) * a);
  if (t < AT.r3) return Math.round(a + ease(t, AT.r2) * (b - a));
  return Math.round(b + ease(t, AT.r3) * (c - b));
}

/** The evening paper: a real front page — masthead, lead story over two columns with a halftone photo, short items on the side. */
const Paper = ({ end }: { end: End }) => {
  const ok = end === 'closed';
  return (
    <div class="np" style={rot(-1.5)}>
      <header class="np-mast">
        <p class="np-mast__ears"><span>ВЕЧЕРНИЙ ВЫПУСК</span><span>ГОРОДСКАЯ ГАЗЕТА</span></p>
        <h1 class="np-mast__name">ВЕЧЕРНИЙ ВЕСТНИК</h1>
        <p class="np-mast__line"><span>Пятница, 19 ноября</span><span>Выпуск № 214</span><span>Дождь, +4°</span></p>
      </header>
      <div class="np-grid">
        <article class="np-lead">
          <p class="np-kicker">{ok ? 'СОСНОВКА · ПРОИСШЕСТВИЯ' : 'СОСНОВКА · ВЕРХНЕДОНСК'}</p>
          <h2 class="np-head">{ok ? '«ПЛОТНИК» ЗА РЕШЁТКОЙ' : 'УБИЙЦА ПОКИНУЛ СОСНОВКУ'}</h2>
          <p class="np-deck">{ok ? 'Три недели страха закончились арестом в котельной' : 'Пока в камере сидел невиновный, «Плотник» нашёл новый город'}</p>
          <div class="np-body">
          <figure class="np-photo">
            {ok ? <Mug k={5} cls="np-photo__mug" /> : <div class="np-photo__art"><CasePhoto info={info} /></div>}
            <figcaption>{ok ? 'Задержанный при доставке в отдел.' : 'Дом на ул. Лесной, где всё началось.'}</figcaption>
          </figure>
          <div class="np-cols">
            {ok ? (
              <>
                <p>В Сосновке задержан истопник городской котельной. При обыске у него изъят топор со следами смолы.</p>
                <p>Пять домов за три недели — и ни одной взломанной двери. Жители частного сектора впервые за месяц не запирают калитки на ночь.</p>
                <p>В отделе от подробностей отказались: «Следствие продолжается».</p>
              </>
            ) : (
              <>
                <p>Задержанный по делу сторож склада отпущен: в ночь на 21 ноября в Верхнедонске найдена новая жертва, почерк тот же.</p>
                <p>Ещё одна — двумя днями позже. Двери целы, на пороге щепки.</p>
                <p>Отдел от комментариев отказался. Жители Сосновки по-прежнему запирают калитки.</p>
              </>
            )}
          </div>
          </div>
          <section class="np-second">
            <h3>ЗИМА БЛИЗКО: КОТЕЛЬНЫЕ ПЕРЕХОДЯТ НА НОЧНОЙ РЕЖИМ</h3>
            <div class="np-cols np-cols--2">
              <p>С понедельника три городские котельные работают круглосуточно. Жалобы на холодные батареи принимают по телефону диспетчерской.</p>
              <p>Управа просит жителей частного сектора проверить печи и дымоходы до первых морозов.</p>
            </div>
          </section>
        </article>
        <aside class="np-side">
          <section><h4>ГОРОД</h4><p>Мост на Заводской закрыт на ремонт до конца месяца. Объезд — через рынок.</p></section>
          <section><h4>ПОГОДА</h4><p>Дожди до понедельника. Ночью до +1°, ветер северный.</p></section>
          <section><h4>ОБЪЯВЛЕНИЯ</h4><p>Сдаётся комната, ул. Садовая. Тихим.</p><p>Куплю пишущую машинку. Спросить Марту.</p><p>Пропал рыжий кот, ул. Полевая.</p></section>
        </aside>
      </div>
      <i class="np-fold" />
    </div>
  );
};

/** The star that changed blinks four times, then settles: lit if earned, dark if lost. */
const BLINK = { half: 180, times: 4 };
const Stars = ({ t, n, was }: { t: number; n: number; was: number }) => {
  const since = t - AT.rep;
  const blinking = since >= 0 && since < BLINK.half * 2 * BLINK.times;
  const settled = since >= BLINK.half * 2 * BLINK.times;
  return (
    <b class="k-stars z-stars">
      {Array.from({ length: STARS.max }, (_, i) => {
        const changed = i >= Math.min(n, was) && i < Math.max(n, was);
        const lit = changed
          ? settled ? n > was : blinking ? Math.floor(since / BLINK.half) % 2 === 0 : n < was
          : i < Math.min(n, was);
        return <i key={i} class={`${lit ? 'on' : ''}${changed && blinking ? ' is-blink' : ''}${changed && settled ? ' is-set' : ''}`}>{lit ? '★' : '☆'}</i>;
      })}
    </b>
  );
};

const Result = (end: End) => () => {
  const t = useClock();
  const ok = end === 'closed';
  const sum = runningTotal(t, ok);
  const dropping = ok && t >= AT.r3 && t < AT.r3 + STEP + 300;
  return (
    <div class="k">
      <Desk>
        <Paper end={end} />
      </Desk>
      <div class="z-side">
        <h3 class="k-side__h">{ok ? 'ИТОГ ДЕЛА №1' : 'ИТОГ ДЕЛА №1 · УПУЩЕН'}</h3>
        <div class="z-money">
          {ok ? (
            <>
              <p class={`z-row${on(t, AT.r1)}`}><span>Премия Отдела 60 за поимку</span><b>${PAY.base}</b></p>
              <p class={`z-row${on(t, AT.r2)}`}><span>Сэкономлено ночей: {PAY.saved} × ${PAY.perNight}</span><b>+${PAY.perNight * PAY.saved}</b></p>
              <p class={`z-row is-bad${on(t, AT.r3)}`}><span>Доказательств 0 из 3 — суд сомневается</span><b>× 0.3</b></p>
            </>
          ) : (
            <>
              <p class={`z-row is-bad${on(t, AT.r1)}`}><span>Выговор: арестован невиновный</span><b>−${PENALTY}</b></p>
              <p class={`z-row is-bad${on(t, AT.r2)}`}><span>Убийца уехал: новые жертвы</span><b>+2</b></p>
            </>
          )}
          <p class={`z-row z-sum${ok ? '' : ' is-bad'}${dropping ? ' is-drop' : ''}${on(t, AT.sum)}`}><span>{ok ? 'На счёт' : 'Со счёта'}</span><b>{ok ? '' : '−'}${sum}</b></p>
        </div>
        <div class="z-stand">
          <p class={`z-row${on(t, AT.rep)}`}><span>Репутация</span><Stars t={t} n={ok ? STARS.closed : STARS.lost} was={ok ? STARS.closed - 1 : STARS.lost + 1} /></p>
          <p class={`z-row${on(t, AT.panic)}`}><span>Паника в городе</span>{ok ? <em class="z-calm">спокойно</em> : <Pips n={t >= AT.panic + 400 ? 2 : 0} max={6} cls="k-pips--red" />}</p>
        </div>
        {ok ? (
          <div class={`z-next${on(t, AT.next)}`}><CasePhoto info={caseById(2)} /><div><p class="k-small k-small--cy">НОВОЕ ДЕЛО</p><p class="z-next__t">№2 «Тихий сосед»</p><p class="z-next__s">Многоэтажки на Заводской</p></div></div>
        ) : (
          <div class={`z-next z-next--bad${on(t, AT.next)}`}><Mug k={3} wanted /><div><p class="k-small k-small--red">В РОЗЫСКЕ</p><p class="z-next__t">{KILLER.name.split(' ').slice(0, 2).join(' ')}</p><p class="z-next__s">последний след — Верхнедонск</p></div></div>
        )}
        <div class={`z-go${on(t, AT.go)}`}><Btn kind="default">ДАЛЕЕ ▶</Btn></div>
      </div>
    </div>
  );
};

/** Which part of the job each card belongs to, and the moment of this case it came from. */
const PERK_SRC = [
  { work: 'day', tag: 'ДЕНЬ · ДОПРОСЫ', from: 'Допрос Мельникова: он замкнулся на втором вопросе.' },
  { work: 'night', tag: 'НОЧЬ · ПОГРУЖЕНИЕ', from: 'Ночь 1, дом Шиловой: не хватило пары секунд.' },
  { work: 'night', tag: 'НОЧЬ · ПОГРУЖЕНИЕ', from: 'Ночь 2, дом Кольцовой: успел увидеть только топор.' },
] as const;

const Flash = () => {
  const t = useClock();
  return (
    <div class="k k-void k-void--violet">
      <div class="k-flash">
        <h2 class={`k-flash__h z-flash__h${on(t, 0)}`}>ВСПЫШКА ИНТУИЦИИ</h2>
        <div class="k-flash__cards z-cards">
          {PERKS.map((p, i) => (
            <button key={p.name} type="button" class={`z-perk z-perk--${PERK_SRC[i].work}${on(t, 400 + i * 250)}`}>
              <span class="z-perk__tag">{PERK_SRC[i].tag}</span>
              <b>{p.name}</b>
              <span class="z-perk__desc">{p.desc}</span>
              <span class="z-perk__from">{PERK_SRC[i].from}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

/** One folder on the cases desk. */
interface Folder { id: number; kind: 'story' | 'training' | 'revenge'; state: 'new' | 'retry' | 'closed' }
const caseOf = (f: Folder) => (f.kind === 'training' ? TRAINING_CASE : caseById(f.id));
const titleOf = (f: Folder) => caseOf(f).title;
const numOf = (f: Folder) => (f.kind === 'training' ? 'УЧЕБНОЕ ДЕЛО' : f.kind === 'revenge' ? `ДЕЛО №${f.id} · ВОЗВРАЩЕНИЕ` : `ОТДЕЛ 60 · ДЕЛО №${f.id}`);
const tabOf = (f: Folder) => (f.kind === 'training' ? 'УЧЕБНОЕ' : `${f.id} · ${caseOf(f).title.toUpperCase()}`);

/** A case in work: the big open-able folder on the left. */
const WorkFolder = ({ f, under }: { f: Folder; under?: boolean }) => {
  const c = caseOf(f);
  return (
    <div class={`cl-work cl--${f.kind}${under ? ' is-under' : ''}`} style={rot(under ? 3 : -2)}>
      <span class="cl-tab">{tabOf(f)}</span>
      {/* Under another folder only its tab shows. */}
      {!under && <>
      <div class="cl-label">
        <p class="cl-num">{numOf(f)}</p>
        <p class="cl-name">«{titleOf(f).toUpperCase()}»</p>
        <p class="cl-dist">{c.district}</p>
      </div>
      <div class="cl-photo">{f.kind === 'revenge' ? <Mug k={5} wanted /> : <CasePhoto info={c} />}</div>
      {f.kind === 'revenge' ? <Stamp color="red" cls="cl-stamp">ВЕРНУЛСЯ</Stamp>
        : f.state === 'retry' ? <Stamp color="blue" cls="cl-stamp">ПОВТОРНО</Stamp>
        : <Stamp color={f.kind === 'training' ? 'blue' : 'red'} cls="cl-stamp">НОВОЕ</Stamp>}
      </>}
    </div>
  );
};

/** A closed case on the shelf: small, stamped; it can still be opened again. */
const ShelfFolder = ({ f, i }: { f: Folder; i: number }) => {
  const c = caseOf(f);
  return (
    <div class={`cl-mini cl--${f.kind}`} style={rot([-2, 1.5, -1, 2, 1, -1.5, 2.5, -2.5][i % 8])}>
      <span class="cl-mini__tab">{f.kind === 'training' ? 'УЧЕБНОЕ' : `№${f.id}`}</span>
      <p class="cl-mini__name">«{c.title}»</p>
      <div class="cl-mini__photo"><CasePhoto info={c} /></div>
      {f.kind !== 'training' && <Stamp color="red" cls="cl-mini__stamp">ЗАКРЫТО</Stamp>}
    </div>
  );
};

const Cases = (work: Folder[], shelf: Folder[]) => () => (
  <div class="k">
    <Desk>
      <span class="f-back">◀ В ОФИС</span>
      <div class="cl-workpile">
        {work.slice(1).map((f) => <WorkFolder key={`u${f.id}`} f={f} under />)}
        <WorkFolder f={work[0]} />
      </div>
      {shelf.length > 0 && (
        <div class="cl-shelf">
          <span class="cl-shelf__label">ЗАКРЫТЫЕ · {shelf.filter((f) => f.kind !== 'training').length}</span>
          <div class="cl-shelf__grid">{shelf.map((f, i) => <ShelfFolder key={`${f.kind}${f.id}`} f={f} i={i} />)}</div>
        </div>
      )}
    </Desk>
  </div>
);

const T: Folder = { id: 0, kind: 'training', state: 'closed' };
const S = (id: number, state: Folder['state'] = 'closed'): Folder => ({ id, kind: 'story', state });
const CASE_STATES: { id: string; title: string; render: () => JSX.Element }[] = [
  { id: 'c0', title: 'Первый вход: только учебное', render: Cases([{ id: 0, kind: 'training', state: 'new' }], []) },
  { id: 'c1', title: 'Учебное пройдено, дело №1 новое', render: Cases([S(1, 'new')], [T]) },
  { id: 'c2', title: 'Два дела закрыто, №3 — со второй попытки', render: Cases([S(3, 'retry')], [T, S(1), S(2)]) },
  { id: 'c3', title: 'Упущенный убийца вернулся поверх нового дела', render: Cases([{ id: 1, kind: 'revenge', state: 'new' }, S(4, 'new')], [T, S(2), S(3)]) },
  { id: 'c4', title: 'Почти вся история закрыта', render: Cases([S(7, 'new')], [T, S(1), S(2), S(3), S(4), S(5), S(6)]) },
];

export const FINAL: { id: string; group: string; title: string; render: () => JSX.Element }[] = [
  ...CASE_STATES.map((c) => ({ id: `f-${c.id}`, group: 'Дела', title: c.title, render: c.render })),
  { id: 'f-closed', group: 'Финал', title: 'Итог · закрыто', render: Result('closed') },
  { id: 'f-lost', group: 'Финал', title: 'Итог · упущен', render: Result('lost') },
  { id: 'f-flash', group: 'Финал', title: 'Вспышка интуиции', render: Flash },
];
