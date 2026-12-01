import { useEffect, useState } from 'preact/hooks';
import { coach, coachTry } from '../../state/tutorial';
import { contradicts, fitsJournal, isCleared, isLocked, knownAbout, markOf, pickedTrait, type Suspect } from '../../core/caseGen';
import { authority, isLastNight } from '../../core/run';
import { alertWord, archivePrice, canAct, type DayResult } from '../../core/day';
import type { Evidence } from '../../core/caseGen';
import { BALANCE } from '../../data/balance';
import { progress } from '../../state/progress';
import { LAYERS, LAYER_NAMES, TRAITS, type LayerId, type TraitDef } from '../../data/traits';
import { spriteUrl } from '../../render/sprites';
import { buyWarrant, closeCase, dayArchive, dayAsk, daySearch, nextNight, run, toggleMark, toggleSuspect } from '../../state/run';
import { Button } from '../components/Button';
import { EvidenceCard } from '../components/EvidenceCard';
import { Modal } from '../components/Modal';
import { Observations } from '../components/Observations';
import { Screen } from '../components/Screen';
import { back, reset, route } from '../router';

const traitDef = (layer: LayerId, id: string): TraitDef => (TRAITS[layer] as Record<string, TraitDef>)[id];

type JTab = 'notes' | 'signs' | 'board';
const JTABS: { id: JTab; label: string }[] = [
  { id: 'notes', label: 'ЗАМЕТКИ' },
  { id: 'signs', label: 'ПРИЗНАКИ' },
  { id: 'board', label: 'ПОДОЗРЕВАЕМЫЕ' },
];

