import { useEffect, useState } from 'preact/hooks';
import { bang, begin, finishPrologue, prologueSeen, stage, thought, watchStrike } from '../../state/prologue';
import { night } from '../../state/night';
import { HouseMap } from '../components/HouseMap';

/**
 * The prologue (state/prologue.ts): the house, and nothing else on screen — no clock, no panels, no numbers.
 * Only the thought when it comes, the hiding places when it's time to pick, and at the end red, then black.
 */
export function Prologue() {
  const st = stage.value;
  // Skippable only once it has been seen through.
  const [skippable] = useState(prologueSeen);
  const [shaking, setShaking] = useState(false);

  useEffect(() => watchStrike(), []);
  useEffect(() => {
    if (!bang.value) return;
    setShaking(true);
    const id = window.setTimeout(() => setShaking(false), 260);
    return () => window.clearTimeout(id);
  }, [bang.value]);
  useEffect(() => {
    if (!skippable) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finishPrologue();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [skippable]);

  if (st === 'gate') {
    return (
      <div class="prologue prologue--gate">
        <button type="button" class="prologue__start" onClick={begin}>НАЧАТЬ</button>
        <p class="prologue__phones">в наушниках страшнее</p>
      </div>
    );
  }
  const n = night.value;
  return (
    <div class={`prologue prologue--${st}${shaking ? ' prologue--shake' : ''}`}>
      {n && (
        <div class="prologue__map">
          <HouseMap />
        </div>
      )}
      {thought.value.length > 0 && (
        <p class="prologue__thought" aria-live="polite">
          {thought.value.map((t, i) => <span key={i}>{t} </span>)}
        </p>
      )}
      <div class="prologue__red" aria-hidden="true" />
      <div class="prologue__dark" aria-hidden="true" />
      {skippable && st !== 'dark' && (
        <button type="button" class="prologue__skip" onClick={finishPrologue}>ПРОПУСТИТЬ · ESC</button>
      )}
    </div>
  );
}
