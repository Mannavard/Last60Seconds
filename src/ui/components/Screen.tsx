import type { ComponentChildren } from 'preact';
import { back } from '../router';
import { Button } from './Button';

interface Props {
  title?: string;
  /** Show a "назад" button in the header. */
  canGoBack?: boolean;
  /** Override where "назад" leads (default: previous screen). */
  onBack?: () => void;
  /** Extra element on the right side of the header. */
  headerRight?: ComponentChildren;
  footer?: ComponentChildren;
  center?: boolean;
  /** Label of the back button (default «НАЗАД»). */
  backLabel?: string;
  /**
   * Desktop look of this screen (phones ignore it): the office stays in the background,
   * blurred, and the content becomes a case folder, an evidence board, an archive or a newspaper desk.
   */
  desk?: 'folder' | 'board' | 'archive' | 'paper';
  /** Extra class on the frame (a screen's own desktop layout). */
  className?: string;
  children: ComponentChildren;
}

/** Standard screen frame: header, scrollable body, sticky-ish footer. */
export function Screen({ title, canGoBack, onBack, headerRight, footer, center, backLabel, desk, className, children }: Props) {
  return (
    <div class={`screen${center ? ' screen--center' : ''}${desk ? ` screen--desk screen--desk-${desk}` : ''}${className ? ` ${className}` : ''}`}>
      {(title || canGoBack || headerRight) && (
        <header class="screen__head">
          {canGoBack && (
            <Button small variant="ghost" onClick={onBack ?? back}>
              ◀ {backLabel ?? 'НАЗАД'}
            </Button>
          )}
          {title && <h2>{title}</h2>}
          {headerRight}
        </header>
      )}
      <main class="screen__body">{children}</main>
      {footer && <footer class="screen__foot">{footer}</footer>}
    </div>
  );
}
