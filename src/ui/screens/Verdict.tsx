import { useEffect } from 'preact/hooks';
import { weaponAt } from '../../core/caseGen';
import { sfx } from '../../audio/sfx';
import { memoryMotif } from '../../audio/music';
import { beginService, MAX_STARS } from '../../core/progress';
import { BALANCE } from '../../data/balance';
import type { Verdict as VerdictResult } from '../../core/verdict';
import { convicted, COURT_STAMP, creditRows, episodeWord, sentence } from '../../core/court';
import { CASES, caseById, isStoryCase, TRAINING_CASE } from '../../data/cases';
import { Portrait } from '../office/panels';
import { LAYERS, LAYER_NAMES, TRAITS, type TraitDef } from '../../data/traits';
import type { Run } from '../../core/run';
import { pickedTrait } from '../../core/caseGen';
import { progress, updateProgress } from '../../state/progress';
import { takePerk } from '../../core/progress';
import { PERKS } from '../../data/office';
import { endRun, run } from '../../state/run';
import { clearNight } from '../../state/night';
import { resetPurge } from '../../state/purgePlayer';
import { Button } from '../components/Button';
import { RealStory } from '../components/RealStory';
import { ARCHIVE_CASES } from '../../data/archive';
import { Screen } from '../components/Screen';
import { reset, route } from '../router';

const CITIES = ['Верхнедонске', 'Озёрске-2', 'Старых Липах', 'Каменоломске', 'Заречье', 'Глухово'];

