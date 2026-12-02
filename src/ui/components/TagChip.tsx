import { TAG_NAMES, type TagId } from '../../data/tags';
import { TagIcon } from './Pix';

/**
 * A tag: its icon and its word in a frame of its colour.
 * `pull` — what tonight's signs make of it (red: draws him, green: keeps him away).
 * `mark` — lit up by the tutorial in the tag's own colour (the tip's text says which way it pulls).
 */
export function TagChip({ tag, highlight, mark, pull, word = true }: { tag: TagId; highlight?: boolean; mark?: 'bad' | 'good'; pull?: 'bad' | 'good' | null; word?: boolean }) {
  const cls = `chip chip--${tag}${highlight ? ' chip--hl' : ''}${mark ? ` chip--${mark}` : ''}${pull ? ` chip--pull-${pull}` : ''}${word ? '' : ' chip--icon'}`;
  return (
    <span class={cls} title={word ? undefined : TAG_NAMES[tag]}>
      <TagIcon tag={tag} />
      {word && <span>{TAG_NAMES[tag]}</span>}
    </span>
  );
}
