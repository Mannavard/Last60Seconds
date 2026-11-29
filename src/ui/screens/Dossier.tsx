import { isLastNight } from '../../core/run';
import { LAYERS, LAYER_NAMES, TRAITS, type TraitDef } from '../../data/traits';
import { nextNight, run } from '../../state/run';
import { Button } from '../components/Button';
import { Screen } from '../components/Screen';
import { Stub } from '../components/Stub';
import { back, go, reset, route } from '../router';

export function Dossier() {
  const r = run.value;
  if (!r) {
    queueMicrotask(() => reset('caseSelect'));
    return null;
  }
  // Opened mid-night: read-only peek, return to the map.
  const fromNight = Boolean(route.value.params?.fromNight);

  const footer = fromNight ? (
    <Button onClick={back}>◀ К КАРТЕ</Button>
  ) : (
    <>
      <Button variant="danger" onClick={() => go('verdict')}>АРЕСТОВАТЬ</Button>
      {isLastNight(r) ? (
        <Button onClick={() => go('verdict', { escaped: true })}>ДОЖДАТЬСЯ УТРА</Button>
      ) : (
        <Button
          onClick={() => {
            nextNight();
            reset('night');
          }}
        >
          НОЧЬ {r.cs.night + 1} ▶
        </Button>
      )}
    </>
  );

  return (
    <Screen title="ДОСЬЕ" footer={footer}>
      <div class="panel">
        {LAYERS.map((l) => {
          const known = r.cs.revealed[l];
          const def: TraitDef = (TRAITS[l] as Record<string, TraitDef>)[r.cs.killer[l]];
          return (
            <p key={l} style={{ margin: '4px 0' }}>
              <span class="dim">{LAYER_NAMES[l]}: </span>
              {known ? <b style={{ color: 'var(--ok)' }}>{def.name} — {def.desc}</b> : <span class="dim">?</span>}
            </p>
          );
        })}
      </div>
      <Stub part={7}>Слухи (с пометкой «могут врать») и доска подозреваемых: тап — вычеркнуть, кнопка «Арестовать».</Stub>
    </Screen>
  );
}
