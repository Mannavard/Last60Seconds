import { useEffect, useState } from 'preact/hooks';
import { convicted, COURT_DONE, COURT_STAMP, creditRows, haulOf, sentence, wholeLife } from '../../core/court';
import { takenIllegally } from '../../core/warrant';
import { weaponAt } from '../../core/caseGen';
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
import { leadStory, paperIssue } from '../../data/newspaper';
import { motiveOf } from '../../core/defence';
import { defenceIn } from '../../core/hearing';
import { progress, updateProgress } from '../../state/progress';
import { endRun, run } from '../../state/run';
import { clearNight } from '../../state/night';
import { resetPurge } from '../../state/purgePlayer';
import { Button } from '../components/Button';
import { CasePhoto } from '../components/CasePhoto';
import { RealStory } from '../components/RealStory';
import { Portrait } from '../office/panels';
import { reset, route } from '../router';
import { Desk, Face, MugShot, NoFace, rot, shown, Stage, Stamp, useClock } from './parts';

/**
 * The end of a case (desktop), three screens in a row:
 *  1. the case itself — the cover filled in, the conclusion, every dive, what the player believed;
 *  2. the result — the world tells what happened on the left, the player's own result counts up on the right;
 *  3. the intuition flash — a perk to take, when the case earned one.
 */

const CITIES = ['Верхнедонск', 'Озёрск-2', 'Старые Липы', 'Каменоломск', 'Заречье', 'Глухово'];
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const traitName = (l: LayerId, id: string) => (TRAITS[l] as Record<string, TraitDef>)[id]?.name ?? id;
/** «Фамилия И. О.» from a full name. */
const short = (n: string) => {
  const parts = n.split(' ');
  if (parts.length < 2 || parts.some((x) => x.endsWith('.'))) return n; // already «Т. Гарипова»
  const [a, b, c] = parts;
  return `${a} ${b[0]}.${c ? ` ${c[0]}.` : ''}`;
};

/** What the plate on the chest says: who took the photo, and the case. */
const mugPlate = (info: CaseInfo): [string, string] => ['ОТДЕЛ 60', info.id === 0 ? 'УЧЕБНОЕ' : `ДЕЛО ${caseLabel(info.id)}`];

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
  return <FlashStep key="flash" done={toOffice} />;
}

// ================================================================ 1 · THE CASE

