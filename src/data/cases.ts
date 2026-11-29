/** Authored case list. Plots and briefings are filled in Part 4. */
export interface CaseInfo {
  id: number;
  title: string;
  teaser: string;
}

export const CASES: CaseInfo[] = [
  { id: 1, title: 'Плотник', teaser: 'Частные дома. На порогах — свежие щепки.' },
  { id: 2, title: 'Тихий сосед', teaser: '' },
  { id: 3, title: 'Водяной', teaser: '' },
  { id: 4, title: 'Часовщик', teaser: '' },
  { id: 5, title: 'Последний гость', teaser: '' },
];

/** Skeleton rule: only the first case is open. Part 4 reads this from saved progress. */
export function isUnlocked(caseId: number): boolean {
  return caseId === 1;
}
