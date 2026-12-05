import type { TagId } from './tags';

/** The four independent layers every killer is built from. */
export const LAYERS = ['sense', 'phobia', 'pattern', 'tool'] as const;
export type LayerId = (typeof LAYERS)[number];

/**
 * What the bureau's file says about a person: his senses and habits are on record, his fear isn't —
 * it shows only face to face (an interrogation) or on a paper. The weapon is no part of a person at
 * all: it is a thing, found at his place or not.
 */
export const SUSPECT_LAYERS = ['sense', 'pattern', 'phobia'] as const;
export type SuspectLayer = (typeof SUSPECT_LAYERS)[number];
/** Open in the file from the start. */
export const OPEN_LAYERS: readonly SuspectLayer[] = ['sense', 'pattern'];
export const isSuspectLayer = (l: LayerId): l is SuspectLayer => (SUSPECT_LAYERS as readonly string[]).includes(l);

export type SenseId = 'ear' | 'night' | 'sharp' | 'smell';
export type PhobiaId = 'lame' | 'claustro' | 'hydro' | 'nycto';
export type PatternId = 'pedant' | 'brawler' | 'sadist' | 'returner' | 'arson';
export type ToolId = 'axe' | 'shock' | 'knife' | 'hammer';

export interface Killer {
  sense: SenseId;
  phobia: PhobiaId;
  pattern: PatternId;
  tool: ToolId;
}

/** A person on the board: everything a killer is, but the weapon. */
export type Profile = Pick<Killer, SuspectLayer>;

export const profileOf = (k: Profile): Profile => ({ sense: k.sense, pattern: k.pattern, phobia: k.phobia });

export interface TraitDef {
  name: string;
  /** Short in-world description (how he behaves, not the formula) for the dossier/encyclopedia. */
  desc: string;
  /** What you hear behind the door while he comes up (Part 36): sounds, not names. */
  rumors: readonly string[];
  /** The same, heard from inside the house when he was hiding in it all along. */
  inside: readonly string[];
  /** What that sound means for where to hide (shown under it). */
  doorHint: string;
  /** What you see him do once he's inside (Part 37). Tools: the weapon in his hand. */
  seen: string;
  /** What he leaves behind for the morning inspection. */
  trace: string;
  /** What you remember after surviving — confirms this trait. */
  clue: string;
  /** Phobias: how it shows at an interrogation, face to face (present tense: fits him and her). */
  interview?: string;
  /** Phobias: what you see when you follow him from a distance for a day (present tense; nothing he says). */
  watch?: string;
  /** Weight change for spots carrying any of these tags. Patterns have no tag effect. */
  effect?: { tags: readonly TagId[]; kind: 'sense' | 'phobia' | 'tool' };
}

export const LAYER_NAMES: Record<LayerId, string> = {
  sense: 'Чутьё',
  phobia: 'Слабость',
  pattern: 'Повадка',
  tool: 'Оружие',
};

