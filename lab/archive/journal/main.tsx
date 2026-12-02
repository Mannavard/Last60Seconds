/**
 * Journal lab entry: /lab/journal.html?v=r1-03 shows one layout; ?v=current shows the real journal.
 * Layouts are drawn for 1280×720 and scaled whole on bigger screens (`?z=1` turns scaling off).
 */
import { render } from 'preact';
import { vm } from './shared';
import { ROUND1 } from './round1';
import { ROUND2 } from './round2';
import { ROUND3 } from './round3';
import { ROUND4 } from './round4';
import { run } from '../../../src/state/run';
import { Dossier } from '../../../src/ui/screens/Dossier';
import './journal.css';
import './round2.css';
import './round3.css';
import './round4.css';

const ALL = [...ROUND1, ...ROUND2, ...ROUND3, ...ROUND4];
const q = new URLSearchParams(location.search);
const id = q.get('v') ?? ALL[0].id;

const fit = () => {
  const forced = q.get('z');
  const z = forced ? Number(forced) : Math.max(1, Math.min(innerWidth / 1280, innerHeight / 720));
  document.documentElement.style.setProperty('--z', String(z));
};
fit();
addEventListener('resize', fit);

function App() {
  void run.value; // re-render on every journal change
  if (id === 'current') return <Dossier />;
  const variant = ALL.find((x) => x.id === id) ?? ALL[0];
  return variant.render(vm());
}

if (id === 'current') document.documentElement.style.overflow = 'auto';
render(<App />, document.getElementById('app')!);
(window as unknown as { __variants: unknown }).__variants = ALL.map(({ id, title, idea }) => ({ id, title, idea }));
