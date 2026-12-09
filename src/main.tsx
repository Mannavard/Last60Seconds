import { render } from 'preact';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/press-start-2p/cyrillic-400.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/cyrillic-400.css';
import '@fontsource/ibm-plex-mono/latin-600.css';
import '@fontsource/ibm-plex-mono/cyrillic-600.css';
import { App } from './app';
import { initMusic } from './state/music';
import { initCoach } from './state/tutorial';
import { prologueSeen, startPrologue } from './state/prologue';
import './styles/fonts.css';
import './styles/theme.css';
import './styles/components.css';
import './styles/scenes.css';
import './styles/encyclopedia.css';
import './styles/night.css';
import './styles/night-desk.css';
import './styles/dossier.css';
import './styles/office.css';
import './styles/journal-desk.css';
import './styles/crt.css';
import './styles/casefile.css';
import './styles/court.css';
import './styles/prologue.css';

// The very first launch opens on the prologue: you are the victim, before anything is explained.
if (!prologueSeen()) startPrologue(true);
render(<App />, document.getElementById('app')!);

// Dev only: a handle for screenshot scripts (never in production builds).
if (import.meta.env.DEV) {
  void Promise.all([import('./ui/router'), import('./state/run'), import('./state/night'), import('./state/purgePlayer')]).then(([R, S, N, P]) => {
    (window as unknown as { __dev: unknown }).__dev = { R, S, N, P };
  });
}
initMusic();
initCoach();


// Offline play + "add to home screen" (production builds only).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* offline mode is optional */
    });
  });
}
