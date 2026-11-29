import { Button } from '../components/Button';
import { Screen } from '../components/Screen';
import { Stub } from '../components/Stub';
import { go } from '../router';

export function Intro() {
  return (
    <Screen
      title="ИСТОРИЯ"
      canGoBack
      footer={<Button variant="danger" onClick={() => go('caseSelect')}>ДАЛЕЕ ▶</Button>}
    >
      <Stub part={3}>
        Интро: 5 коротких слайдов о том, кто ты такой и чем занимается Отдел 60. Печатная машинка, пропуск тапом.
      </Stub>
    </Screen>
  );
}
