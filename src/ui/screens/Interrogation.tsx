import { useEffect, useRef, useState } from 'preact/hooks';
import roomArt from '../../assets/interrogation.webp';
import roomArtSmall from '../../assets/interrogation-sm.webp';
import { sfx } from '../../audio/sfx';
import { showable } from '../../core/interrogation';
import { isCleared } from '../../core/caseGen';
import { noiseFor } from '../../core/day';
import { BALANCE } from '../../data/balance';
import { closeCase, dayConsent, dayPresent, run } from '../../state/run';
import { arrows, Button } from '../components/Button';
import { back, reset, route } from '../router';
import { useDesktop } from '../useDesktop';
import { coach, coachSuspend, coachTry, taskDone } from '../../state/tutorial';
import { COACH } from '../../data/tutorial';

type Said = { who: 'me' | 'them' | 'note'; text: string };

/**
 * The interrogation room (core/interrogation.ts): the person across the table, the lamp, the mirror.
 * What they said to «где вы были» is the first line; then the agent may ask to look around their home
 * and put papers on the table — each one tells them what you have.
 */
export function Interrogation() {
  const index = route.value.params?.index as number | undefined;
  const r = run.value;
  const desk = useDesktop();
  const [log, setLog] = useState<Said[]>([]);
  const [picking, setPicking] = useState(false);
  const [gone, setGone] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [log.length, gone]);

  // The lesson: the room the first time (consent), his matched sample on the table, what he let slip
  // (core/interrogation.ts), and back to the board.
  useEffect(() => {
    const rr = run.value;
    // Someone the answer itself cleared (an alibi on record) has nothing more to teach: they just go.
    if (!rr?.tutorial || index === undefined || isCleared(rr.cs, index)) return;
    const open = coach.value;
    if (open) {
      // A task from the board that isn't done waits there (asking both); the room speaks first.
      if (open !== 'c-table' && !open.startsWith('r-') && COACH[open]?.task && !taskDone(open)) coachSuspend();
      return;
    }
    const here = rr.cs.room?.[index];
    if (here?.slip) {
      coachTry('r-slip');
      return;
    }
    if (coachTry('r-room')) return;
    const sample = `sample-${index}`;
    const onTable = index === rr.cs.killerIndex && showable(rr.cs, rr, index).some((b) => b.id === sample) && !here?.shown.includes(sample);
    if (onTable && (here?.shown.length ?? 0) < BALANCE.court.room.shows && coachTry('c-table')) return;
    if (rr.coachSeen?.includes('r-room') && here?.consent !== undefined) coachTry('r-back');
  }, [run.value, coach.value, index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && (picking ? setPicking(false) : back());
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!r || index === undefined || !r.cs.suspects[index]) {
    queueMicrotask(() => reset('dossier'));
    return null;
  }
  const cs = r.cs;
  const s = cs.suspects[index];
  const room = cs.room?.[index] ?? { shown: [] };
  const c = BALANCE.court.room;
  const told = cs.notes.filter((n) => n.about === index && n.title.startsWith('Допрос')).at(-1);
  const papers = showable(cs, r, index).filter((b) => !room.shown.includes(b.id));
  const left = c.shows - room.shown.length;
  /** Their answer was an alibi with a record behind it: out of the case, free to go. */
  const cleared = isCleared(cs, index);
  const add = (...lines: Said[]) => setLog((l) => [...l, ...lines]);

  const consent = () => {
    const res = dayConsent(index);
    add({ who: 'me', text: 'Разрешите осмотреть вашу квартиру?' }, { who: 'them', text: `«${res.text}»` });
  };
  const show = (id: string, text: string) => {
    setPicking(false);
    const res = dayPresent(index, id);
    if (!res.ok) return add({ who: 'note', text: res.reason });
    if (res.slip) sfx.sting();
    else sfx.tidy();
    add({ who: 'me', text: `На стол: ${text}` }, { who: 'them', text: res.text });
    if (res.slip) add({ who: 'note', text: `Этого не было ни в одной публикации: ${res.slip.fact}.` });
    if (res.fled) setGone(true);
  };
  const fail = () => reset('verdict', { verdict: closeCase(null) });
  const now = run.value ?? r;

  return (
    <div class={`court iroom ${desk ? 'court--desk' : 'court--phone'}`}>
      <div class="court-stage">
        <div class="court-art iroom-art">
          <img src={desk ? roomArt : roomArtSmall} alt="" draggable={false} data-overlap-ok />
          <div class={`iroom-them${gone || cleared ? ' iroom-them--out' : ''}`} aria-hidden="true"><i /></div>
        </div>
      </div>

      {picking && (
        <div class="court-paper" onClick={() => setPicking(false)}>
          <div class="court-paper__sheet" onClick={(e) => e.stopPropagation()}>
            <div class="court-paper__head">ПОЛОЖИТЬ НА СТОЛ</div>
            {papers.length ? (
              <ul class="iroom-list">
                {papers.map((b) => (
                  <li key={b.id}>
                    <button type="button" onClick={() => show(b.id, b.text)}>
                      <span class="warrant__src">{b.source}</span>
                      <span>{b.text}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p>Класть на стол нечего.</p>}
          </div>
        </div>
      )}

      <div class="court-say iroom-say" aria-live="polite">
        <div class="court-say__who iroom-say__who">{s.name}, {s.job} <span>· настороженность {Math.min(now.alert, BALANCE.alert.flee)}%</span></div>
        <div class="iroom-log" ref={logRef}>
          {told && <p class="iroom-log__note">{told.text.charAt(0).toUpperCase() + told.text.slice(1)}</p>}
          {log.map((l, i) => <p key={i} class={`iroom-log__${l.who}`}>{l.text}</p>)}
          {cleared && <p class="iroom-log__note">Алиби подтвердилось. {s.she ? 'Её отпустили' : 'Его отпустили'}: в деле {s.she ? 'её' : 'его'} больше нет.</p>}
          {gone && <p class="iroom-log__note">{s.she ? 'Она встала' : 'Он встал'} и вышел{s.she ? 'а' : ''}. Наутро квартира пуста.</p>}
        </div>
        <div class="court-say__acts">
          {gone ? (
            <Button variant="danger" onClick={fail}>ДЕЛО ПРОВАЛЕНО</Button>
          ) : (
            <>
              {!cleared && room.consent === undefined && <Button small className="iroom-consent" onClick={consent}>СОГЛАСИЕ НА ОБЫСК</Button>}
              {!cleared && left > 0 && <Button small className="iroom-table" disabled={!papers.length} onClick={() => setPicking(true)}>ПОЛОЖИТЬ НА СТОЛ <small>+{noiseFor(r, c.press)}%</small></Button>}
              <button type="button" class="btn btn--small iroom-back" onClick={back}>{arrows('◀ К ДОСКЕ')}</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
