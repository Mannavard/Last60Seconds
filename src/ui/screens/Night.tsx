import { useEffect, useState } from 'preact/hooks';
import { LAYER_NAMES } from '../../data/traits';
import {
  beginNight, choose, chosen, endHide, night, nightNumber, notice, pauseNight, phase, phaseTotal, purge,
  resumeNight, searching, startHide, startSearch, timeLeft, useUv, uvCharges,
} from '../../state/night';
import { finished, flash, ghost, log, nightClues, nightSeen, playPurge, resetPurge, speed, toggleSpeed } from '../../state/purgePlayer';
import { run } from '../../state/run';
import { Button } from '../components/Button';
import { HouseMap } from '../components/HouseMap';
import { Observations } from '../components/Observations';
import { SoundToggle } from '../components/SoundToggle';
import { SpotStrip } from '../components/SpotStrip';
import { go, reset } from '../router';

const PHASE_LABEL = { recon: 'РАЗВЕДКА', hide: 'ПРЯЧЬСЯ!', purge: 'ОН ЗДЕСЬ' } as const;

export function Night() {
  const r = run.value;

  // New night → new house; coming back from the dossier → resume the clock.
  useEffect(() => {
    if (!run.value) return;
    if (!night.value || nightNumber.value !== run.value.cs.night) {
      resetPurge();
      beginNight();
    } else resumeNight();
    return () => pauseNight();
  }, [r?.cs.night]);

  // The killer comes in as soon as hiding ends.
  useEffect(() => {
    if (phase.value === 'purge' && purge.value && !finished.value) void playPurge();
  }, [phase.value, purge.value]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) choose(e.key === '0' ? 9 : Number(e.key) - 1);
      else if (e.key === ' ') {
        e.preventDefault();
        if (phase.value === 'recon') startHide();
        else if (phase.value === 'hide') endHide();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!r) {
    queueMicrotask(() => reset('caseSelect'));
    return null;
  }
  const n = night.value;
  if (!n || nightNumber.value !== r.cs.night) return <div class="screen" />;

  const ph = phase.value;
  const hot = ph !== 'recon';
  const chosenSpot = chosen.value !== null ? n.spots[chosen.value] : null;

  let hint: preact.ComponentChildren;
  if (notice.value) hint = notice.value;
  else if (ph === 'recon') hint = chosenSpot
    ? <>Ты у <b>{chosenSpot.index + 1} · {chosenSpot.template.name}</b>. Можно обыскать — улика где-то в доме.</>
    : <>Слушай, что за красной дверью. Тап по укрытию — подойти и обыскать.</>;
  else if (ph === 'hide') hint = chosenSpot
    ? <>Ты в укрытии <b>{chosenSpot.index + 1} · {chosenSpot.template.name}</b>. Можно передумать.</>
    : <>Шаги на лестнице. <b>Выбери укрытие</b> — тап по мебели или карточке.</>;
  else if (ghost.value) hint = <>Ты погиб. Смотри, <b>куда он идёт</b> — и что обходит стороной.</>;
  else hint = chosenSpot ? <>Ты в укрытии <b>{chosenSpot.index + 1}</b>. Не дыши.</> : null;

  return (
    <div class={`screen night${ph === 'purge' && ghost.value ? ' night--ghost' : ''}`}>
      <Flash />
      <div class={`hud${hot ? ' hud--hot' : ''}`}>
        <span class="hud__night">НОЧЬ {r.cs.night}/{r.cs.maxNights}</span>
        <span class="hud__phase">{ph === 'purge' && ghost.value ? 'ПРИЗРАК' : PHASE_LABEL[ph]}</span>
        <div class="hud__timer" aria-hidden="true">
          <div style={{ width: `${ph === 'purge' ? 0 : (timeLeft.value / phaseTotal.value) * 100}%` }} />
        </div>
        <span class="hud__secs">{ph === 'purge' ? '' : Math.ceil(timeLeft.value)}</span>
        <SoundToggle />
        <Button small disabled={ph === 'purge'} onClick={() => go('dossier', { fromNight: true })}>ЖУРНАЛ</Button>
      </div>

      <p class={`night__hint${notice.value ? ' night__hint--notice' : ''}`}>{hint}</p>

      <HouseMap />

      {ph === 'purge' && !finished.value && <PurgeLog />}
      {ph === 'purge' && finished.value && <NightResult />}
      {(ph !== 'purge' || (finished.value && ghost.value)) && <SpotStrip />}

      {ph !== 'purge' && (
        <div class="night__actions">
          <Button small disabled={uvCharges.value <= 0} onClick={useUv}>
            УФ ×{uvCharges.value}
          </Button>
          <Button
            small
            disabled={chosen.value === null || searching.value !== null || n.foundEvidence || n.searched.includes(chosen.value)}
            onClick={startSearch}
          >
            {searching.value ? 'ИЩУ…' : chosen.value !== null ? `ОБЫСКАТЬ №${chosen.value + 1}` : 'ОБЫСКАТЬ'}
          </Button>
          {ph === 'recon' && <Button variant="danger" onClick={startHide}>ДАЛЬШЕ ▶</Button>}
          {ph === 'hide' && <Button variant="danger" disabled={chosen.value === null} onClick={endHide}>Я ГОТОВ ▶</Button>}
        </div>
      )}
    </div>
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
  const seen = nightSeen.value;
  const title = o.survived ? 'ТЫ ВЫЖИЛ' : 'СВЯЗЬ ПРЕРВАНА';
  const detail = o.caughtInOpen
    ? 'Ты не успел спрятаться — он увидел тебя первым. Ты ничего не разглядел.'
    : o.survived
      ? 'Он прошёл мимо. Вот что ты успел заметить:'
      : `Он нашёл тебя ${o.killedAtOrder}-м по счёту. Ты успел заметить только одно:`;

  return (
    <div class={`night-result panel${o.survived ? '' : ' night-result--dead'}`}>
      <h2>{title}</h2>
      <p>{detail}</p>
      {seen.length > 0 && <Observations items={seen} />}
      {clues.map((c, i) =>
        c.kind === 'trait' ? (
          <div key={i} class="quote">
            <span class="quote__head">✉ Улика из обыска:</span> «{c.trait.clue}»
            <span class="quote__fact">→ {LAYER_NAMES[c.layer]}: <b>{c.trait.name}</b> — {c.trait.desc}</span>
          </div>
        ) : (
          <p key={i} class="dim">✉ Всё о нём уже известно. Лишняя улика ушла прессе: +$100.</p>
        ),
      )}
      {o.survived && <p class="dim">Что это значит — решать тебе. Отметь признаки в журнале.</p>}
      <Button variant="danger" onClick={() => go('dossier', { fromNight: false })}>В ЖУРНАЛ ▶</Button>
    </div>
  );
}
