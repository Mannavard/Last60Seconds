import { useEffect, useState } from 'preact/hooks';
import { LAYER_NAMES } from '../../data/traits';
import {
  bubble, uvRoom, beginNight, choose, nightMemories, chosen, endHide, night, nightOf, notice, pauseNight, phase, phaseTotal, purge,
  canSearch, diving, resumeNight, searching, searchTick, startDive, startHide, startSearch, timeLeft, useUv, uvCharges,
} from '../../state/night';
import { blackout, envelopes, finished, flash, ghost, hunter, labPaper, litRooms, log, nightClues, nightSeen, playPurge, resetPurge, speed, toggleSpeed } from '../../state/purgePlayer';
import { inspecting, sendEnvelopes } from '../../state/inspect';
import { courtOn, pieceName, roomName, type LabResult } from '../../core/court';
import { BALANCE } from '../../data/balance';
import { lightAt } from '../../core/sight';
import { run } from '../../state/run';
import { nightKey } from '../../core/run';
import { allFound } from '../../core/night';
import { Button } from '../components/Button';
import { EvidenceCard } from '../components/EvidenceCard';
import { HouseMap } from '../components/HouseMap';
import { Observations } from '../components/Observations';
import { NightNotes } from './journal/DeskJournal';
import { PaperIcon } from '../components/PaperIcon';
import { SoundToggle } from '../components/SoundToggle';
import { SpotStrip } from '../components/SpotStrip';
import { DeskSearch, DeskSounds, DeskTools, RoomList } from '../components/NightDesk';
import { go, reset } from '../router';
import { useDesktop } from '../useDesktop';
import { COACH } from '../../data/tutorial';
import { coach, coachDone, coachTry, computeSafeHint } from '../../state/tutorial';

const PHASE_LABEL = { recon: 'ПОДГОТОВКА', door: 'ТРЕВОГА', purge: '' } as const;

