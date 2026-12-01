import { factText, type Evidence, type Suspect } from '../../core/caseGen';

/** A bundle of papers from the victim's house: who it is about and what it proves. */
export function EvidenceCard({ evidence, suspects }: { evidence: Evidence; suspects: readonly Suspect[] }) {
  return (
    <div class="quote evidence">
      <span class="quote__head">✉ {evidence.title}</span>
      <ul class="evidence__facts">
        {evidence.facts.map((f, i) => (
          <li key={i}>
            <b>{suspects[f.suspect].name}</b> — {factText(f)}
          </li>
        ))}
      </ul>
    </div>
  );
}
