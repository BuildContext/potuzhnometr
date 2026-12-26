// Формулы из раздела 6 плана. Только чтение состояния, никаких изменений.
import * as B from '../data/balance.ts';
import type { RowDef } from '../data/scenes.ts';
import { lastScene, level, sceneAt, sceneDef, type GameState } from './state.ts';

/** Сколько потуг в единице сцены. */
export const unit = (index: number) => B.UNIT_STEP ** index;

/** Бонус этого героя: чем он дальше, тем немного больше. */
export const bonusSize = ({ base, step }: { base: number; step: number }, index: number) => base + step * index;

/** Уровни, купленные у всех других героев. */
export function legacyLevels(state: GameState, index: number): number {
  let sum = 0;
  state.scenes.forEach((scene, i) => {
    if (i === index) return;
    for (const value of Object.values(scene.levels)) sum += value;
  });
  return sum;
}

/** Сила сцены: сколько единиц сцены даёт один обычный клик. */
export function force(state: GameState, index: number): number {
  const scene = sceneAt(state, index);
  return (1 + level(scene, 'click'))
    * B.DASH_MULT ** level(scene, 'dash')
    * B.SHIFT_MULT ** scene.shifts
    * (1 + B.BONUS_MORE * scene.more)
    * (1 + B.LEGACY_PER_LEVEL * legacyLevels(state, index));
}

/** Сила клика рукой, с учётом бонуса «клики ×3 на время». */
export const clickForce = (state: GameState, index: number) =>
  force(state, index) * (sceneAt(state, index).rush > 0 ? B.BONUS_RUSH_MULT : 1);

export const critChance = (state: GameState, index: number) =>
  B.CRIT_CHANCE_PER_LEVEL * level(sceneAt(state, index), 'crit');

/** Сколько раз в секунду герой кликает сам. */
export function autoRate(state: GameState, index: number): number {
  const scene = sceneAt(state, index);
  const lvl = level(scene, 'auto');
  if (lvl === 0) return 0;
  return (B.AUTO_RATE_BASE + B.AUTO_RATE_PER_LEVEL * lvl) * (1 + bonusSize(B.BONUS_QUOTE, index) * scene.quote);
}

/** Автофарм сцены, единиц сцены в секунду. */
export const autoIncome = (state: GameState, index: number) =>
  autoRate(state, index) * force(state, index);

/** Автофарм всех открытых сцен, потуг в секунду. */
export function totalAuto(state: GameState): number {
  let sum = 0;
  for (let i = 0; i < state.scenes.length; i++) sum += autoIncome(state, i) * unit(i);
  return sum;
}

export const maxLevel = (row: RowDef) =>
  'list' in row.price ? row.price.list.length : row.price.max ?? Infinity;

/** Цена следующего уровня в единицах сцены, целое число. */
export function price(state: GameState, index: number, row: RowDef): number {
  const scene = sceneAt(state, index);
  const lvl = level(scene, row.kind);
  if (lvl >= maxLevel(row)) return Infinity;
  const base = 'list' in row.price
    ? row.price.list[lvl]!
    : row.price.base * row.price.growth ** lvl;
  const off = scene.sale > 0 ? 1 - B.BONUS_SALE_OFF : 1;
  return Math.ceil(base * B.SCENE_PRICE_MULT[index]! * off);
}

export const canBuy = (state: GameState, index: number, row: RowDef) =>
  state.balance >= price(state, index, row) * unit(index);

/** Есть ли герою что купить. Для точки под портретом. */
export const hasSomethingToBuy = (state: GameState, index: number) =>
  sceneDef(index).rows.some((row) =>
    sceneAt(state, index).seen.includes(row.kind) && canBuy(state, index, row));

export const isLast = (state: GameState, index: number) => index === lastScene(state);

export const canOpenNext = (state: GameState) => {
  const i = lastScene(state);
  const { next } = sceneDef(i);
  return next.ready && state.balance >= next.price * unit(i);
};

/** Верхняя отметка шкалы номер n: 100, 250, 1000, 2500… */
export const scaleTop = (n: number) =>
  B.SCALE_FIRST * 10 ** Math.floor(n / 2) * (n % 2 ? B.SCALE_HALF_STEP : 1);

/** Шкала, которую сейчас показывает прибор: от прошлой отметки до следующей. */
export const scaleRange = (shifts: number): [number, number] =>
  [shifts === 0 ? 0 : scaleTop(shifts - 1), scaleTop(shifts)];

/** Сколько заполненных шкал ждут выбора бонуса. */
export function pendingBonuses(state: GameState, index: number): number {
  const scene = sceneAt(state, index);
  const earned = scene.earned / unit(index);
  let filled = scene.shifts;
  while (earned >= scaleTop(filled)) filled++;
  return filled - scene.shifts;
}

/** Положение стрелки от 0 до 1. */
export function needle(state: GameState, index: number): number {
  const scene = sceneAt(state, index);
  if (!isLast(state, index)) return 1;
  const [from, to] = scaleRange(scene.shifts);
  return Math.min(1, Math.max(0, (scene.earned / unit(index) - from) / (to - from)));
}
