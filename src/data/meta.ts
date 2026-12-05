import type { TalentId } from './cabinet';

/* ---------- Pact of threat: modifiers you switch on one by one, for a bigger reward ---------- */

export type PactId = 'liars' | 'thorough' | 'dark' | 'rushed' | 'mute' | 'hasty';

export const PACT: Record<PactId, { name: string; desc: string }> = {
  liars: { name: 'Гулкий подъезд', desc: 'У двери легко ослышаться: признак верен лишь в 60% случаев.' },
  thorough: { name: 'Дотошный', desc: '+1 проверка в каждом погружении.' },
  dark: { name: 'Без света', desc: 'УФ-фонарь не работает.' },
  rushed: { name: 'Спешка', desc: '−3 с на разведку.' },
  mute: { name: 'Глухая дверь', desc: '−1 признак у двери за погружение.' },
  hasty: { name: 'Он быстрее', desc: '−2 с, чтобы спрятаться.' },
};
export const PACT_REWARD = 0.2;

/* ---------- Trophies: one from every kind of killer you catch; take one into a case ---------- */

export interface Trophy {
  /** "layer:traitId" of the killer it came from. */
  id: string;
  name: string;
  desc: string;
  /** What it does: the same effect as a cabinet talent (they stack). */
  effect: TalentId;
}

export const TROPHIES: readonly Trophy[] = [
  { id: 'tool:axe', name: 'Топор Плотника', desc: 'Допрос настораживает его на 5% меньше.', effect: 'habit' },
  { id: 'tool:shock', name: 'Шокер', desc: '+1 заряд УФ-фонаря.', effect: 'foresight' },
  { id: 'tool:knife', name: 'Складной нож', desc: 'Обыск на 0.7 с быстрее.', effect: 'quiet' },
  { id: 'tool:hammer', name: 'Молоток', desc: '+3 с, чтобы спрятаться.', effect: 'cold' },
  { id: 'pattern:pedant', name: 'Мел педанта', desc: '+1 признак у двери за погружение.', effect: 'whisper' },
  { id: 'pattern:brawler', name: 'Дверная цепочка', desc: '+4 с на разведку.', effect: 'patience' },
  { id: 'pattern:sadist', name: 'Кастет', desc: 'Погибнув, запоминаешь на 1 наблюдение больше.', effect: 'bodyMemory' },
  { id: 'pattern:returner', name: 'Связка ключей', desc: 'Один признак у двери за погружение — всегда верный.', effect: 'beast' },
];

/* ---------- The case of a lifetime: goals that pay in memory shards ---------- */

export interface GoalContext {
  solved: boolean;
  caseId: number;
  night: number;
  deaths: number;
  facts: number;
  interrogated: boolean;
  tookUv: boolean;
  pact: number;
  flags: readonly string[];
  copycats: number;
  storyDone: boolean;
  ending: boolean;
  daily: boolean;
}

export interface Goal {
  id: string;
  text: string;
  shards: number;
  done: (c: GoalContext) => boolean;
}

const caught = (c: GoalContext, layer: string, ids: readonly string[]) => ids.every((id) => c.flags.includes(`killer:${layer}:${id}`));

export const GOALS: readonly Goal[] = [
  { id: 'first', text: 'Раскрыть первое дело', shards: 2, done: (c) => c.solved },
  { id: 'flawless', text: 'Раскрыть дело, ни разу не погибнув при погружении', shards: 3, done: (c) => c.solved && c.deaths === 0 },
  { id: 'fast', text: 'Раскрыть дело за 2 погружения', shards: 3, done: (c) => c.solved && c.night <= 2 },
  { id: 'facts', text: 'Знать 3 черты убийцы как факт к аресту', shards: 3, done: (c) => c.solved && c.facts >= 3 },
  { id: 'interrogate', text: 'Раскрыть дело, допросив подозреваемого', shards: 2, done: (c) => c.solved && c.interrogated },
  { id: 'noUv', text: 'Раскрыть дело без УФ-фонаря', shards: 2, done: (c) => c.solved && !c.tookUv },
  { id: 'tools', text: 'Поймать убийц с топором, шокером и ножом', shards: 4, done: (c) => caught(c, 'tool', ['axe', 'shock', 'knife']) },
  { id: 'phobias', text: 'Поймать хромого, клаустрофоба и того, кто боится воды', shards: 4, done: (c) => caught(c, 'phobia', ['lame', 'claustro', 'hydro']) },
  { id: 'patterns', text: 'Поймать педанта, нетерпеливого и вспыльчивого', shards: 4, done: (c) => caught(c, 'pattern', ['pedant', 'brawler', 'sadist']) },
  { id: 'story', text: 'Раскрыть все дела сюжета', shards: 3, done: (c) => c.storyDone },
  { id: 'copycats', text: 'Поймать трёх подражателей', shards: 4, done: (c) => c.copycats >= 3 },
  { id: 'pact3', text: 'Поймать подражателя с тремя условиями пакта', shards: 5, done: (c) => c.solved && c.pact >= 3 },
  { id: 'daily', text: 'Раскрыть дело дня', shards: 2, done: (c) => c.solved && c.daily },
  { id: 'mirror', text: 'Закрыть «Зеркало»', shards: 5, done: (c) => c.ending },
];
