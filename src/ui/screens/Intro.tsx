import { useEffect, useState } from 'preact/hooks';
import menuArt from '../../assets/menu-bg.webp';
import { INTRO } from '../../data/story';
import { updateProgress } from '../../state/progress';
import { Button } from '../components/Button';
import { Typewriter } from '../components/Typewriter';
import { Rain } from '../components/Rain';
import { go, reset } from '../router';
import { needsTutorial } from '../../core/progress';
import { TRAINING_CASE } from '../../data/cases';
import { progress } from '../../state/progress';

/** Story slides over zoomed crops of the key art. Tap: finish the line, tap again: next slide. */
export function Intro() {
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState(false);
  const [skip, setSkip] = useState(0);
  const slide = INTRO[index];
  const last = index === INTRO.length - 1;

  const finish = () => {
    updateProgress((p) => {
      p.introSeen = true;
    });
    reset('office');
    // New players go straight into the training case (they can skip it there).
    if (needsTutorial(progress.value)) go('briefing', { caseId: TRAINING_CASE.id });
  };

  const advance = () => {
    if (!typed) {
      setSkip((s) => s + 1);
      return;
    }
    if (last) finish();
    else {
      setTyped(false);
      setIndex((i) => i + 1);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
        e.preventDefault();
        advance();
      }
      if (e.key === 'Escape') finish();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div class="intro" onClick={advance} role="button" aria-label="Дальше">
      <div class="intro__art">
        <img
          key={index}
          src={menuArt}
          alt=""
          style={{
            objectPosition: `${slide.focus.x}% ${slide.focus.y}%`,
            transformOrigin: `${slide.focus.x}% ${slide.focus.y}%`,
            '--z': String(slide.focus.zoom),
          }}
        />
        <Rain density={0.7} />
        <div class="intro__fade" />
      </div>

      <div class="intro__top" onClick={(e) => e.stopPropagation()}>
        <div class="dots" aria-label={`Слайд ${index + 1} из ${INTRO.length}`}>
          {INTRO.map((_, i) => <span key={i} class={i <= index ? 'on' : ''} />)}
        </div>
        <Button small variant="ghost" onClick={finish}>ПРОПУСТИТЬ ▶▶</Button>
      </div>

      <p class="intro__text">
        <Typewriter key={index} text={slide.text} skipSignal={skip} onDone={() => setTyped(true)} />
      </p>

      <div class="intro__hint">
        {typed && last ? (
          <span onClick={(e) => e.stopPropagation()}>
            <Button variant="danger" onClick={finish}>В ОФИС ▶</Button>
          </span>
        ) : (
          <span class="tap">{typed ? 'ТАПНИ, ЧТОБЫ ПРОДОЛЖИТЬ' : ''}</span>
        )}
      </div>
    </div>
  );
}
