/**
 * Difficulty (Part 38): how much of the house you see while he's inside, and what death costs.
 * Chosen before a service; the training case is always easy.
 */
export type Difficulty = 'easy' | 'normal' | 'hard';

export interface DifficultyDef {
  id: Difficulty;
  name: string;
  desc: string;
  /** Every room is visible while he walks the house (otherwise only your spot's room). */
  allRooms: boolean;
  /** After he gets you, you still see what he does until the end of the night. */
  seeAfterDeath: boolean;
  /** A paper found tonight stays yours when he gets you. */
  keepEvidence: boolean;
  /** Recon and the door last this many times longer: room to look around while learning the house. */
  timeScale: number;
  /** More people on the board than the case calls for (8 / 12 / 16 on a plain case). */
  moreSuspects: number;
}

export const DIFFICULTIES: Record<Difficulty, DifficultyDef> = {
  easy: {
    id: 'easy', name: 'ЛЕГКО', allRooms: true, seeAfterDeath: true, keepEvidence: true, timeScale: 2, moreSuspects: 0,
    desc: 'Времени вдвое больше. Видны все комнаты. Даже погибнув, досматриваешь погружение до конца. Найденная улика остаётся с тобой.',
  },
  normal: {
    id: 'normal', name: 'СРЕДНЕ', allRooms: true, seeAfterDeath: false, keepEvidence: true, timeScale: 1.5, moreSuspects: 4,
    desc: 'Времени в полтора раза больше. Видны все комнаты. Погибнешь — экран гаснет. Найденная улика остаётся с тобой.',
  },
  hard: {
    id: 'hard', name: 'ТЯЖЕЛО', allRooms: false, seeAfterDeath: false, keepEvidence: false, timeScale: 1, moreSuspects: 8,
    desc: 'Времени в обрез. Видна только комната твоего укрытия (из открытого — и соседние): укрытие — это ещё и обзор. Погибнешь — экран гаснет, а найденная улика остаётся в доме.',
  },
};

export const DIFFICULTY_ORDER: readonly Difficulty[] = ['easy', 'normal', 'hard'];