export function Night() {
  const desk = useDesktop();
  const r = run.value;

  // New night (or a new case) → new house; coming back from the dossier → resume the clock.
  const key = r ? nightKey(r) : '';
  useEffect(() => {
    if (!run.value) return;
    if (!night.value || nightOf.value !== nightKey(run.value)) {
      resetPurge();
      beginNight();
    } else if (!coach.value || COACH[coach.value].passive) resumeNight();
    return () => pauseNight();
  }, [key]);

  // Tutorial: the next tip for what's on screen now (one at a time, each once; tasks wait for the player).
  const h = hunter.value;
  const inLight = Boolean(r && h && night.value && lightAt(night.value.house, r.cs.killer, litRooms.value, h));
  useEffect(() => {
    const rr = run.value;
    if (!rr?.tutorial || !night.value || diving.value) return;
    // A passive note ("watch where he goes") closes by itself when the purge ends.
    if (coach.value && COACH[coach.value].passive && finished.value) coachDone();
    const ph = phase.value;
    const nn = rr.cs.night;
    // Night 1, the hunt: the first time he steps into light the lesson stops the film for a look at him.
    if (nn === 1 && ph === 'purge' && !finished.value && inLight && coachTry('n1-light')) return;
    if (coach.value) return;
    if (nn === 1) {
      if (ph === 'recon') {
        for (const id of ['n1-intro', 'n1-touch', 'n1-tags', 'n1-axe', 'n1-next']) if (coachTry(id)) return;
      } else if (ph === 'door') {
        computeSafeHint();
        // Each sound gets its words when it comes, then where to hide because of both.
        const heard = rr.rumors.filter((x) => x.night === 1).length;
        void ((heard >= 1 && coachTry('n1-limp')) || (heard >= 2 && coachTry('n1-ear')) || (heard >= 2 && coachTry('n1-hide')));
      } else if (!finished.value) coachTry('n1-purge');
      else if (purge.value?.observations.length) coachTry('n1-result');
    } else if (nn === 2 && ph === 'recon') {
      const n2 = night.value;
      const atLit = chosen.value !== null && uvRoom.value !== null && n2.spots[chosen.value].roomId === uvRoom.value;
      if (allFound(n2)) coachTry('n2-found');
      else if (n2.foundEvidence) coachTry('n2-paper');
      else if (n2.foundNote) coachTry('n2-note');
      else if (coachTry('n2-intro') || coachTry('n2-papers')) return;
      else if (uvRoom.value === null) coachTry('n2-uv');
      else if (!atLit) coachTry('n2-pick');
      else if (n2.searched.length === 0) coachTry('n2-search');
      else if (!searching.value) coachTry('n2-again');
    } else if (nn === 2 && ph === 'door') {
      coachTry('n2-alone');
    } else if (nn >= 3 && ph === 'recon') {
      coachTry('n3-free');
    }
  }, [phase.value, finished.value, bubble.value, uvRoom.value, coach.value, purge.value, r?.cs.night, r?.rumors.length, diving.value, chosen.value, searchTick.value, searching.value === null, inLight]);

  // The killer comes in as soon as hiding ends.
  useEffect(() => {
    if (phase.value === 'purge' && purge.value && !finished.value) void playPurge();
  }, [phase.value, purge.value]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (diving.value && e.key !== ' ' && e.key !== 'Enter') return;
      if (e.code === 'KeyJ' && phase.value !== 'purge') go('dossier', { fromNight: true });
      else if (/^[0-9]$/.test(e.key)) choose(e.key === '0' ? 9 : Number(e.key) - 1);
      else if (e.key === ' ' || (e.key === 'Enter' && diving.value)) {
        e.preventDefault();
        if (diving.value) startDive();
        else if (phase.value === 'recon') startHide();
        else if (phase.value === 'door') endHide();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!r) {
    queueMicrotask(() => reset('office'));
    return null;
  }
  const n = night.value;
  if (!n || nightOf.value !== key) return <div class="screen" />;

  const ph = phase.value;
  const hot = ph !== 'recon';
  // A lair night: he was in the house all along — the sounds come from inside (Part 46).
  const inside = n.lair !== null;
  const phaseName = PHASE_LABEL[ph];
  const chosenSpot = chosen.value !== null ? n.spots[chosen.value] : null;

  const lessonOne = Boolean(r.tutorial && r.cs.night === 1);
  // No instructions on screen — the lesson teaches the controls. Only news: events, and a lair night.
  let hint: preact.ComponentChildren = null;
  if (notice.value) hint = notice.value;
  // A lair night is the one thing the screen can't show by itself: the sounds come from inside.
  else if (ph === 'door' && inside) hint = <>Он <b>уже в доме</b>.</>;

  const timer = (
    <div class="hud__timer" aria-hidden="true">
      <div style={{ width: `${ph === 'purge' ? 0 : (timeLeft.value / phaseTotal.value) * 100}%` }} />
    </div>
  );
  // The board is shut during the hunt, so its slot in the bar holds the speed switch instead.
  const journal = ph === 'purge' && !finished.value
    ? <Button small onClick={toggleSpeed}>{speed.value === 1 ? 'УСКОРИТЬ ×3' : 'ОБЫЧНО ×1'}</Button>
    : <Button small disabled={ph === 'purge'} onClick={() => go('dossier', { fromNight: true })}>ДОСКА</Button>;
  // The very first night of the lesson is only about listening and hiding: no lamp, no searching yet.
  const tools = !lessonOne;
  const searchable = canSearch();
  const actions = (
    <div class="night__actions">
      {tools && (
        <div class="night__groups">
          <section class="night__group night__group--items" aria-label="Предметы">
            <span class="night__gtitle">ПРЕДМЕТЫ</span>
            <Button variant="item" disabled={uvCharges.value <= 0 || uvRoom.value !== null} onClick={useUv}>
              <span class="night__btn-main">УФ-ЛАМПА ×{uvCharges.value}</span>
            </Button>
          </section>
          <section class="night__group night__group--acts" aria-label="Действия">
            <span class="night__gtitle">ДЕЙСТВИЯ</span>
            <Button variant="act" disabled={!searchable} onClick={startSearch}>
              <span class="night__btn-main">{searching.value ? 'ИЩУ…' : chosenSpot ? `ОБЫСКАТЬ №${chosenSpot.index + 1}` : 'ОБЫСКАТЬ'}</span>
            </Button>
          </section>
        </div>
      )}
      {ph === 'recon' && <Button variant="go" onClick={startHide}>ДАЛЬШЕ ▶</Button>}
      {ph === 'door' && <Button variant="go" disabled={chosen.value === null} onClick={endHide}>Я ГОТОВ ▶</Button>}
    </div>
  );
  const hintLine = hint && <p class={`night__hint${notice.value ? ' night__hint--notice' : ''}`} aria-live="polite">{hint}</p>;
  const showSpots = ph !== 'purge' || (finished.value && ghost.value && !blackout.value);

  if (desk) {
    // Desktop: the sounds on the left, the map in the middle, the spots by room on the right, tools along the bottom.
    return (
      <div class={`night night--desk${hot ? ' night--hot' : ''}${ph === 'purge' && finished.value ? ' night--done' : ''}${ph === 'purge' && ghost.value ? ' night--ghost' : ''}`}>
        <Flash />
        {diving.value && <Dive />}
        <header class="night-side__clock dsk-top">
          <span class="night-side__phase">{ph === 'purge' ? (finished.value ? 'УБИЙЦА УШЁЛ' : ghost.value ? 'ПРИЗРАК' : 'ОХОТА') : phaseName}</span>
          {timer}
          <span class="night-side__secs">{ph === 'purge' ? '' : Math.ceil(timeLeft.value)}</span>
        </header>
        <aside class="dsk-left">
          {ph !== 'purge' && <DeskSounds inside={inside} />}
          {ph === 'purge' && !finished.value && <PurgeLog />}
        </aside>
        <main class="night-mapcol">
          <HouseMap />
        </main>
        <aside class="dsk-right">
          {ph === 'purge' && finished.value && <NightResult />}
          {showSpots && !(ph === 'purge' && finished.value) && (
            <>
              <h3>УКРЫТИЯ</h3>
              <RoomList />
            </>
          )}
        </aside>
        <footer class="dsk-bar">
          <div class="night__actions">
            {tools && ph !== 'purge' && <DeskTools />}
            {hintLine}
            <div class="dsk-bar__end">
              {journal}
              <SoundToggle />
              {tools && ph !== 'purge' && <DeskSearch />}
              {ph === 'recon' && <Button variant="go" onClick={startHide}>ДАЛЬШЕ ▶</Button>}
              {ph === 'door' && <Button variant="go" disabled={chosen.value === null} onClick={endHide}>Я ГОТОВ ▶</Button>}
            </div>
          </div>
        </footer>
      </div>
    );
  }

  return (
    <div class={`screen night${ph === 'purge' && ghost.value ? ' night--ghost' : ''}`}>
      <Flash />
      {diving.value && <Dive />}
      <div class={`hud${hot ? ' hud--hot' : ''}`}>
        <span class="hud__phase">{ph === 'purge' ? (finished.value ? 'УБИЙЦА УШЁЛ' : 'ОХОТА') : phaseName}</span>
        {timer}
        <span class="hud__secs">{ph === 'purge' ? '' : Math.ceil(timeLeft.value)}</span>
        <SoundToggle />
        {journal}
      </div>

      <HouseMap />

      {ph === 'purge' && !finished.value && <PurgeLog />}
      {ph === 'purge' && finished.value && <NightResult />}

      {ph !== 'purge' && (
        <div class="night__panel">
          {bubble.value && (
            <div class="night__rumor" aria-live="polite">
              <DoorSign text={bubble.value.text} hint={bubble.value.hint} sure={bubble.value.sure} />
            </div>
          )}
          {hintLine}
          {actions}
        </div>
      )}
      {showSpots && <SpotStrip />}
    </div>
  );
}

/** How you got out of the fire, said before the morning traces. */
const FIRE_LINE: Record<string, string> = {
  escaped: 'Дом горел — ты выбрался, пока огонь не отрезал путь. Часть следов сгорела. ',
  outside: 'Дом горел — ты переждал снаружи, на карнизе. Часть следов сгорела. ',
  saved: 'Огонь отрезал выход, но до тебя не дошёл: пожарные успели. Часть следов сгорела. ',
};

/** Before each night: you're in her memory now; the clock starts when you are ready. */
function Dive() {
  const r = run.value!;
  return (
    <div class="dive" role="dialog" aria-modal="true" aria-labelledby="dive-title">
      <div class="dive__card panel">
        <span class="dive__kicker">ЖЕРТВА {r.cs.night} ИЗ {r.cs.maxNights}</span>
        <h2 id="dive-title">ЧУЖАЯ ПАМЯТЬ</h2>
        <p>Вы — жертва, за минуту до прихода убийцы. Время пойдёт, когда будете готовы.</p>
        <Button variant="go" onClick={startDive}>ГОТОВ ▶</Button>
      </div>
    </div>
  );
}

/** A sign behind the door and what it means for hiding (only part of him — never his whole profile). */
function DoorSign({ text, hint, sure }: { text: string; hint: string; sure: boolean }) {
  return (
    <p class="door-sign">
      «{text}» <span class="dim">{sure ? '· точно слышал' : '· не уверен'}</span>
      <span class="door-sign__hint">→ {hint}</span>
    </p>
  );
}

/** Red screen flash when the player is hit. */
function Flash() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!flash.value) return;
    setOn(true);
    const id = window.setTimeout(() => setOn(false), 60);
    return () => window.clearTimeout(id);
  }, [flash.value]);
  return <div class={`flash${on ? ' flash--on' : ''}`} aria-hidden="true" />;
}

