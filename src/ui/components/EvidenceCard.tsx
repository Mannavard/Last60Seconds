import type { Evidence, Suspect } from '../../core/caseGen';
import { PaperIcon } from './PaperIcon';

const STAMP: Partial<Record<Evidence['kind'], { text: string; cls: string }>> = {
  alibi: { text: 'АЛИБИ', cls: '' },
  hint: { text: 'НАМЁК', cls: ' evidence__stamp--hint' },
  proof: { text: 'УЛИКА', cls: ' evidence__stamp--proof' },
  fact: { text: 'ПРИМЕТА', cls: ' evidence__stamp--hint' },
};

/** A paper about one person: an alibi clears him, a hint points at him, the weapon proves it. */
export function EvidenceCard({ evidence, suspects }: { evidence: Evidence; suspects: readonly Suspect[] }) {
  const stamp = STAMP[evidence.kind];
  // Day notes (ids from 1000) are not papers from the house: what he said, what the search turned up.
  const tag = evidence.kind === 'fact' ? 'ЧУЖАЯ ЗАПИСКА' : evidence.id < 1000 ? 'НАЙДЕННАЯ УЛИКА' : evidence.title.startsWith('Допрос') ? 'ПОКАЗАНИЯ' : evidence.title.startsWith('Наблюдение') ? 'НАБЛЮДЕНИЕ' : evidence.title.startsWith('Образец') ? 'ЭКСПЕРТИЗА' : evidence.title.startsWith('Архив') ? 'АРХИВ ОТДЕЛА' : evidence.title.startsWith('Опознание') ? 'ОПОЗНАНИЕ ПО ФОТО' : 'ИТОГ ОБЫСКА';
  return (
    <div class="found">
      <span class="found__tag"><PaperIcon /> {tag}</span>
      <span class="found__title">{evidence.title}</span>
      <p class={`evidence__text evidence__text--${evidence.kind}`}>
        <b>{suspects[evidence.about]?.name}</b> — {evidence.text}
        {stamp && <span class={`evidence__stamp${stamp.cls}`}>{stamp.text}</span>}
      </p>
      {evidence.kind === 'hint' && <p class="dim evidence__note">Намёк, не доказательство: бывает и ложный след.</p>}
    </div>
  );
}
