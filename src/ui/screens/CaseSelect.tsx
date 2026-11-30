import { MAX_STARS } from '../../core/progress';
import { CASES } from '../../data/cases';
import { progress } from '../../state/progress';
import { Button } from '../components/Button';
import { CasePhoto } from '../components/CasePhoto';
import { Screen } from '../components/Screen';
import { go, reset } from '../router';

export function CaseSelect() {
  const p = progress.value;
  const stats = (
    <span class="case-stats" aria-label={`Репутация ${p.stars} из ${MAX_STARS}, бюджет ${p.budget}`}>
      <span class="stars">{'★'.repeat(p.stars)}{'☆'.repeat(MAX_STARS - p.stars)}</span> ${p.budget}
    </span>
  );

  return (
    <Screen title="ДЕЛА" canGoBack onBack={() => reset('menu')} headerRight={stats}>
      <div class="case-select__top">
        <p class="dim" style={{ margin: 0 }}>Раскрой дело, чтобы открыть следующее.</p>
        <Button small onClick={() => go('office')}>ОФИС ▶</Button>
      </div>
      <div class="cases">
        {CASES.map((c) => {
          const open = c.id <= p.unlockedCase;
          const solved = p.solvedCases.includes(c.id);
          const status = solved ? 'РАСКРЫТО' : open ? 'ОТКРЫТО' : 'ЗАКРЫТО';
          return (
            <button
              type="button"
              key={c.id}
              class={`case-card${solved ? ' case-card--solved' : ''}`}
              disabled={!open}
              onClick={() => go('briefing', { caseId: c.id })}
            >
              <CasePhoto info={c} locked={!open} />
              <span class="case-card__info">
                <span class="case-card__num">ДЕЛО №{c.id} · {status}</span>
                <span class="case-card__title">{open ? c.title : '???'}</span>
                <span class="case-card__teaser">{open ? c.teaser : 'Подробности засекречены.'}</span>
              </span>
            </button>
          );
        })}
      </div>
    </Screen>
  );
}
