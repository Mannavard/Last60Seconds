/**
 * Desk lab data: case №1 «Плотник» with five victims — one per night, because every night is a dive
 * into one victim's last minute. Victims and evidence are written here for the mockups only.
 */
import type { Victim } from '../case/data';

export * from '../case/data';

export const CASE5 = {
  num: '№1',
  title: 'Плотник',
  district: 'Сосновка, частный сектор',
  plot: [
    'Пять домов за три недели. Двери целы — он входит, будто его ждали.',
    'Соседи ничего не слышали. Утром — щепки на крыльце и глубокие зарубки на косяках.',
  ],
  opened: '15.11',
  closed: '18.11',
  paused: '20.11',
  suspects: 12,
  nights: 5,
  loadout: 'УФ-лампа ×1',
};

/** How the dive into this victim went (closed: two nights were enough; lost: all five, then the wrong man). */
export type Dive = 'alive' | 'dead' | 'unused';

export interface Victim5 extends Victim { closed: Dive; lost: Dive }

export const VICTIMS5: Victim5[] = [
  { name: 'Шилова Мария Петровна', age: 72, who: 'вдова, жила одна', addr: 'ул. Лесная, 4', date: '25.10', found: 'Нашёл внук: принёс продукты.', detail: 'Сначала решили — упала. Потом нашли зарубку.', sprite: 'plainWomanLow', tint: '#cdbcaa', closed: 'alive', lost: 'alive' },
  { name: 'Кольцова Анна Сергеевна', age: 67, who: 'пенсионерка, жила одна', addr: 'ул. Лесная, 12', date: '30.10', found: 'Нашла соседка: калитка открыта с вечера.', detail: 'Щепки на крыльце. Зарубка на косяке спальни.', sprite: 'plainWomanLow', tint: '#c9b8a6', closed: 'dead', lost: 'alive' },
  { name: 'Дёмин Олег Викторович', age: 45, who: 'шофёр молоковоза', addr: 'ул. Полевая, 9', date: '02.11', found: 'Нашли сменщики: не вышел в рейс.', detail: 'Кровать отодвинута. Щепки у порога.', sprite: 'plainMan', tint: '#bba896', closed: 'unused', lost: 'dead' },
  { name: 'Громов Пётр Ильич', age: 54, who: 'вдовец, сторож лесопилки', addr: 'ул. Садовая, 3', date: '08.11', found: 'Нашёл почтальон: на стук никто не вышел.', detail: 'Засов цел. В сенях разрублен табурет.', sprite: 'plainManTall', tint: '#b7a99a', closed: 'unused', lost: 'alive' },
  { name: 'Лукина Вера Николаевна', age: 41, who: 'медсестра, муж на сменах', addr: 'ул. Сосновая, 27', date: '14.11', found: 'Нашёл муж, вернувшись с ночной смены.', detail: 'Свет горел до утра. Щепки до самой кухни.', sprite: 'plainWoman', tint: '#d4c2b0', closed: 'unused', lost: 'alive' },
];

export const DIVE_WORD: Record<Dive, string> = { alive: 'выжил', dead: 'погиб', unused: 'не понадобилось' };

/** What police sent with the case, and what the nights add. */
export interface Exhibit { n: string; kind: 'bag' | 'photo' | 'paper' | 'slot'; title: string; note: string; from?: string }
export const EXHIBITS: Exhibit[] = [
  { n: '1', kind: 'bag', title: 'Щепки', note: 'с пяти порогов, сосна', from: 'Сосн. РОВД' },
  { n: '2', kind: 'photo', title: 'Зарубка на косяке', note: 'ул. Лесная, 12 · спальня', from: 'Сосн. РОВД' },
  { n: '3', kind: 'paper', title: 'Акт экспертизы', note: 'лезвие ~11 см: топор', from: 'эксп. Лаптев' },
  { n: '4', kind: 'paper', title: 'Протокол: двери', note: 'замки целы во всех пяти домах', from: 'Сосн. РОВД' },
];
export const FOUND: Exhibit[] = [
  { n: '5', kind: 'paper', title: 'Ежедневник Шиловой', note: 'найдено при погружении, ночь 1', from: 'погружение' },
  { n: '6', kind: 'paper', title: 'Справка из котельной', note: 'алиби: Мельников на смене', from: 'погружение' },
  { n: '7', kind: 'bag', title: 'Топор', note: 'изъят при обыске у Рябинина', from: 'обыск 18.11' },
];

export const PAY = { base: 1000, perNight: 250, saved: 3, proof: 0, total: 525 };
export const OWNED_PERKS = ['Холодная голова'];
