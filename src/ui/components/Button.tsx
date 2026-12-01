import type { ComponentChildren } from 'preact';

interface Props {
  children: ComponentChildren;
  onClick?: () => void;
  variant?: 'default' | 'danger' | 'ghost' | 'go' | 'item' | 'act';
  small?: boolean;
  wide?: boolean;
  disabled?: boolean;
  selected?: boolean;
}

export function Button({ children, onClick, variant = 'default', small, wide, disabled, selected }: Props) {
  const cls = ['btn'];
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
      {children}
    </button>
  );
}
