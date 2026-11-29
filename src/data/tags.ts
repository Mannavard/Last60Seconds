/** Environment tags every hiding spot carries. The killer's traits react to them. */
export const TAG_IDS = ['wood', 'metal', 'cloth', 'dark', 'light', 'water', 'noise', 'tight', 'high', 'open'] as const;
export type TagId = (typeof TAG_IDS)[number];

export const TAG_NAMES: Record<TagId, string> = {
  wood: 'дерево',
  metal: 'металл',
  cloth: 'ткань',
  dark: 'темно',
  light: 'светло',
  water: 'вода',
  noise: 'шумно',
  tight: 'тесно',
  high: 'высоко',
  open: 'открыто',
};
