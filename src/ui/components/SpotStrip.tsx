import { useEffect, useRef } from 'preact/hooks';
import { weightBreakdown } from '../../core/killer';
import { hasSprite, spriteUrl } from '../../render/sprites';
import { choose, chosen, hovered, night, phase, purge, uvSpots } from '../../state/night';
import { finished, ghost, struck } from '../../state/purgePlayer';
import { run } from '../../state/run';
import { TagChip } from './TagChip';

/** The 10 hiding spots as cards. Same selection/hover state as the map. */
export function SpotStrip() {
  const n = night.value!;
  const ref = useRef<HTMLDivElement>(null);
  const inPurge = phase.value === 'purge' && purge.value !== null;
  const done = inPurge && finished.value;
  const showWeights = done && ghost.value;
  const killer = run.value?.cs.killer;

  // Keep the chosen card visible on phones, where the strip scrolls sideways.
  useEffect(() => {
    if (chosen.value === null) return;
    ref.current?.querySelector(`[data-i="${chosen.value}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [chosen.value]);

  return (
    <div class={`spots${showWeights ? ' spots--weights' : ''}`} ref={ref} role="listbox" aria-label="Укрытия">
      {n.spots.map((s) => {
        const cls = ['spot'];
        if (phase.value === 'hide') cls.push('spot--pick');
        if (chosen.value === s.index) cls.push('spot--me');
        if (hovered.value === s.index) cls.push('spot--hl');
        if (uvSpots.value.includes(s.index)) cls.push('spot--uv');
        if (inPurge && struck.value.includes(s.index)) cls.push('spot--cleared');
        else if (done) cls.push('spot--safe');
        const parts = showWeights && killer ? weightBreakdown(s, killer) : null;
        return (
          <button
            key={s.index}
            type="button"
            data-i={s.index}
            role="option"
            aria-selected={chosen.value === s.index}
            class={cls.join(' ')}
            onClick={() => choose(s.index)}
            onPointerEnter={() => (hovered.value = s.index)}
            onPointerLeave={() => (hovered.value = null)}
          >
            <span class="spot__num">{s.index + 1}</span>
            {hasSprite(s.template.sprite) && <img class="px spot__img" src={spriteUrl(s.template.sprite)} alt="" />}
            <span class="spot__info">
              <span class="spot__name">{s.template.name}</span>
              <span class="chips">
                {[...s.tags].map((t) => <TagChip key={t} tag={t} highlight={s.addedTags.has(t)} />)}
              </span>
              {parts && (
                <span class="spot__weight">
                  вес <b>{parts.reduce((a, x) => a + x.value, 0)}</b>
                  {parts.length > 1 && ' = ' + parts.slice(1).map((x) => `${x.value > 0 ? '+' : ''}${x.value}`).join(' ') + ' + 🎲'}
                </span>
              )}
            </span>
            {s.index === n.evidenceIndex && <span class="spot__flag">✉</span>}
          </button>
        );
      })}
    </div>
  );
}
