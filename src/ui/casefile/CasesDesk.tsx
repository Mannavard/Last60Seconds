import { useEffect } from 'preact/hooks';
import { allMemories, dueFugitives, type Progress } from '../../core/progress';
import { CASES, copycatCase, dailyCase, dailyId, FINAL_CASE, revengeCase, TRAINING_CASE, type CaseInfo } from '../../data/cases';
import { progress } from '../../state/progress';
import { arrows, Button } from '../components/Button';
import { CasePhoto } from '../components/CasePhoto';
import { go, reset } from '../router';
import { Desk, Mug, rot, Stage, Stamp } from './parts';

/**
 * The cases desk (desktop): what is in work lies in front as a big folder (a returning killer on top
 * of it), closed cases are stacked on the right and can be opened again.
 */

type Kind = 'story' | 'training' | 'revenge' | 'extra';
interface Folder { info: CaseInfo; kind: Kind; state: 'new' | 'retry' | 'closed'; tab: string; num: string; mug?: { she?: boolean } }

/** A story case tried and lost before: it comes back stamped «ПОВТОРНО». */
export const failedFlag = (id: number) => `failed:${id}`;

function foldersOf(p: Progress): { work: Folder[]; shelf: Folder[] } {
  const work: Folder[] = [];
  const shelf: Folder[] = [];
  const storyDone = CASES.every((c) => p.solvedCases.includes(c.id));
  const training: Folder = { info: TRAINING_CASE, kind: 'training', state: p.tutorialDone ? 'closed' : 'new', tab: 'УЧЕБНОЕ', num: 'УЧЕБНОЕ ДЕЛО' };
  // Killers you let go come back: their folders go on top of the pile.
  for (const f of dueFugitives(p)) {
    const info = revengeCase(f.n, f.title);
    work.push({ info, kind: 'revenge', state: 'new', tab: `${f.n} · ВЕРНУЛСЯ`, num: 'ДЕЛО · ВОЗВРАЩЕНИЕ', mug: { she: false } });
  }
  if (!p.tutorialDone) work.push(training);
  const current = CASES.find((c) => c.id <= p.unlockedCase && !p.solvedCases.includes(c.id));
  if (current) {
    const retry = p.flags.includes(failedFlag(current.id));
    work.push({ info: current, kind: 'story', state: retry ? 'retry' : 'new', tab: `${current.id} · ${current.title.toUpperCase()}`, num: `ОТДЕЛ 60 · ДЕЛО №${current.id}` });
  }
  if (storyDone && allMemories(p) && !p.endingSeen) {
    work.push({ info: FINAL_CASE, kind: 'story', state: 'new', tab: 'ЗЕРКАЛО', num: 'ПОСЛЕДНЕЕ ДЕЛО' });
  }
  // Done or skipped, the training stays in the pile under the real case (its tab peeks out on top),
  // not among the closed ones; only with nothing else in work does it go to the shelf.
  if (p.tutorialDone) (work.length > 0 ? work : shelf).push(training);
  for (const c of CASES) if (p.solvedCases.includes(c.id)) shelf.push({ info: c, kind: 'story', state: 'closed', tab: `№${c.id}`, num: '' });
  if (p.endingSeen) shelf.push({ info: FINAL_CASE, kind: 'story', state: 'closed', tab: 'ЗЕРКАЛО', num: '' });
  // After the story: an endless copycat and the case of the day, open any time.
  if (storyDone) shelf.push({ info: copycatCase(p.copycats + 1), kind: 'extra', state: 'new', tab: 'ПОДРАЖАТЕЛЬ', num: '' });
  if (p.solvedCases.length > 0) shelf.push({ info: dailyCase(dailyId()), kind: 'extra', state: 'new', tab: 'ДЕЛО ДНЯ', num: '' });
  return { work, shelf };
}

const open = (f: Folder) => go('briefing', { caseId: f.info.id });

