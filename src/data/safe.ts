// Сейф Міндіча: трибуна, у которой не закрывается дверь. Здесь что где стоит и что от чего появляется.
// Картинки по этим же размерам рисует tools/safe.ts, на экране их собирает ui/safe.ts.
import { level, type GameState } from '../game/state.ts';
import { SCENES } from './scenes.ts';

/** Всё в точках трибуны: крышка от 20 до 880, её верх — ноль. Прибор — круг радиусом 271 с серединой в 450;341.
 *  Обычно видно до 620…690. А на телефоне со свёрнутым списком — до 1140…1410, поэтому внизу у сейфа цоколь, ножки и тень. */
export type Box = readonly [x: number, y: number, w: number, h: number];

/** Большие части: где лежит картинка. */
export const SAFE = {
  safe_inside: [728, 84, 126, 890],
  safe_door: [4, 84, 850, 890],
  safe_lid: [8, 0, 884, 112],
  safe_base: [0, 948, 900, 134],
} as const satisfies Record<string, Box>;

/** Мелкие части: размер картинки, а где лежит, решают списки ниже. */
export const SAFE_BITS = {
  safe_cash_1: [168, 103],
  safe_cash_2: [167, 151],
  safe_cash_3: [176, 128],
  safe_cash_4: [129, 138],
  safe_cash_5: [171, 126],
  safe_cash_6: [151, 108],
  safe_tape: [184, 60],
  safe_seal: [214, 84],
} as const satisfies Record<string, readonly [w: number, h: number]>;

/** Петли слева, поэтому дверь сужается от них: от и до. */
export const DOOR = [54, 846] as const;

/** Середина и наклон. */
export type Place = readonly [x: number, y: number, tilt: number];

/** Деньги в щели, по картинке на уровень «Готівки», в порядке появления. Левый конец у всех зажат дверью: он левее 768,
 *  дальше щель не открывается. Кто выше, тот лежит поверх. */
export const CASH: readonly (readonly [art: keyof typeof SAFE_BITS, ...Place])[] = [
  ['safe_cash_1', 838, 378, 4], ['safe_cash_4', 842, 262, 0], ['safe_cash_3', 842, 520, 2], ['safe_cash_2', 836, 176, -6], ['safe_cash_6', 836, 316, 8],
  ['safe_cash_5', 842, 612, 4], ['safe_cash_1', 846, 446, 12], ['safe_cash_4', 850, 706, 6], ['safe_cash_6', 842, 228, 0], ['safe_cash_3', 850, 574, 9],
];

/** На десятом уровне дверь держит скотч. Нижний кусок виден, только когда список свёрнут. */
export const TAPES: readonly Place[] = [[790, 132, -13], [786, 616, 9], [790, 892, -8]];

/** НАБУ забрало папку — поперёк щели бумажная печать. Обе в верхней половине: ниже встают бонусы, а на телефоне диктофон. */
export const SEALS: readonly Place[] = [[826, 184, -8], [826, 284, 6]];

export interface SafeState {
  /** Сколько денег в щели: столько же, сколько уровней «Готівки». */
  cash: number;
  /** Сколько печатей поперёк двери. */
  seals: number;
}

/** Насколько дверь не закрывается, в точках. */
export const gapOf = (cash: number): number => (cash ? 24 + cash * 5.4 : 0);

/** Что с сейфом сейчас. null — на этой сцене его нет. */
export function safeOf(state: GameState, index: number): SafeState | null {
  if (SCENES[index]!.podium !== 'safe') return null;
  const scene = state.scenes[index];
  return {
    cash: Math.min(CASH.length, scene ? level(scene, 'crit') : 0),
    seals: Math.min(SEALS.length, state.cases.items.filter(({ status }) => status === 'seized').length),
  };
}
