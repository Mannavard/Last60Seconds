import { caseVerdict, compareLines, courtCase, courtScore, COURT_WORDS, episodes, episodeWord, rhOf, rhWord } from '../../../core/court';
import { labShort } from '../../components/LabPaper';
import { inPlay, isCleared } from '../../../core/caseGen';
import type { Run } from '../../../core/run';
import { spriteUrl } from '../../../render/sprites';
import type { ComponentChildren } from 'preact';

/** Where a sample matches the lab's traces, in one short line (empty when nowhere). */
const matchesOf = (cs: Run['cs'], i: number) => compareLines(cs, i).filter((l) => l.match).map((l) => l.at).join(', ');

/** People whose case the court can hear: in play first, the one you have most on leading; then everyone not cleared. */
export function courtPeople(r: Run): number[] {
  const { cs } = r;
  const open = cs.suspects.filter((s) => !isCleared(cs, s.index));
  const score = new Map(open.map((s) => [s.index, courtScore(cs, r, s.index)]));
  const most = (a: { index: number }, b: { index: number }) => score.get(b.index)! - score.get(a.index)!;
  return [...open.filter((s) => inPlay(cs, s)).sort(most), ...open.filter((s) => !inPlay(cs, s))].map((s) => s.index);
}

/**
 * «Дело для суда» (core/court.ts): what the lab found in the houses, whose samples were taken, and the
 * court's four questions about one person — the case closes for good only with all four answered.
 */
export function CourtFile({ r, sel, onSel, act }: { r: Run; sel: number | null; onSel: (i: number) => void; act?: (who: number) => ComponentChildren }) {
  const { cs } = r;
  const results = cs.lab?.results ?? [];
  const nights = [...new Set(results.map((x) => x.night))].sort((a, b) => a - b);
  const samples = cs.samples ?? [];
  const people = courtPeople(r);
  const who = sel !== null && !isCleared(cs, sel) ? sel : people[0] ?? null;
  const s = who === null ? null : cs.suspects[who];
  const pillars = who === null ? [] : courtCase(cs, r, who);
  // What the case weighs (BALANCE.court.weights), and what the court makes of it.
  const judged = who === null ? null : caseVerdict(cs, r, who);
  const outcome = judged?.outcome ?? 'acquitted';
  const eps = who === null ? [] : episodes(cs, r, who);
  // Only that he has been in the houses: no more than a deal, however much of it there is.
  const onlyThere = pillars.some((p) => p.needs.some((n) => n.proofs.some((x) => x.ok && x.there))) && !judged?.proven;
  return (
    <section class="jd-court">
      <div class="jd-court__side">
        <div class="jd-sheet jd-g jd-g--cyan" style={{ '--tilt': '-0.5deg' }}>
          <span class="jd-pin" />
          <h5>СЛЕДЫ С МЕСТ</h5>
          {!results.length && <p class="jd-court__none">На перепроверку ещё ничего не отправляли.</p>}
          <ul>
            {nights.map((n) => (
              <li key={n}>
                <span class="jd-night">Погружение {n}</span>
                <ul>
                  {results.filter((x) => x.night === n).map((x) => (
                    <li key={x.id} class={`jd-court__trace${x.kind === 'none' ? ' jd-court__trace--none' : ''}`}>
                      <b>{x.object}</b> · {labShort(x)}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>
        <div class="jd-sheet jd-g jd-g--warn" style={{ '--tilt': '0.6deg' }}>
          <span class="jd-pin" />
          <h5>ОБРАЗЦЫ</h5>
          {!samples.length && <p class="jd-court__none">Ни одного.</p>}
          <ul>
            {samples.map((i) => (
              <li key={i}>
                <b>{cs.suspects[i].name}</b> · группа крови {cs.bloods?.[i]}{(cs.kit ?? []).includes('rhesus') ? `, резус ${rhWord(rhOf(cs, i))}` : ''}
                {matchesOf(cs, i) && <span class="jd-court__match">✓ совпадает: {matchesOf(cs, i)}</span>}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div class="jd-court__main">
        <div class="jd-court__who" role="tablist">
          {people.map((i) => (
            <button key={i} type="button" role="tab" aria-selected={i === who} class={`jd-chip jd-court__chip${i === who ? ' jd-chip--yes' : ''}${inPlay(cs, cs.suspects[i]) ? '' : ' jd-court__chip--off'}`} onClick={() => onSel(i)}>
              <img class="px" src={spriteUrl('face', cs.suspects[i].tint)} alt="" />
              {cs.suspects[i].name}
            </button>
          ))}
        </div>
        {s && (
          <div class="jd-sheet jd-court__sheet">
            <span class="jd-pin" />
            <h5>ДЕЛО ПРОТИВ: {s.name.toUpperCase()}</h5>
            <ol class="jd-court__pillars">
              {pillars.map((p) => (
                <li key={p.id} class={p.ok ? 'jd-court__p--ok' : 'jd-court__p--no'}>
                  <span class="jd-court__box">{p.ok ? '✓' : '✗'}</span>
                  <span>
                    <b>{p.name}</b> <i>{p.ask}</i>
                    {p.needs.map((n, k) => (
                      <span key={k} class="jd-court__need">
                        {n.label && <em class={n.ok ? 'jd-court__lbl--ok' : ''}>{n.label}</em>}
                        {n.proofs.map((pf, j) => (
                          <span key={j} class={`jd-court__pf${pf.ok ? ' jd-court__pf--ok' : ''}`}>{pf.ok ? '✓' : '·'} {pf.text}</span>
                        ))}
                      </span>
                    ))}
                  </span>
                </li>
              ))}
            </ol>
            {eps.length > 0 && (
              <div class="jd-court__eps">
                <b>Эпизоды</b>
                {eps.map((e) => (
                  <span key={e.night} class={`jd-court__ep${e.proof ? ' jd-court__ep--ok' : ''}`}>
                    {e.proof ? '✓' : '·'} погружение {e.night}: {e.proof ? e.why : e.lead ? 'улика есть, но одной суду мало' : e.there ? (s.she ? 'бывала в доме — не доказано' : 'бывал в доме — не доказано') : 'не доказано'}
                  </span>
                ))}
              </div>
            )}
            <p class={`jd-court__stamp jd-court__stamp--${outcome}`}>
              {COURT_WORDS[outcome]}
              {outcome === 'plea' && <small>{onlyThere ? (s.she ? 'доказано лишь, что бывала в домах' : 'доказано лишь, что бывал в домах') : 'улики косвенные'}</small>}
              {(outcome === 'convicted' || outcome === 'life') && judged && <small>доказано {episodeWord(judged.proven, judged.total)}</small>}
              {outcome === 'acquitted' && <small>{s.she ? 'она выйдет' : 'он выйдет'} на свободу</small>}
            </p>
            {act && who !== null && act(who)}
          </div>
        )}
      </div>
    </section>
  );
}
