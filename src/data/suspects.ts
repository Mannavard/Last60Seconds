/**
 * People who end up on a case's board. A late-Soviet city: Russians, Ukrainians, Tatars, Armenians,
 * Georgians, Jews, Germans, Balts — whoever the war and the factories brought here.
 * `en` is the English edition of the same person (the game itself is in Russian for now);
 * `she` decides the grammar of lines about them; with `height` it is what a witness could make out.
 */
export type Height = 'low' | 'mid' | 'tall';

export interface PersonDef {
  name: string;
  job: string;
  she: boolean;
  height: Height;
  en: { name: string; job: string };
}

const p = (name: string, job: string, she: boolean, enName: string, enJob: string, height: Height): PersonDef => ({ name, job, she, height, en: { name: enName, job: enJob } });

/** How a person looks on the bureau's card: «высокая женщина», «мужчина среднего роста». */
export function looksLine(height: Height, she: boolean): string {
  const who = she ? 'женщина' : 'мужчина';
  if (height === 'mid') return `${who} среднего роста`;
  return `${height === 'tall' ? (she ? 'высокая' : 'высокий') : she ? 'невысокая' : 'невысокий'} ${who}`;
}

/** His height as a silhouette shows it (a silhouette is «он» in Russian whoever is inside). */
export const SILHOUETTE_HEIGHT: Record<Height, string> = { low: 'невысокий', mid: 'среднего роста', tall: 'высокий' };

/** His looks as the journal names them: the head of each line and its options. */
export const LOOK_HEADS = { height: 'Рост', sex: 'Пол' } as const;
export const LOOK_NAMES: Record<'height' | 'sex', Record<string, string>> = { height: SILHOUETTE_HEIGHT, sex: { he: 'мужчина', she: 'женщина' } };

export const SUSPECTS: readonly PersonDef[] = [
  p('А. Воронов', 'сторож морга', false, 'A. Voronov', 'morgue watchman', 'tall'),
  p('В. Лисицына', 'медсестра', true, 'V. Lisitsyna', 'nurse', 'mid'),
  p('Г. Сомов', 'мясник', false, 'G. Somov', 'butcher', 'tall'),
  p('Д. Крылова', 'швея', true, 'D. Krylova', 'seamstress', 'low'),
  p('Е. Панкратов', 'электрик', false, 'Ye. Pankratov', 'electrician', 'mid'),
  p('Ж. Ветрова', 'учительница', true, 'Zh. Vetrova', 'schoolteacher', 'tall'),
  p('З. Мельник', 'столяр', false, 'Z. Melnik', 'joiner', 'mid'),
  p('И. Грач', 'фармацевт', false, 'I. Grach', 'pharmacist', 'low'),
  p('К. Дёмин', 'таксист', false, 'K. Dyomin', 'taxi driver', 'mid'),
  p('Л. Ракитин', 'часовщик', false, 'L. Rakitin', 'watchmaker', 'low'),
  p('М. Шаталов', 'сантехник', false, 'M. Shatalov', 'plumber', 'mid'),
  p('Н. Орлова', 'библиотекарь', true, 'N. Orlova', 'librarian', 'low'),
  p('О. Бурый', 'охранник', false, 'O. Bury', 'security guard', 'tall'),
  p('П. Зимин', 'священник', false, 'P. Zimin', 'priest', 'tall'),
  p('Р. Кляйн', 'портниха', true, 'R. Klein', 'dressmaker', 'mid'),
  p('С. Тихий', 'звукорежиссёр', false, 'S. Tikhy', 'sound engineer', 'low'),
  p('Т. Гарипова', 'кондуктор трамвая', true, 'T. Garipova', 'tram conductor', 'tall'),
  p('А. Саркисян', 'ювелир', false, 'A. Sarkisyan', 'jeweller', 'low'),
  p('Н. Чхеидзе', 'повар столовой', false, 'N. Chkheidze', 'canteen cook', 'mid'),
  p('Б. Коган', 'зубной техник', false, 'B. Kogan', 'dental technician', 'low'),
  p('Э. Шмидт', 'киномеханик', false, 'E. Schmidt', 'projectionist', 'mid'),
  p('Р. Хабибуллин', 'грузчик на рынке', false, 'R. Khabibullin', 'market porter', 'tall'),
  p('Л. Озолиня', 'фотограф', true, 'L. Ozolina', 'photographer', 'tall'),
  p('О. Бондаренко', 'проводница', true, 'O. Bondarenko', 'train attendant', 'mid'),
  p('Г. Ткаченко', 'почтальон', false, 'H. Tkachenko', 'postman', 'mid'),
  p('М. Ахмедова', 'вахтёрша общежития', true, 'M. Akhmedova', 'hostel concierge', 'low'),
  p('Ф. Рябинин', 'истопник котельной', false, 'F. Ryabinin', 'boiler-house stoker', 'tall'),
  p('Е. Литвак', 'парикмахер', true, 'Ye. Litvak', 'hairdresser', 'mid'),
  p('Ю. Янсонс', 'механик депо', false, 'Yu. Jansons', 'depot mechanic', 'tall'),
  p('С. Мирзоева', 'лаборантка', true, 'S. Mirzoyeva', 'lab assistant', 'low'),
  p('Т. Нурланов', 'водитель скорой', false, 'T. Nurlanov', 'ambulance driver', 'mid'),
  p('К. Белова', 'продавщица гастронома', true, 'K. Belova', 'grocery clerk', 'tall'),
  p('Д. Ерёмин', 'настройщик пианино', false, 'D. Yeryomin', 'piano tuner', 'low'),
  p('И. Вайс', 'дворничиха', true, 'I. Weiss', 'street sweeper', 'tall'),
  p('В. Абашидзе', 'санитар', false, 'V. Abashidze', 'hospital orderly', 'tall'),
  p('А. Гусейнова', 'телефонистка', true, 'A. Guseinova', 'switchboard operator', 'mid'),
];

/** Old shape, [name, job]: kept for anything that only needs the Russian line. */
export const SUSPECT_NAMES: readonly (readonly [string, string])[] = SUSPECTS.map((s) => [s.name, s.job] as const);

/** Skin/paper tints for suspect portraits. */
export const SUSPECT_TINTS: readonly string[] = ['#e6e2d6', '#d8c8a8', '#c9b8b8', '#b8c9b8', '#c8c8e0', '#e0d0b0'];
