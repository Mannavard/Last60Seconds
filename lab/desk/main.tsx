/**
 * Desk lab (dev only): /lab/desk.html?v=<screen id> — briefing on the desk (case + evidence),
 * then three separate screens after a case: the case itself, the player's result, the intuition flash.
 * Drawn for 1280×720 and scaled whole.
 */
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/press-start-2p/cyrillic-400.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/cyrillic-400.css';
import '@fontsource/ibm-plex-mono/latin-600.css';
import '@fontsource/ibm-plex-mono/cyrillic-600.css';
import '@fontsource/ibm-plex-mono/latin-400-italic.css';
import '@fontsource/ibm-plex-mono/cyrillic-400-italic.css';
import '../../src/styles/fonts.css';
import '../../src/styles/theme.css';
import '../../src/styles/components.css';
import '../../src/styles/crt.css';
import '../folder/folder.css';
import './desk.css';
import { render } from 'preact';
import { SCREENS as BASE } from './screens';
import { FINAL } from './final';

const SCREENS = [...BASE, ...FINAL];

const q = new URLSearchParams(location.search);
const id = q.get('v') ?? SCREENS[0].id;

const fit = () => {
  const z = Math.min(innerWidth / 1280, innerHeight / 720);
  document.documentElement.style.setProperty('--z', String(z));
};
fit();
addEventListener('resize', fit);

function App() {
  const v = SCREENS.find((x) => x.id === id) ?? SCREENS[0];
  return (
    <>
      <div class="f-bg" />
      <div class={`f-stage k-${v.id}`}>{v.render()}</div>
      <div class="crt" />
    </>
  );
}

render(<App />, document.getElementById('app')!);
