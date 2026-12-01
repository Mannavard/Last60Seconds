import { useState } from 'preact/hooks';
import { BALANCE } from '../../data/balance';
import { ROOM_NAMES } from '../../data/rooms';
import { SPOT_TEMPLATES } from '../../data/spots';
import { LAYERS, LAYER_NAMES, TRAITS, traitIds, type TraitDef } from '../../data/traits';
import { hasSprite, spriteUrl } from '../../render/sprites';
import { progress } from '../../state/progress';
import { ACTS, MEMORIES } from '../../data/memories';
import { memoriesUnlocked } from '../../core/progress';
import { Button } from '../components/Button';
import { Screen } from '../components/Screen';
import { TagChip } from '../components/TagChip';

type Tab = 'how' | 'spots' | 'traits' | 'memory';
const TABS: { id: Tab; label: string }[] = [
  { id: 'how', label: 'КАК ИГРАТЬ' },
  { id: 'spots', label: 'УКРЫТИЯ' },
  { id: 'traits', label: 'УБИЙЦЫ' },
  { id: 'memory', label: 'ПАМЯТЬ' },
];

export function Encyclopedia() {
  const [tab, setTab] = useState<Tab>('how');
  return (
    <Screen title="ЭНЦИКЛОПЕДИЯ" canGoBack desk="archive">
      <div class="tabs" role="tablist">
        {TABS.map((t) => (
          <Button key={t.id} small selected={t.id === tab} onClick={() => setTab(t.id)}>
            {t.label}
          </Button>
        ))}
      </div>
      {tab === 'how' && <HowToPlay />}
      {tab === 'spots' && <Spots />}
      {tab === 'traits' && <Traits />}
      {tab === 'memory' && <MemoryArchive />}
    </Screen>
  );
}

function HowToPlay() {
  return (
    <section class="ency-section">
      <div class="rule">
        <b>1. Разведка.</b>
        <p>Осмотри дом. За дверью слышно убийцу — эти слухи подсказывают, кто он. Но слухи иногда врут.</p>
      </div>
      <div class="rule">
        <b>Действия в разведке.</b>
        <p>Подойди к укрытию и измени его: включи радио (теперь шумно только тут), щёлкни светом, распахни окно, разлей воду. Так можно заманить его в чужое укрытие или отпугнуть от своего. За ночь — {BALANCE.actionsPerNight} действия, каждое отнимает {BALANCE.actionSeconds} с, а из-за шума ты пропустишь следующий слух.</p>
      </div>
      <div class="rule">
        <b>2. Прячься.</b>
        <p>У тебя 10 секунд, чтобы выбрать одно из {BALANCE.spotsPerHouse} укрытий. Не спрятался — он найдёт тебя сразу.</p>
      </div>
      <div class="rule">
        <b>3. Он приходит.</b>
        <p>Он обойдёт дом и проверит {BALANCE.clearByNight[0]}–{BALANCE.clearByNight[BALANCE.clearByNight.length - 1]} укрытий из {BALANCE.spotsPerHouse}. Чем дольше тянется дело, тем он внимательнее — и тем меньше слухов.</p>
      </div>
      <div class="rule">
        <b>Как он выбирает.</b>
        <p>У каждого убийцы свои привычки. Что-то он чует, чего-то боится, к чему-то тянется его оружие. Страх не остановит его совсем — просто туда он заглянет в последнюю очередь. А почерк решает, как он идёт по дому: кто-то методично, кто-то врывается с порога, кто-то играет с жертвой.</p>
      </div>
      <div class="rule">
        <b>Что ты видел.</b>
        <p>Выжил — запомнил, куда он шёл, что обошёл и чего не тронул. Он не скажет, кто он: выводы делаешь ты. Погиб — успеешь заметить только одно.</p>
      </div>
      <div class="rule">
        <b>Улика ✉.</b>
        <p>Спрятана в одном из укрытий. Подойди и обыщи — это {BALANCE.searchSeconds} с, а время идёт. Нашёл — твёрдый факт об убийце, даже если он тебя потом найдёт. УФ-фонарь подсветит комнату со следами. Но если он войдёт, пока ты роешься, — ты на виду.</p>
      </div>
      <div class="rule">
        <b>Журнал.</b>
        <p>Заметки пишутся сами: что ты видел и что слышал. Признаки отмечаешь ты: ✓ — видел, ✗ — точно нет. Факты из брифинга и улик отмечены сами. Кто противоречит журналу — гаснет на доске подозреваемых.</p>
      </div>
      <div class="rule">
        <b>Арест.</b>
        <p>Между ночами вычёркивай тех, кто не сходится с фактами и догадками. На дело — {BALANCE.maxNights} ночей. Ошибёшься с арестом — утренняя газета и минус звезда репутации. Потеряешь все три — тебя отстранят.</p>
      </div>
    </section>
  );
}

function Spots() {
  return (
    <section class="ency-section">
      <p class="dim">Теги укрытия решают, пойдёт ли туда убийца.</p>
      <div class="ency-grid">
        {SPOT_TEMPLATES.map((s) => (
          <div key={s.id} class="ency-card">
            {hasSprite(s.sprite) && <img class="px" src={spriteUrl(s.sprite)} alt="" />}
            <div>
              <div class="name">{s.name}</div>
              <div class="chips">{s.tags.map((t) => <TagChip key={t} tag={t} />)}</div>
              <div class="sub">{s.rooms.map((r) => ROOM_NAMES[r]).join(', ')}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Traits() {
  const seen = new Set(progress.value.seenTraits);
  const total = LAYERS.reduce((n, l) => n + traitIds(l).length, 0);
  const known = LAYERS.reduce((n, l) => n + traitIds(l).filter((id) => seen.has(`${l}:${id}`)).length, 0);
  return (
    <section class="ency-section">
      <p class="counter">Открыто {known} из {total}. Черта открывается, когда ты подтвердишь её в деле.</p>
      {LAYERS.map((layer) => (
        <div key={layer} class="ency-section">
          <h3>{LAYER_NAMES[layer].toUpperCase()}</h3>
          <div class="ency-grid">
            {traitIds(layer).map((id) => {
              const def: TraitDef = (TRAITS[layer] as Record<string, TraitDef>)[id];
              const open = seen.has(`${layer}:${id}`);
              return open ? (
                <div key={id} class="ency-card">
                  <div>
                    <div class="name">{def.name}</div>
                    <div class="sub">{def.desc}</div>
                    <div class="sub">«{def.clue}»</div>
                  </div>
                </div>
              ) : (
                <div key={id} class="ency-card ency-card--locked">
                  <div class="lock-icon">?</div>
                  <div>
                    <div class="name">???</div>
                    <div class="sub">Ещё не встречался</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}

/** Every memory shard found so far, by act. Locked ones stay dark. */
function MemoryArchive() {
  const open = memoriesUnlocked(progress.value);
  return (
    <section class="ency-section">
      <p class="counter">Вспомнено {open} из {MEMORIES.length}. Осколки приходят, когда гибнешь в трансе, ошибаешься, раскрываешь дела — и иногда при обыске.</p>
      {([1, 2, 3, 4] as const).map((act) => (
        <div key={act} class="memory-act">
          <h3>{open > MEMORIES.findIndex((m) => m.act === act) ? ACTS[act].toUpperCase() : '???'}</h3>
          {MEMORIES.map((m, i) => (m.act === act ? (
            <p key={i} class={i < open ? 'quote quote--memory' : 'memory--locked'}>{i < open ? m.text : '· · ·'}</p>
          ) : null))}
        </div>
      ))}
    </section>
  );
}
