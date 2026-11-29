import { Button } from '../components/Button';
import { Screen } from '../components/Screen';
import { Stub } from '../components/Stub';
import { go, route } from '../router';
import { CASES } from '../../data/cases';
import { MAX_NIGHTS, startCase } from '../../state/session';

export function Briefing() {
  const caseId = (route.value.params?.caseId as number | undefined) ?? 1;
  const info = CASES.find((c) => c.id === caseId) ?? CASES[0];

  const enter = () => {
    startCase(info.id);
    go('night');
  };

  return (
    <Screen
      title={`ДЕЛО №${info.id}: ${info.title.toUpperCase()}`}
      canGoBack
      footer={<Button variant="danger" onClick={enter}>ВОЙТИ В ТРАНС ▶</Button>}
    >
      <p>{info.teaser}</p>
      <p class="dim">Ночей до отъезда убийцы: {MAX_NIGHTS}</p>
      <Stub part={4}>Брифинг: пиксельное «фото» с места, 3–4 строки фабулы, стартовая зацепка в досье.</Stub>
    </Screen>
  );
}
