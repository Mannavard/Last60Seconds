import { signal } from '@preact/signals';
import { musicEnabled, setMusicEnabled } from '../../audio/music';

const on = signal(musicEnabled());

/** Music on/off, separate from sound effects. */
export function MusicToggle() {
  const toggle = () => {
    on.value = !on.value;
    setMusicEnabled(on.value);
  };
  return (
    <button type="button" class="btn btn--small btn--ghost sound-toggle" onClick={toggle} aria-pressed={on.value} aria-label={on.value ? 'Выключить музыку' : 'Включить музыку'}>
      {on.value ? 'МУЗЫКА ♫' : 'МУЗЫКА ✕'}
    </button>
  );
}
