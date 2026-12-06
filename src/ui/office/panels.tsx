import { useEffect, useState } from 'preact/hooks';
import {
  allMemories, canChooseDifficulty, difficultyOf, dueFugitives, buyGadget, carryTrophy, gadgetPrice, markHeard, markReacted, MAX_STARS, memoriesUnlocked, openSlot, switchSlot, toggleLoadout, togglePact,
} from '../../core/progress';
import { CABINET } from '../../data/cabinet';
import { ARCHIVE_CASES, archiveFlag, archiveOpen } from '../../data/archive';
import { CASES, FINAL_CASE, TEST_CASES, TRAINING_CASE, caseLabel, copycatCase, dailyCase, dailyId, revengeCase, type CaseInfo } from '../../data/cases';
import { BALANCE } from '../../data/balance';
import { DIFFICULTIES, DIFFICULTY_ORDER } from '../../data/difficulty';
import { authority, suspectsFor } from '../../core/run';
import { PORTRAITS } from '../../data/hub';
import { MEMORIES } from '../../data/memories';
import { GOALS, PACT, PACT_REWARD, TROPHIES, type PactId } from '../../data/meta';
import { GADGETS, LOADOUT_SIZE, PERKS, type GadgetId } from '../../data/office';
import { nextLine, PEOPLE, type Person } from '../../data/people';
import { ambientLine, pickReaction, reactionPending } from '../../data/reactions';
import { Rng } from '../../core/rng';
import { progress, updateProgress } from '../../state/progress';
import officeArt from '../../assets/office.webp';
import { arrows, Button } from '../components/Button';
import { CasePhoto } from '../components/CasePhoto';
import { MusicToggle } from '../components/MusicToggle';
import { SoundToggle } from '../components/SoundToggle';
import { go, reset } from '../router';

/* ---------- Cases ---------- */

export function CasesPanel() {
  const p = progress.value;
  const storyDone = CASES.every((c) => p.solvedCases.includes(c.id));
  const today = dailyId();
  const best = p.daily[today];
  const extra: { info: CaseInfo; label: string }[] = [];
  extra.push({ info: TRAINING_CASE, label: p.tutorialDone ? 'ПРОБНОЕ · тренировка, можно ещё раз' : 'ПРОБНОЕ · тренировка' });
  // Killers you let go come back: their cases go on top of the pile.
  for (const f of dueFugitives(p)) extra.unshift({ info: revengeCase(f.n, f.title), label: `ВЕРНУЛСЯ · награда ×${BALANCE.revenge.reward}` });
  if (storyDone && allMemories(p)) extra.push({ info: FINAL_CASE, label: p.endingSeen ? 'ЗЕРКАЛО · закрыто' : 'ПОСЛЕДНЕЕ ДЕЛО' });
  if (storyDone) extra.push({ info: copycatCase(p.copycats + 1), label: `ПОДРАЖАТЕЛЬ · пакт: ${p.pact.length}` });
  if (p.solvedCases.length > 0) extra.push({ info: dailyCase(today), label: best ? `ДЕЛО ДНЯ · лучший итог: ${best} ноч.` : 'ДЕЛО ДНЯ · общее для всех' });
  // Dev builds: one case per new mechanic, to try it on its own. Never counts towards the story.
  if (import.meta.env.DEV) for (const c of TEST_CASES) extra.push({ info: c, label: 'ТЕСТ · новая механика' });

  return (
    <div class="hub-panel__body">
      <ServiceStatus />
      <p class="dim">Раскрой дело, чтобы открыть следующее.</p>
      {storyDone && (
        <div class="threat">
          <h3>ПАКТ УГРОЗЫ · награда ×{(1 + PACT_REWARD * p.pact.length).toFixed(1)}</h3>
          <div class="threat__opts">
            {(Object.keys(PACT) as PactId[]).map((id) => (
              <Button key={id} small selected={p.pact.includes(id)} onClick={() => updateProgress((x) => togglePact(x, id))}>
                {p.pact.includes(id) ? '✓ ' : ''}{PACT[id].name}
              </Button>
            ))}
          </div>
          <p class="dim">{p.pact.length ? p.pact.map((id) => PACT[id].desc).join(' ') : 'Условия для подражателей: каждое делает его опаснее и дороже.'}</p>
        </div>
      )}
      <div class="hub-cases">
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
                <span class="case-card__num">ДЕЛО №{c.id} · {solved ? 'РАСКРЫТО' : open ? 'ОТКРЫТО' : 'ЗАКРЫТО'}</span>
                <span class="case-card__title">{open ? c.title : '???'}</span>
                <span class="case-card__teaser">{open ? c.teaser : 'Подробности засекречены.'}</span>
              </span>
            </button>
          );
        })}
      </div>
      <ArchiveFolder open={storyDone} />
    </div>
  );
}

