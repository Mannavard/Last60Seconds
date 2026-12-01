import { useEffect, useState } from 'preact/hooks';
import { coach, coachTry } from '../../state/tutorial';
import { contradicts, fitsJournal, isLocked, knownAbout, markOf, pickedTrait, type Suspect } from '../../core/caseGen';
import { isLastNight } from '../../core/run';
import { LAYERS, LAYER_NAMES, TRAITS, type LayerId, type TraitDef } from '../../data/traits';
import { spriteUrl } from '../../render/sprites';
import { closeCase, interrogateSuspect, nextNight, run, toggleMark, toggleSuspect } from '../../state/run';
import type { Alibi } from '../../core/run';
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
  const [arresting, setArresting] = useState(false);
  const [confirm, setConfirm] = useState<Suspect | null>(null);
  const [confirmEscape, setConfirmEscape] = useState(false);
  const [tab, setTab] = useState<JTab>('signs');
  const [asking, setAsking] = useState(false);
  const [alibiShown, setAlibiShown] = useState<{ name: string; alibi: Alibi } | null>(null);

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

  // Tutorial: tips about the journal after the first night, and when it's time to arrest.
  useEffect(() => {
    const rr = run.value;
    if (!rr?.tutorial || coach.value || fromNight) return;
    if (rr.observations.length > 0) void (coachTry('j-signs') || coachTry('j-board') || (rr.cs.night < 2 && coachTry('j-next')));
    const fits = rr.cs.suspects.filter((s) => fitsJournal(rr.cs, s) && !rr.cs.struck.includes(s.index) && rr.alibis[s.index] !== 'clear').length;
    if (fits <= 2 && rr.cs.night >= 2) coachTry('j-arrest');
  }, [run.value, coach.value]);
  // On phones the journal shows one tab at a time: open the one the tip talks about.
  useEffect(() => {
    if (coach.value === 'j-signs') setTab('signs');
    else if (coach.value === 'j-board' || coach.value === 'j-arrest') setTab('board');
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

  const onSuspect = (s: Suspect) => {
    if (asking) {
      setAsking(false);
      const alibi = interrogateSuspect(s.index);
      if (alibi) setAlibiShown({ name: s.name, alibi });
      return;
    }
    if (arresting) setConfirm(s);
    else toggleSuspect(s.index);
  };

  const footer = fromNight ? (
    <Button onClick={back}>◀ К КАРТЕ</Button>
  ) : arresting || asking ? (
    <>
      <span class="dossier__prompt">{asking ? 'Кого допросить? Это займёт ночь.' : 'Кого арестовать? Нажми на карточку.'}</span>
      <Button variant="ghost" onClick={() => { setArresting(false); setAsking(false); }}>ОТМЕНА</Button>
    </>
  ) : (
    <>
      {!isLastNight(r) && <Button onClick={() => { setAsking(true); setTab('board'); }}>ДОПРОС</Button>}
      <Button variant="danger" onClick={() => { setArresting(true); setTab('board'); }}>АРЕСТОВАТЬ</Button>
      {isLastNight(r) ? (
        <Button onClick={() => setConfirmEscape(true)}>ДОЖДАТЬСЯ УТРА</Button>
      ) : (
        <Button onClick={() => { nextNight(); reset('night'); }}>НОЧЬ {cs.night + 1} ▶</Button>
      )}
    </>
  );

  const fits = cs.suspects.filter((x) => fitsJournal(cs, x) && !cs.struck.includes(x.index) && r.alibis[x.index] !== 'clear').length;
  const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
  /** Traits the papers prove about a person. */
  const provenNames = (s: Suspect) => LAYERS.flatMap((l) => {
    const t = knownAbout(cs, s, l).trait;
    return t ? [traitDef(l, t).name] : [];
  });

  return (
    <Screen desk="board" title="ЖУРНАЛ" footer={footer} headerRight={<span class="dossier__nights">Ночь {cs.night}/{cs.maxNights}</span>}>
      <div class="tabs journal__tabs" role="tablist">
        {JTABS.map((t) => (
          <Button key={t.id} small selected={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</Button>
        ))}
      </div>

      <div class={`journal journal--${tab}`}>
        <section class="journal__notes panel">
          <h3>ЗАМЕТКИ</h3>
          {nightsSeen.length === 0 && r.rumors.length === 0 && cs.found.length === 0 && <p class="dim">Пока пусто. Переживи ночь — и запиши, что видел.</p>}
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
          <div class="suspects">
            {cs.suspects.map((s) => {
              const struckOut = cs.struck.includes(s.index);
              const off = !fitsJournal(cs, s) || r.alibis[s.index] === 'clear';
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
                    {r.alibis[s.index] && (
                      <span class={`alibi alibi--${r.alibis[s.index]}`}>{r.alibis[s.index] === 'clear' ? 'алиби подтвердилось' : 'алиби нет'}</span>
                    )}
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

      {alibiShown && (
        <Modal title={`ДОПРОС: ${alibiShown.name}`} onClose={() => setAlibiShown(null)}>
          <p>
            {alibiShown.alibi === 'clear'
              ? 'Алиби подтвердилось: в ту ночь его видели в другом конце города.'
              : 'Алиби нет. Путается в показаниях. Это ещё ничего не доказывает.'}
          </p>
          <p class="dim">Ночь ушла на допрос. Сейчас — ночь {cs.night} из {cs.maxNights}.</p>
          <div class="modal__actions">
            <Button onClick={() => setAlibiShown(null)}>ЯСНО</Button>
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