function PurgeLog() {
  return (
    <div class="purge-log panel">
      <ul aria-live="polite">
        {log.value.map((line, i) => <li key={line.id} class={i === 0 ? 'now' : ''}>{line.text}</li>)}
      </ul>
    </div>
  );
}

function NightResult() {
  const o = purge.value!.outcome;
  const clues = nightClues.value;
  // Who he went for and what he skipped the player watched on the map himself: only what was left behind is shown.
  const seen = o.survived ? nightSeen.value.filter((x) => x.kind === 'trace') : nightSeen.value;
  const title = o.survived ? 'ТЫ ВЫЖИЛ' : 'СВЯЗЬ ПРЕРВАНА';
  const lost = !o.survived && ((o.foundEvidence && o.clues === 0) || (Boolean(night.value?.foundNote) && o.notes === 0));
  const den = night.value?.lair ?? null;
  const denName = den !== null ? night.value!.spots[den].template.name : '';
  const carried = seen.length ? ' Кое-что ты всё же успел заметить.' : ' Ты ничего не успел разглядеть.';
  const detail = o.ambushed
    ? `Ты открыл №${(den ?? 0) + 1} «${denName}» — а там был он.${carried}`
    : o.caughtInOpen
      ? 'Ты не успел спрятаться — он увидел тебя первым. Ты ничего не разглядел.'
      : o.fire === 'burned'
        ? `Тебя он не нашёл. Но огонь добрался до тебя раньше, чем ты до выхода.${carried}`
        : o.survived
          ? `${FIRE_LINE[o.fire ?? ''] ?? ''}Он ушёл. Всё, что ты увидел и услышал, — на доску.`
          : `Он нашёл тебя ${o.killedAtOrder}-м по счёту.${carried}`;

  const carriedAny = clues.length > 0 || nightMemories.value.length > 0 || lost;
  return (
    <div class={`night-result panel${o.survived ? '' : ' night-result--dead'}`}>
      <h2>{title}</h2>
      <p>{detail}</p>
      <div class="night-result__body">
        {carriedAny && (
          <section class="night-result__sec">
            <h3>С СОБОЙ</h3>
            {clues.map((c, i) =>
              c.kind === 'evidence' ? (
                <EvidenceCard key={i} evidence={c.evidence} suspects={run.value?.cs.suspects ?? []} />
              ) : c.kind === 'trait' ? (
                <div key={i} class="found">
                  <span class="found__tag"><PaperIcon /> НАЙДЕННАЯ УЛИКА</span>
                  <p class="found__title">«{c.trait.clue}»</p>
                  <span class="quote__fact" style="padding: 0 10px">→ {LAYER_NAMES[c.layer]}: <b>{c.trait.name}</b> — {c.trait.desc}</span>
                </div>
              ) : (
                <p key={i} class="dim"><PaperIcon size={12} /> Бумаги по делу уже собраны. Лишнее ушло прессе: +$100.</p>
              ),
            )}
            {lost && <p class="dim"><PaperIcon size={12} /> Найденное осталось в доме — с собой не унести.</p>}
            {nightMemories.value.map((m) => (
              <div key={m} class="quote quote--memory">
                <span class="quote__head">Осколок памяти:</span> {m}
              </div>
            ))}
          </section>
        )}
        {run.value && courtOn(run.value) && <Inspection />}
        {/* What goes onto the board tonight: what he was seen doing, what was heard, what he left. */}
        {o.survived && run.value ? (
          <NightNotes r={run.value} night={run.value.cs.night} />
        ) : (
          seen.length > 0 && (
            <section class="night-result__sec">
              <h3>ЧТО ТЫ ВИДЕЛ</h3>
              <Observations items={seen} />
            </section>
          )
        )}
      </div>
      {inspecting.value ? (
        <Button variant="go" disabled={!envelopes.value.length} onClick={sendEnvelopes}>В ЛАБОРАТОРИЮ ▶</Button>
      ) : (
        <Button variant="go" onClick={() => go('dossier', { fromNight: false })}>НА ДОСКУ ▶</Button>
      )}
    </div>
  );
}

