import { useEffect, useRef } from 'preact/hooks';
import { hasSprite, spriteUrl } from '../../render/sprites';
import { choose, chosen, hovered, night, phase, purge, searchTick, searching, uvRoom } from '../../state/night';
import { revealed, struck } from '../../state/purgePlayer';
import { PaperIcon } from './PaperIcon';
import { TagChip } from './TagChip';
import { coach, safeHint } from '../../state/tutorial';
import { COACH } from '../../data/tutorial';

/** The 10 hiding spots as cards. Same selection/hover state as the map. */
export function SpotStrip() {
  const n = night.value!;
  const ref = useRef<HTMLDivElement>(null);
  const inPurge = phase.value === 'purge' && purge.value !== null;
  // Dead on normal / hard: what he did after the dark stays unknown.
  const done = inPurge && revealed.value;
  const marks = coach.value ? COACH[coach.value].tags : undefined;

  // Keep the chosen card visible on phones, where the strip scrolls sideways.
  useEffect(() => {
    if (chosen.value === null) return;
    ref.current?.querySelector(`[data-i="${chosen.value}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [chosen.value]);

  return (
    <div class="spots" ref={ref} role="listbox" aria-label="Укрытия">
      {n.spots.map((s) => {
        const cls = ['spot'];
        if (phase.value !== 'purge') cls.push('spot--pick');
        if (chosen.value === s.index) cls.push('spot--me');
        if (hovered.value === s.index) cls.push('spot--hl');
        if (uvRoom.value === s.roomId) cls.push('spot--uv');
        void searchTick.value;
        const empty = n.searched.includes(s.index) && s.index !== n.evidenceIndex && s.index !== n.noteIndex;
        const showNote = s.index === n.noteIndex && (n.foundNote || done);
        const showEvidence = s.index === n.evidenceIndex && (n.foundEvidence || done);
        const progress = searching.value?.spot === s.index ? searching.value.progress : null;
        if (empty) cls.push('spot--empty');
        if (safeHint.value.includes(s.index) && phase.value === 'door') cls.push('spot--hint');
        const order = inPurge ? struck.value.indexOf(s.index) : -1;
        if (order >= 0) cls.push('spot--cleared');
        else if (done) cls.push('spot--safe');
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
                {[...s.tags].map((t) => <TagChip key={t} tag={t} highlight={s.addedTags.has(t)} mark={marks?.[t]} />)}
              </span>
              {done && (
                <span class={`spot__order${order < 0 ? ' spot__order--safe' : ''}`}>
                  {order >= 0 ? `проверил ${order + 1}-м` : 'не тронул'}
                </span>
              )}
            </span>
            {showEvidence && <span class="spot__flag"><PaperIcon size={13} /></span>}
            {showNote && <span class="spot__flag spot__flag--note">✎</span>}
            {empty && !done && <span class="spot__empty">пусто</span>}
            {progress !== null && <span class="spot__search" style={{ width: `${Math.round(progress * 100)}%` }} />}
          </button>
        );
      })}
    </div>
  );
}
