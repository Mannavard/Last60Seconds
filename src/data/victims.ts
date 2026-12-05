import { Rng } from '../core/rng';

/**
 * The people of a case: one per night, because every night is a dive into one victim's last minute.
 * They belong to the case, not to the attempt: a replay dives into the same houses.
 */
export interface Victim {
  name: string;
  she: boolean;
  age: number;
  /** Who they were, as the police file puts it. */
  who: string;
  address: string;
  /** Skin tint of the portrait. */
  tint: string;
}

type Person = Omit<Victim, 'address' | 'tint'>;
const v = (name: string, she: boolean, age: number, who: string): Person => ({ name, she, age, who });

const PEOPLE: readonly Person[] = [
  v('М. Шилова', true, 72, 'вдова, жила одна'),
  v('А. Кольцова', true, 67, 'пенсионерка, жила одна'),
  v('О. Дёмин', false, 45, 'шофёр молоковоза'),
  v('П. Громов', false, 54, 'вдовец, сторож лесопилки'),
  v('В. Лукина', true, 41, 'медсестра, муж на сменах'),
  v('Н. Зотова', true, 38, 'кассир, жила с дочерью'),
  v('С. Блинов', false, 61, 'бывший машинист'),
  v('Т. Ерёмина', true, 29, 'учительница музыки'),
  v('Г. Савельев', false, 50, 'мастер на заводе'),
  v('Л. Фомина', true, 58, 'почтальон'),
  v('И. Тарасов', false, 33, 'грузчик на станции'),
  v('Е. Голубева', true, 46, 'продавщица, жила одна'),
  v('Р. Ахметов', false, 39, 'таксист'),
  v('К. Яковлева', true, 74, 'вдова фронтовика'),
  v('Д. Миронов', false, 27, 'студент-заочник'),
  v('Ю. Соболева', true, 52, 'бухгалтер'),
  v('Б. Кравец', false, 66, 'пенсионер, держал голубей'),
  v('Ф. Орлова', true, 35, 'парикмахер'),
  v('М. Гусев', false, 48, 'сторож гаражей'),
  v('З. Чернова', true, 63, 'библиотекарь на пенсии'),
];

const STREETS = ['Лесная', 'Полевая', 'Садовая', 'Сосновая', 'Речная', 'Заводская', 'Луговая', 'Школьная', 'Озёрная', 'Тихая', 'Мира', 'Вокзальная'];
const TINTS = ['#cdbcaa', '#c9b8a6', '#bba896', '#b7a99a', '#d4c2b0', '#c4ae98', '#d8c6b4', '#b9a48e'];

/** The victims of a case, in the order of the nights (victim i is night i + 1). */
export function victimsFor(caseId: number, count: number): Victim[] {
  const rng = new Rng(`victims-${caseId}`);
  return rng.shuffle(PEOPLE).slice(0, count).map((p) => ({
    ...p,
    address: `ул. ${rng.pick(STREETS)}, ${rng.int(1, 40)}`,
    tint: rng.pick(TINTS),
  }));
}
