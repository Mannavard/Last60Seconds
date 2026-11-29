import { useState } from 'preact/hooks';
import { BALANCE } from '../../data/balance';
import { ROOM_NAMES } from '../../data/rooms';
import { SPOT_TEMPLATES } from '../../data/spots';
import { LAYERS, LAYER_NAMES, TRAITS, traitIds, type TraitDef } from '../../data/traits';
import { hasSprite, spriteUrl } from '../../render/sprites';
import { progress } from '../../state/progress';
import { Button } from '../components/Button';
import { Screen } from '../components/Screen';
import { TagChip } from '../components/TagChip';

type Tab = 'how' | 'spots' | 'traits';
const TABS: { id: Tab; label: string }[] = [
  { id: 'how', label: 'КАК ИГРАТЬ' },
  { id: 'spots', label: 'УКРЫТИЯ' },
  { id: 'traits', label: 'УБИЙЦЫ' },
];

export function Encyclopedia() {
  const [tab, setTab] = useState<Tab>('how');
  return (
    <Screen title="ЭНЦИКЛОПЕДИЯ" canGoBack>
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
    </Screen>
  );
}

function HowToPlay() {
  const hidden = BALANCE.spotsPerHouse - BALANCE.clearCount;
  return (
    <section class="ency-section">
      <div class="rule">
        <b>1. Разведка.</b>
        <p>Осмотри дом. За дверью слышно убийцу — эти слухи подсказывают, кто он. Но каждый четвёртый слух врёт.</p>
      </div>
      <div class="rule">
        <b>2. Прячься.</b>
        <p>У тебя 10 секунд, чтобы выбрать одно из {BALANCE.spotsPerHouse} укрытий. Не спрятался — он найдёт тебя сразу.</p>
      </div>
      <div class="rule">
        <b>3. Он приходит.</b>
        <p>Он проверит {BALANCE.clearCount} укрытий из {BALANCE.spotsPerHouse}. Спокойными останутся только {hidden}.</p>
      </div>
      <div class="rule">
        <b>Как он выбирает.</b>
        <p>У каждого укрытия есть «вес». Он идёт туда, где вес выше.</p>
        <div class="weights">
          <span class="plus">+{BALANCE.senseBonus}</span><span>укрытие подходит его чутью (например, слух → [шумно])</span>
          <span class="plus">+{BALANCE.toolBonus}</span><span>укрытие подходит его оружию (топор → [дерево])</span>
          <span class="minus">{BALANCE.phobiaPenalty}</span><span>он боится этого места — туда почти не пойдёт</span>
          <span class="plus">+0…{BALANCE.noiseMax}</span><span>немного случайности</span>
        </div>
      </div>
      <div class="rule">
        <b>Приметы.</b>
        <p>Выжил — запомнил одну черту убийцы. Если в твоём укрытии лежала улика ✉ — ещё одну. Погиб — примет нет, но как призрак увидишь веса всех укрытий.</p>
      </div>
      <div class="rule">
        <b>Арест.</b>
        <p>Между ночами вычёркивай подозреваемых, которые не подходят под приметы. На дело — {BALANCE.maxNights} ночей. Ошибёшься с арестом — утренняя газета и минус звезда репутации. Потеряешь все три — тебя отстранят.</p>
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
