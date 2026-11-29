import { Button } from '../components/Button';
import { Screen } from '../components/Screen';
import { Stub } from '../components/Stub';
import { reset, route } from '../router';

export function Verdict() {
  const escaped = Boolean(route.value.params?.escaped);
  return (
    <Screen
      title={escaped ? 'УБИЙЦА УЕХАЛ' : 'ВЕРДИКТ'}
      center
      footer={<Button onClick={() => reset('caseSelect')}>К ДЕЛАМ ▶</Button>}
    >
      <Stub part={7}>
        Верно — «Дело закрыто» и награда. Ошибка или побег — утренняя газета и минус звезда репутации.
      </Stub>
    </Screen>
  );
}
