import type { CaseState } from '../../core/caseGen';
import { WITNESS_HEIGHT, type LabResult } from '../../core/court';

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
    fiber: 'ворсинки серой шерсти — он в перчатках',
    saliva: `чужая слюна, группа крови ${x.blood}`,
    trophy: `унесли ${x.item}`,
    none: 'посторонних следов нет',
  })[x.kind];

/** What the neighbour said on a night the door was broken in. */
export const witnessLine = (height: string) =>
  `ночью грохнула дверь. Выглянула — по лестнице спускался ${WITNESS_HEIGHT[height]} человек. Лица не разглядела.`;

/** Whose sample, already taken, a trace matches: the lab compares them on its own. */
function sampleMatches(cs: CaseState, x: LabResult): string[] {
  if (x.kind !== 'print' && x.kind !== 'saliva') return [];
  return (cs.samples ?? [])
    .filter((i) => (x.kind === 'print' ? i === cs.killerIndex : cs.bloods?.[i] === x.blood))
    .map((i) => cs.suspects[i].name);
}

/**
 * The lab's paper (core/court.ts): one answer per envelope, grouped by the night it came from. It
 * reaches the board, never the house: in the morning the envelopes only leave.
 */
export function LabPaper({ cs, results }: { cs: CaseState; results: readonly LabResult[] }) {
  const nights = [...new Set(results.map((x) => x.night))].sort((a, b) => a - b);
  return (
    <>
      {nights.map((n) => (
        <div key={n} class="lab-paper">
          <div class="lab-paper__head">ЗАКЛЮЧЕНИЕ · ЖЕРТВА {n}</div>
          {results.filter((x) => x.night === n).map((x) => {
            const same = sampleMatches(cs, x);
            return (
              <p key={x.id} class="lab-paper__item">
                <b>{x.object}</b> <span>· {x.room}</span> — {x.text}
                <span class={`lab-paper__sum${x.kind !== 'none' ? ' lab-paper__sum--yes' : ''}`}>{LAB_SUM[x.kind]}</span>
                {same.length > 0 && <span class="lab-paper__match">Совпадает с образцом: {same.join(', ')}</span>}
              </p>
            );
          })}
          {(cs.lab?.witnesses ?? []).filter((w) => w.night === n).map((w) => (
            <p key="w" class="lab-paper__item">
              <b>Соседка</b> <span>· опрос жильцов</span> — {witnessLine(w.height)}
              <span class="lab-paper__sum lab-paper__sum--yes">Свидетель</span>
            </p>
          ))}
        </div>
      ))}
    </>
  );
}
