import { render } from 'preact';
import { App } from './app';
import './styles/theme.css';
import './styles/components.css';
import './styles/scenes.css';
import './styles/encyclopedia.css';
import './styles/night.css';
import './styles/dossier.css';
import './styles/crt.css';

render(<App />, document.getElementById('app')!);
