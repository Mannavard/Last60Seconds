import { toChildArray, type ComponentChildren } from 'preact';

/** ▶ and ◀ in a label become drawn triangles: the heading font has no such glyphs, and the fallback sits off-centre. */
export function arrows(children: ComponentChildren): ComponentChildren {
  const list = toChildArray(children);
  // Solo (no air around it) only when the whole label is arrows: "◀ " + {label} is two children, still a label.
  const solo = list.every((c) => typeof c === 'string' && /^[\s▶◀]*$/.test(c));
  return list.flatMap((c): ComponentChildren[] => {
    if (typeof c !== 'string') return [c];
    const parts = c.split(/ *([▶◀]) */).filter(Boolean);
    return parts.map((part) =>
      part === '▶' || part === '◀'
        ? <span class={`arr arr--${part === '▶' ? 'r' : 'l'}${solo ? ' arr--solo' : ''}`} aria-hidden="true" />
        : part,
    );
  });
}

interface Props {
  children: ComponentChildren;
  onClick?: () => void;
  variant?: 'default' | 'danger' | 'ghost' | 'go' | 'item' | 'act';
  small?: boolean;
  wide?: boolean;
  disabled?: boolean;
  selected?: boolean;
  /** Extra classes (what the lesson points at). */
  className?: string;
}

export function Button({ children, onClick, variant = 'default', small, wide, disabled, selected, className }: Props) {
  const cls = ['btn'];
  if (className) cls.push(className);
  if (variant !== 'default') cls.push(`btn--${variant}`);
  if (small) cls.push('btn--small');
  if (wide) cls.push('btn--wide');
  return (
    <button
      type="button"
      class={cls.join(' ')}
      onClick={onClick}
      disabled={disabled}
      aria-selected={selected}
    >
      {arrows(children)}
    </button>
  );
}
