import type { Person } from './people';

/** What a part of the office opens. */
export type HubPanel = 'cases' | 'gear' | 'cabinet' | 'goals' | 'settings' | 'people' | `talk:${Person['id']}`;
export type HubAction = HubPanel | 'encyclopedia' | 'exit';

export interface Hotspot {
  id: string;
  label: string;
  /** Short hint under the label. */
  hint: string;
  action: HubAction;
  /** Desktop hotkey (digit, works in any keyboard layout). */
  key?: string;
  /** Rect on the office art, percent of width/height: x, y, w, h. */
  rect: readonly [number, number, number, number];
}

/** Zones of `art/office.jpg` (2752×1536). */
export const HOTSPOTS: readonly Hotspot[] = [
  { id: 'exit', label: 'Выход', hint: 'в главное меню', action: 'exit', rect: [0, 18, 13, 72] },
  { id: 'board', label: 'Доска улик', hint: 'энциклопедия', action: 'encyclopedia', key: '5', rect: [14, 24, 11, 29] },
  { id: 'chief', label: 'Полковник Харрис', hint: 'начальник', action: 'talk:chief', key: '6', rect: [30.5, 25.5, 11.5, 32] },
  { id: 'desk', label: 'Дела', hint: 'папки на столе', action: 'cases', key: '1', rect: [20, 57, 27.5, 36] },
  { id: 'locker', label: 'Снаряжение', hint: 'гаджеты и трофеи', action: 'gear', key: '2', rect: [47, 33, 10, 39] },
  { id: 'cabinet', label: 'Кабинет памяти', hint: 'осколки и таланты', action: 'cabinet', key: '3', rect: [57.3, 43, 9.5, 16.5] },
  { id: 'doctor', label: 'Доктор Вельц', hint: 'психотерапевт', action: 'talk:doctor', key: '7', rect: [54, 60, 12, 25] },
  { id: 'goals', label: 'Дело всей жизни', hint: 'цели', action: 'goals', key: '4', rect: [65.5, 25, 5, 11.3] },
  { id: 'radio', label: 'Радио', hint: 'настройки', action: 'settings', key: '0', rect: [66.8, 38.5, 4.5, 4.5] },
  { id: 'forensic', label: 'Эмма Корн', hint: 'судмедэксперт', action: 'talk:forensic', key: '8', rect: [72.5, 25.5, 12, 45] },
  { id: 'archivist', label: 'Старый Арчи', hint: 'архивариус', action: 'talk:archivist', key: '9', rect: [86, 43, 14, 43] },
];

/** Each person's face on the art (percent of width/height) and how close the portrait crops. */
export const PORTRAITS: Record<Person['id'], { x: number; y: number; zoom: number }> = {
  chief: { x: 36, y: 36, zoom: 9 },
  doctor: { x: 61.5, y: 59, zoom: 11 },
  forensic: { x: 80.6, y: 41, zoom: 11 },
  archivist: { x: 91.8, y: 50, zoom: 10 },
};
