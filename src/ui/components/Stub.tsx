import type { ComponentChildren } from 'preact';

/** Dashed placeholder box that says which roadmap part fills it in. */
export function Stub({ part, children, class: extra }: { part: number; children: ComponentChildren; class?: string }) {
  return (
    <div class={`stub${extra ? ` ${extra}` : ''}`}>
      {children}
      <div class="dim" style={{ fontSize: '12px', marginTop: '6px' }}>
        → наполняется в части {part}
      </div>
    </div>
  );
}
