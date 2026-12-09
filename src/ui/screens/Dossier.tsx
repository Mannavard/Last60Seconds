import { useEffect, useState } from 'preact/hooks';
import { coach, coachTry, journalTab, lessonHeld } from '../../state/tutorial';
import { contradicts, fitsJournal, foundNotes, hintsAt, inPlay, isCleared, isLocked, knownTrait, lookMark, LOOKS, markOf, pickedTrait, profileMatch, weaponAt, type LookId, type Suspect } from '../../core/caseGen';
import { LOOK_HEADS, LOOK_NAMES, looksLine } from '../../data/suspects';
import { isLastNight } from '../../core/run';
import { actionsLeft, alertWord, costsFor, noiseFor, archiveLeft, archiveOn, canAct, canArchive, fled, statementOf, type DayResult } from '../../core/day';
import type { Evidence } from '../../core/caseGen';
import { BALANCE } from '../../data/balance';
import { LAYERS, LAYER_NAMES, SUSPECT_LAYERS, TRAITS, type LayerId, type TraitDef } from '../../data/traits';
import { spriteUrl } from '../../render/sprites';
import { closeCase, currentDayCosts, dayArchive, dayAsk, dayLineup, dayPetition, daySample, daySearch, dayWatch, nextNight, run, toggleLook, toggleMark, toggleSuspect } from '../../state/run';
import { caseVerdict, comparable, courtCase, courtOn, COURT_WORDS, episodeWord, hearingOn } from '../../core/court';
import { CourtFile } from './journal/CourtFile';
import { bases, grounds, hasWarrant } from '../../core/warrant';
import { Button } from '../components/Button';
import { EvidenceCard } from '../components/EvidenceCard';
import { LabPaper } from '../components/LabPaper';
import { Modal } from '../components/Modal';
import { Observations } from '../components/Observations';
import { Screen } from '../components/Screen';
import { back, go, reset, route } from '../router';
import { inRoom } from '../../core/interrogation';
import { lineupsOf, protocols, type Protocol } from '../../core/witness';
import { useDesktop } from '../useDesktop';
import { DeskAlert, DeskBoard, DeskNotes, Lineup, DeskSigns, DeskSignSheets, DeskTabs, looksCls, SuspectFile, useDeskZoom, type DeskTab } from './journal/DeskJournal';

const LOOK_IDS: readonly LookId[] = ['height', 'sex'];

/** The tab a lesson tip needs in front before it opens (a tip asking to open a tab starts from the board). */
const TIP_TAB: Record<string, 'notes' | 'signs' | 'board' | 'court'> = {
  'j-tabs': 'board', 'j-lab': 'notes', 'j-habit': 'signs', 'j-habit2': 'board', 'j-alibi': 'board', 'j-note': 'board', 'j-lab2': 'notes',
  'd-day': 'board', 'd-meter': 'board', 'd-watch': 'board', 'd-watched': 'board', 'd-walker': 'board', 'd-watch2': 'board',
  'c-why': 'board', 'c-court': 'board', 'c-court2': 'court', 'c-sample': 'board', 'c-sample2': 'board', 'c-match': 'court',
  'd-ask': 'board', 'c-back': 'board', 'd-statements': 'board',
  'd-archive': 'board', 'd-lie': 'board', 'd-witness': 'board', 'd-photo': 'notes', 'd-photo2': 'board',
  'c-warrant': 'board', 'c-found': 'board', 'c-file': 'board', 'c-final': 'court', 'j-arrest': 'board',
};

const traitDef = (layer: LayerId, id: string): TraitDef => (TRAITS[layer] as Record<string, TraitDef>)[id];

type JTab = 'notes' | 'signs' | 'board' | 'court';
const JTABS: { id: JTab; label: string }[] = [
  { id: 'notes', label: 'ЗАМЕТКИ' },
  { id: 'signs', label: 'ПРИЗНАКИ' },
  { id: 'board', label: 'ПОДОЗРЕВАЕМЫЕ' },
  { id: 'court', label: 'СУД' },
];