export function Dossier() {
  const r = run.value;
  /** What a tap on a suspect card does right now. */
  const [mode, setMode] = useState<'arrest' | 'ask' | 'archive' | 'search' | null>(null);
  const arresting = mode === 'arrest';
  const setArresting = (on: boolean) => setMode(on ? 'arrest' : null);
  /** Archive: whose file, then which line of it. */
  const [archiveFor, setArchiveFor] = useState<Suspect | null>(null);
  const [dayShown, setDayShown] = useState<{ title: string; note: Evidence | null; reactions: string[]; error?: string } | null>(null);
  const [confirm, setConfirm] = useState<Suspect | null>(null);
  const [confirmEscape, setConfirmEscape] = useState(false);
  const [tab, setTab] = useState<JTab>('signs');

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

  // Tutorial: the journal after the first night, the paper from the house, the day, the arrest.
  useEffect(() => {
    const rr = run.value;
    if (!rr?.tutorial || coach.value || fromNight) return;
    const c = rr.cs;
    const left = c.suspects.filter((s) => fitsJournal(c, s) && !c.struck.includes(s.index) && !isCleared(c, s.index) && !c.dead.includes(s.index)).length;
    if (rr.observations.length > 0 && (coachTry('j-signs') || coachTry('j-board'))) return;
    if (c.night < 2) {
      if (rr.observations.length > 0) coachTry('j-next');
      return;
    }
    if (c.deck.some((e) => e.clears !== undefined && c.found.includes(e.id)) && coachTry('j-alibi')) return;
    if (canAct(rr) && left >= 2 && coachTry('d-ask')) return;
    if (canAct(rr) && left === 1 && rr.warrants > 0 && coachTry('d-search')) return;
    if (left <= 1 && (rr.warrants === 0 || !canAct(rr))) coachTry('j-arrest');
  }, [run.value, coach.value]);
  // On phones the journal shows one tab at a time: open the one the tip talks about.
  useEffect(() => {
    if (coach.value === 'j-signs') setTab('signs');
    else if (coach.value && ['j-board', 'j-arrest', 'j-alibi', 'd-ask', 'd-search'].includes(coach.value)) setTab('board');
  }, [coach.value]);

  if (!r) {
    queueMicrotask(() => reset('office'));
    return null;
  }
  const { cs } = r;
  const nightsSeen = [...new Set(r.observations.map((o) => o.night))].sort((a, b) => b - a);

  const finish = (suspect: number | null) => {
    const verdict = closeCase(suspect);
    reset('verdict', { verdict });
  };

  const showDay = (title: string, res: DayResult) =>
    setDayShown(res.ok ? { title, note: res.note, reactions: res.reactions } : { title, note: null, reactions: [], error: res.reason });

  const onSuspect = (s: Suspect) => {
    const m = mode;
    if (m !== 'arrest') setMode(null);
    if (m === 'ask') showDay(`ДОПРОС: ${s.name}`, dayAsk(s.index));
    else if (m === 'search') showDay(`ОБЫСК: ${s.name}`, daySearch(s.index));
    else if (m === 'archive') setArchiveFor(s);
    else if (m === 'arrest') setConfirm(s);
    else toggleSuspect(s.index);
  };

  const PROMPTS = {
    arrest: 'Кого арестовать? Нажми на карточку.',
    ask: 'Кого допросить? Он узнает, что ты копаешь.',
    archive: 'На кого поднять справки? Это тихо.',
    search: 'К кому с обыском? Это очень громко.',
  } as const;

  const footer = fromNight ? (
    <Button onClick={back}>◀ К КАРТЕ</Button>
  ) : mode ? (
    <>
      <span class="dossier__prompt">{PROMPTS[mode]}</span>
      <Button variant="ghost" onClick={() => setMode(null)}>ОТМЕНА</Button>
    </>
  ) : (
    <>
      <Button variant="danger" onClick={() => { setArresting(true); setTab('board'); }}>АРЕСТОВАТЬ</Button>
      {isLastNight(r) ? (
        <Button onClick={() => setConfirmEscape(true)}>ДОЖДАТЬСЯ УТРА</Button>
      ) : (
        <Button onClick={() => { nextNight(); reset('night'); }}>НОЧЬ {cs.night + 1} ▶</Button>
      )}
    </>
  );

  const fits = cs.suspects.filter((x) => fitsJournal(cs, x) && !cs.struck.includes(x.index) && !cs.dead.includes(x.index) && !isCleared(cs, x.index)).length;
  const auth = authority(r.stars);
  const price = archivePrice(progress.value.panic);
  // The tutorial opens the day once the house has had its say (after the second night).
  const dayOpen = !fromNight && (r.tutorial ? cs.night >= 2 : !cs.open && r.observations.length + r.deaths > 0);
  const lesson = Boolean(r.tutorial);
  const act = (m: 'ask' | 'archive' | 'search') => { setMode(m); setTab('board'); };
  const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
  /** Traits the papers prove about a person. */
  const provenNames = (s: Suspect) => LAYERS.flatMap((l) => {
    const t = knownAbout(cs, s, l).trait;
    return t ? [traitDef(l, t).name] : [];
  });

  return (
    <Screen desk="board" title="ЖУРНАЛ" footer={footer} headerRight={<span class="dossier__nights">Ночь {cs.night}/{cs.maxNights}{cs.open && !dayOpen ? '' : ` · он ${alertWord(r.alert)}`}</span>}>
      <div class="tabs journal__tabs" role="tablist">
        {JTABS.map((t) => (
          <Button key={t.id} small selected={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</Button>
        ))}
      </div>

      <div class={`journal journal--${tab}`}>
        <section class="journal__notes panel">
          <h3>ЗАМЕТКИ</h3>
          {r.alertLog.length > 0 && (
            <details open>
              <summary>Что он сделал, когда занервничал ({r.alertLog.length})</summary>
              <ul>{[...r.alertLog].reverse().map((x, i) => <li key={i}><span class="dim">н{x.night}:</span> {x.text}</li>)}</ul>
            </details>
          )}
          {cs.notes.length > 0 && (
            <details open>
              <summary>Днём ({cs.notes.length})</summary>
              {[...cs.notes].reverse().map((e) => <EvidenceCard key={e.id} evidence={e} suspects={cs.suspects} />)}
            </details>
          )}
          {nightsSeen.length === 0 && r.rumors.length === 0 && cs.found.length === 0 && cs.notes.length === 0 && <p class="dim">Пока пусто. Переживи ночь — и запиши, что видел.</p>}
          {cs.found.length > 0 && (
            <details open>
              <summary>Улики ({cs.found.length} из {cs.deck.length})</summary>
              {cs.deck.filter((e) => cs.found.includes(e.id)).map((e) => <EvidenceCard key={e.id} evidence={e} suspects={cs.suspects} />)}
            </details>
          )}
          {nightsSeen.map((nightNo, i) => (
            <details key={nightNo} open={i === 0}>
              <summary>Ночь {nightNo}</summary>
              <Observations items={r.observations.filter((o) => o.night === nightNo)} />
            </details>
          ))}
          {r.rumors.length > 0 && (
            <details class="dossier__rumors">
              <summary>Слухи из-за двери ({r.rumors.length}) — могут врать</summary>
              <ul>
                {[...r.rumors].reverse().map((x, i) => (
                  <li key={i}><span class="dim">н{x.night}:</span> {x.text}</li>
                ))}
              </ul>
            </details>
          )}
        </section>

        <section class="journal__signs panel">
          <h3>ПРИЗНАКИ</h3>
          <p class="dim dossier__help">Тап: ✓ видел → ✗ исключаю → пусто. Факты из брифинга и улик отмечены сами.</p>
          {LAYERS.map((l) => (
            <div key={l} class="signs__layer">
              <span class="signs__head">{LAYER_NAMES[l]}</span>
              {(r.pool[l] as readonly string[]).map((id) => {
                const m = markOf(cs, l, id);
                const locked = isLocked(cs, l);
                const def = traitDef(l, id);
                return (
                  <button
                    key={id}
                    type="button"
                    class={`sign${m ? ` sign--${m}` : ''}${locked ? ' sign--locked' : ''}`}
                    disabled={locked}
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
        </section>

        <section class={`journal__board dossier__board${arresting ? ' dossier__board--arrest' : ''}`}>
          <h3>ПОДОЗРЕВАЕМЫЕ · подходят {fits} из {cs.suspects.length}</h3>
          <p class="dim dossier__help">
            {arresting
              ? 'Ошибёшься — газета и минус звезда. Без улик против него даже верный арест почти ничего не принесёт.'
              : cs.open
                ? 'Кто противоречит журналу — погашен сам. Тап — вычеркнуть вручную.'
                : 'Черты людей открывают только улики. Кто противоречит журналу — погашен сам. Тап — вычеркнуть вручную.'}
          </p>
          {dayOpen && (
            <div class="day panel">
              <div class="day__head">
                <b>ДЕНЬ</b>
                <span class="dim">
                  действий: {r.dayLeft}/{auth.actions}{lesson ? '' : ` · ордеров: ${r.warrants}`} · он {alertWord(r.alert)}
                </span>
              </div>
              <div class="day__actions">
                <Button small disabled={!canAct(r)} onClick={() => act('ask')}>ДОПРОС</Button>
                {!lesson && <Button small disabled={!canAct(r) || progress.value.budget < price} onClick={() => act('archive')}>АРХИВ ${price}</Button>}
                <Button small disabled={!canAct(r) || r.warrants <= 0} onClick={() => act('search')}>ОБЫСК</Button>
                {auth.buyWarrant && !lesson && (
                  <Button small variant="ghost" disabled={progress.value.budget < BALANCE.day.warrantPrice} onClick={() => buyWarrant()}>
                    ОРДЕР ${BALANCE.day.warrantPrice}
                  </Button>
                )}
              </div>
              <p class="dim day__help">
                {lesson ? 'Допрос и обыск шумят — до него доходит, что ты копаешь.' : 'Допрос и обыск шумят — он настораживается. Архив тихий, но стоит денег.'}
                {!lesson && auth.actions < 3 ? ' Доверия мало — Отдел урезал полномочия.' : ''}
              </p>
            </div>
          )}
          <div class="suspects">
            {cs.suspects.map((s) => {
              const struckOut = cs.struck.includes(s.index);
              const dead = cs.dead.includes(s.index);
              const cleared = isCleared(cs, s.index);
              const off = !fitsJournal(cs, s) || dead || cleared;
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
                    {dead && <span class="alibi alibi--clear">убит — свидетель замолчал</span>}
                    {cleared && <span class="alibi alibi--clear">алиби подтверждено</span>}
                    {!dead && !cleared && r.interrogated.includes(s.index) && <span class="alibi alibi--none">допрошен</span>}
                    {LAYERS.map((l) => {
                      const k = knownAbout(cs, s, l);
                      const picked = pickedTrait(cs, l);
                      const bad = contradicts(cs, s, l);
                      const fits = picked !== null && k.trait === picked;
                      const cls = bad ? (cs.revealed[l] ? 'bad' : 'guess-bad') : fits ? (cs.revealed[l] ? 'ok' : 'guess-ok') : k.trait ? '' : 'unknown';
                      const text = k.trait ? traitDef(l, k.trait).name : k.not.length ? `не ${k.not.map((t) => traitDef(l, t).name).join(', не ')}` : `${LAYER_NAMES[l]}: ?`;
                      return <span key={l} class={`suspect__trait ${cls}`}>{text}</span>;
                    })}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {archiveFor && (
        <Modal title={`АРХИВ: ${archiveFor.name}`} onClose={() => setArchiveFor(null)}>
          <p>Что поднять из бумаг? Справка стоит ${price}.</p>
          <div class="modal__actions">
            {LAYERS.filter((l) => knownAbout(cs, archiveFor, l).trait === null).map((l) => (
              <Button key={l} onClick={() => { const who = archiveFor; setArchiveFor(null); showDay(`АРХИВ: ${who.name}`, dayArchive(who.index, l)); }}>
                {LAYER_NAMES[l].toUpperCase()}
              </Button>
            ))}
            <Button variant="ghost" onClick={() => setArchiveFor(null)}>ОТМЕНА</Button>
          </div>
        </Modal>
      )}

      {dayShown && (
        <Modal title={dayShown.title} onClose={() => setDayShown(null)}>
          {dayShown.error && <p>{dayShown.error}</p>}
          {!dayShown.error && (dayShown.note ? <EvidenceCard evidence={dayShown.note} suspects={cs.suspects} /> : <p>Ничего нового.</p>)}
          {dayShown.reactions.map((t) => <p key={t} class="quote quote--memory">{t}</p>)}
          <p class="dim">Действий на сегодня: {r.dayLeft}. Он {alertWord(r.alert)}.</p>
          <div class="modal__actions">
            <Button onClick={() => setDayShown(null)}>ЯСНО</Button>
          </div>
        </Modal>
      )}

      {confirm && (
        <Modal title={`АРЕСТ: ${confirm.name}`} onClose={() => setConfirm(null)}>
          <p>{confirm.job}. {provenNames(confirm).join(' · ') || 'Против этого человека нет ни одной бумаги.'}</p>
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
          <p>Это была последняя ночь. Утром он уедет в другой город — и там всё начнётся заново.</p>
          <p class="dim">Минус звезда репутации и штраф.</p>
          <div class="modal__actions">
            <Button onClick={() => finish(null)}>ДОЖДАТЬСЯ УТРА</Button>
            <Button variant="danger" onClick={() => { setConfirmEscape(false); setArresting(true); }}>ВСЁ-ТАКИ АРЕСТОВАТЬ</Button>
          </div>
        </Modal>
      )}
    </Screen>
  );
}
