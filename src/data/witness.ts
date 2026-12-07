/**
 * The old case files' witness protocols (core/witness.ts): who saw what the night of a murder, as the
 * police wrote it down back then. Testimony, not facts — who the witness was tells how far to trust it.
 */

export interface WitnessDef {
  who: string;
  /** In a word, for the line-up: «медсестра». */
  short: string;
  she: boolean;
  /** A sober, attentive witness with a reason to look: right far more often. */
  sure: boolean;
}

export const WITNESSES: readonly WitnessDef[] = [
  { who: 'ночной сторож склада напротив', short: 'сторож', she: false, sure: true },
  { who: 'таксист, ждал вызова у соседнего дома', short: 'таксист', she: false, sure: true },
  { who: 'медсестра, шла домой со смены', short: 'медсестра', she: true, sure: true },
  { who: 'почтальон, первый обход', short: 'почтальон', she: false, sure: true },
  { who: 'соседка снизу, не спалось — курила у окна', short: 'соседка снизу', she: true, sure: true },
  { who: 'сосед, возвращался из бара', short: 'сосед из бара', she: false, sure: false },
  { who: 'соседка напротив, восемьдесят лет, смотрела в окно без очков', short: 'соседка напротив', she: true, sure: false },
  { who: 'подросток с соседней улицы, сбежал из дома на ночь', short: 'тот подросток', she: false, sure: false },
  { who: 'прохожий, бежал на последний поезд', short: 'прохожий', she: false, sure: false },
  { who: 'женщина с собакой, гуляла в темноте', short: 'женщина с собакой', she: true, sure: false },
];

/** When, as the protocol puts it. */
export const WITNESS_WHEN: readonly string[] = ['около одиннадцати', 'около полуночи', 'в начале первого', 'в начале второго', 'под утро, ещё темно'];

/** Where the witness saw the figure. */
export const WITNESS_WHERE: readonly string[] = ['из дома вышел', 'к дому подошёл', 'у калитки стоял', 'за углом дома мелькнул'];

/** The figure's height as a witness would say it. */
export const WITNESS_HEIGHT = { low: 'невысокий', mid: 'среднего роста', tall: 'высокий' } as const;

/** What a witness says of man or woman. */
export const WITNESS_SEX = {
  he: 'Мужчина, точно мужчина.',
  she: 'По походке — женщина.',
  unsure: 'Мужчина или женщина — не скажу: капюшон.',
} as const;

/** What a witness says of the walk. */
export const WITNESS_LIMP = { sure: 'Прихрамывал.', guess: 'Кажется, прихрамывал.' } as const;

/**
 * The photo line-up, years later: six photos on the table, one of them the person. `{w}` — the
 * witness in a word; gendered pairs are the witness's, `[он|она]` — the person's. The quote is closed by the caller
 * (after the reason a «no» gives).
 */
export const LINEUP = {
  yes: '{w} узнал{|а} [его|её] среди шести фото: «Это [он|она], я помню',
  /** He said back then he never saw the face — and «remembers» it now. */
  yesBlind: '{w} долго смотрел{|а} и показал{|а} на [него|неё]: «Лица я тогда не видел{|а}… но, по-моему, [он|она]',
  like: '{w} долго смотрел{|а} на фото: «Похож[|а]… Но столько лет прошло — не поручусь',
  no: '{w} не узнал{|а}: «Нет, не [он|она]',
  taller: '. Тот был выше',
  shorter: '. Тот был ниже',
  sex: '. Там был мужчина',
  sexShe: '. Там была женщина',
} as const;
