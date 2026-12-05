/**
 * Case-as-a-real-folder lab (dev only): /lab/folder.html?v=a&s=cover|brief|closed|lost
 * Drawn for 1280×720 and scaled whole (`?z=1` turns scaling off).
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
import './folder.css';
import { render } from 'preact';
import { VARIANTS, type State } from './variants';

const q = new URLSearchParams(location.search);
const id = q.get('v') ?? VARIANTS[0].id;
const s = (q.get('s') ?? 'cover') as State;

const fit = () => {
  const forced = q.get('z');
  const z = forced ? Number(forced) : Math.min(innerWidth / 1280, innerHeight / 720);
  document.documentElement.style.setProperty('--z', String(z));
};
fit();
addEventListener('resize', fit);

function App() {
  const v = VARIANTS.find((x) => x.id === id) ?? VARIANTS[0];
  return (
    <>
      <div class="f-bg" />
      <div class={`f-stage f-${v.id} f-s-${s}`}>{v.render(s)}</div>
      <div class="f-lamp" />
      <div class="crt" />
    </>
  );
}

render(<App />, document.getElementById('app')!);
