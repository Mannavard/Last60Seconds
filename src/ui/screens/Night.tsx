import { useEffect, useState } from 'preact/hooks';
import { LAYER_NAMES } from '../../data/traits';
import {
  bubble, uvRoom, beginNight, choose, nightMemories, chosen, endHide, night, nightOf, notice, pauseNight, phase, phaseTotal, purge,
  canSearch, resumeNight, searching, startHide, startSearch, timeLeft, useUv, uvCharges,
} from '../../state/night';
import { finished, flash, ghost, log, nightClues, nightSeen, playPurge, resetPurge, speed, toggleSpeed } from '../../state/purgePlayer';
import { run } from '../../state/run';
import { nightKey } from '../../core/run';
import { Button } from '../components/Button';
import { EvidenceCard } from '../components/EvidenceCard';
import { HouseMap } from '../components/HouseMap';
import { Observations } from '../components/Observations';
import { PaperIcon } from '../components/PaperIcon';
import { SoundToggle } from '../components/SoundToggle';
import { SpotStrip } from '../components/SpotStrip';
import { go, reset } from '../router';
import { useDesktop } from '../useDesktop';
import { COACH } from '../../data/tutorial';
import { coach, coachDone, coachTry, computeSafeHint } from '../../state/tutorial';

const PHASE_LABEL = { recon: 'РАЗВЕДКА', door: 'ОН У ДВЕРИ', purge: '' } as const;

