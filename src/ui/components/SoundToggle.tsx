import { signal } from '@preact/signals';
import { setMuted } from '../../audio/sfx';

const KEY = 'last60.muted';

function readMuted(): boolean {
  try {
    return window.localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

const muted = signal(readMuted());
setMuted(muted.value);

export function SoundToggle() {
  const toggle = () => {
    muted.value = !muted.value;
    setMuted(muted.value);
    try {
      window.localStorage.setItem(KEY, muted.value ? '1' : '0');
    } catch {
      /* ignore */
    }
  };
  return (
    <button type="button" class="btn btn--small btn--ghost sound-toggle" onClick={toggle} aria-pressed={!muted.value} aria-label={muted.value ? 'Включить звук' : 'Выключить звук'}>
      {muted.value ? 'ЗВУК ✕' : 'ЗВУК ♪'}
    </button>
  );
}
