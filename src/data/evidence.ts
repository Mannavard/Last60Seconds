/*
 * Papers about people (Part 35). Only two kinds turn up in the victim's house:
 *  - an alibi: a record with a time on it that a third party keeps — the person
 *    couldn't have been in that house that night;
 *  - a hint: something that points at a person but proves nothing (sometimes a false lead).
 * Every text is read after the person's name: "Грач — счёт за межгород: …".
 */

export interface PaperDef {
  title: string;
  text: string;
}

/** Alibis lying around the victim's house naturally. */
export const HOUSE_ALIBIS: readonly PaperDef[] = [
  { title: 'Счёт за межгород', text: 'распечатка звонков: в ту ночь в 22:40 жертва звонила ему домой, в Тверь, и они проговорили восемнадцать минут. К полуночи из Твери сюда не доехать.' },
  { title: 'Видеокассета', text: 'запись ночного прямого эфира, 23:00–01:00: весь эфир он в студии, в кадре.' },
  { title: 'Вырезка из газеты', text: '«в ночь на 14-е бригада до утра тушила склад» — он на фото бригады, в каске и в саже.' },
  { title: 'Фотография с датой', text: 'юбилей в ресторане, впечатанное время 23:50 — он с бокалом в руке, на другом конце города.' },
  { title: 'Чужая выписка', text: 'выписка из больницы, забранная из его почтового ящика: на стационаре с десятого по двадцатое.' },
  { title: 'Квитанция вытрезвителя', text: 'доставлен в 22:15, отпущен в 07:00. Подпись дежурного.' },
];

/** Hints: they point at a person, but none of them is proof. */
export const HOUSE_HINTS: readonly PaperDef[] = [
  { title: 'Ежедневник жертвы', text: 'запись на тот вечер: «Зайдёт он. Сказал, есть разговор — не по телефону».' },
  { title: 'Кассета автоответчика', text: 'его голос: «Ты знаешь, о чём я. Не делай глупостей».' },
  { title: 'Долговая расписка', text: 'должен жертве крупную сумму. Срок возврата — вчера.' },
  { title: 'Новый ключ', text: 'ключ от квартиры жертвы с биркой мастерской, где он бывает каждую неделю.' },
  { title: 'Черновик заявления', text: 'жертва писала в милицию: «Прошу оградить меня от преследования…» — дальше его фамилия.' },
  { title: 'Фото компании', text: 'общий снимок, у него на лице выцарапаны глаза.' },
];

/** The lesson's paper from the house. */
export const HOUSE_ALIBI = HOUSE_ALIBIS[0];

/** What an interrogation turns up when the person really was somewhere else. */
export const ALIBI_LINES: readonly string[] = [
  'ночевал в вытрезвителе. Квитанция: доставлен в 22:15, отпущен в 07:00. Дежурный помнит его в лицо.',
  'стоял ночную смену. Журнал проходной: вход в 21:55, выход в 06:05, подпись мастера.',
  'лежал в третьей больнице с переломом. Выписка: на стационаре с десятого по двадцатое.',
  'вёл ночной эфир. Прямой эфир с 23:00 до часу ночи — его слышал весь город.',
  'был на юбилее в ресторане. Фото с впечатанным временем: 23:50, он с бокалом в руке.',
  'сидел в отделении: задержан за драку в 22:30, отпущен утром. Протокол с подписью дежурного.',
];

/** An interrogation that turns up no alibi (the killer — or an innocent who can't prove it). */
export const NO_ALIBI = 'где был той ночью, толком не говорит. Путается во времени, злится. Алиби не подтвердилось.';

/** A search of an innocent's home. */
export const SEARCH_EMPTY = 'ничего, что связывало бы его с делом.';

/** What a search of the killer's home turns up, by weapon. */
export const WEAPON_FOUND: Record<string, string> = {
  axe: 'под половицей в кладовке — топор, завёрнутый в мешковину. На обухе засохшая кровь, лезвие сточено о чужие двери.',
  knife: 'в коробке из-под обуви — нож с тёмными пятнами у рукояти и точильный камень.',
  hammer: 'в ящике с инструментами — молоток, отмытый слишком старательно. В щели у бойка осталась кровь.',
  shock: 'в шкафу — самодельный шокер на автомобильном аккумуляторе. Контакты обуглены.',
};