export const TRAITS: { [L in LayerId]: Record<Killer[L], TraitDef> } = {
  sense: {
    ear: {
      name: 'Слухач',
      desc: 'охотится на звук',
      rumors: ["Шаги стихают у самой двери. Долгая тишина — он слушает.", "Шаги замерли на площадке. Ни звука — он прислушивается к квартире."],
      inside: ["Тишина. Потом едва слышный скрип: он повернул голову и слушает дом."],
      doorHint: "Он идёт на звук: всё, что шумит, опасно. И не шуми сам.",
      seen: "замер и повернул голову — прислушивался.",
      trace: "Радио выдернуто из розетки, часы остановлены — ему мешал любой звук.",
      clue: 'Он шёл на звук. Стоило трубе загудеть — он уже был там.',
      effect: { tags: ['noise'], kind: 'sense' },
    },
    night: {
      name: 'Ночное зрение',
      desc: 'в темноте видит лучше, чем на свету',
      rumors: ["За дверью лязгнула дверца щитка на площадке. Пальцы шарят по автоматам.", "На площадке скрипнул щиток. Он не торопится — свет ему не нужен."],
      inside: ["Щелчок — и свет там погас. Ему он не нужен."],
      doorHint: "Темнота ему не помеха: тёмные укрытия опасны.",
      seen: "Первым делом вырубил свет во всём доме — и шёл в темноте уверенно, ни разу не споткнулся.",
      trace: "В щитке опущены все автоматы — свет в доме он вырубил сам.",
      clue: 'Он видел в темноте. Лез в самые чёрные углы.',
      effect: { tags: ['dark'], kind: 'sense' },
    },
    sharp: {
      name: 'Зоркий',
      desc: 'замечает всё, что на свету и на виду',
      rumors: ["Луч фонаря ползёт по щели под дверью и задерживается у глазка.", "В щель под дверью бьёт узкий луч — он присматривается."],
      inside: ["Под дверью мелькнул луч фонаря: он осматривается."],
      doorHint: "Глаз цепкий: всё, что на свету и на виду, опасно.",
      seen: "Светил фонарём прицельно — в каждую щель, в каждый угол на виду.",
      trace: "Все шторы отдёрнуты, на подоконниках следы ладоней.",
      clue: 'Он сразу смотрел туда, где светло и всё на виду.',
      effect: { tags: ['light', 'open'], kind: 'sense' },
    },
    smell: {
      name: 'Нюх',
      desc: 'идёт на запах одежды и белья',
      rumors: ["Он долго сопит у порога, втягивает воздух.", "За дверью шумное дыхание носом — он принюхивается."],
      inside: ["Шумное дыхание носом. Он принюхивается."],
      doorHint: "Он идёт на запах: к ткани, к одежде, к белью.",
      seen: "Шёл, принюхиваясь, — прямо к вещам, которых касались руки.",
      trace: "Одежда из шкафа вывалена на пол, будто её обнюхивали.",
      clue: 'Он шёл по запаху — к одежде, к белью, к шторам.',
      effect: { tags: ['cloth'], kind: 'sense' },
    },
  },
  phobia: {
    lame: {
      name: 'Хромой',
      desc: 'не поднимается наверх',
      rumors: ["Шаги по ступеням неровные: тук… шарк… тук… шарк.", "Он волочит ногу — на каждой ступеньке долгая пауза."],
      inside: ["Тяжёлый шаг — и долгий шарк. Он волочит ногу."],
      doorHint: "С больной ногой наверх не полезет: высокие укрытия безопасны.",
      seen: "Шаркал и волочил ногу. Наверх даже не посмотрел.",
      trace: "На лестнице к чердаку пыль не тронута, на полу — полосы от волочёной ноги.",
      clue: 'Он хромал. Наверх даже не посмотрел.',
      interview: 'Заметно припадает на ногу: лестницу в отдел одолевает долго, держась за перила.',
      watch: 'Подволакивает ногу. К лестнице подходит и стоит, примериваясь; наверх идёт боком, держась за перила, и на площадке долго переводит дух.',
      effect: { tags: ['high'], kind: 'phobia' },
    },
    claustro: {
      name: 'Клаустрофоб',
      desc: 'боится тесноты',
      rumors: ["Лифт он так и не вызвал — поднимается пешком и тяжело дышит.", "Двери лифта открылись… и закрылись пустыми. Он пошёл по лестнице."],
      inside: ["Скрипнула дверца, он шумно выдохнул: тесно ему там было."],
      doorHint: "Тесноты боится: тесные укрытия безопаснее.",
      seen: "Дверцы открывал на вытянутую руку, в тесноту не совался.",
      trace: "Все дверцы распахнуты настежь, а в кладовку он так и не вошёл.",
      clue: 'Тесных мест он боялся — пятился от них.',
      interview: 'В тесной допросной бледнеет, расстёгивает ворот и просит не закрывать дверь.',
      watch: '{Втиснулся|Втиснулась} в набитый трамвай — и на первой же остановке {выскочил|выскочила}, дальше {пошёл|пошла} пешком. В лифт не {сел|села}: {дождался|дождалась}, пока двери закроются, и {пошёл|пошла} по лестнице.',
      effect: { tags: ['tight'], kind: 'phobia' },
    },
    hydro: {
      name: 'Боится воды',
      desc: 'сторонится воды',
      rumors: ["На площадке капает из трубы. Шаги обходят лужу по самому краю.", "Он шагнул в лужу у двери — и тут же отдёрнул ногу."],
      inside: ["Шаги дошли до мокрого пола у ванной — и повернули в обход."],
      doorHint: "Воды сторонится: мокрые места безопаснее.",
      seen: "У ванной развернулся и пошёл прочь.",
      trace: "Следы у ванной обрываются: на мокрый кафель он не ступил.",
      clue: 'Воды он боялся. Ванную обошёл стороной.',
      interview: 'Мокрое крыльцо обходит по сухому краю, а стакан воды отодвигает подальше и не трогает.',
      watch: 'Лужу у подъезда {обошёл|обошла} по самому краю; у колонки, где течёт вода, {перешёл|перешла} на другую сторону улицы и дальше {шёл|шла}, не оглядываясь.',
      effect: { tags: ['water'], kind: 'phobia' },
    },
    nycto: {
      name: 'Боится темноты',
      desc: 'не суётся в темноту',
      rumors: ["Свет под дверью вспыхивает: он щёлкает каждым выключателем на площадке.", "Он зажёг свет на всех пролётах, прежде чем подняться."],
      inside: ["Щёлкнул выключатель. Потом ещё один: он зажигает свет везде."],
      doorHint: "Темноты боится: тёмные укрытия безопаснее.",
      seen: "Прежде чем войти, щёлкал выключателем — свет у него горел везде.",
      trace: "Свет горит во всех комнатах — он щёлкнул каждым выключателем.",
      clue: 'Темноты он боялся — в чёрные углы не лез.',
      interview: 'Когда в допросной мигает лампа, вскакивает и садится, только когда включают настольную.',
      watch: 'В тёмную подворотню не {свернул|свернула} — {пошёл|пошла} в обход, длинной дорогой, {жался|жалась} к освещённой стороне улицы. В парадном первым делом {нашарил|нашарила} выключатель.',
      effect: { tags: ['dark'], kind: 'phobia' },
    },
  },
  pattern: {
    pedant: {
      name: 'Педант',
      desc: 'обходит дом по кругу, комнату за комнатой',
      rumors: ["Ровные шаги. Ровно три раза вытирает ноги о коврик.", "Шаги ровные, как метроном. Ни одной лишней паузы."],
      inside: ["Ровные шаги, ровные паузы: он что-то считает вполголоса."],
      doorHint: "Он аккуратен: обойдёт дом по кругу от входа, комнату за комнатой.",
      seen: "Обходил комнаты по кругу, вдоль стен, ни разу не сбился.",
      trace: "После него всё стоит ровно: стулья задвинуты, дверцы прикрыты.",
      clue: 'Он обходил дом по кругу, вдоль стен. Ни разу не сбился.',
    },
    brawler: {
      name: 'Нетерпеливый',
      desc: 'сразу берётся за то, что у входа',
      rumors: ["Нетерпеливо дёргает ручку — ждать он не любит. Начнёт отсюда.", "Стучит, не дожидаясь ответа, и тут же налегает на дверь. Рядом со входом опасно."],
      inside: ["Быстрые шаги к прихожей: ему не терпится — берётся за то, что ближе."],
      doorHint: "Ждать не любит: начнёт с прихожей, укрытия у входа опасны.",
      seen: "Начал с прихожей и далеко от входа не уходил.",
      trace: "Прихожая разнесена, дальше — почти нетронуто.",
      clue: 'Он не стал ждать: первыми взялся за тех, кто прятался у двери.',
    },
    sadist: {
      name: 'Вспыльчивый',
      desc: 'срывается и крушит всё, что стоит рядом',
      rumors: ["Звонок. Ещё. Ещё — и кулаком по двери: терпения у него мало.", "За дверью злое бормотание и нервный стук пальцами по обивке — он заводится."],
      inside: ["Сквозь зубы выдохнул. Барабанит пальцами по стене — заводится."],
      doorHint: "Он вспыльчив: в ярости крушит всё подряд. Укрытия, что стоят кучкой, опасны — даже те, которых он сторонится.",
      seen: "Дёргался, стучал по укрытиям — заводил сам себя.",
      trace: "В одном углу разнесено всё подряд — укрытие за укрытием.",
      clue: 'В ярости он крушил подряд всё, что стояло рядом. Даже то, к чему обычно не подходил.',
    },
    returner: {
      name: 'Мнительный',
      desc: 'не верит, что всё осмотрел, и возвращается проверить',
      rumors: ["Шаги у двери… потом вниз по лестнице… и снова наверх.", "Он подошёл, постоял, ушёл — и вернулся."],
      inside: ["Шаги к выходу… остановились… и пошли обратно."],
      doorHint: "Он возвращается: уйдя, проверит ещё одно укрытие.",
      seen: "Уже ушёл — и вернулся в обысканную комнату.",
      trace: "Следы в прихожей двойные: он уходил и возвращался.",
      clue: 'Он уже уходил — и вдруг вернулся. За последним.',
    },
    arson: {
      name: 'Поджигатель',
      desc: 'уходя, поджигает дом',
      rumors: ["За дверью плещется жидкость в канистре. Тянет бензином.", "Чиркнула спичка — раз, другой. Он гасит её и ждёт."],
      inside: ["Бульканье в канистре. Даже здесь пахнет бензином."],
      doorHint: "Он принёс огонь: прячься так, чтобы успеть выбежать — к двери или в окно.",
      seen: "Нёс канистру и плескал из неё на шторы и мебель.",
      trace: "Дальние комнаты выгорели дотла. У порога — лужица бензина.",
      clue: 'Уходя, он поджёг дом. Выбраться успел бы только тот, кто был у выхода.',
    },
  },
  tool: {
    axe: {
      name: 'Топор',
      desc: 'рубит дерево',
      rumors: ["Глухой удар по дереву — пробует дверной косяк.", "Тяжёлый тупой стук в дерево. Сыплются щепки."],
      inside: ["Глухой стук: лезвие топора задело дерево."],
      doorHint: "Топор: деревянные укрытия опасны.",
      seen: "В руке у него — топор, лезвие в зарубках.",
      trace: "Дерево изрублено: щепки и глубокие зарубки.",
      clue: 'У него был топор. Дерево он крушил с удовольствием.',
      effect: { tags: ['wood'], kind: 'tool' },
    },
    shock: {
      name: 'Шокер',
      desc: 'ищет мокрое',
      rumors: ["Сухой треск разряда. Пахнет озоном.", "Лампочка на площадке мигает в такт сухому треску."],
      inside: ["Сухой треск разряда. Пахнет озоном."],
      doorHint: "Шокер: мокрые места опасны.",
      seen: "В руке сухо трещал разряд — синие искры осветили его пальцы.",
      trace: "На мокром полу обугленные пятна, пахнет озоном.",
      clue: 'Шокер. Он искал мокрые места — там бьёт сильнее.',
      effect: { tags: ['water'], kind: 'tool' },
    },
    knife: {
      name: 'Нож',
      desc: 'режет ткань',
      rumors: ["Тихий скрежет точила за дверью.", "Короткий свист лезвия о брусок."],
      inside: ["Тихий свист лезвия о брусок."],
      doorHint: "Нож: ткань его не остановит.",
      seen: "В руке блеснул длинный нож.",
      trace: "Ткань распорота аккуратными длинными разрезами.",
      clue: 'Нож. Он резал ткань, будто знал, что там кто-то есть.',
      effect: { tags: ['cloth'], kind: 'tool' },
    },
    hammer: {
      name: 'Молоток',
      desc: 'бьёт по железу',
      rumors: ["Звон металла о металл — по перилам.", "Звонкие удары по трубе на площадке."],
      inside: ["Звякнул металл: молоток задел трубу."],
      doorHint: "Молоток: железо опасно.",
      seen: "В руке у него — молоток на длинной ручке.",
      trace: "На трубах и на ванне — свежие вмятины.",
      clue: 'Молоток. Он колотил по железу — по трубам, по ванне, по котлу.',
      effect: { tags: ['metal'], kind: 'tool' },
    },
  },
};

