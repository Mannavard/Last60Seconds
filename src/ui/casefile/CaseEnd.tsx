import { useEffect, useState } from 'preact/hooks';
import { sfx } from '../../audio/sfx';
import { memoryMotif } from '../../audio/music';
import { beginService, hasTalent, MAX_STARS, takePerk } from '../../core/progress';
import { REWARD, type Verdict } from '../../core/verdict';
import type { Run } from '../../core/run';
import { pickedTrait, type Suspect } from '../../core/caseGen';
import { BALANCE } from '../../data/balance';
import { CASES, caseById, caseLabel, FINAL_CASE, isRevengeCase, isStoryCase, REVENGE_BASE, revengeCase, TRAINING_CASE, type CaseInfo } from '../../data/cases';
import { LAYERS, LAYER_NAMES, TRAITS, type LayerId, type TraitDef } from '../../data/traits';
import { PACT_REWARD } from '../../data/meta';
import { PERKS, type PerkId } from '../../data/office';
import { ARCHIVE_CASES } from '../../data/archive';
import { victimsFor, type Victim } from '../../data/victims';
import { Rng } from '../../core/rng';
import { progress, updateProgress } from '../../state/progress';
import { endRun, run } from '../../state/run';
import { clearNight } from '../../state/night';
import { resetPurge } from '../../state/purgePlayer';
import { Button } from '../components/Button';
import { CasePhoto } from '../components/CasePhoto';
import { RealStory } from '../components/RealStory';
import { Portrait } from '../office/panels';
import { reset, route } from '../router';
import { Desk, Face, Mug, NoFace, rot, shown, Stage, Stamp, useClock } from './parts';

/**
 * The end of a case (desktop), three screens in a row:
 *  1. the case itself — the cover filled in, the conclusion, every dive, what the player believed;
 *  2. the result — the world tells what happened on the left, the player's own result counts up on the right;
 *  3. the intuition flash — a perk to take, when the case earned one.
 */

const CITIES = ['Верхнедонск', 'Озёрск-2', 'Старые Липы', 'Каменоломск', 'Заречье', 'Глухово'];
const traitName = (l: LayerId, id: string) => (TRAITS[l] as Record<string, TraitDef>)[id]?.name ?? id;
/** «Фамилия И. О.» from a full name. */
const short = (n: string) => {
  const parts = n.split(' ');
  if (parts.length < 2 || parts.some((x) => x.endsWith('.'))) return n; // already «Т. Гарипова»
  const [a, b, c] = parts;
  return `${a} ${b[0]}.${c ? ` ${c[0]}.` : ''}`;
};

interface Ctx { v: Verdict; r: Run; info: CaseInfo; killer: Suspect; ok: boolean; training: boolean; victims: Victim[]; city: string; nights: number }

export function DeskVerdict() {
  const v = route.value.params?.verdict as Verdict | undefined;
  const r = run.value;
  const [step, setStep] = useState<'case' | 'result' | 'flash'>('case');

  useEffect(() => {
    if (v?.kind === 'solved') sfx.good();
    else if (v) sfx.sting();
    if (v?.memories.length) window.setTimeout(memoryMotif, 900);
  }, []);

  if (!v || !r) {
    queueMicrotask(() => reset('office'));
    return null;
  }
  const fugitive = isRevengeCase(v.caseId) ? revengeCase(v.caseId - REVENGE_BASE) : null;
  const info = fugitive ?? caseById(v.caseId);
  const nights = r.cs.maxNights;
  const ctx: Ctx = {
    v, r, info, nights,
    killer: r.cs.suspects[r.cs.killerIndex],
    ok: v.kind === 'solved',
    training: v.caseId === TRAINING_CASE.id,
    victims: victimsFor(info.id, Math.max(info.victims, nights) + 2),
    city: CITIES[(r.seed.length + v.caseId) % CITIES.length],
  };

  const toOffice = () => {
    endRun();
    clearNight();
    resetPurge();
    // A service that just ended: the next one starts when you walk back into the office.
    updateProgress(beginService);
    reset('office');
  };
  const afterResult = () => (progress.value.perkOffer.length > 0 && ctx.ok && !ctx.training ? setStep('flash') : toOffice());

  if (step === 'case') return <CaseStep c={ctx} next={() => setStep('result')} />;
  if (step === 'result') return <ResultStep key="result" c={ctx} next={afterResult} />;
  return <FlashStep key="flash" c={ctx} done={toOffice} />;
}

