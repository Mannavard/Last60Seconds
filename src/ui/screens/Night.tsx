import { Button } from '../components/Button';
import { Stub } from '../components/Stub';
import { go, reset } from '../router';
import { run } from '../../state/run';

/**
 * The only screen where the game is played. Deliberately minimal:
 * one-line HUD, the house map, the hiding-spot strip, one hint line.
 */
export function Night() {
  const r = run.value;
  if (!r) {
    queueMicrotask(() => reset('caseSelect'));
    return null;
  }
  return (
    <div class="screen">
      <div class="hud">
        <span>НОЧЬ {r.cs.night}/{r.cs.maxNights}</span>
        <div class="hud__timer"><div /></div>
        <Button small onClick={() => go('dossier', { fromNight: true })}>ДОСЬЕ</Button>
      </div>

      <Stub part={5} class="map-stub">Карта дома (canvas): мебель с номерами, комнаты, дверь.</Stub>

      <p class="dim" style={{ margin: 0 }}>Подсказка: что делать прямо сейчас — одной строкой.</p>

      <div class="strip">
        {Array.from({ length: 10 }, (_, i) => <div key={i}>{i + 1}</div>)}
      </div>

      <footer class="screen__foot">
        <Button variant="danger" onClick={() => go('dossier', { fromNight: false })}>
          КОНЕЦ НОЧИ (заглушка) ▶
        </Button>
      </footer>
    </div>
  );
}
