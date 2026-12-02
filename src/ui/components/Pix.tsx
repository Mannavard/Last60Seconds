import type { TagId } from '../../data/tags';
import { ICONS, shade, shine, TAG_COLOR, VERDICT, type Verdict } from '../icons';

/** One pixel icon from icons.ts, drawn pixel for pixel. */
export function Pix({ k, size = 13, color }: { k: string; size?: number; color: string }) {
  const rows = ICONS[k];
  const fill: Record<string, string> = { '#': color, '+': shine(color), '=': shade(color) };
  return (
    <svg class="pix" width={size} height={size} viewBox={`0 0 ${rows.length} ${rows.length}`} shape-rendering="crispEdges" aria-hidden="true">
      {rows.flatMap((row, y) => [...row].map((c, x) => (fill[c] ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" style={{ fill: fill[c] }} /> : null)))}
    </svg>
  );
}

export const TagIcon = ({ tag, size = 13 }: { tag: TagId; size?: number }) => <Pix k={tag} size={size} color={TAG_COLOR[tag]} />;

/** Danger / safe / unsure as a shape in its colour; with `word`, the word too. */
export function VerdictMark({ kind, size = 13, word = false }: { kind: Verdict; size?: number; word?: boolean }) {
  const v = VERDICT[kind];
  return (
    <span class={`vmark vmark--${kind}`}>
      <Pix k={v.icon} size={size} color={v.color} />
      {word && <span>{v.word}</span>}
    </span>
  );
}