/** A case in work: the big folder on the left. Under another one only its tab shows. */
function WorkFolder({ f, under }: { f: Folder; under?: boolean }) {
  const c = f.info;
  return (
    <button type="button" class={`cl-work cl--${f.kind}${under ? ' is-under' : ''}`} style={rot(under ? 3 : -2)} onClick={() => open(f)}>
      <span class="cl-tab">{f.tab}</span>
      {!under && (
        <>
          <div class="cl-label">
            <p class="cl-num">{f.num}</p>
            <p class="cl-name">«{c.title.toUpperCase()}»</p>
            <p class="cl-dist">{c.district}</p>
          </div>
          <div class="cl-photo">{f.kind === 'revenge' ? <Mug k={5} she={f.mug?.she} wanted /> : <CasePhoto info={c} />}</div>
          {f.kind === 'revenge' ? <Stamp cls="cl-stamp">ВЕРНУЛСЯ</Stamp>
            : f.state === 'retry' ? <Stamp color="blue" cls="cl-stamp">ПОВТОРНО</Stamp>
            : <Stamp color={f.kind === 'training' ? 'blue' : 'red'} cls="cl-stamp">НОВОЕ</Stamp>}
        </>
      )}
    </button>
  );
}

const TILT = [-2, 1.5, -1, 2, 1, -1.5, 2.5, -2.5];

/** A closed case on the right: small, stamped; it can still be opened again. */
function ShelfFolder({ f, i }: { f: Folder; i: number }) {
  return (
    <button type="button" class={`cl-mini cl--${f.kind}`} style={rot(TILT[i % TILT.length])} onClick={() => open(f)}>
      <span class="cl-mini__tab">{f.tab}</span>
      {/* The tab already says «ПОДРАЖАТЕЛЬ»: the name drops its «(подражатель №N)». */}
      {/* The case of the day: the tab names it, the label keeps only the date. */}
      <p class="cl-mini__name">{f.tab === 'ДЕЛО ДНЯ' ? f.info.title.replace(/^.*·\s*/, '') : `«${f.info.title.replace(/\s*\(.*\)$/, '')}»`}</p>
      <div class="cl-mini__photo"><CasePhoto info={f.info} /></div>
      {f.kind === 'story' && <Stamp cls="cl-mini__stamp">ЗАКРЫТО</Stamp>}
    </button>
  );
}

export function CasesDesk() {
  const p = progress.value;
  const { work, shelf } = foldersOf(p);
  const closed = shelf.filter((f) => f.kind !== 'extra');
  const extra = shelf.filter((f) => f.kind === 'extra');
  const storyDone = CASES.every((c) => p.solvedCases.includes(c.id));
  const toOffice = () => reset('office');
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') toOffice(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <Stage id="cases">
      <Desk>
        <button type="button" class="f-back" onClick={toOffice}>{arrows('◀ В ОФИС')}</button>
        {work.length > 0 && (
          <div class="cl-workpile">
            {work.slice(1).map((f) => <WorkFolder key={`u${f.info.id}`} f={f} under />)}
            <WorkFolder f={work[0]} />
          </div>
        )}
        {(closed.length > 0 || extra.length > 0) && (
          <div class={`cl-shelf${closed.length > 4 ? ' cl-shelf--dense' : ''}`}>
            {closed.length > 0 && (
              <section class="cl-shelf__sec">
                <span class="cl-shelf__label">ЗАКРЫТЫЕ · {closed.filter((f) => f.kind === 'story').length}</span>
                <div class="cl-shelf__grid">{closed.map((f, i) => <ShelfFolder key={`${f.kind}${f.info.id}`} f={f} i={i} />)}</div>
              </section>
            )}
            {/* Open any time, never closed: the copycat and the case of the day get their own small row. */}
            {extra.length > 0 && (
              <section class="cl-shelf__sec cl-shelf__sec--extra">
                <span class="cl-shelf__label">ВНЕ СЮЖЕТА</span>
                <div class="cl-shelf__grid">{extra.map((f, i) => <ShelfFolder key={`${f.kind}${f.info.id}`} f={f} i={i + 3} />)}</div>
              </section>
            )}
          </div>
        )}
        {/* After the story: the threat pact and the archive of real cases live in the office drawer. */}
        {storyDone && <div class="cl-more"><Button small onClick={() => reset('office', { panel: 'cases' })}>ПАКТ И АРХИВ</Button></div>}
      </Desk>
    </Stage>
  );
}
