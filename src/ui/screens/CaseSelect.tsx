import { Screen } from '../components/Screen';
import { go, reset } from '../router';
import { CASES } from '../../data/cases';
import { progress } from '../../state/progress';

export function CaseSelect() {
  return (
    <Screen title="ДЕЛА" canGoBack onBack={() => reset('menu')}>
      <p class="dim">Выбери дело. Новые открываются, когда раскрываешь предыдущие.</p>
      <div class="cases">
        {CASES.map((c) => {
          const open = c.id <= progress.value.unlockedCase;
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
