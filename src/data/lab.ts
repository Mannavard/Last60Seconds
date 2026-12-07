/**
 * Emma Korn's lab (core/court.ts): what the bureau's money — or a grant the court's verdicts earn —
 * buys for the next cases. Each upgrade changes what the lab can say about an envelope, never what
 * happened in the house: a case started before the purchase keeps the lab it had.
 */
export type LabId = 'envelope' | 'rhesus' | 'wool';

export interface LabUpgrade {
  id: LabId;
  name: string;
  /** What it does, in Emma's words. */
  says: string;
  /** What it does, plainly. */
  desc: string;
  price: number;
  /** Where it stands on `art/lab.jpg` (percent: x, y, w, h). */
  spot: readonly [number, number, number, number];
}

export const LAB_UPGRADES: readonly LabUpgrade[] = [
  {
    id: 'envelope',
    name: 'Третья пометка',
    says: 'Ещё один стол и ещё одни руки — и я перепроверю три вещи из того дома, а не две.',
    desc: 'После погружения на перепроверку уходят три пометки.',
    price: 900,
    spot: [31.2, 33, 28.7, 23],
  },
  {
    id: 'rhesus',
    name: 'Резус-фактор',
    says: 'Новая центрифуга. По слюне я скажу не только группу, но и резус — совпадений станет меньше.',
    desc: 'Слюна с мест — группа и резус: невиновный с той же группой реже совпадает.',
    price: 1200,
    spot: [59, 19, 13.6, 50],
  },
  {
    id: 'wool',
    name: 'Сравнение волокон',
    says: 'Микроскоп получше. Ворсинку с выключателя я сравню с ниткой с рукава подозреваемого — и обыск не понадобится.',
    desc: 'Ворсинки с мест сравнивают с образцом: перчатки можно доказать без обыска.',
    price: 1000,
    spot: [31.8, 58, 16.3, 25],
  },
];

export const labUpgrade = (id: LabId) => LAB_UPGRADES.find((u) => u.id === id)!;