type Dive = 'alive' | 'dead' | 'unused';
/** How the agent came out of each victim's last minute (the victims themselves are all dead). */
const DIVE_WORD: Record<Dive, string> = { alive: 'ты выжил', dead: 'ты погиб', unused: 'не понадобилось' };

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
  const court = v.kind === 'solved' ? v.court : undefined;
  const haul = v.kind === 'solved' && court ? v.haul ?? haulOf(r.cs, v.suspect) : [];
  const weaponFound = v.kind === 'solved' && weaponAt(r.cs, v.suspect);
  const plate = mugPlate(info);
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
              <p><span>Погружений</span><b class="f-hand">{r.cs.night} из {c.nights}</b></p>
              <p><span>{ok ? 'Окончено' : 'Приостановлено'}</span><b class="f-hand">после {r.cs.night}-го погружения</b></p>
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
            : court === 'acquitted' ? <Stamp cls="k-cstamp" color="blue">ОПРАВДАН{killer.she ? 'А' : ''}</Stamp>
            : court ? <Stamp cls="k-cstamp">{COURT_STAMP[court]}</Stamp>
            : ok ? <Stamp cls="k-cstamp">ДЕЛО ЗАКРЫТО</Stamp> : <Stamp cls="k-cstamp" color="blue">ОТЛОЖЕНО</Stamp>}
        </div>
        <div class="f-paper k-concl" style={rot(1.4)}>
          <span class="f-clip k-concl__clip" />
          <h4>{ok ? 'ЗАКЛЮЧЕНИЕ' : 'ПОСТАНОВЛЕНИЕ О ПРИОСТАНОВЛЕНИИ'}</h4>
          <div class="k-concl__who">
            {/* Not caught, not named: who it was stays with the case. Only the one wrongly arrested had his photo taken. */}
            <MugShot p={ok ? killer : arrested ?? undefined} plate={plate} />
            <div>
              {ok ? <><p class="f-strong">{killer.name}</p><p>{killer.job}, {height}.</p></>
                : <p class="f-strong">Убийца не установлен</p>}
              {ok && court ? (
                <>
                  <p>{weaponFound ? (takenIllegally(r.cs, v.suspect) ? `При обыске без ордера найден ${tool} — суд не принял` : `При обыске по ордеру${r.cs.warrant?.used[v.suspect]?.length ? ` (основания: ${r.cs.warrant.used[v.suspect].join(', ')})` : ''} найден ${tool}`) : 'Орудие так и не нашли'}{haul.length ? `${weaponFound ? '; изъяты' : '. Изъяты'} ${haul.join(', ')}${!weaponFound && v.kind === 'solved' && takenIllegally(r.cs, v.suspect) ? ' — без ордера, суд не принял' : ''}` : ''}.</p>
                  <p class={convicted(court) ? '' : 'f-dim'}>Приговор: {v.kind === 'solved' && v.episodes ? sentence(court, v.episodes.proven, v.episodes.total, killer.she) : COURT_DONE[court][killer.she ? 1 : 0]}.</p>
                </>
              ) : ok ? <p>При обыске найден {tool}.</p>
                : arrested ? <><p class="f-dim">Арестован{arrested.she ? 'а' : ''} ошибочно: {arrested.name}, {arrested.job}.</p><p class="f-dim">Обвинение снято.</p></>
                : <p class="f-dim">Покинул город до ареста.</p>}
            </div>
          </div>
          <h5>ПОГРУЖЕНИЯ</h5>
          <div class="k-dives">
            {divesOf(c).map(({ v: p, dive }) => (
              <div key={p.name} class={`k-dives__row is-${dive}`}>
                <Face v={p} k={2} />
                <span>{p.name}</span>
                <i>{DIVE_WORD[dive]}</i>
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

interface Row { label: string; value: string; bad?: boolean; to: number; credit?: boolean }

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
  // With the court: the right arrest pays a base, and every proven thing adds to it by its weight (core/court.ts credits).
  const pay = v.court ? { base: BALANCE.court.pay.base, saved: BALANCE.court.pay.perSaved } : { base: REWARD.base, saved: REWARD.perSavedNight };
  let x = pay.base;
  rows.push({ label: 'Премия Отдела 60 за поимку', value: `$${pay.base}`, to: x });
  if (v.savedNights > 0) {
    x += pay.saved * v.savedNights;
    rows.push({ label: `Сэкономлено погружений: ${v.savedNights} × $${pay.saved}`, value: `+$${pay.saved * v.savedNights}`, to: x });
  }
  if (r.pact.length) {
    const m = 1 + PACT_REWARD * r.pact.length;
    x *= m;
    rows.push({ label: `Пакт угрозы: условий ${r.pact.length}`, value: `× ${m.toFixed(1)}`, to: Math.round(x) });
  }
  if (v.court) {
    // What made the case, heaviest first: each proven thing adds its weight × 10% of the pay above.
    const per = BALANCE.court.pay.perWeight;
    const base = x;
    let w = 0;
    for (const cr of creditRows(v.credit ?? [], 3)) {
      w += cr.weight;
      rows.push({ label: cr.text, value: `+${Math.round(cr.weight * per * 100)}%`, to: Math.round(base * (1 + per * w)), credit: true });
    }
    x = base * (1 + per * w);
  } else {
    const proofMul = BALANCE.proofReward[Math.min(v.proof, BALANCE.proofReward.length - 1)];
    if (proofMul < 1) {
      x *= proofMul;
      rows.push({ label: `Доказательств ${v.proof} из 3 — ${v.proof === 0 ? 'суд сомневается' : 'адвокат торгуется'}`, value: `× ${proofMul}`, bad: true, to: Math.round(x) });
    }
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
            <p key={r.label} class={`z-row${r.bad ? ' is-bad' : ''}${r.credit ? ' is-credit' : ''}${shown(t, AT.row0 + i * AT.rowStep)}`}><span>{r.label}</span><b>{r.value}</b></p>
          ))}
          {extra && <p class={`z-row is-bad${shown(t, at.victims)}`}><span>Убийца уехал: новые жертвы</span><b>+2</b></p>}
          {money.rows.length > 0 && (
            <p class={`z-row z-sum${ok ? '' : ' is-bad'}${dropping ? ' is-drop' : ''}${shown(t, AT.sum)}`}>
              <span>{ok ? 'На счёт' : 'Со счёта'}</span><b>{money.sign < 0 ? '−' : ''}${sum}</b>
            </p>
          )}
        </div>
        {c.training && v.kind === 'solved' && v.court && (
          // The lesson has no hearing: what the court would have given, and what held up — ✓ only, never weights.
          <div class="z-stand">
            <p class={`z-row z-row--court${shown(t, at.rep)}`}><span>Суд дал бы</span><em class="z-calm">{cap(v.episodes ? sentence(v.court, v.episodes.proven, v.episodes.total, c.killer.she) : COURT_DONE[v.court][c.killer.she ? 1 : 0])}</em></p>
            {creditRows(v.credit ?? [], 5).map((cr) => <p key={cr.text} class={`z-row is-credit${shown(t, at.rep)}`}><span>{cr.text}</span><b>✓</b></p>)}
          </div>
        )}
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
          <div class={`z-next z-next--bad${shown(t, at.next)}`}><MugShot /><div><p class="k-small k-small--red">В РОЗЫСКЕ</p><p class="z-next__t">«{info.title}»</p><p class="z-next__s">последний след — {c.city}</p></div></div>
        ) : null}
        <div class={`z-go${shown(t, at.go)}`}><Button onClick={next} disabled={!ready}>ДАЛЕЕ ▶</Button></div>
      </div>
    </Stage>
  );
}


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
            ? v.kind === 'solved' && v.court && !convicted(v.court)
              ? `«Верно: ${killer.name}, ${killer.job}. Вычислили — но не доказали: дело против ${killer.she ? 'неё' : 'него'} тонкое. В настоящем деле собирайте его до ареста — потом поздно.»`
              : v.kind === 'solved' && v.court
                ? `«Верно: ${killer.name}, ${killer.job}. И не только вычислили — доказали. Так и работаем.»`
                : `«Верно: ${killer.name}, ${killer.job}. Вы читали ${killer.she ? 'её' : 'его'} по следам, а не по подсказкам — так и работаем.»`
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
  // The issue: dated by how many cases are behind, the residents' mood by the city's panic now.
  const paper = paperIssue(String(r.seed), progress.value.closed, v.panic ?? progress.value.panic, ok);
  const arrested = v.kind === 'wrong' ? r.cs.suspects[v.suspect] : null;
  const place = info.district.split(',')[0];
  const she = killer.she;
  const court = v.kind === 'solved' ? v.court : undefined;
  // The court and the paper read the same defence: the paper quotes what was said in the room.
  const played = c.victims.slice(0, Math.max(1, r.cs.night)).map((x, i) => ({ n: i + 1, name: x.name, age: x.age, address: x.address }));
  const lead = leadStory({
    seed: String(r.seed),
    outcome: court ?? (ok ? 'arrested' : arrested ? 'wrong' : 'escaped'),
    nick: info.title,
    city: c.city,
    killer,
    proven: v.kind === 'solved' ? v.episodes?.proven ?? 1 : 0,
    total: v.kind === 'solved' ? v.episodes?.total ?? Math.max(1, r.cs.night) : Math.max(1, r.cs.night),
    noParole: v.kind === 'solved' && court === 'life' && wholeLife(v.episodes?.proven ?? 0),
    motive: motiveOf(r.cs),
    ...(court && v.kind === 'solved' ? { defence: defenceIn(r.cs, r, v.suspect, court, played) } : {}),
    ...(arrested ? { arrested } : {}),
    mood: paper.mood,
  });
  return (
    <div class="np" style={rot(-1.5)}>
      <header class="np-mast">
        <p class="np-mast__ears"><span>ВЕЧЕРНИЙ ВЫПУСК</span><span>ГОРОДСКАЯ ГАЗЕТА</span></p>
        <h1 class="np-mast__name">ВЕЧЕРНИЙ ВЕСТНИК</h1>
        <p class="np-mast__line"><span>{paper.date}</span><span>Выпуск № {paper.issue}</span><span>{paper.weather}</span></p>
      </header>
      <div class="np-grid">
        <article class="np-lead">
          <p class="np-kicker">{court ? `${place.toUpperCase()} · ИЗ ЗАЛА СУДА` : ok ? `${place.toUpperCase()} · ПРОИСШЕСТВИЯ` : `${place.toUpperCase()} · ${c.city.toUpperCase()}`}</p>
          <h2 class={`np-head${lead.head.length > 34 ? ' np-head--long' : ''}`}>{lead.head}</h2>
          <p class="np-deck">{lead.deck}</p>
          <div class="np-body">
            <div class="np-left">
              <figure class="np-photo">
                {/* Whoever was arrested is in the police files: the paper prints that photo. Nobody arrested — the place. */}
                {ok || arrested ? <MugShot p={ok ? killer : arrested!} plate={mugPlate(info)} cls="np-photo__mug" /> : <div class="np-photo__art"><CasePhoto info={info} /></div>}
                <figcaption>{court ? `${she ? 'Подсудимая' : 'Подсудимый'}. Снимок из полицейской картотеки.` : ok ? `Задержанн${she ? 'ая' : 'ый'}. Снимок из полицейской картотеки.` : arrested ? `${short(arrested.name)}: снимок при задержании. Обвинение снято.` : 'Здесь всё началось.'}</figcaption>
              </figure>
              {lead.quote && (
                <blockquote class="np-quote">
                  <p>«{lead.quote.text}»</p>
                  <cite>— {lead.quote.by}</cite>
                </blockquote>
              )}
            </div>
            <div class="np-cols">
              {lead.paras.map((t) => <p key={t}>{t}</p>)}
            </div>
          </div>
          <section class="np-second">
            <h3>{lead.second.h}</h3>
            <div class="np-cols np-cols--2">
              <p>{lead.second.a}</p>
              <p>{lead.second.b}</p>
            </div>
          </section>
        </article>
        <aside class="np-side">
          <section><h4>ГОРОД</h4><p>{paper.city}</p></section>
          <section><h4>ПОГОДА</h4><p>{paper.forecast}</p></section>
          <section><h4>ОБЪЯВЛЕНИЯ</h4>{paper.ads.map((a) => <p key={a}>{a}</p>)}</section>
        </aside>
      </div>
      <i class="np-fold" />
    </div>
  );
}

// ================================================================ 3 · INTUITION FLASH

/** Day work and what it is called on the card; every other perk is night work. */
const DAY_PERKS: Partial<Record<PerkId, string>> = { quietWatch: 'РАССЛЕДОВАНИЕ · НАБЛЮДЕНИЕ', quietAsk: 'РАССЛЕДОВАНИЕ · ДОПРОСЫ', friendlyWarrant: 'РАССЛЕДОВАНИЕ · ОБЫСК' };

function FlashStep({ done }: { done: () => void }) {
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
              return (
                <button key={id} type="button" class={`z-perk z-perk--${day ? 'day' : 'night'}${shown(t, 400 + i * 250)}`} onClick={() => take(id)}>
                  <span class="z-perk__tag">{day ?? 'ПОГРУЖЕНИЕ'}</span>
                  <b>{PERKS[id].name}</b>
                  <span class="z-perk__desc">{PERKS[id].desc}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Stage>
  );
}
