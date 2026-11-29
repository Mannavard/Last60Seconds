import { TAG_NAMES, type TagId } from '../../data/tags';

export function TagChip({ tag, highlight }: { tag: TagId; highlight?: boolean }) {
  return <span class={`chip chip--${tag}${highlight ? ' chip--hl' : ''}`}>{TAG_NAMES[tag]}</span>;
}
