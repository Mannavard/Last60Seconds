/** Intro slides. `focus` is the point of the key art to zoom into (percent of the image). */
export interface StorySlide {
  text: string;
  focus: { x: number; y: number; zoom: number };
}

export const INTRO: readonly StorySlide[] = [
  {
    text: 'Город под дождём. Каждую неделю — новое тело. Полиция не успевает.',
    focus: { x: 58, y: 40, zoom: 1.5 },
  },
  {
    text: 'Ты — агент Отдела 60. Ты умеешь то, чего не умеет никто: входить в последние 60 секунд жизни жертвы.',
    focus: { x: 83, y: 42, zoom: 1.8 },
  },
  {
    text: 'Там ты прячешься в её доме — и видишь убийцу. Куда он идёт. Чего боится. Чем бьёт.',
    focus: { x: 48, y: 62, zoom: 2.4 },
  },
  {
    text: 'В доме 10 укрытий. Он проверит больше половины. Угадай, куда он не заглянет, — и выживешь.',
    focus: { x: 60, y: 38, zoom: 2.6 },
  },
  {
    text: 'Выжил — запомнил, как он охотился. Сложи увиденное, вычисли, кто он, и арестуй его, пока он не уехал из города.',
    focus: { x: 70, y: 45, zoom: 1.25 },
  },
  {
    text: 'Погибнешь при погружении — очнёшься в офисе. Живым. Но эта ночь будет потеряна.',
    focus: { x: 85, y: 30, zoom: 2.2 },
  },
];

export const AGENCY = 'Отдел 60';
export const AGENCY_TAGLINE = 'бюро посмертных показаний';
