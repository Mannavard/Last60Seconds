import { effect } from '@preact/signals';
import { memoryMotif, setMood, setUrgency, startMusic, type Mood } from '../audio/music';
import { route } from '../ui/router';
import { nightMemories, phase, phaseTotal, timeLeft } from './night';
import { finished } from './purgePlayer';
import { stage } from './prologue';

/**
 * Wires the music to the game: the theme follows the screen and the night phase,
 * the hide-phase pulse follows the clock, and every returning memory plays its motif.
 */
export function initMusic(): void {
  // Browsers only allow sound after a user gesture.
  const unlock = () => {
    startMusic();
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);

  effect(() => {
    // Menu theme only in the menu and the intro; noir jazz between cases; dread at night.
    const id = route.value.id;
    let mood: Mood = id === 'menu' || id === 'intro' ? 'menu' : 'office';
    if (id === 'prologue') mood = stage.value === 'bang' || stage.value === 'pick' || stage.value === 'hunt' ? 'prologue' : 'off';
    if (id === 'night') {
      const ph = phase.value;
      mood = ph === 'recon' ? 'recon' : ph === 'door' ? 'hide' : finished.value ? 'office' : 'purge';
    }
    setMood(mood);
  });

  effect(() => {
    if (route.value.id === 'night' && phase.value === 'door') setUrgency(1 - timeLeft.value / phaseTotal.value);
  });

  let heard = 0;
  effect(() => {
    const n = nightMemories.value.length;
    if (n > heard) memoryMotif();
    heard = n;
  });
}

/** The verdict screen plays the motif itself when it shows memories. */
export { memoryMotif };
