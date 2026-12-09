import { useState } from 'preact/hooks';
import menuArt from '../../assets/menu-bg.webp';
import menuArtSmall from '../../assets/menu-bg-sm.webp';
import { hasSave } from '../../core/progress';
import { AGENCY, AGENCY_TAGLINE } from '../../data/story';
import { progress, resetProgress } from '../../state/progress';
import { Button } from '../components/Button';
import { SoundToggle } from '../components/SoundToggle';
import { MusicToggle } from '../components/MusicToggle';
import { Rain } from '../components/Rain';
import { go, reset } from '../router';
import { startPrologue } from '../../state/prologue';

export function MainMenu() {
  const saved = hasSave(progress.value);
  const [confirmNew, setConfirmNew] = useState(false);

  const newGame = () => {
    if (saved && !confirmNew) {
      setConfirmNew(true);
      return;
    }
    resetProgress();
    go('intro');
  };

  return (
    <div class="menu-stage">
      <div class="art-box">
        <img src={menuArt} srcset={`${menuArtSmall} 1100w, ${menuArt} 1920w`} sizes="100vw" alt="" />
        <Rain />
      </div>

      <div class="art-box menu-ui">
        <div class="menu-head">
          <h1>HIDE &amp; INVESTIGATE<small>VICTIM'S ECHO</small></h1>
          <span class="tagline">{AGENCY} · {AGENCY_TAGLINE}</span>
        </div>
        <nav class="menu-body">
          {saved && (
            <Button variant="danger" onClick={() => reset('office')}>ПРОДОЛЖИТЬ</Button>
          )}
          <Button variant={saved ? 'default' : 'danger'} onClick={newGame}>
            {confirmNew ? 'ТОЧНО? ПРОГРЕСС СОТРЁТСЯ' : 'НОВАЯ ИГРА'}
          </Button>
          {confirmNew && (
            <Button variant="ghost" onClick={() => setConfirmNew(false)}>ОТМЕНА</Button>
          )}
          <Button onClick={() => go('encyclopedia')}>ЭНЦИКЛОПЕДИЯ</Button>
          <Button variant="ghost" onClick={() => startPrologue(false)}>ПРОЛОГ</Button>
          {!saved && <p class="note">Прячься в эхе жертвы. Раскрой убийцу.</p>}
        </nav>
        <div class="menu-version">v0.1 · прототип · <SoundToggle /> <MusicToggle /></div>
      </div>
    </div>
  );
}