// ================================================================ 1 · THE CASE

type Dive = 'alive' | 'dead' | 'unused';
const DIVE_WORD: Record<Dive, string> = { alive: 'выжил', dead: 'погиб', unused: 'не понадобилось' };

function divesOf(c: Ctx): { v: Victim; night: number; dive: Dive }[] {
  const played = c.r.cs.night;
  const died = c.r.diedNights ?? [];
  return c.victims.slice(0, c.nights).map((v, i) => {
    const night = i + 1;
    return { v, night, dive: night > played ? 'unused' : died.includes(night) ? 'dead' : 'alive' };
  });
}

function CaseStep({ c, next }: { c: Ctx; next: () => void }) {
  const { v, r, info, killer, ok } = c;
  const lostTo = !ok && !c.training && info.id !== FINAL_CASE.id;
  const label = info.id === 0 ? 'УЧЕБНОЕ' : `${caseLabel(info.id).replace('№', '')} · ${info.title.toUpperCase()}`;
  const arrested = v.kind === 'wrong' ? r.cs.suspects[v.suspect] : null;
  const tool = traitName('tool', r.cs.killer.tool).toLowerCase();
  const height = killer.height === 'low' ? 'невысокого роста' : killer.height === 'tall' ? 'высокого роста' : 'среднего роста';
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter') next(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <Stage id="case">
      <Desk>
        <div class="k-manila k-cover k-r1cover">
          <span class="k-tab">{label}</span>
          <div class={`c-label k-label${info.title.length > 12 ? ' k-label--long' : ''}`}>
            <p class="c-label__num">{info.id === 0 ? 'УЧЕБНОЕ ДЕЛО' : `ДЕЛО ${caseLabel(info.id)} · ОТДЕЛ 60`}</p>
            <p class="c-label__name">«{info.title.toUpperCase()}»</p>
            <p class="k-what">{c.training ? 'Учебная запись погружения' : `Убийство, серия · ${info.district}`}</p>
            <div class="k-fields">
              <p><span>Потерпевших</span><b class="f-hand">{Math.max(info.victims, c.nights)}{lostTo && <em class="k-plus"> + 2</em>}</b></p>
              <p><span>Обвиняемый</span><b class="f-hand">{ok ? short(killer.name) : arrested ? <s>{short(arrested.name)}</s> : '—'}</b></p>
              <p><span>Ночей отработано</span><b class="f-hand">{r.cs.night} из {c.nights}</b></p>
              <p><span>{ok ? 'Окончено' : 'Приостановлено'}</span><b class="f-hand">после {r.cs.night}-й ночи</b></p>
            </div>
          </div>
          <table class="c-route k-route">
            <thead><tr><th>Откуда</th><th>Кому</th><th>Отметка</th></tr></thead>
            <tbody>
              <tr><td>Полиция</td><td>Отдел 60</td><td>принято</td></tr>
              <tr><td class="f-hand">Отдел 60</td><td class="f-hand">{ok ? 'Прокуратура' : 'Архив'}</td><td class="f-hand">{ok ? 'в суд' : 'до новых данных'}</td></tr>
            </tbody>
          </table>
          {c.training ? <Stamp cls="k-cstamp" color="blue">{ok ? 'ЗАЧТЕНО' : 'НЕ ЗАЧТЕНО'}</Stamp>
            : ok ? <Stamp cls="k-cstamp">ДЕЛО ЗАКРЫТО</Stamp> : <Stamp cls="k-cstamp" color="blue">ГЛУХАРЬ</Stamp>}
        </div>
        <div class="f-paper k-concl" style={rot(1.4)}>
          <span class="f-clip k-concl__clip" />
          <h4>{ok ? 'ЗАКЛЮЧЕНИЕ' : 'ПОСТАНОВЛЕНИЕ О ПРИОСТАНОВЛЕНИИ'}</h4>
          <div class="k-concl__who">
            <Mug k={5} she={killer.she} height={killer.height} plate={ok ? `ночь ${r.cs.night}` : undefined} wanted={!ok} />
            <div>
              <p class="f-strong">{ok ? killer.name : `Установлен${killer.she ? 'а' : ''} позже: ${killer.name}`}</p>
              <p>{killer.job}, {height}.</p>
              {ok ? <p>При обыске найден {tool}.</p>
                : arrested ? <p class="f-dim">Арестован{arrested.she ? 'а' : ''} ошибочно: {arrested.name}</p>
                : <p class="f-dim">Уехал{killer.she ? 'а' : ''} до ареста.</p>}
            </div>
          </div>
          <h5>ПОГРУЖЕНИЯ</h5>
          <div class="k-dives">
            {divesOf(c).map(({ v: p, night, dive }) => (
              <div key={p.name} class={`k-dives__row is-${dive}`}>
                <Face v={p} k={2} />
                <span>{p.name}</span>
                <i>{dive === 'unused' ? DIVE_WORD.unused : `ночь ${night} · ${DIVE_WORD[dive]}`}</i>
              </div>
            ))}
            {lostTo && c.victims.slice(-2).map((p) => (
              <div key={p.name} class="k-dives__row is-new"><NoFace /><span>{p.name}</span><i>после отъезда · {c.city}</i></div>
            ))}
          </div>
          <h5>РАЗБОР</h5>
          <ul class="f-debrief">
            {LAYERS.map((l) => {
              const real = r.cs.killer[l];
              const guess = pickedTrait(r.cs, l);
              const status = r.cs.revealed[l] ? 'fact' : !guess ? 'none' : guess === real ? 'right' : 'wrong';
              return (
                <li key={l} class={`is-${status}`}>
                  <span class="k">{LAYER_NAMES[l]}</span>
                  <b>{traitName(l, real)}</b>
                  <span class="n">{status === 'fact' ? 'было известно' : status === 'right' ? 'угадал' : status === 'wrong' ? `думал: ${traitName(l, guess!)}` : 'догадки не было'}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </Desk>
      <div class="f-foot k-foot k-foot--end"><Button variant={ok ? 'danger' : 'default'} onClick={next}>ДАЛЕЕ ▶</Button></div>
    </Stage>
  );
}

// ================================================================ 2 · THE RESULT

/** When each line of the result appears (ms). Money rows come one by one from `ROW0`. */
const AT = { row0: 500, rowStep: 800, sum: 500 };
const STEP = 450;
const BLINK = { half: 180, times: 4 };
const ease = (t: number, at: number) => Math.max(0, Math.min(1, (t - at) / STEP));

interface Row { label: string; value: string; bad?: boolean; to: number }

/** The reward as the bureau counts it, each row moving the total; the last one lands on the verdict's sum. */
function moneyRows(c: Ctx, p = progress.value): { rows: Row[]; total: number; sign: 1 | -1 } {
  const { v, r } = c;
  if (v.kind !== 'solved') {
    const rows: Row[] = [{ label: v.kind === 'wrong' ? 'Выговор: арестован невиновный' : 'Выговор: убийца ушёл', value: `−$${v.penalty}`, bad: true, to: v.penalty }];
    return { rows, total: v.penalty, sign: -1 };
  }
  if (c.training) {
    return { rows: v.reward > 0 ? [{ label: 'Подъёмные от Отдела', value: `$${v.reward}`, to: v.reward }] : [], total: v.reward, sign: 1 };
  }
  const rows: Row[] = [];
  let x = REWARD.base;
  rows.push({ label: 'Премия Отдела 60 за поимку', value: `$${REWARD.base}`, to: x });
  if (v.savedNights > 0) {
    x += REWARD.perSavedNight * v.savedNights;
    rows.push({ label: `Сэкономлено ночей: ${v.savedNights} × $${REWARD.perSavedNight}`, value: `+$${REWARD.perSavedNight * v.savedNights}`, to: x });
  }
  if (r.pact.length) {
    const m = 1 + PACT_REWARD * r.pact.length;
    x *= m;
    rows.push({ label: `Пакт угрозы: условий ${r.pact.length}`, value: `× ${m.toFixed(1)}`, to: Math.round(x) });
  }
  const proofMul = BALANCE.proofReward[Math.min(v.proof, BALANCE.proofReward.length - 1)];
  if (proofMul < 1) {
    x *= proofMul;
    rows.push({ label: `Доказательств ${v.proof} из 3 — ${v.proof === 0 ? 'суд сомневается' : 'адвокат торгуется'}`, value: `× ${proofMul}`, bad: true, to: Math.round(x) });
  }
  if (r.revenge) {
    x *= BALANCE.revenge.reward;
    rows.push({ label: 'Вернувшийся убийца пойман', value: `× ${BALANCE.revenge.reward}`, to: Math.round(x) });
  }
  if (hasTalent(p, 'debtor')) rows.push({ label: 'Должник', value: '+$300', to: Math.round(x) + 300 });
  // The verdict's own sum is the truth; rounding along the way must not show another number.
  rows[rows.length - 1].to = v.reward;
  return { rows, total: v.reward, sign: 1 };
}

function running(t: number, rows: Row[]): number {
  let from = 0;
  for (let i = 0; i < rows.length; i++) {
    const at = AT.row0 + i * AT.rowStep;
    if (t < at + STEP || i === rows.length - 1) return Math.round(from + ease(t, at) * (rows[i].to - from));
    from = rows[i].to;
  }
  return 0;
}

/** The star that changed blinks four times, then settles: lit if earned, dark if lost. */
function Stars({ t, at, n, was }: { t: number; at: number; n: number; was: number }) {
  const since = t - at;
  const span = BLINK.half * 2 * BLINK.times;
  const blinking = since >= 0 && since < span;
  const settled = since >= span;
  return (
    <b class="k-stars z-stars">
      {Array.from({ length: MAX_STARS }, (_, i) => {
        const changed = i >= Math.min(n, was) && i < Math.max(n, was);
        const lit = changed ? (settled ? n > was : blinking ? Math.floor(since / BLINK.half) % 2 === 0 : n < was) : i < Math.min(n, was);
        return <i key={i} class={`${lit ? 'on' : ''}${changed && blinking ? ' is-blink' : ''}${changed && settled ? ' is-set' : ''}`}>{lit ? '★' : '☆'}</i>;
      })}
    </b>
  );
}

const Pips = ({ n, max }: { n: number; max: number }) => (
  <span class="k-pips k-pips--red">{Array.from({ length: max }, (_, i) => <i key={i} class={i < n ? 'on' : ''} />)}</span>
);

function ResultStep({ c, next }: { c: Ctx; next: () => void }) {
  const t = useClock();
  const { v, info, ok } = c;
  const p = progress.value;
  const money = moneyRows(c);
  const extra = !ok && !c.training && info.id !== FINAL_CASE.id;
  // Rows after the money: new victims (a lost case), reputation, panic, then the card and the button.
  const moneyEnd = AT.row0 + Math.max(money.rows.length - 1, 0) * AT.rowStep + STEP;
  const at = { victims: moneyEnd + 300, rep: moneyEnd + (extra ? 1100 : 500), panic: 0, next: 0, go: 0 };
  const starsBefore = v.starsBefore ?? p.stars;
  const repChanged = starsBefore !== p.stars;
  at.panic = at.rep + (repChanged ? BLINK.half * 2 * BLINK.times + 300 : 700);
  at.next = at.panic + 600;
  at.go = at.next + 600;
  const sum = running(t, money.rows);
  const dropIdx = money.rows.findIndex((r) => r.bad);
  const dropping = ok && dropIdx >= 0 && t >= AT.row0 + dropIdx * AT.rowStep && t < AT.row0 + dropIdx * AT.rowStep + STEP + 300;
  const panicBefore = v.panicBefore ?? 0;
  const panicNow = v.panic ?? panicBefore;
  const service = v.service;
  const storyNext = ok && isStoryCase(v.caseId) && v.caseId !== FINAL_CASE.id && !c.training ? CASES.find((x) => x.id === v.caseId + 1) : undefined;
  const ready = t >= at.go;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter' && ready) next(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ready]);

  return (
    <Stage id="result">
      <Desk props={false}>
        <LeftPaper c={c} />
      </Desk>
      <div class="z-side">
        <h3 class="k-side__h">{c.training ? 'УЧЕБНОЕ ДЕЛО' : `ИТОГ ДЕЛА ${caseLabel(info.id)}${ok ? '' : ' · УПУЩЕН'}`}</h3>
        <div class="z-money">
          {money.rows.map((r, i) => (
            <p key={r.label} class={`z-row${r.bad ? ' is-bad' : ''}${shown(t, AT.row0 + i * AT.rowStep)}`}><span>{r.label}</span><b>{r.value}</b></p>
          ))}
          {extra && <p class={`z-row is-bad${shown(t, at.victims)}`}><span>Убийца уехал: новые жертвы</span><b>+2</b></p>}
          {money.rows.length > 0 && (
            <p class={`z-row z-sum${ok ? '' : ' is-bad'}${dropping ? ' is-drop' : ''}${shown(t, AT.sum)}`}>
              <span>{ok ? 'На счёт' : 'Со счёта'}</span><b>{money.sign < 0 ? '−' : ''}${sum}</b>
            </p>
          )}
        </div>
        {!c.training && (
          <div class="z-stand">
            <p class={`z-row${shown(t, at.rep)}`}><span>Репутация</span><Stars t={t} at={at.rep} n={p.stars} was={starsBefore} /></p>
            {v.panic !== undefined && (
              <p class={`z-row${shown(t, at.panic)}`}>
                <span>Паника в городе</span>
                {panicNow === 0 && panicBefore === 0 ? <em class="z-calm">спокойно</em> : <Pips n={t >= at.panic + 400 ? panicNow : panicBefore} max={BALANCE.panic.max} />}
              </p>
            )}
            {(v.trophies?.length ?? 0) > 0 && <p class={`z-row${shown(t, at.panic)}`}><span>Трофей</span><em class="z-calm">{v.trophies!.join(', ')}</em></p>}
          </div>
        )}
        {service?.end === 'dismissed' ? (
          <div class={`z-next z-next--bad z-next--text${shown(t, at.next)}`}><div><p class="k-small k-small--red">ОТСТРАНЁН ОТ СЛУЖБЫ</p><p class="z-next__s">Значок на стол. Память, кабинет, трофеи и снаряжение остаются с тобой.</p></div></div>
        ) : service?.end === 'completed' ? (
          <div class={`z-next z-next--text${shown(t, at.next)}`}><div><p class="k-small k-small--cy">СРОК СЛУЖБЫ ВЫШЕЛ</p><p class="z-next__s">{BALANCE.service.cases} дел за плечами. +{service.shards} оск. памяти.</p></div></div>
        ) : storyNext ? (
          <div class={`z-next${shown(t, at.next)}`}><CasePhoto info={storyNext} /><div><p class="k-small k-small--cy">НОВОЕ ДЕЛО</p><p class="z-next__t">№{storyNext.id} «{storyNext.title}»</p><p class="z-next__s">{storyNext.district}</p></div></div>
        ) : v.fugitive ? (
          <div class={`z-next z-next--bad${shown(t, at.next)}`}><Mug k={3} she={c.killer.she} height={c.killer.height} wanted /><div><p class="k-small k-small--red">В РОЗЫСКЕ</p><p class="z-next__t">{short(c.killer.name)}</p><p class="z-next__s">последний след — {c.city}</p></div></div>
        ) : null}
        <div class={`z-go${shown(t, at.go)}`}><Button onClick={next} disabled={!ready}>ДАЛЕЕ ▶</Button></div>
      </div>
    </Stage>
  );
}

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const DAYS = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
const WEATHER = ['Дождь, +4°', 'Туман, +2°', 'Ясно, −3°', 'Мокрый снег, 0°', 'Ветер, +6°'];

/** What lies on the left: the evening paper, or Dr. Welz's note after the training, or the true story / the ending. */
/** «это был не он» about the one arrested by mistake. */
function arrestedWord(c: Ctx): string {
  const s = c.v.kind === 'wrong' ? c.r.cs.suspects[c.v.suspect] : null;
  return s?.she ? 'это была не она' : 'это был не он';
}

function LeftPaper({ c }: { c: Ctx }) {
  const { v, r, info, killer, ok } = c;
  if (c.training) {
    return (
      <div class="f-paper z-note" style={rot(-1.5)}>
        <span class="f-clip" />
        <h4>ОТ ДОКТОРА ВЕЛЬЦ</h4>
        <div class="z-note__who"><Portrait id="doctor" size={96} /></div>
        <p class="z-note__text">
          {ok
            ? `«Верно: ${killer.name}, ${killer.job}. Вы читали ${killer.she ? 'её' : 'его'} по следам, а не по подсказкам — так и работаем.»`
            : v.kind === 'wrong'
              ? `«Нет, ${arrestedWord(c)}. Убийца — ${killer.name}, ${killer.job}. В настоящем деле ошибка стоила бы звезды репутации и штрафа.»`
              : `«Вы ${killer.she ? 'её' : 'его'} отпустили. Это ${killer.she ? 'была' : 'был'} ${killer.name}, ${killer.job}. В настоящем деле ${killer.she ? 'она уехала' : 'он уехал'} бы — и всё началось бы заново.»`}
        </p>
        <p class="f-dim">Учебное дело всегда лежит на столе дел — его можно пройти ещё раз.</p>
      </div>
    );
  }
  const old = ok ? ARCHIVE_CASES.find((x) => x.id === v.caseId) : undefined;
  if (old) return <div class="f-paper z-note z-note--story" style={rot(-1)}><RealStory story={old.real} /></div>;
  if (ok && v.kind === 'solved' && v.ending) {
    return (
      <div class="f-paper z-note" style={rot(-1)}>
        <h4>КОНЕЦ ПОГРУЖЕНИЯ</h4>
        <p class="z-note__text">Ты защёлкнул наручники на собственных запястьях. Психотерапевт закрыла папку и впервые за четыре года посмотрела тебе в глаза.</p>
        <p class="z-note__text">«Счёт сошёлся», — сказала она. В Отделе 60 погас свет над дверью с номером 60.</p>
        <p class="f-dim">Город не перестанет убивать. Подражатели и дело дня ждут — но теперь ты знаешь, кем был.</p>
      </div>
    );
  }
  const rng = new Rng(`paper-${r.seed}`);
  const day = new Date(Date.now() + 86400000 * (1 + (v.caseId % 2)));
  const arrested = v.kind === 'wrong' ? r.cs.suspects[v.suspect] : null;
  const place = info.district.split(',')[0];
  const tool = traitName('tool', r.cs.killer.tool).toLowerCase();
  const she = killer.she;
  return (
    <div class="np" style={rot(-1.5)}>
      <header class="np-mast">
        <p class="np-mast__ears"><span>ВЕЧЕРНИЙ ВЫПУСК</span><span>ГОРОДСКАЯ ГАЗЕТА</span></p>
        <h1 class="np-mast__name">ВЕЧЕРНИЙ ВЕСТНИК</h1>
        <p class="np-mast__line"><span>{DAYS[day.getDay()]}, {day.getDate()} {MONTHS[day.getMonth()]}</span><span>Выпуск № {200 + progress.value.closed}</span><span>{rng.pick(WEATHER)}</span></p>
      </header>
      <div class="np-grid">
        <article class="np-lead">
          <p class="np-kicker">{ok ? `${place.toUpperCase()} · ПРОИСШЕСТВИЯ` : `${place.toUpperCase()} · ${c.city.toUpperCase()}`}</p>
          <h2 class="np-head">{ok ? `«${info.title.toUpperCase()}» ЗА РЕШЁТКОЙ` : 'УБИЙЦА ПОКИНУЛ ГОРОД'}</h2>
          <p class="np-deck">{ok ? `Ночи страха закончились арестом` : arrested ? `Пока в камере сидел невиновный, «${info.title}» нашёл новый город` : `Следствие не успело: «${info.title}» нашёл новый город`}</p>
          <div class="np-body">
            <figure class="np-photo">
              {ok ? <Mug k={5} she={she} height={killer.height} cls="np-photo__mug" /> : <div class="np-photo__art"><CasePhoto info={info} /></div>}
              <figcaption>{ok ? `Задержанн${she ? 'ая' : 'ый'} при доставке в отдел.` : 'Здесь всё началось.'}</figcaption>
            </figure>
            <div class="np-cols">
              {ok ? (
                <>
                  <p>{place}: задержан{she ? 'а' : ''} {killer.job}. При обыске изъят {tool}.</p>
                  <p>{c.nights > 1 ? `Жители впервые за много ночей не запирают двери.` : 'Жители наконец спят спокойно.'}</p>
                  <p>В отделе от подробностей отказались: «Следствие продолжается».</p>
                </>
              ) : (
                <>
                  <p>{arrested ? `${arrested.name} (${arrested.job}) отпущен${arrested.she ? 'а' : ''}: обвинение снято.` : 'Следствие не успело.'} В городе {c.city} найдена новая жертва, почерк тот же.</p>
                  <p>Ещё одна — двумя днями позже. Позже установлено, кто убийца: {killer.name}, {killer.job}.</p>
                  <p>Отдел от комментариев отказался.</p>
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
}

// ================================================================ 3 · INTUITION FLASH

/** Day work and what it is called on the card; every other perk is night work. */
const DAY_PERKS: Partial<Record<PerkId, string>> = { quietWatch: 'ДЕНЬ · НАБЛЮДЕНИЕ', quietAsk: 'ДЕНЬ · ДОПРОСЫ', friendlyWarrant: 'ДЕНЬ · ОБЫСК' };

/** The moment of this case a card grew from: only what really happened in it. */
function momentOf(id: PerkId, c: Ctx, k: number): string {
  const { r } = c;
  const who = (i: number | undefined) => (i === undefined ? null : short(r.cs.suspects[i]?.name ?? ''));
  if (id === 'quietAsk' && r.interrogated.length) return `Допрос: ${who(r.interrogated[0])}.`;
  if (id === 'quietWatch' && r.watched.length) return `Наблюдение: ${who(r.watched[0])}.`;
  if (id === 'friendlyWarrant' && r.searched.length) return `Обыск у: ${who(r.searched[0])}.`;
  if (DAY_PERKS[id]) return 'Днём, между погружениями.';
  // Each night card points at its own night: the ones you died in first, then the others in order.
  const died = r.diedNights ?? [];
  const nights = [...died, ...Array.from({ length: r.cs.night }, (_, i) => i + 1).filter((n) => !died.includes(n))];
  const night = nights[k % nights.length];
  const v = c.victims[night - 1];
  const lost = died.includes(night);
  return `Ночь ${night}${v ? `, ${v.name}` : ''}${lost ? ': не успел.' : '.'}`;
}

function FlashStep({ c, done }: { c: Ctx; done: () => void }) {
  const t = useClock();
  const offer = progress.value.perkOffer;
  const take = (id: PerkId) => {
    updateProgress((p) => takePerk(p, id));
    done();
  };
  return (
    <Stage id="intuition">
      <div class="k-void k-void--violet z-void">
        <div class="k-flash">
          <h2 class={`k-flash__h z-flash__h${shown(t, 0)}`}>ВСПЫШКА ИНТУИЦИИ</h2>
          <div class="k-flash__cards z-cards">
            {offer.map((id, i) => {
              const day = DAY_PERKS[id];
              const k = offer.slice(0, i).filter((x) => !DAY_PERKS[x]).length;
              return (
                <button key={id} type="button" class={`z-perk z-perk--${day ? 'day' : 'night'}${shown(t, 400 + i * 250)}`} onClick={() => take(id)}>
                  <span class="z-perk__tag">{day ?? 'НОЧЬ · ПОГРУЖЕНИЕ'}</span>
                  <b>{PERKS[id].name}</b>
                  <span class="z-perk__desc">{PERKS[id].desc}</span>
                  <span class="z-perk__from">{momentOf(id, c, k)}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Stage>
  );
}