/**
 * The archive (Part 47): old cases from real history, after the story. Each opens when the one
 * before it is solved; a solved one keeps its true story in the briefing.
 */
function ArchiveFolder({ open }: { open: boolean }) {
  const flags = progress.value.flags;
  return (
    <section class="archive">
      <h3 class="archive__head">АРХИВ · ПО РЕАЛЬНЫМ ДЕЛАМ</h3>
      {!open ? (
        <p class="dim">Папка опечатана. Её откроют, когда раскроешь все дела сюжета.</p>
      ) : (
        <>
          <p class="dim">Старые дела, которые были на самом деле. Имена изменены. Настоящую историю прочтёшь, когда раскроешь.</p>
          <div class="hub-cases">
            {ARCHIVE_CASES.map((c) => {
              const ready = archiveOpen(c.id, flags);
              const solved = flags.includes(archiveFlag(c.id));
              return (
                <button
                  type="button"
                  key={c.id}
                  class={`case-card case-card--archive${solved ? ' case-card--solved' : ''}`}
                  disabled={!ready}
                  onClick={() => go('briefing', { caseId: c.id })}
                >
                  <CasePhoto info={c} locked={!ready} />
                  <span class="case-card__info">
                    <span class="case-card__num">{caseLabel(c.id)} · {solved ? 'РАСКРЫТО' : ready ? `ПОДОЗРЕВАЕМЫХ: ${suspectsFor(c, difficultyOf(progress.value).moreSuspects)}` : 'ЗАКРЫТО'}</span>
                    <span class="case-card__title">{ready ? c.title : '???'}</span>
                    <span class="case-card__teaser">{ready ? c.teaser : 'Сначала раскрой предыдущее.'}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}

/** The current service: trust, what it lets you do, the city's panic, who is still out there. */
function ServiceStatus() {
  const p = progress.value;
  const a = authority(p.stars);
  const waiting = p.fugitives.filter((f) => f.dueIn > 0).length;
  return (
    <div class="service panel">
      <p>
        <b>СЛУЖБА №{p.service.number}</b> · дело {p.service.cases + 1} из {BALANCE.service.cases} ·{' '}
        <span class="stars-inline">{'★'.repeat(p.stars)}{'☆'.repeat(MAX_STARS - p.stars)}</span>
      </p>
      <p class="dim">
        Полномочия: погружений на дело — {a.nights}.
        {' '}Паника: <span class="panic">{'▮'.repeat(p.panic)}{'▯'.repeat(BALANCE.panic.max - p.panic)}</span>
        {waiting ? ` · упущенных на свободе: ${waiting}` : ''}
      </p>
      <DifficultyPick />
    </div>
  );
}

/** Difficulty: picked before the first case of a service, fixed after that. */
function DifficultyPick() {
  const p = progress.value;
  const cur = DIFFICULTIES[p.difficulty];
  if (!canChooseDifficulty(p)) return <p class="dim">Сложность: <b>{cur.name}</b>.</p>;
  return (
    <div class="difficulty">
      <p class="dim">Сложность службы (потом не сменить до следующей):</p>
      <div class="threat__opts">
        {DIFFICULTY_ORDER.map((id) => (
          <Button key={id} small selected={p.difficulty === id} onClick={() => updateProgress((x) => (x.difficulty = id))}>
            {DIFFICULTIES[id].name}
          </Button>
        ))}
      </div>
      <p class="dim difficulty__desc">{cur.desc}</p>
    </div>
  );
}

/* ---------- Gear: gadgets, trophies, perks ---------- */

export function GearPanel() {
  const p = progress.value;
  return (
    <div class="hub-panel__body">
      <h3>ГАДЖЕТЫ · с собой {p.loadout.length} из {LOADOUT_SIZE}</h3>
      <p class="dim">Расходники: каждого по одному со старта, дальше — докупать. УФ тратится при включении, остальное — за погружение.</p>
      <div class="office__grid">
        {(Object.keys(GADGETS) as GadgetId[]).map((id) => {
          const g = GADGETS[id];
          const left = p.stock[id] ?? 0;
          const taken = p.loadout.includes(id);
          return (
            <div key={id} class={`office__card${taken ? ' office__card--on' : ''}${left ? '' : ' office__card--locked'}`}>
              <b>{g.name} · ×{left}</b>
              <span class="dim">{g.desc}</span>
              <Button small selected={taken} disabled={!left || (!taken && p.loadout.length >= LOADOUT_SIZE)} onClick={() => updateProgress((x) => toggleLoadout(x, id))}>
                {taken ? 'БЕРУ ✓' : left ? 'ВЗЯТЬ' : 'НЕТ'}
              </Button>
              <Button small disabled={p.budget < gadgetPrice(p, id)} onClick={() => updateProgress((x) => void buyGadget(x, id))}>
                КУПИТЬ ${gadgetPrice(p, id)}
              </Button>
            </div>
          );
        })}
      </div>

      <h3>ТРОФЕИ · {p.trophies.length} из {TROPHIES.length}</h3>
      <p class="dim">С каждого пойманного — вещь. В дело берёшь одну.</p>
      <div class="office__grid">
        {TROPHIES.map((t) => {
          const owned = p.trophies.includes(t.id);
          const on = p.trophy === t.id;
          return (
            <div key={t.id} class={`office__card${on ? ' office__card--on' : ''}${owned ? '' : ' office__card--locked'}`}>
              <b>{owned ? t.name : '???'}</b>
              <span class="dim">{owned ? t.desc : 'Поймай убийцу с этой чертой.'}</span>
              {owned && <Button small selected={on} onClick={() => updateProgress((x) => carryTrophy(x, t.id))}>{on ? 'БЕРУ ✓' : 'ВЗЯТЬ'}</Button>}
            </div>
          );
        })}
      </div>

      <h3>ВСПЫШКИ ИНТУИЦИИ</h3>
      {p.perks.length ? (
        <ul class="office__perks">
          {p.perks.map((id) => <li key={id}><b>{PERKS[id].name}</b> <span class="dim">— {PERKS[id].desc}</span></li>)}
        </ul>
      ) : (
        <p class="dim">Пока нет. Раскрой дело — и выбери одну из трёх.</p>
      )}
    </div>
  );
}

/* ---------- Memory cabinet ---------- */

export function CabinetPanel() {
  const p = progress.value;
  return (
    <div class="hub-panel__body">
      <p class="dim">
        Осколков: <b>{p.shards}</b> · вспомнено {memoriesUnlocked(p)} из {MEMORIES.length}. Осколки остаются, даже когда всё идёт не так. Открытую ячейку можно переключать бесплатно.
      </p>
      <div class="cabinet">
        {CABINET.map((slot, i) => {
          const chosen = p.cabinet[i];
          if (chosen === undefined) {
            return (
              <div key={i} class="cabinet__slot cabinet__slot--locked">
                <span class="dim">{slot.options[0].name} / {slot.options[1].name}</span>
                <Button small disabled={p.shards < slot.cost} onClick={() => updateProgress((x) => void openSlot(x, i))}>
                  ОТКРЫТЬ · {slot.cost}
                </Button>
              </div>
            );
          }
          return (
            <div key={i} class="cabinet__slot">
              {slot.options.map((t, k) => (
                <button key={t.id} type="button" class={`cabinet__opt${chosen === k ? ' cabinet__opt--on' : ''}`} onClick={() => chosen !== k && updateProgress((x) => switchSlot(x, i))}>
                  <b>{t.name}</b>
                  <span>{t.desc}</span>
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Goals ---------- */

export function GoalsPanel() {
  const p = progress.value;
  return (
    <div class="hub-panel__body">
      <p class="dim">Выполнено {p.goals.length} из {GOALS.length}. Каждая цель платит осколками памяти.</p>
      <ul class="goals">
        {GOALS.map((g) => (
          <li key={g.id} class={p.goals.includes(g.id) ? 'goal--done' : ''}>
            <span class="goal__box">{p.goals.includes(g.id) ? '✓' : ''}</span>
            {g.text} <span class="dim">· {g.shards} оск.</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- Settings (the radio) ---------- */

export function SettingsPanel() {
  const p = progress.value;
  return (
    <div class="hub-panel__body">
      <h3>ЗВУК</h3>
      <div class="threat__opts"><SoundToggle /> <MusicToggle /></div>
      <h3>СЛОЖНОСТЬ</h3>
      <p class="dim">{DIFFICULTIES[p.difficulty].name}: {DIFFICULTIES[p.difficulty].desc} Сменить можно перед новой службой — в папке дел.</p>
      <h3>РЕПУТАЦИЯ</h3>
      <p class="dim">
        <span class="stars-inline">{'★'.repeat(p.stars)}{'☆'.repeat(MAX_STARS - p.stars)}</span> Звёзды — доверие Отдела и твои полномочия: сколько погружений дают на дело. Ошибся с арестом или упустил убийцу — минус звезда, паника в городе растёт, а он вернётся. Раскрыл с уликами и ни разу не погиб при погружении — звезда возвращается. Без звёзд — отстранение и новая служба.
      </p>
      <h3>ВЫХОД</h3>
      <Button variant="ghost" onClick={() => reset('menu')}>ВЫЙТИ В ГЛАВНОЕ МЕНЮ</Button>
    </div>
  );
}

/* ---------- People ---------- */

/** Portrait: a crop of the office art around the person. */
export function Portrait({ id, size = 112 }: { id: Person['id']; size?: number }) {
  const at = PORTRAITS[id];
  // Put the face in the middle: background-position p% aligns the image's p% with the box's p%.
  const ratio = 2752 / 1536;
  const imgW = at.zoom; // in box widths
  const imgH = at.zoom / ratio; // in box heights
  const pos = (f: number, span: number) => (span <= 1 ? 50 : Math.max(0, Math.min(100, ((f / 100) * span - 0.5) / (span - 1) * 100)));
  return (
    <span
      class="portrait"
      style={{
        width: `${size}px`,
        height: `${size}px`,
        backgroundImage: `url(${officeArt})`,
        backgroundSize: `${at.zoom * 100}% auto`,
        backgroundPosition: `${pos(at.x, imgW)}% ${pos(at.y, imgH)}%`,
      }}
      aria-hidden="true"
    />
  );
}

export function hasNews(id: Person['id']): boolean {
  const person = PEOPLE.find((x) => x.id === id)!;
  // An unspent lab grant: Emma has something to say about it.
  if (id === 'forensic' && progress.value.grants > 0) return true;
  return Boolean(nextLine(person, progress.value).line) || reactionPending(id, progress.value);
}

export function PeoplePanel({ onTalk }: { onTalk: (id: Person['id']) => void }) {
  return (
    <div class="hub-panel__body">
      <div class="hub-people">
        {PEOPLE.map((person) => (
          <button key={person.id} type="button" class="hub-person" onClick={() => onTalk(person.id)}>
            <Portrait id={person.id} size={64} />
            <span>
              <b>{person.name}</b>
              <span class="dim"> · {person.role}</span>
              {hasNews(person.id) && <span class="person__new">новое</span>}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * A conversation: what they make of the last case, then a new story line if there is one;
 * with nothing new, everyday words that depend on how things stand. Earlier story lines below.
 */
export function TalkPanel({ id }: { id: Person['id'] }) {
  const person = PEOPLE.find((x) => x.id === id)!;
  // What they say is fixed when you walk up; then it counts as heard. (Mount with key={id}.)
  const [said] = useState(() => {
    const p = progress.value;
    const reaction = reactionPending(id, p) ? pickReaction(id, p) : null;
    const story = nextLine(person, p).line;
    const usual = !reaction && !story ? ambientLine(id, p, new Rng(Date.now())) : null;
    return { reaction, story, usual };
  });
  useEffect(() => {
    if (said.reaction || said.story) {
      updateProgress((x) => {
        if (said.reaction) markReacted(x, id, said.reaction.id);
        if (said.story) markHeard(x, id, said.story.id);
      });
    }
  }, []);
  const line = said.story;
  const heard = (progress.value.heard[id] ?? []).filter((lid) => lid !== line?.id);
  const earlier = person.lines.filter((l) => heard.includes(l.id)).reverse();
  return (
    <div class="hub-panel__body talk">
      <div class="talk__head">
        <Portrait id={id} />
        <div>
          <b class="talk__name">{person.name}</b>
          <span class="dim">{person.role}</span>
        </div>
      </div>
      {said.reaction && <p class="talk__line talk__line--new">«{said.reaction.text}»</p>}
      {said.story && <p class="talk__line talk__line--new">«{said.story.text}»</p>}
      {said.usual && <p class="talk__line">«{said.usual}»</p>}
      {id === 'forensic' && progress.value.solvedCases.length > 0 && (
        <Button small onClick={() => go('lab')}>{arrows('ЛАБОРАТОРИЯ ▶')}</Button>
      )}
      {earlier.length > 0 && (
        <details class="talk__earlier">
          <summary>Раньше говорил{person.id === 'doctor' || person.id === 'forensic' ? 'а' : ''} ({earlier.length})</summary>
          {earlier.map((l) => <p key={l.id} class="dim">«{l.text}»</p>)}
        </details>
      )}
    </div>
  );
}
