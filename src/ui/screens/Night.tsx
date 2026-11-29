import { useEffect } from 'preact/hooks';
import { BALANCE } from '../../data/balance';
import { LAYER_NAMES } from '../../data/traits';
import {
  beginNight, choose, chosen, endHide, night, nightNumber, notice, pauseNight, phase, phaseTotal, purge,
  resumeNight, startHide, timeLeft, useUv, uvCharges,
} from '../../state/night';
import { awardClues, run } from '../../state/run';
import { Button } from '../components/Button';
import { HouseMap } from '../components/HouseMap';
import { SpotStrip } from '../components/SpotStrip';
import { go, reset } from '../router';

const PHASE_LABEL = { recon: 'РАЗВЕДКА', hide: 'ПРЯЧЬСЯ!', purge: 'ОН ЗДЕСЬ' } as const;

export function Night() {
  const r = run.value;

  useEffect(() => {
    if (!run.value) return;
    if (!night.value || nightNumber.value !== run.value.cs.night) beginNight();
    else resumeNight();
    return () => pauseNight();
  }, [r?.cs.night]);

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
  else if (ph === 'recon') hint = <>Осмотри дом и <b>слушай</b>, что за красной дверью.</>;
  else if (ph === 'hide') hint = chosenSpot
    ? <>Ты в укрытии <b>{chosenSpot.index + 1} · {chosenSpot.template.name}</b>. Можно передумать.</>
    : <>Шаги на лестнице. <b>Выбери укрытие</b> — тап по мебели или карточке.</>;
  else hint = <>Он внутри.</>;

  return (
    <div class="screen night">
      <div class={`hud${hot ? ' hud--hot' : ''}`}>
        <span class="hud__night">НОЧЬ {r.cs.night}/{r.cs.maxNights}</span>
        <span class="hud__phase">{PHASE_LABEL[ph]}</span>
        <div class="hud__timer" aria-hidden="true">
          <div style={{ width: `${ph === 'purge' ? 0 : (timeLeft.value / phaseTotal.value) * 100}%` }} />
        </div>
        <span class="hud__secs">{ph === 'purge' ? '' : Math.ceil(timeLeft.value)}</span>
        <Button small onClick={() => go('dossier', { fromNight: true })}>ДОСЬЕ</Button>
      </div>

      <p class={`night__hint${notice.value ? ' night__hint--notice' : ''}`}>{hint}</p>

      <HouseMap />

      {ph === 'purge' ? <PurgeStub /> : (
        <>
          <SpotStrip />
          <div class="night__actions">
            <Button small disabled={uvCharges.value <= 0} onClick={useUv}>
              УФ-ФОНАРЬ ×{uvCharges.value}
            </Button>
            {ph === 'recon' && <Button variant="danger" onClick={startHide}>ДАЛЬШЕ ▶</Button>}
            {ph === 'hide' && <Button variant="danger" disabled={chosen.value === null} onClick={endHide}>Я ГОТОВ ▶</Button>}
          </div>
        </>
      )}
    </div>
  );
}

/** Temporary until Part 6 animates the purge: shows the result and closes the loop. */
function PurgeStub() {
  const p = purge.value!;
  const o = p.outcome;
  const title = o.survived ? 'ТЫ ВЫЖИЛ' : 'СВЯЗЬ ПРЕРВАНА';
  const detail = o.caughtInOpen
    ? 'Ты не успел спрятаться.'
    : o.survived
      ? `Он проверил ${BALANCE.clearCount} укрытий и прошёл мимо тебя.${o.foundEvidence ? ' В укрытии была улика ✉.' : ''}`
      : `Он нашёл тебя ${o.killedAtOrder}-м по счёту.`;

  const next = () => {
    const clues = awardClues(o.clues);
    go('dossier', { fromNight: false, clues: clues.map((c) => (c.kind === 'trait' ? LAYER_NAMES[c.layer] : '+$100')) });
  };

  return (
    <div class={`purge-stub panel${o.survived ? '' : ' purge-stub--dead'}`}>
      <h2>{title}</h2>
      <p>{detail} {o.clues > 0 ? `Примет: +${o.clues}.` : 'Примет нет.'}</p>
      <p class="dim" style={{ fontSize: '13px' }}>Анимация зачистки появится в части 6. На карте: красное — где он ударил, зелёное — где не был.</p>
      <Button variant="danger" onClick={next}>В ДОСЬЕ ▶</Button>
    </div>
  );
}
