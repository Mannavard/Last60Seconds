import { useState } from 'preact/hooks';
import { Button } from '../components/Button';
import { Screen } from '../components/Screen';
import { Stub } from '../components/Stub';

const TABS = [
  { id: 'how', label: 'КАК ИГРАТЬ', text: 'Фазы ночи, веса точек, улики, арест.' },
  { id: 'spots', label: 'УКРЫТИЯ', text: 'Вся мебель с тегами: дерево, тесно, вода…' },
  { id: 'traits', label: 'УБИЙЦЫ', text: 'Черты убийц. Неизвестные скрыты как ???, пока не встретишь их в игре.' },
] as const;

export function Encyclopedia() {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('how');
  const current = TABS.find((t) => t.id === tab)!;
  return (
    <Screen title="ЭНЦИКЛОПЕДИЯ" canGoBack>
      <div class="tabs" role="tablist">
        {TABS.map((t) => (
          <Button key={t.id} small selected={t.id === tab} onClick={() => setTab(t.id)}>
            {t.label}
          </Button>
        ))}
      </div>
      <Stub part={3}>{current.text}</Stub>
    </Screen>
  );
}
