import { useEffect, useRef } from 'preact/hooks';
import { hasSprite, spriteUrl } from '../../render/sprites';
import { choose, chosen, hovered, night, phase, purge, uvSpots } from '../../state/night';
import { TagChip } from './TagChip';

/** The 10 hiding spots as cards. Same selection/hover state as the map. */
export function SpotStrip() {
  const n = night.value!;
  const ref = useRef<HTMLDivElement>(null);
  const p = purge.value;
  const targets = p?.plan.targets ?? [];

  // Keep the chosen card visible on phones, where the strip scrolls sideways.
  useEffect(() => {
    if (chosen.value === null) return;
    ref.current?.querySelector(`[data-i="${chosen.value}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [chosen.value]);

  return (
    <div class="spots" ref={ref} role="listbox" aria-label="Укрытия">
      {n.spots.map((s) => {
        const cls = ['spot'];
        if (phase.value === 'hide') cls.push('spot--pick');
        if (chosen.value === s.index) cls.push('spot--me');
        if (hovered.value === s.index) cls.push('spot--hl');
        if (uvSpots.value.includes(s.index)) cls.push('spot--uv');
        if (p) cls.push(targets.includes(s.index) ? 'spot--cleared' : 'spot--safe');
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
            </span>
            {s.index === n.evidenceIndex && <span class="spot__flag">✉</span>}
          </button>
        );
      })}
    </div>
  );
}