export function Verdict() {
  const v = route.value.params?.verdict as VerdictResult | undefined;
  const r = run.value;

  useEffect(() => {
    if (v?.kind === 'solved') sfx.good();
    else if (v) sfx.sting();
    if (v?.memories.length) window.setTimeout(memoryMotif, 900);
  }, []);

  if (!v || !r) {
    queueMicrotask(() => reset('office'));
    return null;
  }

  const killer = r.cs.suspects[r.cs.killerIndex];
  const info = caseById(v.caseId);
  const stars = progress.value.stars;
  const starLine = '★'.repeat(stars) + '☆'.repeat(MAX_STARS - stars);
  const toCases = () => {
    endRun();
    clearNight();
    resetPurge();
    // A service that just ended: the next one starts when you walk back into the office.
    updateProgress(beginService);
    reset('office');
  };

  // The training case: a lesson, so a word from Dr. Welz instead of rewards or a newspaper — and instead of
  // the courtroom, what the court would have made of the case as it was built.
  if (v.caseId === TRAINING_CASE.id) {
    const right = v.kind === 'solved';
    // The verdict carries what the court would have made of the case (core/verdict.ts settleTraining).
    const court = v.kind === 'solved' && v.court ? { outcome: v.court, proven: v.episodes?.proven ?? 0, total: v.episodes?.total ?? 0 } : null;
    const proved = v.kind === 'solved' ? creditRows(v.credit ?? [], 5) : [];
    const held = court ? convicted(court.outcome) : false;
    return (
      <Screen center desk="paper" footer={<Button variant="danger" onClick={toCases}>В ОФИС ▶</Button>}>
        <h1>{right ? 'ОБУЧЕНИЕ ПРОЙДЕНО' : 'НЕ ТОТ'}</h1>
        <div class="panel training-verdict">
          <Portrait id="doctor" size={72} />
          <p>
            {right
              ? court && !held
                ? `«Верно: ${killer.name}, ${killer.job}. Вычислили — но не доказали: дело против ${killer.she ? 'неё' : 'него'} тонкое. В настоящем деле собирайте его до ареста — потом поздно.»`
                : `«Верно: ${killer.name}, ${killer.job}. И не только вычислили — доказали. Так и работаем.»`
              : v.kind === 'wrong'
                ? `«Нет, это был не он. Убийца — ${killer.name}, ${killer.job}. В настоящем деле ошибка стоила бы звезды репутации и штрафа.»`
                : `«Вы его отпустили. Это был ${killer.name}, ${killer.job}. В настоящем деле он уехал бы — и всё началось бы заново.»`}
          </p>
        </div>
        {court && (
          <div class="panel verdict__reward">
            <p>Суд дал бы: <b>{sentence(court.outcome, court.proven, court.total, Boolean(killer.she))}</b>.</p>
            {proved.map((c) => <p key={c.text} class="verdict__credit">✓ {c.text}</p>)}
            {!proved.length && <p class="dim">Против {killer.she ? 'неё' : 'него'} не набралось ничего, что суд принял бы.</p>}
          </div>
        )}
        {right && v.reward > 0 && <p class="verdict__unlock">Подъёмные от Отдела: ${v.reward}</p>}
        <Debrief r={r} />
        <p class="dim">Пробное дело можно пройти ещё раз — оно всегда лежит в списке дел.</p>
      </Screen>
    );
  }

  if (v.kind === 'solved') {
    const next = CASES.find((c) => c.id === v.caseId + 1);
    return (
      <Screen center desk="paper" footer={<Button variant="danger" onClick={toCases}>В ОФИС ▶</Button>}>
        <h1>{v.court ? COURT_STAMP[v.court] : 'ДЕЛО ЗАКРЫТО'}</h1>
        <p class="verdict__big">«{info.title}» {v.court === 'acquitted' ? 'на свободе.' : 'пойман.'}</p>
        <p>{killer.name}, {killer.job}.{weaponAt(r.cs, v.suspect) ? ` При обыске найден ${TRAITS.tool[r.cs.killer.tool].name.toLowerCase()}.` : ''}</p>
        <div class="panel verdict__reward">
          <p>Награда: <b>${v.reward}</b></p>
          {v.court ? (
            <>
              <p class="dim">${BALANCE.court.pay.base} за арест + ${BALANCE.court.pay.perSaved} × {v.savedNights} сэкономленных погружений</p>
              {creditRows(v.credit ?? []).map((c) => <p key={c.text} class="verdict__credit">+{Math.round(c.weight * BALANCE.court.pay.perWeight * 100)}% · {c.text}</p>)}
              <p class="dim">
                {v.court === 'life'
                  ? `Доказано ${v.episodes ? episodeWord(v.episodes.proven, v.episodes.total) : 'несколько эпизодов'}. Пожизненное.`
                  : v.court === 'convicted'
                    ? `Доказан ${v.episodes ? episodeWord(1, v.episodes.total) : 'один эпизод'}. От 25 лет.`
                    : v.court === 'plea'
                      ? 'Ни один эпизод не доказан: адвокат выторговал сделку, признан один эпизод. Пятнадцать лет.'
                      : 'Суду нечего было взвесить. Его оправдали. Он вышел из зала — и он вернётся.'}
              </p>
            </>
          ) : (
          <>
          <p class="dim">$1000 + $250 × {v.savedNights} сэкономленных погружений</p>
          <p class="dim">
            {v.proof >= 2
              ? `Против него ${v.proof} из 3: повадки по доске, намёк, орудие — суд не сомневается.`
              : v.proof === 1
                ? 'Против него только одно доказательство. Адвокат торговался — награду урезали.'
                : 'Против него ничего: ни совпадения с доской, ни намёка, ни орудия. Взяли по чутью — Отдел заплатил гроши и косо смотрит.'}
          </p>
          </>
          )}
        </div>
        {v.ending && (
          <div class="panel verdict__ending">
            <h2>КОНЕЦ ПОГРУЖЕНИЯ</h2>
            <p>Ты защёлкнул наручники на собственных запястьях. Психотерапевт закрыла папку и впервые за четыре года посмотрела тебе в глаза.</p>
            <p>«Счёт сошёлся», — сказала она. В Отделе 60 погас свет над дверью с номером 60.</p>
            <p class="dim">Город не перестанет убивать. Подражатели и дело дня ждут — но теперь ты знаешь, кем был.</p>
          </div>
        )}
        {(() => {
          // An archive case: now you get to read what really happened.
          const old = ARCHIVE_CASES.find((c) => c.id === v.caseId);
          return old ? <RealStory story={old.real} /> : null;
        })()}
        {v.court === 'life' && <p class="verdict__unlock">Пожизненное — город выделил лаборатории грант. Эмма Корн ждёт в подвале.</p>}
        {(v.trophies?.length ?? 0) > 0 && <p class="verdict__unlock">Трофей: {v.trophies!.join(', ')}</p>}
        {(v.goals?.length ?? 0) > 0 && (
          <div class="panel verdict__memories">
            <h3>ДЕЛО ВСЕЙ ЖИЗНИ</h3>
            {v.goals!.map((g) => <p key={g}>✓ {g}</p>)}
          </div>
        )}
        <Memories list={v.memories} />
        {v.flawless && (v.court ? convicted(v.court) : v.proof > 0) && <p class="verdict__unlock">Ни одной смерти при погружении — репутация растёт: {starLine}</p>}
        <Aftermath v={v} />
        <Debrief r={r} />
        {progress.value.perkOffer.length > 0 && (
          <>
            <h3>ВСПЫШКА ИНТУИЦИИ — выбери одну</h3>
            <div class="perk-offer">
              {progress.value.perkOffer.map((id) => (
                <button key={id} type="button" onClick={() => updateProgress((p) => takePerk(p, id))}>
                  <b>{PERKS[id].name}</b>
                  <span>{PERKS[id].desc}</span>
                </button>
              ))}
            </div>
          </>
        )}
        {isStoryCase(v.caseId) && next && <p class="verdict__unlock">Открыто новое дело: №{next.id} «{next.title}»</p>}
        {isStoryCase(v.caseId) && !next && <p class="verdict__unlock">Сюжет раскрыт. Но в городе появились подражатели — и каждый день новое общее дело.</p>}
      </Screen>
    );
  }

  const city = CITIES[(r.seed.length + v.caseId) % CITIES.length];
  const date = new Date(Date.now() + 86400000 * (1 + (v.caseId % 2))).toLocaleDateString('ru-RU');
  const arrested = v.kind === 'wrong' ? r.cs.suspects[v.suspect] : null;
  const headline = arrested
    ? `ПОКА НЕВИНОВНЫЙ В КАМЕРЕ, МАНЬЯК УБИЛ ЕЩЁ ДВОИХ В ${city.toUpperCase()}`
    : `УБИЙЦА ПОКИНУЛ ГОРОД. НОВЫЕ ЖЕРТВЫ — В ${city.toUpperCase()}`;

  return (
    <Screen
      center
      desk="paper"
      footer={
        v.gameOver ? (
          <Button variant="danger" onClick={toCases}>НОВАЯ СЛУЖБА ▶</Button>
        ) : (
          <Button onClick={toCases}>В ОФИС ▶</Button>
        )
      }
    >
      <article class="paper">
        <div class="paper__mast">ВЕЧЕРНИЙ ВЕСТНИК</div>
        <div class="paper__date">{date}</div>
        <h2 class="paper__head">{headline}</h2>
        <p>
          {arrested
            ? `${arrested.name} (${arrested.job}) — ночь в камере, обвинение снято. `
            : 'Следствие не успело. '}
          Позже установлено, кто убийца: {killer.name}, {killer.job}. Достать убийцу там уже нельзя.
        </p>
        <p>Бюджет отдела урезан на ${v.penalty}. Репутация детектива: <span class="paper__stars">{starLine}</span></p>
      </article>
      <Aftermath v={v} />
      <Debrief r={r} />
      <Memories list={v.memories} />
    </Screen>
  );
}

