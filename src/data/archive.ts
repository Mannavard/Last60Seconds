import type { CaseInfo } from './cases';

/**
 * The archive (Part 47): old cases from real history, opened once the story is done.
 * In the game every name and place is made up; the real story is told only once you've
 * solved it. Each is harder than the last: more suspects, the night against you.
 *
 * Facts in `real` were checked against the sources listed; what's disputed says so.
 */

export const ARCHIVE_BASE = 8_000;
export const isArchiveCase = (id: number) => id > ARCHIVE_BASE && id < ARCHIVE_BASE + 1_000;

export interface RealStory {
  /** What it's called in the real world. */
  title: string;
  /** Where and when. */
  when: string;
  story: readonly string[];
  /** Where the facts come from. */
  sources: readonly { name: string; url?: string }[];
}

export interface ArchiveCase extends CaseInfo {
  real: RealStory;
}

export const ARCHIVE_CASES: readonly ArchiveCase[] = [
  {
    id: ARCHIVE_BASE + 1,
    title: 'Глухой хутор',
    district: 'Архив · хутор за Чёрным лесом',
    victims: 6,
    teaser: 'Следы на снегу вели к дому. Обратно — ни одного.',
    plot: [
      'Хутор в лесу, до соседей полверсты. Шесть жертв за одну ночь — вся семья и работница.',
      'За несколько дней до того хозяин рассказывал соседям: на свежем снегу следы из леса к дому, и ни одного обратно. По ночам — шаги на чердаке. Пропал ключ от дома.',
    ],
    inside: true,
    suspects: 6,
    photo: { x: 44, y: 66, zoom: 2.5 },
    real: {
      title: 'Хинтеркайфек',
      when: 'Бавария, Германия, 31 марта 1922 года',
      story: [
        'На уединённом хуторе Хинтеркайфек за одну ночь убиты шесть человек — семья Грубер и их служанка.',
        'Незадолго до этого Андреас Грубер рассказывал соседям о следах на свежем снегу: они вели из леса к дому, а обратно не вёл ни один. По ночам семья слышала шаги на чердаке, но, обыскав дом, Грубер никого не нашёл. Пропал ключ от дома.',
        'Прежняя служанка ушла с хутора примерно за полгода до убийства. Говорили, что из-за звуков на чердаке — будто в доме кто-то есть. Сроки и причина в разных источниках расходятся.',
        'Убийцу так и не нашли. Дело остаётся одним из самых известных нераскрытых преступлений Германии.',
      ],
      sources: [
        { name: 'Wikipedia: Hinterkaifeck murders', url: 'https://en.wikipedia.org/wiki/Hinterkaifeck_murders' },
        { name: 'Mental Floss', url: 'https://www.mentalfloss.com/article/502044/chilling-story-hinterkaifeck-killings-' },
      ],
    },
  },
  {
    id: ARCHIVE_BASE + 2,
    title: 'Человек с поезда',
    district: 'Архив · посёлки вдоль железной дороги',
    victims: 7,
    teaser: 'Дома у самой насыпи. К утру они сгорают.',
    plot: [
      'Дома у самой насыпи. Семьи убиты ночью — топором из их же сарая, обухом.',
      'Окна завешены, к утру дом горит. На станции в ту ночь стоял товарный — и до рассвета ушёл. Подозревать можно каждого, кто сошёл с поезда.',
    ],
    hint: { layer: 'pattern', trait: 'arson', text: 'Каждый раз к утру дом сгорает. Уходя, он поджигает.' },
    fixed: { tool: 'axe' },
    inside: false,
    suspects: 10,
    extraChecks: 1,
    pact: ['mute'],
    photo: { x: 58, y: 48, zoom: 2.2 },
    real: {
      title: '«Человек с поезда»',
      when: 'США, 1898–1912 годы',
      story: [
        'Десятки семей в небольших городах и на фермах Америки убиты по ночам топором. Ещё в 1911 году газеты заговорили о бродячем убийце; позже его прозвали «Билли-Топорник».',
        'Писатели Билл Джеймс и Рэйчел Маккарти Джеймс в книге «The Man from the Train» (2017) связали эти дела в одну серию: дома рядом с железной дорогой, топор из хозяйства самих жертв, удары обухом, завешенные окна и зеркала, запертый после ухода дом. По их версии, в ранних случаях убийца сжигал дома.',
        'Это гипотеза. Никто не был осуждён больше чем за одно из этих убийств, а попытка следователя Министерства юстиции связать их ещё в 1912 году ни к чему не привела.',
      ],
      sources: [
        { name: 'Wikipedia: Billy the Axeman', url: 'https://en.wikipedia.org/wiki/Billy_the_Axeman' },
        { name: 'B. James, R. McCarthy James — «The Man from the Train», 2017' },
      ],
    },
  },
  {
    id: ARCHIVE_BASE + 3,
    title: 'Завешенные зеркала',
    district: 'Архив · городок на перегоне',
    victims: 8,
    teaser: 'Он ждал на чердаке, пока семья вернётся.',
    plot: [
      'Восемь жертв в одном доме — семья и две девочки, оставшиеся ночевать.',
      'Все зеркала и окна завешены одеждой. На чердаке нашли два окурка: кто-то долго ждал там, пока семья вернётся домой.',
    ],
    fixed: { tool: 'axe' },
    inside: true,
    suspects: 10,
    extraChecks: 1,
    pact: ['dark', 'liars'],
    photo: { x: 66, y: 34, zoom: 2.4 },
    real: {
      title: 'Убийства в Виллиске',
      when: 'Виллиска, Айова, США, ночь на 10 июня 1912 года',
      story: [
        'В доме семьи Мур убиты восемь человек: родители, четверо детей и две девочки, оставшиеся у них ночевать. По заключению врачей, всё случилось между полуночью и пятью утра. Орудие — топор.',
        'Убийца завесил тканью и одеждой зеркала и окна дома.',
        'По многим рассказам, на чердаке нашли два окурка — знак того, что он ждал там, пока семья вернётся. Это оспаривают: на официальной экскурсии по дому говорят, что окурков не было.',
        'Подозреваемых было несколько, одного судили и оправдали. Дело не раскрыто. Джеймсы относят его к серии «Человека с поезда».',
      ],
      sources: [
        { name: 'Wikipedia: Villisca axe murders', url: 'https://en.wikipedia.org/wiki/Villisca_axe_murders' },
        { name: 'Wikipedia: Billy the Axeman', url: 'https://en.wikipedia.org/wiki/Billy_the_Axeman' },
      ],
    },
  },
];

/** Solved archive cases are kept as progress flags. */
export const archiveFlag = (id: number) => `archive:${id}`;

/** Each archive case opens when the one before it is solved. */
export function archiveOpen(id: number, flags: readonly string[]): boolean {
  const i = ARCHIVE_CASES.findIndex((c) => c.id === id);
  return i === 0 || (i > 0 && flags.includes(archiveFlag(ARCHIVE_CASES[i - 1].id)));
}