export function Night() {
  const desk = useDesktop();
  const r = run.value;

  // New night (or a new case) → new house; coming back from the dossier → resume the clock.
  const key = r ? nightKey(r) : '';
  useEffect(() => {
    if (!run.value) return;
    if (!night.value || nightOf.value !== nightKey(run.value)) {
      resetPurge();
      beginNight();
    } else if (!coach.value || COACH[coach.value].passive) resumeNight();
    return () => pauseNight();
  }, [key]);

  // Tutorial: the next tip for what's on screen now (one at a time, each once).
  useEffect(() => {
    const rr = run.value;
    if (!rr?.tutorial || !night.value) return;
    // A passive note ("watch where he goes") closes by itself when the purge ends.
    if (coach.value && COACH[coach.value].passive && finished.value) coachDone();
    if (coach.value) return;
    const ph = phase.value;
    const nn = rr.cs.night;
    if (nn === 1) {
      if (ph === 'recon') void (coachTry('n1-intro') || coachTry('n1-tags') || coachTry('n1-axe') || coachTry('n1-next'));
      else if (ph === 'door') {
        computeSafeHint();
        // First the sounds behind the door, then where to hide because of them.
        const heard = rr.coachSeen?.includes('n1-rumor');
        void ((bubble.value && coachTry('n1-rumor')) || (heard && coachTry('n1-hide')));
      } else if (!finished.value) coachTry('n1-purge');
      else if (purge.value?.observations.length) coachTry('n1-result');
    } else if (nn === 2 && ph === 'recon' && (uvCharges.value > 0 || uvRoom.value !== null)) {
      void (uvRoom.value === null ? coachTry('n2-uv') : coachTry('n2-search'));
    } else if (nn >= 3 && ph === 'recon') {
      coachTry('n3-free');
    }
  }, [phase.value, finished.value, bubble.value, uvRoom.value, coach.value, purge.value, r?.cs.night]);

  // The killer comes in as soon as hiding ends.
  useEffect(() => {
    if (phase.value === 'purge' && purge.value && !finished.value) void playPurge();
  }, [phase.value, purge.value]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyJ' && phase.value !== 'purge') go('dossier', { fromNight: true });
      else if (/^[0-9]$/.test(e.key)) choose(e.key === '0' ? 9 : Number(e.key) - 1);
      else if (e.key === ' ') {
        e.preventDefault();
        if (phase.value === 'recon') startHide();
        else if (phase.value === 'door') endHide();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!r) {
    queueMicrotask(() => reset('office'));
    return null;
  }
  const n = night.value;
  if (!n || nightOf.value !== key) return <div class="screen" />;

  const ph = phase.value;
  const hot = ph !== 'recon';
  const chosenSpot = chosen.value !== null ? n.spots[chosen.value] : null;

  // One short line: what to do right now. Only before he comes in — then there is nothing to decide.
  let hint: preact.ComponentChildren = null;
  if (notice.value) hint = notice.value;
  else if (ph === 'recon') hint = chosenSpot
    ? <>У <b>№{chosenSpot.index + 1} «{chosenSpot.template.name}»</b>.{r.tutorial && r.cs.night === 1 ? ' Пока тихо.' : ' Обыскать — пока тихо.'}</>
    : <>Пока тихо. Тап по укрытию — подойти к нему, осмотреть дом.</>;
  else if (ph === 'door') hint = chosenSpot
    ? <>Прячешься: <b>№{chosenSpot.index + 1} «{chosenSpot.template.name}»</b>. Слушай дверь — можно перейти.</>
    : <>Он поднимается. Слушай, что за дверью, — и <b>выбери укрытие.</b></>;

  const timer = (
    <div class="hud__timer" aria-hidden="true">
      <div style={{ width: `${ph === 'purge' ? 0 : (timeLeft.value / phaseTotal.value) * 100}%` }} />
    </div>
  );
  const journal = <Button small disabled={ph === 'purge'} onClick={() => go('dossier', { fromNight: true })}>{desk ? 'ЖУРНАЛ [J]' : 'ЖУРНАЛ'}</Button>;
  // The very first night of the lesson is only about listening and hiding: no lamp, no searching yet.
  const lessonOne = Boolean(r.tutorial && r.cs.night === 1);
  const actions = (
    <div class="night__actions">
      {!lessonOne && (
        <div class="night__groups">
          <div class="night__group night__group--items">
            <span class="night__gtitle">ПРЕДМЕТЫ</span>
            <div class="night__row">
              <Button small disabled={uvCharges.value <= 0} onClick={useUv}>УФ ×{uvCharges.value}</Button>
            </div>
          </div>
          <div class="night__group night__group--acts">
            <span class="night__gtitle">ДЕЙСТВИЯ</span>
            <div class="night__row">
              <Button small disabled={!canSearch()} onClick={startSearch}>
                {searching.value ? 'ИЩУ…' : chosen.value !== null ? `ОБЫСКАТЬ №${chosen.value + 1}` : 'ОБЫСКАТЬ'}
              </Button>
            </div>
          </div>
        </div>
      )}
      {ph === 'recon' && <Button variant="go" onClick={startHide}>ДАЛЬШЕ ▶</Button>}
      {ph === 'door' && <Button variant="go" disabled={chosen.value === null} onClick={endHide}>Я ГОТОВ ▶</Button>}
    </div>
  );
  const hintLine = <p class={`night__hint${notice.value ? ' night__hint--notice' : ''}`} aria-live="polite">{hint}</p>;
  const showSpots = ph !== 'purge' || (finished.value && ghost.value);

  if (desk) {
    // Desktop: one control column on the left, the map takes everything else.
    const heard = r.rumors.filter((x) => x.night === r.cs.night);
    return (
      <div class={`night night--desk${hot ? ' night--hot' : ''}${ph === 'purge' && ghost.value ? ' night--ghost' : ''}`}>
        <Flash />
        <aside class="night-side">
          <div class="night-side__clock">
            <header class="night-side__head">
              <span class="hud__night">НОЧЬ {r.cs.night}/{r.cs.maxNights}</span>
              <span class="night-side__phase">{ph === 'purge' ? (finished.value ? 'ОН УШЁЛ' : ghost.value ? 'ПРИЗРАК' : 'ОН ВНУТРИ') : PHASE_LABEL[ph]}</span>
              <span class="night-side__secs">{ph === 'purge' ? '' : Math.ceil(timeLeft.value)}</span>
            </header>
            {timer}
          </div>
          {ph !== 'purge' && (
            <section class="night-side__block">
              {hintLine}
              {actions}
            </section>
          )}
          {ph === 'purge' && !finished.value && <PurgeLog />}
          {ph === 'purge' && finished.value && <NightResult />}
          {heard.length > 0 && ph === 'door' && (
            <section class="night-side__block night-side__rumors">
              <h3>ЗА ДВЕРЬЮ</h3>
              {heard.map((x, i) => <DoorSign key={i} text={x.text} hint={x.hint} sure={x.sure} />)}
            </section>
          )}
          {showSpots && (
            <section class="night-side__spots">
              <h3>УКРЫТИЯ <span class="dim">· клавиши 1–0</span></h3>
              <SpotStrip />
            </section>
          )}
          <footer class="night-side__foot">
            {journal}
            <SoundToggle />
          </footer>
        </aside>
        <main class="night-mapcol">
          <HouseMap />
        </main>
      </div>
    );
  }

  return (
    <div class={`screen night${ph === 'purge' && ghost.value ? ' night--ghost' : ''}`}>
      <Flash />
      <div class={`hud${hot ? ' hud--hot' : ''}`}>
        <span class="hud__night">НОЧЬ {r.cs.night}/{r.cs.maxNights}</span>
        <span class="hud__phase">{ph === 'purge' ? (finished.value ? 'ОН УШЁЛ' : 'ОН ВНУТРИ') : PHASE_LABEL[ph]}</span>
        {timer}
        <span class="hud__secs">{ph === 'purge' ? '' : Math.ceil(timeLeft.value)}</span>
        <SoundToggle />
        {journal}
      </div>

      <HouseMap />

      {ph === 'purge' && !finished.value && <PurgeLog />}
      {ph === 'purge' && finished.value && <NightResult />}

      {ph !== 'purge' && (
        <div class="night__panel">
          {bubble.value && (
            <div class="night__rumor" aria-live="polite">
              <DoorSign text={bubble.value.text} hint={bubble.value.hint} sure={bubble.value.sure} />
            </div>
          )}
          {hintLine}
          {actions}
        </div>
      )}
      {showSpots && <SpotStrip />}
    </div>
  );
}

/** A sign behind the door and what it means for hiding (only part of him — never his whole profile). */
function DoorSign({ text, hint, sure }: { text: string; hint: string; sure: boolean }) {
  return (
    <p class="door-sign">
      «{text}» <span class="dim">{sure ? '· точно' : '· можно ослышаться'}</span>
      <span class="door-sign__hint">→ {hint}</span>
    </p>
  );
}

/** Red screen flash when the player is hit. */
function Flash() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!flash.value) return;
    setOn(true);
    const id = window.setTimeout(() => setOn(false), 60);
    return () => window.clearTimeout(id);
  }, [flash.value]);
  return <div class={`flash${on ? ' flash--on' : ''}`} aria-hidden="true" />;
}

