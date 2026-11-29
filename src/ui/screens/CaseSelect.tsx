import { Screen } from '../components/Screen';
import { go, reset } from '../router';
import { CASES, isUnlocked } from '../../data/cases';

export function CaseSelect() {
  return (
    <Screen title="ДЕЛА" canGoBack onBack={() => reset('menu')}>
      <p class="dim">Выбери дело. Новые открываются, когда раскрываешь предыдущие.</p>
      <div class="cases">
        {CASES.map((c) => {
          const open = isUnlocked(c.id);
          return (
            <button
              type="button"
              key={c.id}
              class="case-card"
              disabled={!open}
              onClick={() => go('briefing', { caseId: c.id })}
            >
              <span class="case-card__num">ДЕЛО №{c.id}</span>
              <span class="case-card__title">{open ? c.title : '???'}</span>
              <span class="dim">{open ? c.teaser : 'Закрыто'}</span>
            </button>
          );
        })}
      </div>
    </Screen>
  );
}
