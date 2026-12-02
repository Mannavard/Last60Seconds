/**
 * People who end up on a case's board. A late-Soviet city: Russians, Ukrainians, Tatars, Armenians,
 * Georgians, Jews, Germans, Balts — whoever the war and the factories brought here.
 * `en` is the English edition of the same person (the game itself is in Russian for now);
 * `she` decides the grammar of lines about them.
 */
export interface PersonDef {
  name: string;
  job: string;
  she: boolean;
  en: { name: string; job: string };
}

const p = (name: string, job: string, she: boolean, enName: string, enJob: string): PersonDef => ({ name, job, she, en: { name: enName, job: enJob } });

export const SUSPECTS: readonly PersonDef[] = [
  p('А. Воронов', 'сторож морга', false, 'A. Voronov', 'morgue watchman'),
  p('В. Лисицына', 'медсестра', true, 'V. Lisitsyna', 'nurse'),
  p('Г. Сомов', 'мясник', false, 'G. Somov', 'butcher'),
  p('Д. Крылова', 'швея', true, 'D. Krylova', 'seamstress'),
  p('Е. Панкратов', 'электрик', false, 'Ye. Pankratov', 'electrician'),
  p('Ж. Ветрова', 'учительница', true, 'Zh. Vetrova', 'schoolteacher'),
  p('З. Мельник', 'столяр', false, 'Z. Melnik', 'joiner'),
  p('И. Грач', 'фармацевт', false, 'I. Grach', 'pharmacist'),
  p('К. Дёмин', 'таксист', false, 'K. Dyomin', 'taxi driver'),
  p('Л. Ракитин', 'часовщик', false, 'L. Rakitin', 'watchmaker'),
  p('М. Шаталов', 'сантехник', false, 'M. Shatalov', 'plumber'),
  p('Н. Орлова', 'библиотекарь', true, 'N. Orlova', 'librarian'),
  p('О. Бурый', 'охранник', false, 'O. Bury', 'security guard'),
  p('П. Зимин', 'священник', false, 'P. Zimin', 'priest'),
  p('Р. Кляйн', 'портниха', true, 'R. Klein', 'dressmaker'),
  p('С. Тихий', 'звукорежиссёр', false, 'S. Tikhy', 'sound engineer'),
  p('Т. Гарипова', 'кондуктор трамвая', true, 'T. Garipova', 'tram conductor'),
  p('А. Саркисян', 'ювелир', false, 'A. Sarkisyan', 'jeweller'),
  p('Н. Чхеидзе', 'повар столовой', false, 'N. Chkheidze', 'canteen cook'),
  p('Б. Коган', 'зубной техник', false, 'B. Kogan', 'dental technician'),
  p('Э. Шмидт', 'киномеханик', false, 'E. Schmidt', 'projectionist'),
  p('Р. Хабибуллин', 'грузчик на рынке', false, 'R. Khabibullin', 'market porter'),
  p('Л. Озолиня', 'фотограф', true, 'L. Ozolina', 'photographer'),
  p('О. Бондаренко', 'проводница', true, 'O. Bondarenko', 'train attendant'),
  p('Г. Ткаченко', 'почтальон', false, 'H. Tkachenko', 'postman'),
  p('М. Ахмедова', 'вахтёрша общежития', true, 'M. Akhmedova', 'hostel concierge'),
  p('Ф. Рябинин', 'истопник котельной', false, 'F. Ryabinin', 'boiler-house stoker'),
  p('Е. Литвак', 'парикмахер', true, 'Ye. Litvak', 'hairdresser'),
  p('Ю. Янсонс', 'механик депо', false, 'Yu. Jansons', 'depot mechanic'),
  p('С. Мирзоева', 'лаборантка', true, 'S. Mirzoyeva', 'lab assistant'),
  p('Т. Нурланов', 'водитель скорой', false, 'T. Nurlanov', 'ambulance driver'),
  p('К. Белова', 'продавщица гастронома', true, 'K. Belova', 'grocery clerk'),
  p('Д. Ерёмин', 'настройщик пианино', false, 'D. Yeryomin', 'piano tuner'),
  p('И. Вайс', 'дворничиха', true, 'I. Weiss', 'street sweeper'),
  p('В. Абашидзе', 'санитар', false, 'V. Abashidze', 'hospital orderly'),
  p('А. Гусейнова', 'телефонистка', true, 'A. Guseinova', 'switchboard operator'),
];

/** Old shape, [name, job]: kept for anything that only needs the Russian line. */
export const SUSPECT_NAMES: readonly (readonly [string, string])[] = SUSPECTS.map((s) => [s.name, s.job] as const);

/** Skin/paper tints for suspect portraits. */
export const SUSPECT_TINTS: readonly string[] = ['#e6e2d6', '#d8c8a8', '#c9b8b8', '#b8c9b8', '#c8c8e0', '#e0d0b0'];