/**
 * A fear can't sit with what draws him to the very same places: afraid of water yet hunting
 * the wet spots with a shocker, afraid of the dark yet seeing in it. Such a person doesn't exist.
 */
export function clashes(k: Partial<Pick<Killer, 'sense' | 'phobia' | 'tool'>>): boolean {
  if (!k.phobia) return false;
  const fear = TRAITS.phobia[k.phobia].effect?.tags ?? [];
  const drawn = [...(k.sense ? TRAITS.sense[k.sense].effect?.tags ?? [] : []), ...(k.tool ? TRAITS.tool[k.tool].effect?.tags ?? [] : [])];
  return fear.some((t) => drawn.includes(t));
}

/** Which traits killers can be built from. */
export type TraitPool = { [L in LayerId]: readonly Killer[L][] };

/** The first three of every layer — what the story starts with. */
export const BASE_POOL: TraitPool = {
  sense: ['ear', 'night', 'sharp'],
  phobia: ['lame', 'claustro', 'hydro'],
  pattern: ['pedant', 'brawler', 'sadist'],
  tool: ['axe', 'shock', 'knife'],
};

/** New traits join the pool one by one as cases get solved (index = solved cases needed - 1). */
export const EXTRA_TRAITS: readonly { layer: LayerId; id: string }[] = [
  { layer: 'sense', id: 'smell' },
  { layer: 'tool', id: 'hammer' },
  { layer: 'phobia', id: 'nycto' },
  { layer: 'pattern', id: 'returner' },
  { layer: 'pattern', id: 'arson' },
];

export function poolFor(solvedCases: number): TraitPool {
  const pool = { sense: [...BASE_POOL.sense], phobia: [...BASE_POOL.phobia], pattern: [...BASE_POOL.pattern], tool: [...BASE_POOL.tool] };
  EXTRA_TRAITS.slice(0, solvedCases).forEach(({ layer, id }) => (pool[layer] as string[]).push(id));
  return pool as TraitPool;
}

export const FULL_POOL: TraitPool = poolFor(EXTRA_TRAITS.length);

export function traitIds<L extends LayerId>(layer: L): Killer[L][] {
  return Object.keys(TRAITS[layer]) as Killer[L][];
}

export function trait<L extends LayerId>(layer: L, id: Killer[L]): TraitDef {
  return TRAITS[layer][id];
}
