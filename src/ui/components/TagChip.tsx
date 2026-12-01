import { TAG_NAMES, type TagId } from '../../data/tags';

/** `mark` — lit up by the tutorial in the tag's own colour (the tip's text says which way it pulls). */
export function TagChip({ tag, highlight, mark }: { tag: TagId; highlight?: boolean; mark?: 'bad' | 'good' }) {
  return <span class={`chip chip--${tag}${highlight ? ' chip--hl' : ''}${mark ? ` chip--${mark}` : ''}`}>{TAG_NAMES[tag]}</span>;
}
