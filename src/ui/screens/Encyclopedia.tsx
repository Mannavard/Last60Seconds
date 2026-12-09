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
        <b>1. Подготовка.</b>
        <p>Пока тихо. Осмотри дом, обыщи укрытия — где-то лежат бумаги жертвы. Подойди к укрытию (тап по нему) — и обыщи его: {BALANCE.searchSeconds} с, а время идёт. УФ-лампа подсветит комнату со следами.</p>
      </div>
      <div class="rule">
        <b>2. Тревога.</b>
        <p>Убийца у двери. Из-за неё слышно, кто он: хромые шаги, щелчок выключателя, скрежет точила. Это только часть его — пара признаков за погружение, и ослышаться можно. Под каждым звуком — что он значит для укрытия. Выбери одно из {BALANCE.spotsPerHouse}, пока он не вошёл. Не спрятался или ещё роешься в вещах — он увидит тебя сразу.</p>
      </div>
      <div class="rule">
        <b>3. Охота.</b>
        <p>Ты ничего не делаешь — только смотришь. Он обойдёт дом и проверит {BALANCE.clearByNight[0]}–{BALANCE.clearByNight[BALANCE.clearByNight.length - 1]} укрытий. Смотри, что он делает: замирает и слушает, идёт в темноте без света, обходит ванную, волочит ногу. Оружие видно, только если он близко и на свету.</p>
      </div>
      <div class="rule">
        <b>4. Он ушёл.</b>
        <p>Выжил — остаётся то, что он оставил после себя: что открыто, сломано, где горит свет. Как он шёл по дому, ты видел сам — это за тобой. Погиб — с собой одно наблюдение. Найденная бумага остаётся с тобой, кроме сложности «Тяжело».</p>
      </div>
      <div class="rule">
        <b>Как он выбирает.</b>
        <p>У каждого убийцы свои привычки. Что-то он чует, где-то его подводит слабость — больная нога или страх, к чему-то тянется его оружие. Слабость не остановит его совсем — просто туда он заглянет в последнюю очередь. А почерк решает, как он идёт по дому: кто-то методично, кто-то врывается с порога, кто-то играет с жертвой.</p>
      </div>
      <div class="rule">
        <b>Досье и доска расследования.</b>
        <p>Черты всех подозреваемых известны Отделу с самого начала. Признаки убийцы отмечаешь ты: ✓ — видел, ✗ — точно нет. Кто противоречит твоим отметкам — гаснет на доске. Игра никогда не назовёт черту за тебя.</p>
      </div>
      <div class="rule">
        <b>Бумаги.</b>
        <p>В доме жертвы бывают только два вида бумаг. Алиби — документ со временем от третьей стороны: человек вычеркнут навсегда. Намёк — указывает на человека, но ничего не доказывает и бывает ложным следом.</p>
      </div>
      <div class="rule">
        <b>День.</b>
        <p>Допрос (+{BALANCE.noise.ask}% к его настороженности) спросит про ночи убийств — прошло время, и ответов три: бумага, что человек был в другом месте (вычеркнет его — у убийцы такой нет), история про одну из ночей, которую сразу не проверишь, или «не помню». Последние два бывают и у невиновных, и у него — сами по себе они ничего не доказывают. Архив (Арчи) поднимает бумаги тех лет тихо, но один запрос между погружениями: найдёт алиби, сверит рассказанную историю (его история не сойдётся никогда, но врут и невиновные — по своим причинам) или покажет, что человек жил рядом с жертвой. В старом деле каждого убийства — протоколы свидетелей того времени: это показания, а не факты — кто свидетель (трезвый таксист или сосед из бара), так ему и верь. Свидетелю можно показать шесть фото (раз на свидетеля): опознание по давней памяти — слабое слово, защита в суде его оспорит. Обыск (+{BALANCE.noise.search}%) у него дома найдёт орудие, у невиновного — иногда подтверждение его истории. Погружений это не тратит, но каждое действие доходит до него: перевалит за 100% — уедет сразу, и дело провалено.</p>
      </div>
      <div class="rule">
        <b>Арест.</b>
        <p>На дело — до {BALANCE.maxNights} погружений, по одному на жертву. Чем больше против него — совпадение с доской, намёк, орудие, — тем больше награда. Ошибёшься с арестом — утренняя газета и минус звезда репутации. Потеряешь все три — тебя отстранят.</p>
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
      <p class="counter">Вспомнено {open} из {MEMORIES.length}. Осколки приходят, когда гибнешь при погружении, ошибаешься, раскрываешь дела — и иногда при обыске.</p>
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
