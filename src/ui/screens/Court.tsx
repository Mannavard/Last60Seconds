import { useEffect, useMemo, useState } from 'preact/hooks';
import courtDock from '../../assets/court-dock.webp';
import courtF from '../../assets/court-f.webp';
import courtFSmall from '../../assets/court-f-sm.webp';
import courtM from '../../assets/court-m.webp';
import courtMSmall from '../../assets/court-m-sm.webp';
import { sfx } from '../../audio/sfx';
import { hearing, indictment, SPEAKERS, type Episode, type Speaker } from '../../core/hearing';
import type { Verdict } from '../../core/verdict';
import { caseById, isRevengeCase, REVENGE_BASE, revengeCase } from '../../data/cases';
import { victimsFor } from '../../data/victims';
import { run } from '../../state/run';
import { arrows, Button } from '../components/Button';
import { reset, route } from '../router';
import { useDesktop } from '../useDesktop';

/**
 * How full the public benches are: one day by how loud the case was (`art/court-m-few.jpg`,
 * `art/court-m-full.jpg` wait for that). For now every hearing draws a half-full room.
 */
export type Crowd = 'few' | 'some' | 'full';

/** The room, by who sits in the dock (`art/court-m.jpg`, `art/court-f.jpg`): desk and phone sizes. */
const ROOM: Record<'m' | 'f', Partial<Record<Crowd, readonly [string, string]>>> = {
  m: { some: [courtM, courtMSmall] },
  f: { some: [courtF, courtFSmall] },
};
const roomArt = (she: boolean, crowd: Crowd = 'some') => {
  const r = ROOM[she ? 'f' : 'm'];
  return r[crowd] ?? r.some!;
};

/** Where each of them sits on the room's art (percent of width/height: x, y, w, h). */
const SEATS: Record<Speaker | 'door', readonly [number, number, number, number]> = {
  judge: [40.5, 18, 19, 42],
  prosecutor: [60, 54, 15, 37],
  defence: [24.5, 53, 15.5, 38],
  clerk: [63, 29, 15, 30],
  accused: [7.5, 42, 10.5, 31],
  door: [79.5, 12, 16, 37],
};

/** The victims the case was opened for, the way the case's end names them. */
function episodesOf(v: Verdict, nights: number, played: number): Episode[] {
  const info = isRevengeCase(v.caseId) ? revengeCase(v.caseId - REVENGE_BASE) : caseById(v.caseId);
  return victimsFor(info.id, Math.max(info.victims, nights) + 2)
    .slice(0, Math.max(1, played))
    .map((x, i) => ({ n: i + 1, name: x.name, age: x.age, address: x.address }));
}

/**
 * The courtroom (core/hearing.ts): after a right arrest, the case is heard. The prosecutor says
 * what the case proves, the defence what it doesn't, the judge rules. It decides nothing — the
 * case does — and the agent may walk out at any moment: the ruling waits on the case's end.
 */
export function Court() {
  const v = route.value.params?.verdict as Verdict | undefined;
  const r = run.value;
  const desk = useDesktop();
  const [at, setAt] = useState(0);
  const [paper, setPaper] = useState(false);

  const ok = v?.kind === 'solved' && v.court && r;
  const data = useMemo(() => {
    if (!ok) return null;
    const episodes = episodesOf(v, r.cs.maxNights, r.cs.night);
    return { lines: hearing(r.cs, r, v.suspect, v.court!, episodes), paper: indictment(r.cs, r, v.suspect, episodes) };
  }, [ok]);

  const leave = () => reset('verdict', { verdict: v });
  const last = data ? at >= data.lines.length - 1 : true;
  const next = () => (last ? leave() : setAt((a) => a + 1));

  const line = data?.lines[at];
  useEffect(() => {
    if (line?.gavel) {
      sfx.knock();
      window.setTimeout(() => sfx.tidy(), 420);
    } else if (at > 0) sfx.tidy();
  }, [at]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        next();
      } else if (e.key === 'Escape') setPaper(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!data || !line || !v || !r) {
    queueMicrotask(() => reset('verdict', { verdict: v }));
    return null;
  }

  const seat = (id: Speaker | 'door') => {
    const [x, y, w, h] = SEATS[id];
    return { left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` };
  };
  const p = data.paper;
  const art = roomArt(v.kind === 'solved' && Boolean(r.cs.suspects[v.suspect]?.she));
  const free = v.kind === 'solved' && v.court === 'acquitted' && last;

  return (
    <div class={`court ${desk ? 'court--desk' : 'court--phone'}`}>
      <div class="court-stage">
        <div class="court-art" onClick={next}>
          <img src={art[desk ? 0 : 1]} alt="" draggable={false} data-overlap-ok />
          {/* Acquitted, he walks: the dock empties. */}
          {free && <img class="court-dock" src={courtDock} alt="" draggable={false} data-overlap-ok />}
          <div class={`court-accused${free ? ' court-accused--out' : ''}`} aria-hidden="true"><i /><i /></div>
          <div key={at} class={`court-light court-light--${line.who}`} style={seat(line.who)} aria-hidden="true" />
          <button type="button" class="court-spot court-spot--paper" style={seat('prosecutor')} onClick={(e) => { e.stopPropagation(); setPaper((x) => !x); }} aria-label="Обвинительное заключение" />
          <button type="button" class="court-spot court-spot--door" style={seat('door')} onClick={(e) => { e.stopPropagation(); leave(); }} aria-label="Покинуть здание суда">
            <span class="court-spot__tag">ВЫХОД</span>
          </button>
        </div>
      </div>

      {paper && (
        <div class="court-paper" onClick={() => setPaper(false)}>
          <div class="court-paper__sheet" onClick={(e) => e.stopPropagation()}>
            <div class="court-paper__head">ОБВИНИТЕЛЬНОЕ ЗАКЛЮЧЕНИЕ</div>
            <p class="court-paper__who"><b>{p.name}</b>, {p.job}</p>
            <div class="court-paper__sub">Эпизоды</div>
            <ol class="court-paper__eps">
              {p.episodes.map((e) => <li key={e.n}>{e.name}, {e.age} · {e.address}</li>)}
            </ol>
            <div class="court-paper__sub">Доказательства</div>
            {p.counts.map((c) => (
              <div key={c.name} class={`court-paper__count${c.ok ? '' : ' court-paper__count--no'}`}>
                <b>{c.name}</b>
                <span>{c.ok ? c.proofs.join('; ') : 'не доказано'}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div class="court-say" aria-live="polite">
        <div class={`court-say__who court-say__who--${line.who}`}>{line.name ?? SPEAKERS[line.who]}</div>
        <p class="court-say__text">{line.text}</p>
        <div class="court-say__acts">
          <Button small variant="ghost" onClick={() => setPaper((x) => !x)}>ЗАКЛЮЧЕНИЕ</Button>
          <Button small variant="ghost" onClick={leave}>ПОКИНУТЬ ЗАЛ</Button>
          <button type="button" class="btn btn--small court-say__next" onClick={next}>{arrows(last ? 'К ИТОГАМ ▶' : 'ДАЛЕЕ ▶')}</button>
        </div>
      </div>
    </div>
  );
}
