import type { Killer, LayerId } from './traits';

/** One authored hint: a trait fixed for this case and shown in the briefing as the first clue. */
export interface CaseHint<L extends LayerId = LayerId> {
  layer: L;
  trait: Killer[L];
  /** What the police found — how this killer leaves his mark. */
  text: string;
}

export interface CaseInfo {
  id: number;
  title: string;
  district: string;
  victims: number;
  teaser: string;
  plot: readonly string[];
  /** Absent = no starting clue (harder case). */
  hint?: CaseHint;
  /** Crop of the key art used as the case "photo". */
  photo: { x: number; y: number; zoom: number };
}

/**
 * Authored shell of every case. The killer himself is generated each run:
 * only the hinted layer is fixed, the other three are random.
 */
export const CASES: readonly CaseInfo[] = [
  {
    id: 1,
    title: 'Плотник',
    district: 'Сосновка, частный сектор',
    victims: 3,
    teaser: 'Частные дома. На порогах — свежие щепки.',
    plot: [
      'Три дома за две недели. Двери целы — он входит, будто его ждали.',
      'Соседи ничего не слышали. Утром — щепки на крыльце и глубокие зарубки на косяках.',
    ],
    hint: { layer: 'tool', trait: 'axe', text: 'На каждом пороге щепки и следы лезвия. Он рубит дерево.' },
    photo: { x: 56, y: 56, zoom: 2.1 },
  },
  {
    id: 2,
    title: 'Тихий сосед',
    district: 'Многоэтажки на Заводской',
    victims: 4,
    teaser: 'Квартиры, где всегда работал телевизор.',
    plot: [
      'Все жертвы жили одни и засыпали под телевизор.',
      'В каждой квартире шнур выдернут из розетки. Он выключает звук, чтобы слышать.',
    ],
    hint: { layer: 'sense', trait: 'ear', text: 'Выдернутые шнуры и выключенное радио. Он охотится на звук.' },
    photo: { x: 64, y: 36, zoom: 2.4 },
  },
  {
    id: 3,
    title: 'Водяной',
    district: 'Бараки у реки',
    victims: 3,
    teaser: 'Газеты прозвали его Водяным. Зря.',
    plot: [
      'Бараки у реки, в подвалах вечно стоит вода.',
      'Газеты решили, что он топит жертв. Но следы на полу аккуратно обходят каждую лужу.',
    ],
    hint: { layer: 'phobia', trait: 'hydro', text: 'Следы обходят все лужи и мокрые полы. Воды он боится.' },
    photo: { x: 46, y: 70, zoom: 2.2 },
  },
  {
    id: 4,
    title: 'Часовщик',
    district: 'Центр, доходные дома',
    victims: 5,
    teaser: 'Все часы в доме остановлены на трёх.',
    plot: [
      'В каждом доме остановлены часы — ровно на трёх.',
      'Двери комнат помечены мелом: 1, 2, 3… Он обходит их по порядку.',
    ],
    hint: { layer: 'pattern', trait: 'pedant', text: 'Меловые номера на дверях. Он обходит комнаты строго по порядку.' },
    photo: { x: 70, y: 40, zoom: 1.9 },
  },
  {
    id: 5,
    title: 'Последний гость',
    district: 'Дачный посёлок',
    victims: 6,
    teaser: 'Ни одной зацепки.',
    plot: [
      'Он не оставляет следов. Совсем.',
      'Это дело раскроет только тот, кто научился читать убийцу без подсказок.',
    ],
    photo: { x: 48, y: 60, zoom: 3 },
  },
];

export function caseById(id: number): CaseInfo {
  const c = CASES.find((x) => x.id === id);
  if (!c) throw new Error(`Unknown case ${id}`);
  return c;
}
