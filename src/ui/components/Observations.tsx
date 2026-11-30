import type { Observation } from '../../core/observe';
import { TagChip } from './TagChip';

/** What the player saw during a purge: plain sentences, tags of the spot for reasoning. */
export function Observations({ items }: { items: readonly Observation[] }) {
  return (
    <ul class="obs">
      {items.map((o, i) => (
        <li key={i} class={`obs__item obs__item--${o.kind}`}>
          <span>{o.text}</span>
          {o.spot && (
            <span class="chips">
              {o.spot.tags.map((t) => <TagChip key={t} tag={t} />)}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
