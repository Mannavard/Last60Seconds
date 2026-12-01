import { needsTutorial } from '../../core/progress';
import { TRAINING_CASE } from '../../data/cases';
import { updateProgress } from '../../state/progress';
import { BALANCE } from '../../data/balance';
import { caseById, caseLabel, DAILY_MIN, isRevengeCase, REVENGE_BASE, revengeCase } from '../../data/cases';
import { authority } from '../../core/run';
import { LAYER_NAMES, TRAITS, type TraitDef } from '../../data/traits';
import { startRun } from '../../state/run';
import { clearNight } from '../../state/night';
import { resetPurge } from '../../state/purgePlayer';
import { GADGETS } from '../../data/office';
import { TROPHIES } from '../../data/meta';
import { progress } from '../../state/progress';
import { Button } from '../components/Button';
import { CasePhoto } from '../components/CasePhoto';
import { Screen } from '../components/Screen';
import { go, reset, route } from '../router';

export function Briefing() {
  const caseId = (route.value.params?.caseId as number | undefined) ?? 1;
  // A returning killer keeps the name the papers gave him the first time.
  const fugitive = isRevengeCase(caseId) ? progress.value.fugitives.find((f) => f.n === caseId - REVENGE_BASE) : undefined;
  const info = fugitive ? revengeCase(fugitive.n, fugitive.title) : caseById(caseId);
  const nights = caseId === 0 || caseId >= DAILY_MIN ? BALANCE.maxNights : authority(progress.value.stars).nights;
  const hintTrait: TraitDef | null = info.hint
    ? (TRAITS[info.hint.layer] as Record<string, TraitDef>)[info.hint.trait]
    : null;

  const training = info.id === TRAINING_CASE.id;
  const skip = () => {
    updateProgress((p) => (p.tutorialDone = true));
    reset('office');
  };
  const enter = () => {
    // A fresh attempt starts from a clean night: nothing of the last house, purge or morning stays.
    clearNight();
    resetPurge();
    startRun(info.id);
    go('night');
  };

  return (
    <Screen
      title={`ДЕЛО ${caseLabel(info.id)}`}
      canGoBack
      backLabel="В ОФИС"
      desk="folder"
      footer={
        training && needsTutorial(progress.value) ? (
          <>
            <Button variant="ghost" onClick={skip}>ПРОПУСТИТЬ ОБУЧЕНИЕ</Button>
            <Button variant="danger" onClick={enter}>НАЧАТЬ ОБУЧЕНИЕ ▶</Button>
          </>
        ) : (
          <Button variant="danger" wide onClick={enter}>ВОЙТИ В ТРАНС ▶</Button>
        )
      }
    >
      <div class="briefing">
        <CasePhoto info={info} large />
        <div class="briefing__text">
          <h1 class="briefing__title">«{info.title.toUpperCase()}»</h1>
          <p class="dim">{info.district} · жертв: {info.victims}</p>
          {info.plot.map((line) => <p key={line}>{line}</p>)}

          <div class="clue-box">
            <h3>ЧТО ИЗВЕСТНО</h3>
            {info.hint && hintTrait ? (
              <>
                <p>{info.hint.text}</p>
                <p class="clue-box__fact">
                  → {LAYER_NAMES[info.hint.layer]}: <b>{hintTrait.name}</b> — {hintTrait.desc}
                </p>
                <p class="dim">Уже отмечено в журнале.</p>
              </>
            ) : fugitive ? (
              <>
                <p>Твой старый журнал по нему — всё на месте:</p>
                {fugitive.revealed.map((l) => {
                  const t = (TRAITS[l] as Record<string, TraitDef>)[fugitive.killer[l]];
                  return <p key={l} class="clue-box__fact">→ {LAYER_NAMES[l]}: <b>{t.name}</b> — факт</p>;
                })}
                {Object.entries(fugitive.marks).filter(([, m]) => m === 'yes').map(([k]) => {
                  const [l, id] = k.split(':') as [keyof typeof TRAITS, string];
                  return <p key={k} class="dim">✓ {LAYER_NAMES[l]}: {(TRAITS[l] as Record<string, TraitDef>)[id]?.name} — твоя догадка</p>;
                })}
                {!fugitive.revealed.length && !Object.values(fugitive.marks).includes('yes') && <p class="dim">Записей почти нет.</p>}
              </>
            ) : (
              <p class="dim">Ничего. Придётся начинать с нуля.</p>
            )}
          </div>

          <p class="briefing__facts">
            <span>Подозреваемых: <b>{BALANCE.suspectCount}</b></span>
            <span>Ночей до отъезда: <b>{nights}</b></span>
            <span>С собой: <b>{[...progress.value.loadout.map((g) => `${GADGETS[g].name} ×${progress.value.stock[g] ?? 0}`), ...TROPHIES.filter((t) => t.id === progress.value.trophy).map((t) => t.name)].join(', ') || 'ничего'}</b></span>
          </p>
        </div>
      </div>
    </Screen>
  );
}
