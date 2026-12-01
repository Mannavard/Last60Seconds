import { needsTutorial } from '../../core/progress';
import { TRAINING_CASE } from '../../data/cases';
import { updateProgress } from '../../state/progress';
import { BALANCE } from '../../data/balance';
import { caseById, caseLabel } from '../../data/cases';
import { LAYER_NAMES, TRAITS, type TraitDef } from '../../data/traits';
import { startRun } from '../../state/run';
import { GADGETS } from '../../data/office';
import { TROPHIES } from '../../data/meta';
import { progress } from '../../state/progress';
import { Button } from '../components/Button';
import { CasePhoto } from '../components/CasePhoto';
import { Screen } from '../components/Screen';
import { go, reset, route } from '../router';

export function Briefing() {
  const info = caseById((route.value.params?.caseId as number | undefined) ?? 1);
  const hintTrait: TraitDef | null = info.hint
    ? (TRAITS[info.hint.layer] as Record<string, TraitDef>)[info.hint.trait]
    : null;

  const training = info.id === TRAINING_CASE.id;
  const skip = () => {
    updateProgress((p) => (p.tutorialDone = true));
    reset('office');
  };
  const enter = () => {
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
            ) : (
              <p class="dim">Ничего. Придётся начинать с нуля.</p>
            )}
          </div>

          <p class="briefing__facts">
            <span>Подозреваемых: <b>{BALANCE.suspectCount}</b></span>
            <span>Ночей до отъезда: <b>{BALANCE.maxNights}</b></span>
            <span>С собой: <b>{[...progress.value.loadout.map((g) => `${GADGETS[g].name} ×${progress.value.stock[g] ?? 0}`), ...TROPHIES.filter((t) => t.id === progress.value.trophy).map((t) => t.name)].join(', ') || 'ничего'}</b></span>
          </p>
        </div>
      </div>
    </Screen>
  );
}
