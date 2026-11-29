import { Button } from '../components/Button';
import { Screen } from '../components/Screen';
import { Stub } from '../components/Stub';
import { back, go, reset, route } from '../router';
import { MAX_NIGHTS, night, nextNight } from '../../state/session';

export function Dossier() {
  // Opened mid-night: read-only peek, return to the map.
  const fromNight = Boolean(route.value.params?.fromNight);
  const lastNight = night.value >= MAX_NIGHTS;

  const footer = fromNight ? (
    <Button onClick={back}>◀ К КАРТЕ</Button>
  ) : (
    <>
      <Button variant="danger" onClick={() => go('verdict')}>АРЕСТОВАТЬ</Button>
      {lastNight ? (
        <Button onClick={() => go('verdict', { escaped: true })}>ДОЖДАТЬСЯ УТРА</Button>
      ) : (
        <Button
          onClick={() => {
            nextNight();
            reset('night');
          }}
        >
          НОЧЬ {night.value + 1} ▶
        </Button>
      )}
    </>
  );

  return (
    <Screen title="ДОСЬЕ" footer={footer}>
      <Stub part={7}>Подтверждённые приметы и слухи (с пометкой «могут врать»).</Stub>
      <Stub part={7}>Доска подозреваемых: тап — вычеркнуть, совпадения горят зелёным.</Stub>
    </Screen>
  );
}
