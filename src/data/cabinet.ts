/**
 * The memory cabinet: permanent talents bought with memory shards. Each slot opens once
 * and then holds one of two options — switch any time, for free (like the Mirror of Night).
 */
export type TalentId =
  | 'habit' | 'quiet'
  | 'beast' | 'whisper'
  | 'cold' | 'patience'
  | 'bodyMemory' | 'foresight'
  | 'debtor' | 'ties'
  | 'secondChance' | 'calm';

export interface Talent {
  id: TalentId;
  name: string;
  desc: string;
}

export interface CabinetSlot {
  cost: number;
  options: readonly [Talent, Talent];
}

export const CABINET: readonly CabinetSlot[] = [
  {
    cost: 3,
    options: [
      { id: 'habit', name: 'Старая привычка', desc: 'Допрос настораживает его на 5% меньше.' },
      { id: 'quiet', name: 'Тишина', desc: 'Обыск на 0.7 с быстрее.' },
    ],
  },
  {
    cost: 5,
    options: [
      { id: 'beast', name: 'Чутьё зверя', desc: 'Один признак у двери за погружение — всегда верный.' },
      { id: 'whisper', name: 'Шёпот за дверью', desc: '+1 признак у двери за погружение.' },
    ],
  },
  {
    cost: 8,
    options: [
      { id: 'cold', name: 'Холод', desc: '+3 с, чтобы спрятаться.' },
      { id: 'patience', name: 'Терпение', desc: '+4 с на разведку.' },
    ],
  },
  {
    cost: 12,
    options: [
      { id: 'bodyMemory', name: 'Память тела', desc: 'Погибнув, запоминаешь на 1 наблюдение больше.' },
      { id: 'foresight', name: 'Предчувствие', desc: '+1 заряд УФ-фонаря за погружение (если он с собой).' },
    ],
  },
  {
    cost: 16,
    options: [
      { id: 'debtor', name: 'Должник', desc: '+$300 за каждое раскрытое дело.' },
      { id: 'ties', name: 'Старые связи', desc: 'Гаджеты на 30% дешевле.' },
    ],
  },
  {
    cost: 20,
    options: [
      { id: 'secondChance', name: 'Второй шанс', desc: 'Первая смерть в деле не в счёт (для звезды за чистое дело).' },
      { id: 'calm', name: 'Хладнокровие', desc: 'Штрафы за ошибки вдвое меньше.' },
    ],
  },
];
