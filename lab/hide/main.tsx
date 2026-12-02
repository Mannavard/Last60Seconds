/**
 * Hide-screen lab entry: /lab/hide.html?v=f1&s=door shows one finalist in one moment of the night.
 * Drawn for 1280×720 and scaled whole on bigger screens (`?z=1` turns scaling off).
 */
import { render } from 'preact';
import { belief, STATE } from './shared';
import { FINALS } from './finals';
import { G } from './full';
import { HS } from './h';
import { IS } from './i';
import './i.css';
import './h.css';
import './hide.css';

const q = new URLSearchParams(location.search);
const id = q.get('v') ?? FINALS[0].id;

const fit = () => {
  const forced = q.get('z');
  const z = forced ? Number(forced) : Math.max(1, Math.min(innerWidth / 1280, innerHeight / 720));
  document.documentElement.style.setProperty('--z', String(z));
};
fit();
addEventListener('resize', fit);

// The lens finalist shows one sign the player chose not to believe.
if (STATE === 'door' && id === 'f2') belief.value = { 2: false };

function App() {
  if (id === 'g') return <G />;
  const iv = IS.find((x) => x.id === id);
  if (iv) return iv.render();
  const h = HS.find((x) => x.id === id);
  if (h) return h.render();
  const v = FINALS.find((x) => x.id === id) ?? FINALS[0];
  return v.render();
}

render(<App />, document.getElementById('app')!);
(window as unknown as { __variants: unknown }).__variants = FINALS.map(({ id, title, idea }) => ({ id, title, idea }));
