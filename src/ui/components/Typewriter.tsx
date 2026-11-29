import { useEffect, useState } from 'preact/hooks';

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

interface Props {
  text: string;
  /** Characters per second. */
  speed?: number;
  /** Bump this number to show the whole text at once. */
  skipSignal?: number;
  onDone?: () => void;
}

/** Prints text letter by letter. Remount (change `key`) to restart. */
export function Typewriter({ text, speed = 40, skipSignal = 0, onDone }: Props) {
  const [shown, setShown] = useState(() => (reducedMotion() ? text.length : 0));
  const done = shown >= text.length;

  useEffect(() => {
    if (done) return;
    const id = window.setInterval(() => setShown((s) => Math.min(text.length, s + 1)), 1000 / speed);
    return () => window.clearInterval(id);
  }, [done, text, speed]);

  useEffect(() => {
    if (skipSignal) setShown(text.length);
  }, [skipSignal, text]);

  useEffect(() => {
    if (done) onDone?.();
  }, [done]);

  return (
    <span aria-label={text}>
      <span aria-hidden="true">{text.slice(0, shown)}</span>
      {!done && <span class="caret" aria-hidden="true">▌</span>}
    </span>
  );
}