function PurgeLog() {
  return (
    <div class="purge-log panel">
      <ul aria-live="polite">
        {log.value.map((line, i) => <li key={line + i} class={i === 0 ? 'now' : ''}>{line}</li>)}
      </ul>
      <Button small onClick={toggleSpeed}>{speed.value === 1 ? 'УСКОРИТЬ ×3' : 'ОБЫЧНО ×1'}</Button>
    </div>
  );
}

function NightResult() {
  const o = purge.value!.outcome;
  const clues = nightClues.value;
  // Who he went for and what he skipped the player watched on the map himself: only what was left behind is shown.
  const seen = o.survived ? nightSeen.value.filter((x) => x.kind === 'trace') : nightSeen.value;
  const title = o.survived ? 'ОН УШЁЛ' : 'СВЯЗЬ ПРЕРВАНА';
  const lost = !o.survived && o.foundEvidence && o.clues === 0;
  const detail = o.caughtInOpen
    ? 'Ты не успел спрятаться — он увидел тебя первым. Ты ничего не разглядел.'
    : o.survived
      ? 'Осталось только то, что он оставил после себя:'
      : `Он нашёл тебя ${o.killedAtOrder}-м по счёту. С собой ты унёс только одно:`;

  return (
    <div class={`night-result panel${o.survived ? '' : ' night-result--dead'}`}>
      <h2>{title}</h2>
      <p>{detail}</p>
      {seen.length > 0 && <Observations items={seen} />}
      {clues.map((c, i) =>
        c.kind === 'evidence' ? (
          <EvidenceCard key={i} evidence={c.evidence} suspects={run.value?.cs.suspects ?? []} />
        ) : c.kind === 'trait' ? (
          <div key={i} class="found">
            <span class="found__tag"><PaperIcon /> НАЙДЕННАЯ УЛИКА</span>
            <p class="found__title">«{c.trait.clue}»</p>
            <span class="quote__fact" style="padding: 0 10px">→ {LAYER_NAMES[c.layer]}: <b>{c.trait.name}</b> — {c.trait.desc}</span>
          </div>
        ) : (
          <p key={i} class="dim"><PaperIcon size={12} /> Бумаги по делу уже собраны. Лишнее ушло прессе: +$100.</p>
        ),
      )}
      {lost && <p class="dim"><PaperIcon size={12} /> Найденная бумага осталась в доме — с тобой её не унести.</p>}
      {nightMemories.value.map((m) => (
        <div key={m} class="quote quote--memory">
          <span class="quote__head">Осколок памяти:</span> {m}
        </div>
      ))}
      {o.survived && <p class="dim">Что это значит — решать тебе. Отметь признаки в журнале.</p>}
      <Button variant="danger" onClick={() => go('dossier', { fromNight: false })}>В ЖУРНАЛ ▶</Button>
    </div>
  );
}
