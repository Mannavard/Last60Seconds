import { MAX_STARS } from '../../core/progress';
import { allMemories } from '../../core/progress';
import { nextLine, PEOPLE } from '../../data/people';
import { CASES, FINAL_CASE, copycatCase, dailyCase, dailyId, THREATS, THREAT_REWARD, type CaseInfo } from '../../data/cases';
import { updateProgress } from '../../state/progress';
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

  const news = PEOPLE.filter((person) => nextLine(person, p).line).length;
  const storyDone = CASES.every((c) => p.solvedCases.includes(c.id));
  const today = dailyId();
  const best = p.daily[today];
  const extra: { info: CaseInfo; label: string }[] = [];
  if (storyDone && allMemories(p)) extra.push({ info: FINAL_CASE, label: p.endingSeen ? 'ЗЕРКАЛО · закрыто' : 'ПОСЛЕДНЕЕ ДЕЛО' });
  if (storyDone) extra.push({ info: copycatCase(p.copycats + 1), label: `ПОДРАЖАТЕЛЬ · угроза: ${THREATS[p.threat].name}` });
  if (p.solvedCases.length > 0) extra.push({ info: dailyCase(today), label: best ? `ДЕЛО ДНЯ · лучший итог: ${best} ноч.` : 'ДЕЛО ДНЯ · общее для всех' });

  return (
    <Screen title="ДЕЛА" canGoBack onBack={() => reset('menu')} headerRight={stats}>
      <div class="case-select__top">
        <p class="dim" style={{ margin: 0 }}>Раскрой дело, чтобы открыть следующее.</p>
        <Button small onClick={() => go('office')}>ОФИС{news ? ` · ${news} нов.` : ''} ▶</Button>
      </div>
      {storyDone && (
        <div class="threat panel">
          <h3>УГРОЗА ДЛЯ ПОДРАЖАТЕЛЕЙ</h3>
          <div class="threat__opts">
            {THREATS.map((t, i) => (
              <Button key={t.name} small selected={p.threat === i} disabled={i > p.maxThreat} onClick={() => updateProgress((x) => (x.threat = i))}>
                {i > p.maxThreat ? '???' : t.name}
              </Button>
            ))}
          </div>
          <p class="dim">{THREATS.slice(1, p.threat + 1).map((t) => t.desc).join(' ') || THREATS[0].desc} Награда ×{(1 + THREAT_REWARD * p.threat).toFixed(2)}.</p>
        </div>
      )}
      <div class="cases">
        {extra.map(({ info, label }) => (
          <button type="button" key={info.id} class="case-card case-card--extra" onClick={() => go('briefing', { caseId: info.id })}>
            <CasePhoto info={info} />
            <span class="case-card__info">
              <span class="case-card__num">{label}</span>
              <span class="case-card__title">{info.title}</span>
              <span class="case-card__teaser">{info.teaser}</span>
            </span>
          </button>
        ))}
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
