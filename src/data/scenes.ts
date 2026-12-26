// Сцена — это данные. Новая сцена добавляется сюда, движок не меняется.
import {
  AUTO, CLICK, CRIT, DASH, OFFLINE_PRICES, OPEN_ARESTOVYCH, OPEN_MARATHON, OPEN_ZELENSKY, POINT,
} from './balance.ts';

/** Что делает строка прокачки. Движок знает только эти виды. */
export type RowKind = 'click' | 'auto' | 'crit' | 'dash' | 'offline' | 'point';

export interface RowDef {
  kind: RowKind;
  /** Картинка без расширения: assets/sprites/<icon>.png. Нет файла — рисуется заглушка. */
  icon: string;
  /** Либо база и рост, либо готовый список цен по уровням. */
  price: { base: number; growth: number; max?: number } | { list: number[] };
}

export interface SceneDef {
  /** Он же имя трека: assets/music/<id>.m4a. Нет файла — на сцене тихо. */
  id: string;
  /** Префикс картинок героя: <hero>_idle, _head, _body, _arm. */
  hero: string;
  /** Другой образ героя после каждого уровня «Ривка». */
  looks?: string[];
  background: string;
  rows: RowDef[];
  next: {
    /** Цена в единицах этой сцены. */
    price: number;
    /** Сцена уже есть в игре. Пока false, цель видна, но купить её нельзя. */
    ready: boolean;
  };
}

export const SCENES: SceneDef[] = [
  {
    // Разогрев: три строки и близкая цель.
    id: 'patron',
    hero: 'patron',
    background: 'bg_patron',
    rows: [
      { kind: 'click', icon: 'item_paw', price: CLICK },
      { kind: 'auto', icon: 'item_nose', price: AUTO },
      { kind: 'crit', icon: 'item_bark', price: CRIT },
    ],
    next: { price: OPEN_ARESTOVYCH, ready: true },
  },
  {
    id: 'arestovych',
    hero: 'arestovych',
    background: 'bg_1',
    rows: [
      { kind: 'click', icon: 'item_marker', price: CLICK },
      { kind: 'auto', icon: 'item_stream', price: AUTO },
      { kind: 'crit', icon: 'item_voice', price: CRIT },
      { kind: 'offline', icon: 'item_stream247', price: { list: OFFLINE_PRICES } },
      { kind: 'dash', icon: 'item_horizon', price: DASH },
    ],
    next: { price: OPEN_ZELENSKY, ready: true },
  },
  {
    id: 'zelensky',
    hero: 'zelensky',
    looks: ['zelensky_polo', 'zelensky_notsuit'],
    background: 'bg_2',
    rows: [
      { kind: 'click', icon: 'item_address', price: CLICK },
      { kind: 'auto', icon: 'item_video', price: AUTO },
      { kind: 'point', icon: 'item_point', price: POINT },
      { kind: 'crit', icon: 'item_strong', price: CRIT },
      { kind: 'dash', icon: 'item_look', price: DASH },
    ],
    next: { price: OPEN_MARATHON, ready: false },
  },
];
