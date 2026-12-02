import { BALANCE } from '../../data/balance';
import { knownHint, caseById, caseLabel, DAILY_MIN, isRevengeCase, REVENGE_BASE, revengeCase } from '../../data/cases';
import { authority, suspectsFor } from '../../core/run';
import { LAYER_NAMES, TRAITS, type TraitDef } from '../../data/traits';
import { startRun } from '../../state/run';
import { clearNight } from '../../state/night';
import { resetPurge } from '../../state/purgePlayer';
import { GADGETS } from '../../data/office';
import { PACT, TROPHIES } from '../../data/meta';
import { ARCHIVE_CASES, archiveFlag } from '../../data/archive';
import { RealStory } from '../components/RealStory';
import { difficultyOf } from '../../core/progress';
import { progress } from '../../state/progress';
import { Button } from '../components/Button';
import { CasePhoto } from '../components/CasePhoto';
import { Screen } from '../components/Screen';
import { go, route } from '../router';

export function Briefing() {
  const caseId = (route.value.params?.caseId as number | undefined) ?? 1;
  // A returning killer keeps the name the papers gave him the first time.
  const fugitive = isRevengeCase(caseId) ? progress.value.fugitives.find((f) => f.n === caseId - REVENGE_BASE) : undefined;
  const info = fugitive ? revengeCase(fugitive.n, fugitive.title) : caseById(caseId);
  const nights = caseId === 0 || caseId >= DAILY_MIN ? BALANCE.maxNights : authority(progress.value.stars).nights;
  // An archive case: the real story behind it, readable once solved.
  const old = ARCHIVE_CASES.find((c) => c.id === info.id);
  const known = knownHint(info);
  const hintTrait: TraitDef | null = known
    ? (TRAITS[known.layer] as Record<string, TraitDef>)[known.trait]
    : null;

  const enter = () => {
    // A fresh attempt starts from a clean night: nothing of the last house, purge or morning stays.
    clearNight();
    resetPurge();
    startRun(info.id);
    go('night');
  };

  return (
    <Screen
      title={info.id === 0 ? 'ПРОБНОЕ ДЕЛО' : `ДЕЛО ${caseLabel(info.id)}`}
      canGoBack
      backLabel="В ОФИС"
      desk="folder"
      footer={<Button variant="danger" wide onClick={enter}>ПОГРУЗИТЬСЯ ▶</Button>}
    >
      <div class="briefing">
        <CasePhoto info={info} large />
        <div class="briefing__text">
          <h1 class="briefing__title">«{info.title.toUpperCase()}»</h1>
          <p class="dim">{info.district} · жертв: {info.victims}</p>
          {info.plot.map((line) => <p key={line}>{line}</p>)}

          <div class="clue-box">
            <h3>ЧТО ИЗВЕСТНО</h3>
            {known && hintTrait ? (
              <>
                <p>{known.text}</p>
                <p class="clue-box__fact">
                  → {LAYER_NAMES[known.layer]}: <b>{hintTrait.name}</b> — {hintTrait.desc}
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

          {(info.pact?.length || info.extraChecks) ? (
            <div class="clue-box clue-box--threat">
              <h3>ЧТО ПРОТИВ ТЕБЯ</h3>
              {info.extraChecks ? <p>Дотошный: каждую ночь проверяет на {info.extraChecks} укрытие больше.</p> : null}
              {info.pact?.map((id) => <p key={id}>{PACT[id].name}: {PACT[id].desc}</p>)}
            </div>
          ) : null}

          <p class="briefing__facts">
            <span>Подозреваемых: <b>{suspectsFor(info, caseId === 0 || caseId >= DAILY_MIN ? 0 : difficultyOf(progress.value).moreSuspects)}</b></span>
            <span>Ночей до отъезда: <b>{nights}</b></span>
            <span>С собой: <b>{[...progress.value.loadout.map((g) => `${GADGETS[g].name} ×${progress.value.stock[g] ?? 0}`), ...TROPHIES.filter((t) => t.id === progress.value.trophy).map((t) => t.name)].join(', ') || 'ничего'}</b></span>
          </p>
          {old && (progress.value.flags.includes(archiveFlag(old.id))
            ? <RealStory story={old.real} />
            : <p class="dim briefing__real">Дело из архива: так было на самом деле. Настоящую историю прочтёшь, когда раскроешь.</p>)}
        </div>
      </div>
    </Screen>
  );
}