/** What the case left in the city and in your service. */
function Aftermath({ v }: { v: VerdictResult }) {
  const sv = v.service;
  if (!sv) return null;
  const panic = v.panic ?? 0;
  return (
    <>
      <div class="panel aftermath">
        <p>
          Паника в городе: <span class="panic">{'▮'.repeat(panic)}{'▯'.repeat(BALANCE.panic.max - panic)}</span>
          {panic >= BALANCE.panic.muteFrom ? ' — свидетели молчат, убийцы пугливы.' : ''}
        </p>
        {v.fugitive && <p>Он ещё вернётся — через одно-два дела. Твои записи о нём сохранены.</p>}
        <p class="dim">Служба №{sv.number}: дело {sv.cases} из {BALANCE.service.cases} · поймано {sv.caught} · упущено {sv.lost}</p>
      </div>
      {sv.end === 'dismissed' && (
        <div class="panel verdict__over">
          <h2>ОТСТРАНЁН ОТ СЛУЖБЫ</h2>
          <p>Три ошибки. Значок на стол. Бюджет и доверие сгорели, упущенные убийцы ушли в чужие дела.</p>
          <p class="dim">Память, кабинет, трофеи и снаряжение остаются с тобой. Новая служба начнётся в офисе.</p>
        </div>
      )}
      {sv.end === 'completed' && (
        <div class="panel verdict__ending">
          <h2>СРОК СЛУЖБЫ ВЫШЕЛ</h2>
          <p>{BALANCE.service.cases} дел за плечами. Полковник Харрис жмёт руку: «Отдохни. Город подождёт».</p>
          <p class="dim">+{sv.shards} оск. памяти. Звёзды, паника и упущенные — с чистого листа; бюджет остаётся.</p>
        </div>
      )}
    </>
  );
}

const traitName = (layer: (typeof LAYERS)[number], id: string) => (TRAITS[layer] as Record<string, TraitDef>)[id].name;

/** Who he really was, layer by layer, against what the player believed. */
function Debrief({ r }: { r: Run }) {
  const { cs } = r;
  return (
    <div class="panel debrief">
      <h3>РАЗБОР</h3>
      <ul>
        {LAYERS.map((l) => {
          const real = cs.killer[l];
          const guess = pickedTrait(cs, l);
          const status = cs.revealed[l] ? 'fact' : !guess ? 'none' : guess === real ? 'right' : 'wrong';
          return (
            <li key={l} class={`debrief__${status}`}>
              <span class="dim">{LAYER_NAMES[l]}:</span> <b>{traitName(l, real)}</b>
              {status === 'fact' && <span class="dim"> — было известно</span>}
              {status === 'right' && <span> — ты угадал</span>}
              {status === 'wrong' && <span> — ты думал: {traitName(l, guess!)}</span>}
              {status === 'none' && <span class="dim"> — догадки не было</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Memory flashes the verdict brought back. */
function Memories({ list }: { list: readonly string[] }) {
  if (!list?.length) return null;
  return (
    <div class="panel verdict__memories">
      <h3>ОСКОЛКИ ПАМЯТИ</h3>
      {list.map((m) => <p key={m} class="quote quote--memory">{m}</p>)}
    </div>
  );
}