export function Dossier() {
  const r = run.value;
  /** What a tap on a suspect card does right now. */
  const [mode, setMode] = useState<'arrest' | 'watch' | 'ask' | 'search' | 'sample' | 'archive' | 'lineup' | null>(null);
  /** The old file's witness the next card goes to as a photo (mode 'lineup'). */
  const [witness, setWitness] = useState<Protocol | null>(null);
  const arresting = mode === 'arrest';
  const setArresting = (on: boolean) => setMode(on ? 'arrest' : null);
  const [dayShown, setDayShown] = useState<{ title: string; note: Evidence | null; fled: boolean; error?: string } | null>(null);
  const [confirm, setConfirm] = useState<Suspect | null>(null);
  /** The search under the court: a petition first (core/warrant.ts). */
  const [warrantFor, setWarrantFor] = useState<Suspect | null>(null);
  const [garrett, setGarrett] = useState<string | null>(null);
  const [confirmEscape, setConfirmEscape] = useState(false);
  const [tab, setTab] = useState<JTab>('signs');
  // Desktop: two tabs, and a picked person whose file is open beside the board.
  const desk = useDesktop();
  const [deskTab, setDeskTab] = useState<DeskTab>('board');
  const [sel, setSel] = useState<number | null>(null);
  /** The cost of the day step under the cursor, ghosted on his alertness. */
  const [ghost, setGhost] = useState(0);
  useDeskZoom();

  // Opened mid-night: read-only peek, return to the map.
  const fromNight = Boolean(route.value.params?.fromNight);
  useEffect(() => {
    if (!fromNight) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.code === 'KeyJ') back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fromNight]);

  // Tutorial: after the first night a walk through the board — who's on it (everyone still in), the
  // signs (write him down), the notes (what you forgot, the lab's answer), the board again (who's left).
  // After the second: his habit (every sign marked but the sex), the papers from the house and the lab;
  // then the day in the order a case goes — watching (the quietest: who of the four limps leaves two),
  // what the court needs, a sample (whose print), the interrogation room (with the sample on the table),
  // the archive on his story, the old file's witness, a warrant and the search — and the arrest. Tasks
  // wait for the player (state/tutorial.ts); a tip that needs a tab brings it up before it opens.
  useEffect(() => {
    const rr = run.value;
    if (!rr?.tutorial || coach.value || fromNight || dayShown || warrantFor || confirm) return;
    const c = rr.cs;
    const k = c.killerIndex;
    const lab = c.lab?.results ?? [];
    const on = desk ? deskTab : tab;
    const show = (steps: readonly (readonly [string, boolean])[]) => {
      for (const [id, ok] of steps) {
        if (!ok || rr.coachSeen?.includes(id)) continue;
        const want = TIP_TAB[id];
        if (want && on !== want) {
          setTab(want);
          setDeskTab(want);
          return;
        }
        if (coachTry(id)) return;
      }
    };
    if (c.night < 2) {
      if (rr.observations.length === 0) return;
      // His height: marked if he was seen in light, left blank if not.
      const lit = rr.observations.some((o) => o.kind === 'looks') || Boolean(rr.coachSeen?.includes('n1-light'));
      const tour = ['j-tabs', 'j-signs', 'j-mark', lit ? 'j-height' : 'j-dark', 'j-fact', 'j-notes', 'j-notes2'];
      show([...tour.map((id) => [id, true] as const), ['j-lab', lab.length > 0], ['j-board', true], ['j-board2', true], ['j-next', true]]);
      return;
    }
    const inCase = c.suspects.filter((s) => inPlay(c, s));
    const asked = inCase.every((s) => rr.interrogated.includes(s.index));
    const fearsKnown = inCase.every((s) => knownTrait(c, s, 'phobia') !== null);
    const samples = c.samples ?? [];
    const witness = protocols(rr).length > 0 && lineupsOf(c).length === 0;
    const room = c.room?.[k];
    const searched = rr.searched.includes(k);
    show([
      // What the second dive gave: his habit, the papers, the lab.
      ['j-habit', true],
      ['j-habit2', c.suspects.some((s) => !isCleared(c, s.index) && contradicts(c, s, 'pattern') && !contradicts(c, s, 'sense'))],
      ['j-alibi', c.deck.some((e) => e.kind === 'alibi' && c.found.includes(e.id))],
      ['j-note', foundNotes(c).length > 0],
      ['j-lab2', lab.some((x) => x.kind === 'trophy' && x.item)],
      // The day: watching, until everyone left shows his fear.
      ['d-day', true], ['d-meter', true],
      ['d-watch', true],
      ['d-watched', rr.watched.length > 0 && !contradicts(c, c.suspects[rr.watched[0]], 'phobia')],
      ['d-walker', rr.watched.some((i) => contradicts(c, c.suspects[i], 'phobia'))],
      ['d-watch2', true],
      // Two are left: what the court needs, and whose print it is.
      ['c-why', fearsKnown], ['c-court', fearsKnown], ['c-court2', fearsKnown],
      ['c-sample', fearsKnown && inCase.some((s) => !samples.includes(s.index))],
      // Only after a sample that missed: whose sample was first is the player's choice.
      ['c-sample2', comparable(c).length > 0 && samples.length > 0 && !samples.includes(k)],
      ['c-match', samples.length > 0],
      // The interrogation room, with the sample in hand (its own tips: screens/Interrogation.tsx).
      ['d-ask', samples.length > 0 || asked],
      ['c-back', rr.interrogated.includes(k) && samples.includes(k) && !room?.slip && (room?.shown.length ?? 0) < BALANCE.court.room.shows && !rr.coachSeen?.includes('c-table')],
      ['d-statements', asked],
      // His story against the archive; the old file's witness.
      ['d-archive', asked],
      ['d-lie', archiveOn(rr, k).some((f) => f.lie)],
      ['d-witness', witness && asked], ['d-photo', witness && asked],
      ['d-photo2', lineupsOf(c).length > 0],
      // The warrant, the search, the file — and the arrest.
      ['c-warrant', asked],
      ['c-found', searched], ['c-file', searched], ['c-final', searched],
      ['j-arrest', searched],
    ]);
  }, [run.value, coach.value, dayShown, warrantFor, confirm, tab, deskTab]);
  // The tab in front, for the tips that wait for one.
  useEffect(() => {
    journalTab.value = desk ? deskTab : tab;
    return () => void (journalTab.value = null);
  }, [desk, deskTab, tab]);

  if (!r) {
    queueMicrotask(() => reset('office'));
    return null;
  }
  const { cs } = r;
  const nightsSeen = [...new Set(r.observations.map((o) => o.night))].sort((a, b) => b - a);

  const finish = (suspect: number | null) => {
    const verdict = closeCase(suspect);
    // A right arrest under the court is heard first (screens/Court.tsx); the agent may walk out. The lesson stops at the file.
    reset(verdict?.kind === 'solved' && verdict.court && hearingOn(r) ? 'court' : 'verdict', { verdict });
  };

  const showDay = (title: string, res: DayResult) =>
    setDayShown(res.ok ? { title, note: res.note, fled: res.fled } : { title, note: null, fled: false, error: res.reason });

  /**
   * An interrogation: under the court, the answer is heard in the interrogation room (screens/Interrogation.tsx)
   * — an alibi too: they say it across the table, and the room lets them go.
   */
  const toAsk = (i: number) => {
    if (r && courtOn(r) && inRoom(r, i)) return go('interrogation', { index: i });
    const res = dayAsk(i);
    const now = run.value;
    if (res.ok && !res.fled && now && courtOn(now)) return go('interrogation', { index: i });
    showDay(`ДОПРОС: ${cs.suspects[i].name}`, res);
  };

  /** A search: under the court, the warrant's paper comes first; elsewhere, straight away. */
  const toSearch = (s: Suspect) => {
    if (!r || !courtOn(r)) return showDay(`ОБЫСК: ${s.name}`, daySearch(s.index));
    setGarrett(null);
    setWarrantFor(s);
  };
  const search = (s: Suspect) => {
    setWarrantFor(null);
    showDay(`ОБЫСК: ${s.name}`, daySearch(s.index));
  };

  const onSuspect = (s: Suspect) => {
    const m = mode;
    if (m !== 'arrest') setMode(null);
    if (m === 'watch') showDay(`НАБЛЮДЕНИЕ: ${s.name}`, dayWatch(s.index));
    else if (m === 'ask') toAsk(s.index);
    else if (m === 'search') toSearch(s);
    else if (m === 'sample') showDay(`ОБРАЗЕЦ: ${s.name}`, daySample(s.index));
    else if (m === 'archive') showDay(`АРХИВ: ${s.name}`, dayArchive(s.index));
    else if (m === 'lineup' && witness) showDay(`ОПОЗНАНИЕ: ${s.name}`, dayLineup(witness, s.index));
    else if (m === 'arrest') setConfirm(s);
    else if (desk) setSel(sel === s.index ? null : s.index);
    else toggleSuspect(s.index);
  };

  const costs = costsFor(r, currentDayCosts());
  const PROMPTS = {
    arrest: 'Кого арестовать? Нажми на карточку.',
    watch: `За кем понаблюдать? +${costs.watch}% к его настороженности.`,
    ask: `Кого допросить? +${costs.ask}% к его настороженности.`,
    search: `К кому с обыском? +${costs.search}% — это очень громко.`,
    sample: `Чей образец взять? +${costs.sample ?? BALANCE.noise.sample}% к его настороженности.`,
    archive: 'Чьи бумаги тех лет поднять? Архив копает тихо — до него это не дойдёт.',
    lineup: `Чьё фото положить среди шести? Свидетель — ${witness?.who.toLowerCase() ?? ''}. +${noiseFor(r, BALANCE.noise.lineup)}% к его настороженности.`,
  } as const;

  const gone = fled(r);
  const footer = fromNight ? (
    <Button onClick={back}>◀ К КАРТЕ</Button>
  ) : gone ? (
    <>
      <span class="dossier__prompt">Он уехал из города. Дело провалено.</span>
      <Button variant="danger" onClick={() => finish(null)}>ЗАКРЫТЬ ДЕЛО</Button>
    </>
  ) : mode ? (
    <>
      <span class="dossier__prompt">{PROMPTS[mode]}</span>
      <Button variant="ghost" onClick={() => setMode(null)}>ОТМЕНА</Button>
    </>
  ) : (
    <>
      <Button variant="danger" onClick={() => { setArresting(true); setTab('board'); }}>АРЕСТОВАТЬ</Button>
      {isLastNight(r) ? (
        <Button onClick={() => setConfirmEscape(true)}>ОТПУСТИТЬ</Button>
      ) : (
        <Button onClick={() => { nextNight(); reset('night'); }}>ПОГРУЗИТЬСЯ ▶</Button>
      )}
    </>
  );

  const fits = cs.suspects.filter((x) => inPlay(cs, x)).length;
  const left = actionsLeft(r, costs);
  // The tutorial opens the day once the house has had its say (after the second night).
  const dayOpen = !fromNight && (r.tutorial ? cs.night >= 2 : r.observations.length + r.deaths > 0);
  const lesson = Boolean(r.tutorial);
  const act = (m: 'watch' | 'ask' | 'search' | 'sample' | 'archive') => { setMode(m); setTab('board'); };
  const court = courtOn(r);
  const sampleCost = costs.sample ?? BALANCE.noise.sample;
  const archiveWord = archiveLeft(r) ? 'тихо' : 'занят';
  /** A protocol's «ФОТО»: pick whose photo goes among the six. */
  const photos = (p: Protocol) => { setWitness(p); setMode('lineup'); setTab('board'); setDeskTab('board'); };
  const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
  /** What speaks against a person: his file against the journal, hints, the weapon. */
  const against = (s: Suspect) => {
    const out: string[] = [];
    const m = profileMatch(cs, s.index);
    if (m) out.push(`совпадает с доской: ${m} из ${SUSPECT_LAYERS.length}`);
    const h = hintsAt(cs, s.index);
    if (h) out.push(`намёков: ${h}`);
    if (weaponAt(cs, s.index)) out.push('найдено орудие');
    return out;
  };

  // The lab's answer lies in the notes and the court file, never in the house.
  const labAll = cs.lab?.results ?? [];

  const modals = (
    <>
      {dayShown && (
        <Modal title={dayShown.title} onClose={() => setDayShown(null)}>
          {dayShown.error && <p>{dayShown.error}</p>}
          {!dayShown.error && (dayShown.note ? <EvidenceCard evidence={dayShown.note} suspects={cs.suspects} /> : <p>Ничего нового.</p>)}
          {dayShown.fled ? (
            <>
              <p class="quote quote--memory">До него дошло. Утром его квартира пуста, на вокзале его видели с чемоданом. Он уехал из города.</p>
              <div class="modal__actions">
                <Button variant="danger" onClick={() => finish(null)}>ДЕЛО ПРОВАЛЕНО</Button>
              </div>
            </>
          ) : (
            <>
              {!dayShown.title.startsWith('АРХИВ') && <p class="dim">Настороженность убийцы: {Math.min(r.alert, BALANCE.alert.flee)}%. Он {alertWord(r.alert)}.</p>}
              <div class="modal__actions">
                <Button onClick={() => setDayShown(null)}>ЯСНО</Button>
              </div>
            </>
          )}
        </Modal>
      )}

      {warrantFor && (() => {
        const s = warrantFor;
        const signed = hasWarrant(cs, s.index);
        const put = grounds(bases(cs, r), s.index);
        const send = () => {
          const res = dayPetition(s.index);
          if (res.fled) {
            setWarrantFor(null);
            setDayShown({ title: `ОРДЕР: ${s.name}`, note: null, fled: true });
          } else setGarrett(res.text);
        };
        return (
          <Modal title={`ОБЫСК: ${s.name}`} onClose={() => setWarrantFor(null)}>
            {signed ? (
              <p>Ордер подписан. Основания: {cs.warrant!.signed[s.index].join(', ')}.</p>
            ) : (
              <>
                <h4 class="warrant__head">ХОДАТАЙСТВО ПРОКУРОРУ</h4>
                {put.length ? (
                  <ul class="warrant__list">
                    {put.map((b) => (
                      <li key={b.id}>
                        <span class="warrant__src">{b.source}</span>
                        <span>{b.text}</span>
                      </li>
                    ))}
                  </ul>
                ) : <p class="dim">Приложить нечего.</p>}
              </>
            )}
            {garrett && !signed && <p class="quote warrant__answer">Прокурор Гаррет: «{garrett}»</p>}
            <p class="dim warrant__alert">
              Настороженность: {Math.min(r.alert, BALANCE.alert.flee)}%. Обыск: +{costs.search}% → {Math.min(r.alert + costs.search, BALANCE.alert.flee)}%{!r.tutorial && r.alert + costs.search > BALANCE.alert.flee ? ' — уедет' : ''}.
            </p>
            <div class="modal__actions">
              {signed
                ? <Button variant="go" onClick={() => search(s)}>ОБЫСКАТЬ +{costs.search}%</Button>
                : <Button disabled={!put.length || Boolean(garrett)} onClick={send}>К ПРОКУРОРУ</Button>}
              {!signed && <Button variant="danger" onClick={() => search(s)}>БЕЗ ОРДЕРА +{costs.search}%</Button>}
              <Button variant="ghost" onClick={() => setWarrantFor(null)}>ОТМЕНА</Button>
            </div>
          </Modal>
        );
      })()}

      {confirm && (
        <Modal title={`АРЕСТ: ${confirm.name}`} onClose={() => setConfirm(null)}>
          {court ? (() => {
            const pillars = courtCase(cs, r, confirm.index);
            const { outcome, proven, total } = caseVerdict(cs, r, confirm.index);
            return (
              <>
                <p>{confirm.job}. Для суда: {pillars.map((p) => `${p.ok ? '✓' : '✗'} ${p.name.toLowerCase()}`).join(' · ')}.</p>
                <p class={`court-forecast court-forecast--${outcome}`}>Если это он — {COURT_WORDS[outcome]}{proven ? `: доказано ${episodeWord(proven, total)}` : ''}.</p>
              </>
            );
          })() : (
            <p>{confirm.job}. {against(confirm).join(' · ') || 'Против этого человека нет ничего, кроме подозрений.'}</p>
          )}
          <p class="dim">
            {cs.struck.includes(confirm.index) ? 'Ты сам вычеркнул этого человека. ' : ''}
            Неверный арест — утренняя газета, штраф и минус звезда репутации.
          </p>
          <div class="modal__actions">
            <Button variant="danger" onClick={() => finish(confirm.index)}>АРЕСТОВАТЬ</Button>
            <Button variant="ghost" onClick={() => setConfirm(null)}>ОТМЕНА</Button>
          </div>
        </Modal>
      )}

      {confirmEscape && (
        <Modal title="ОТПУСТИТЬ?" onClose={() => setConfirmEscape(false)}>
          <p>Это была последняя жертва: чужих воспоминаний больше нет. Он уедет в другой город — и там всё начнётся заново.</p>
          <p class="dim">Минус звезда репутации и штраф.</p>
          <div class="modal__actions">
            <Button onClick={() => finish(null)}>ОТПУСТИТЬ</Button>
            <Button variant="danger" onClick={() => { setConfirmEscape(false); setArresting(true); }}>ВСЁ-ТАКИ АРЕСТОВАТЬ</Button>
          </div>
        </Modal>
      )}
    </>
  );

  if (desk) {
    const picked = sel === null ? null : cs.suspects[sel];
    const nextBtn = isLastNight(r) ? (
      <Button onClick={() => setConfirmEscape(true)}>ОТПУСТИТЬ</Button>
    ) : (
      <Button onClick={() => { nextNight(); reset('night'); }}>ПОГРУЗИТЬСЯ ▶</Button>
    );
    // A picked person: the step goes to him at once. Nobody picked: the old way — the step, then his card.
    const watch = () => (picked ? showDay(`НАБЛЮДЕНИЕ: ${picked.name}`, dayWatch(picked.index)) : act('watch'));
    const ask = () => (picked ? toAsk(picked.index) : act('ask'));
    const search = () => (picked ? toSearch(picked) : act('search'));
    const sample = () => (picked ? showDay(`ОБРАЗЕЦ: ${picked.name}`, daySample(picked.index)) : act('sample'));
    const archive = () => (picked ? showDay(`АРХИВ: ${picked.name}`, dayArchive(picked.index)) : act('archive'));
    const arrest = () => (picked ? setConfirm(picked) : (setArresting(true), setDeskTab('board')));
    const hover = (cost: number) => ({ onMouseEnter: () => setGhost(cost), onMouseLeave: () => setGhost(0), onFocus: () => setGhost(cost), onBlur: () => setGhost(0) });
    const deskFooter = fromNight || gone || mode ? footer : (
      <>
        {(deskTab === 'board' || deskTab === 'court') && (
          <div class={`jd-acts${picked ? ' jd-acts--on' : ''}`}>
            {picked && <span class="jd-acts__who"><img class="px" src={spriteUrl('face', picked.tint)} alt="" />{picked.name}</span>}
            {dayOpen && (
              <div class="day__actions">
                <button type="button" class="btn" disabled={!canAct(r)} data-act="watch" onClick={watch} {...hover(costs.watch)}>НАБЛЮДАТЬ <small>+{costs.watch}%</small></button>
                <button type="button" class="btn" disabled={!canAct(r)} data-act="ask" onClick={ask} {...hover(costs.ask)}>ДОПРОС <small>+{costs.ask}%</small></button>
                <button type="button" class="btn" disabled={!canAct(r)} data-act="search" onClick={search} {...hover(costs.search)}>ОБЫСК <small>+{costs.search}%</small></button>
                {court && <button type="button" class="btn" disabled={!canAct(r)} data-act="sample" onClick={sample} {...hover(sampleCost)}>ОБРАЗЕЦ <small>+{sampleCost}%</small></button>}
                <button type="button" class="btn" disabled={!canAct(r)} data-act="archive" onClick={archive}>АРХИВ <small>{archiveWord}</small></button>
              </div>
            )}
            <Button variant="danger" onClick={arrest}>АРЕСТОВАТЬ</Button>
          </div>
        )}
        <span class="jd-spacer" />
        {nextBtn}
      </>
    );
    return (
      <Screen
        desk="board"
        className={`screen--jdesk screen--jdesk-${deskTab}`}
        title="ДОСКА РАССЛЕДОВАНИЯ"
        footer={deskFooter}
        headerRight={
          <>
            <DeskTabs r={r} tab={deskTab} onTab={setDeskTab} fits={fits} />
            {(dayOpen || !lesson) && <DeskAlert r={r} word={alertWord(r.alert)} ghost={ghost} />}
            <span class="dossier__nights">Жертва {cs.night} из {cs.maxNights}</span>
          </>
        }
      >
        {deskTab !== 'signs' && deskTab !== 'court' && <DeskSigns r={r} />}
        {deskTab === 'court' ? <CourtFile r={r} sel={sel} onSel={setSel} /> : deskTab === 'signs' ? <DeskSignSheets r={r} /> : deskTab === 'notes' ? <DeskNotes r={r} onShow={dayOpen && !gone ? photos : undefined} /> : (
          <div class={`jd-row${picked ? ' jd-row--file' : ''}`}>
            <DeskBoard r={r} sel={sel} picking={Boolean(mode)} onCard={onSuspect} onStrike={(s) => toggleSuspect(s.index)} />
            {picked && <SuspectFile r={r} s={picked} onClose={() => setSel(null)} onStrike={() => toggleSuspect(picked.index)} />}
          </div>
        )}
        {modals}
      </Screen>
    );
  }

  return (
    <Screen desk="board" title="ДОСКА РАССЛЕДОВАНИЯ" footer={footer} headerRight={<span class="dossier__nights">Жертва {cs.night} из {cs.maxNights}{lesson && !dayOpen ? '' : ` · он ${alertWord(r.alert)}`}</span>}>
      <div class="tabs journal__tabs" role="tablist">
        {JTABS.filter((t) => court || t.id !== 'court').map((t) => (
          <button key={t.id} type="button" class="btn btn--small" data-tab={t.id} aria-selected={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>

      {tab === 'court' && (
        <CourtFile
          r={r}
          sel={sel}
          onSel={setSel}
          act={(i) => dayOpen && (!r.interrogated.includes(i) || inRoom(r, i) || !(cs.samples ?? []).includes(i) || canArchive(r, i)) && (
            <div class="day__actions jd-court__acts">
              {!r.interrogated.includes(i) && <button type="button" class="btn btn--small" disabled={!canAct(r)} onClick={() => toAsk(i)}>ДОПРОС +{costs.ask}%</button>}
              {inRoom(r, i) && <button type="button" class="btn btn--small" disabled={!canAct(r)} onClick={() => toAsk(i)}>ДОПРОСНАЯ</button>}
              {!(cs.samples ?? []).includes(i) && <button type="button" class="btn btn--small" disabled={!canAct(r)} onClick={() => showDay(`ОБРАЗЕЦ: ${cs.suspects[i].name}`, daySample(i))}>ОБРАЗЕЦ +{sampleCost}%</button>}
              {canArchive(r, i) && <button type="button" class="btn btn--small" disabled={!canAct(r)} onClick={() => showDay(`АРХИВ: ${cs.suspects[i].name}`, dayArchive(i))}>АРХИВ · {archiveWord}</button>}
            </div>
          )}
        />
      )}
      <div class={`journal journal--${tab}`} hidden={tab === 'court'}>
        <section class="journal__notes panel">
          <h3>ЗАМЕТКИ</h3>
          {cs.notes.length > 0 && (
            <details open>
              <summary>Между погружениями ({cs.notes.length})</summary>
              {[...cs.notes].reverse().map((e) => <EvidenceCard key={e.id} evidence={e} suspects={cs.suspects} />)}
            </details>
          )}
          {nightsSeen.length === 0 && r.rumors.length === 0 && cs.found.length === 0 && cs.notes.length === 0 && <p class="dim">Пока пусто. Переживи погружение — и запиши, что видел.</p>}
          {protocols(r).length > 0 && (
            <details open>
              <summary>Протоколы тех лет ({protocols(r).length})</summary>
              {protocols(r).map((x) => (
                <div key={`${x.night}-${x.who}`} class="proto">
                  <p class="evidence__text"><b>{x.who}</b> (погружение {x.night}), {x.when}: «{x.said}»</p>
                  <Lineup r={r} p={x} onShow={dayOpen && !gone ? photos : undefined} />
                </div>
              ))}
            </details>
          )}
          {cs.found.length > 0 && (
            <details open>
              <summary>Улики ({cs.found.length} из {cs.deck.length})</summary>
              {cs.deck.filter((e) => cs.found.includes(e.id)).map((e) => <EvidenceCard key={e.id} evidence={e} suspects={cs.suspects} />)}
            </details>
          )}
          {court && labAll.length > 0 && (
            <details open class="notes-lab">
              <summary>Лаборатория ({labAll.length})</summary>
              <LabPaper cs={cs} results={labAll} />
            </details>
          )}
          {foundNotes(cs).length > 0 && (
            <details open>
              <summary>Записки ({foundNotes(cs).length})</summary>
              {foundNotes(cs).map((e) => <EvidenceCard key={e.id} evidence={e} suspects={cs.suspects} />)}
            </details>
          )}
          {nightsSeen.map((nightNo, i) => (
            <details key={nightNo} open={i === 0}>
              <summary>Погружение {nightNo}</summary>
              <Observations items={r.observations.filter((o) => o.night === nightNo)} />
            </details>
          ))}
          {r.rumors.length > 0 && (
            <details class="dossier__rumors">
              <summary>За дверью ({r.rumors.length}) — можно ослышаться</summary>
              <ul>
                {[...r.rumors].reverse().map((x, i) => (
                  <li key={i}><span class="dim">№{x.night}:</span> {x.text}</li>
                ))}
              </ul>
            </details>
          )}
        </section>

        <section class="journal__signs panel">
          <h3>ПРИЗНАКИ</h3>
          <p class="dim dossier__help">Тап: ✓ видел → ✗ исключаю → пусто. Факты из брифинга и улик отмечены сами.</p>
          {LAYERS.map((l) => (
            <div key={l} class="signs__layer" data-layer={l}>
              <span class="signs__head">{LAYER_NAMES[l]}</span>
              {(r.pool[l] as readonly string[]).map((id) => {
                const m = markOf(cs, l, id);
                const locked = isLocked(cs, l);
                const def = traitDef(l, id);
                const held = !locked && lessonHeld(cs, l, id);
                return (
                  <button
                    key={id}
                    type="button"
                    class={`sign${m ? ` sign--${m}` : ''}${locked ? ' sign--locked' : ''}${held ? ' sign--held' : ''}`}
                    disabled={locked || held}
                    aria-label={`${cap(def.desc)}: ${m === 'yes' ? 'видел' : m === 'no' ? 'исключено' : 'не отмечено'}`}
                    onClick={() => toggleMark(l, id)}
                  >
                    <span class="sign__box">{m === 'yes' ? '✓' : m === 'no' ? '✗' : ''}</span>
                    <span class="sign__text">{cap(def.desc)}</span>
                    <span class="sign__name">{locked && m === 'yes' ? 'факт · ' : ''}{def.name}</span>
                  </button>
                );
              })}
            </div>
          ))}
          {LOOK_IDS.map((l) => (
            <div key={l} class="signs__layer" data-layer={l}>
              <span class="signs__head">{LOOK_HEADS[l]}</span>
              {LOOKS[l].map((v) => {
                const m = lookMark(cs, l, v);
                const held = lessonHeld(cs, l, v);
                return (
                  <button
                    key={v}
                    type="button"
                    class={`sign${m ? ` sign--${m}` : ''}${held ? ' sign--held' : ''}`}
                    disabled={held}
                    aria-label={`${cap(LOOK_NAMES[l][v])}: ${m === 'yes' ? 'видел' : m === 'no' ? 'исключено' : 'не отмечено'}`}
                    onClick={() => toggleLook(l, v)}
                  >
                    <span class="sign__box">{m === 'yes' ? '✓' : m === 'no' ? '✗' : ''}</span>
                    <span class="sign__text">{cap(LOOK_NAMES[l][v])}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </section>

        <section class={`journal__board dossier__board${arresting ? ' dossier__board--arrest' : ''}`}>
          <h3>ПОДОЗРЕВАЕМЫЕ · подходят {fits} из {cs.suspects.length}</h3>
          <p class="dim dossier__help">
            {arresting
              ? 'Ошибёшься — газета и минус звезда. Без улик против него даже верный арест почти ничего не принесёт.'
              : 'Досье Отдела: чутьё и повадки каждого известны, слабости — нет. Кто противоречит доске — погашен сам, алиби вычёркивает навсегда. Тап — вычеркнуть вручную.'}
          </p>
          {dayOpen && (
            <div class="day panel">
              <div class="day__head">
                <b>РАССЛЕДОВАНИЕ</b>
                <span class="dim">он {alertWord(r.alert)}</span>
              </div>
              <div class="alert-bar" aria-label={`Настороженность: ${Math.min(r.alert, BALANCE.alert.flee)}%`}>
                <div class={`alert-bar__fill${r.alert >= BALANCE.alert.thresholds[1] ? ' alert-bar__fill--hot' : ''}`} style={{ width: `${Math.min(r.alert, BALANCE.alert.flee)}%` }} />
                <span class="alert-bar__label">{Math.min(r.alert, BALANCE.alert.flee)}%</span>
              </div>
              <div class="day__actions">
                <button type="button" class="btn btn--small" data-act="watch" disabled={!canAct(r)} onClick={() => act('watch')}>НАБЛЮДАТЬ +{costs.watch}%</button>
                <button type="button" class="btn btn--small" data-act="ask" disabled={!canAct(r)} onClick={() => act('ask')}>ДОПРОС +{costs.ask}%</button>
                <button type="button" class="btn btn--small" data-act="search" disabled={!canAct(r)} onClick={() => act('search')}>ОБЫСК +{costs.search}%</button>
                {court && <button type="button" class="btn btn--small" data-act="sample" disabled={!canAct(r)} onClick={() => act('sample')}>ОБРАЗЕЦ +{sampleCost}%</button>}
                <button type="button" class="btn btn--small" data-act="archive" disabled={!canAct(r)} onClick={() => act('archive')}>АРХИВ · {archiveWord}</button>
              </div>
              <p class="dim day__help">
                Наблюдение тихо покажет только слабость человека. Допрос — и слабость, и ответ о ночах убийств, и вычеркнет того, у кого есть бумага: «история» и «не помню» бывают и у невиновных, и у него.
                Архив тихо поднимет бумаги тех лет и сверит историю — один запрос между погружениями. Обыск у него найдёт орудие, у невиновного — иногда подтверждение его истории.
              </p>
              <p class="dim day__help">
                Каждый допрос и обыск доходит до него. Перевалит за 100% — уедет сразу, и дело провалено.
                {' '}Ещё выдержит: наблюдений {left.watch}, допросов {left.ask}{left.search ? ` или обысков ${left.search}` : ', обыск — уже нет'}. Погружений это не тратит.
              </p>
            </div>
          )}
          <div class="suspects">
            {cs.suspects.map((s) => {
              const struckOut = cs.struck.includes(s.index);
              const cleared = isCleared(cs, s.index);
              const off = !fitsJournal(cs, s) || cleared;
              return (
                <button
                  key={s.index}
                  type="button"
                  class={`suspect${struckOut ? ' suspect--struck' : ''}${off ? ' suspect--off' : ''}`}
                  onClick={() => onSuspect(s)}
                  aria-pressed={struckOut}
                >
                  <img class="px suspect__face" src={spriteUrl('face', s.tint)} alt="" />
                  <span class="suspect__info">
                    <span class="suspect__name">{s.name}</span>
                    <span class="suspect__job">{s.job}</span>
                    {s.height && (
                      <span class={`suspect__trait ${looksCls(r, s)}`}>{looksLine(s.height, Boolean(s.she))}</span>
                    )}
                    {cleared && <span class="alibi alibi--clear">алиби подтверждено</span>}
                    {!cleared && statementOf(r, s.index) === 'story' && <span class="alibi alibi--none">допрошен: история, проверить нечем</span>}
                    {!cleared && statementOf(r, s.index) === 'none' && <span class="alibi alibi--none">допрошен: алиби нет</span>}
                    {!cleared && r.searched.includes(s.index) && <span class="alibi alibi--none">обыскан</span>}
                    {SUSPECT_LAYERS.map((l) => {
                      const own = knownTrait(cs, s, l);
                      if (own === null) return <span key={l} class="suspect__trait suspect__trait--unknown">{LAYER_NAMES[l]}: ?</span>;
                      const picked = pickedTrait(cs, l);
                      const bad = contradicts(cs, s, l);
                      const fits = picked !== null && own === picked;
                      const cls = bad ? (cs.revealed[l] ? 'bad' : 'guess-bad') : fits ? (cs.revealed[l] ? 'ok' : 'guess-ok') : '';
                      return <span key={l} class={`suspect__trait ${cls}`}>{traitDef(l, own).name}</span>;
                    })}
                    {hintsAt(cs, s.index) > 0 && <span class="suspect__hint">⚑ намёк{hintsAt(cs, s.index) > 1 ? ` ×${hintsAt(cs, s.index)}` : ''}</span>}
                    {weaponAt(cs, s.index) && <span class="suspect__hint">⚑ орудие найдено</span>}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {modals}
    </Screen>
  );
}
