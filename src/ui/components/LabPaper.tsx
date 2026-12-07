import type { CaseState } from '../../core/caseGen';
import { salivaGroup, traceMatch, type LabResult } from '../../core/court';

/** What the lab says of one envelope, in a word: is there anything of someone else's on it? */
const LAB_SUM: Record<LabResult['kind'], string> = {
  print: 'Чужой отпечаток',
  fiber: 'Чужие волокна',
  saliva: 'Чужая слюна',
  trophy: 'Пропала вещь',
  none: 'Посторонних следов нет',
};

/** One short line for what the lab found on a piece (the notes and the court file; the full paper is the modal's). */
export const labShort = (x: LabResult): string =>
  ({
    print: 'чужой отпечаток пальца',
    fiber: x.wool ? 'ворсинки серой шерсти — оставлены для сравнения' : 'ворсинки серой шерсти — от перчаток',
    saliva: `чужая слюна, ${salivaGroup(x).replace('группа', 'группа крови')}`,
    trophy: `унесли ${x.item}`,
    none: x.lost ? 'следов не сохранилось' : 'посторонних следов нет',
  })[x.kind];

/** Whose sample, already taken, a trace matches: the lab compares them on its own. */
function sampleMatches(cs: CaseState, x: LabResult): string[] {
  if (x.kind !== 'print' && x.kind !== 'saliva' && !(x.kind === 'fiber' && x.wool)) return [];
  return (cs.samples ?? [])
    .filter((i) => traceMatch(cs, i, x))
    .map((i) => cs.suspects[i].name);
}

/**
 * The lab's paper (core/court.ts): one answer per envelope, grouped by the night it came from. It
 * lies in the board's notes, never in the house: the marks are re-checked today, years after that night.
 */
export function LabPaper({ cs, results }: { cs: CaseState; results: readonly LabResult[] }) {
  const nights = [...new Set(results.map((x) => x.night))].sort((a, b) => a - b);
  return (
    <>
      {nights.map((n) => (
        <div key={n} class="lab-paper">
          <div class="lab-paper__head">ЗАКЛЮЧЕНИЕ · ПОГРУЖЕНИЕ {n}</div>
          {results.filter((x) => x.night === n).map((x) => {
            const same = sampleMatches(cs, x);
            return (
              <p key={x.id} class="lab-paper__item">
                <b>{x.object}</b> <span>· {x.room}</span> — {x.text}
                <span class={`lab-paper__sum${x.kind !== 'none' ? ' lab-paper__sum--yes' : ''}`}>{x.lost ? 'Не сохранилось' : LAB_SUM[x.kind]}</span>
                {same.length > 0 && <span class="lab-paper__match">Совпадает с образцом: {same.join(', ')}</span>}
              </p>
            );
          })}
        </div>
      ))}
    </>
  );
}