/** What the lab says of one envelope, in a word: is there anything of someone else's on it? */
const LAB_SUM: Record<LabResult['kind'], string> = {
  print: 'Чужой отпечаток',
  fiber: 'Чужие волокна',
  saliva: 'Чужая слюна',
  trophy: 'Пропала вещь',
  none: 'Посторонних следов нет',
};

/**
 * The morning (core/court.ts): the house in daylight, the lab's envelopes. Before they're sent: what's in
 * them (picked on the map). After: the lab's paper — it answers only about what was sent.
 */
function Inspection() {
  const n = night.value!;
  const paper = labPaper.value;
  if (paper) {
    return (
      <section class="night-result__sec">
        <h3>ЛАБОРАТОРИЯ</h3>
        <div class="lab-paper">
          <div class="lab-paper__head">ЗАКЛЮЧЕНИЕ · ЖЕРТВА {run.value?.cs.night}</div>
          {paper.length === 0 && <p class="lab-paper__item">Конвертов не было.</p>}
          {paper.map((x) => (
            <p key={x.id} class="lab-paper__item">
              <b>{x.object}</b> <span>· {x.room}</span> — {x.text}
              <span class={`lab-paper__sum${x.kind !== 'none' ? ' lab-paper__sum--yes' : ''}`}>{LAB_SUM[x.kind]}</span>
            </p>
          ))}
        </div>
      </section>
    );
  }
  const slots = Array.from({ length: BALANCE.court.envelopes }, (_, i) => envelopes.value[i] ?? null);
  return (
    <section class="night-result__sec">
      <h3>ОСМОТР МЕСТА · КОНВЕРТЫ В ЛАБОРАТОРИЮ</h3>
      <div class="envs">
        {slots.map((p, i) => (
          <div key={i} class={`env${p ? ' env--on' : ''}`}>
            <span class="env__n">{i + 1}</span>
            {p ? (
              <span>{pieceName(p)}<small>{roomName(n.house, p)}</small></span>
            ) : (
              <span>пусто</span>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
