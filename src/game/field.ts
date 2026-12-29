// Поле, которое разминирует Патрон. Нюхаешь клетку — узнаёшь, далеко ли ближайшая мина.
// Проиграть нельзя и ничего не взрывается: не хватило попыток — остальное Патрон находит сам.
import * as B from '../data/balance.ts';
import type { Random } from './actions.ts';
import { earn } from './earn.ts';
import { nextNeed } from './economy.ts';
import type { GameState } from './state.ts';

export type Find = 'mine' | 'bone' | 'boot' | 'can';
/** Насколько близко ближайшая ещё не найденная мина. */
export type Heat = 'hot' | 'warm' | 'cold';

export interface Field {
  cells: { find: Find | null; open: boolean }[];
  tries: number;
  /** Сколько мин нашёл игрок. */
  found: number;
}

const { cols, rows, mines, bones, junk } = B.FIELD;

export function newField(random: Random): Field {
  const finds: (Find | null)[] = [
    ...Array<Find>(mines).fill('mine'), ...Array<Find>(bones).fill('bone'),
    ...Array.from({ length: junk }, (_, i): Find => (i % 2 ? 'can' : 'boot')),
  ];
  while (finds.length < cols * rows) finds.push(null);
  for (let i = finds.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [finds[i], finds[j]] = [finds[j]!, finds[i]!];
  }
  return { cells: finds.map((find) => ({ find, open: false })), tries: B.FIELD.tries, found: 0 };
}

/** Клетки по диагонали тоже соседние. */
const distance = (a: number, b: number) =>
  Math.max(Math.abs((a % cols) - (b % cols)), Math.abs(Math.floor(a / cols) - Math.floor(b / cols)));

/** Подсказка в клетке. Пересчитывается, когда мину нашли: старое «гаряче» не должно путать. */
export function heatAt({ cells }: Field, at: number): Heat {
  const near = Math.min(...cells.map(({ find, open }, i) => (find === 'mine' && !open ? distance(at, i) : Infinity)));
  return near <= 1 ? 'hot' : near === 2 ? 'warm' : 'cold';
}

/** Все мины нашёл игрок, Патрону ничего не осталось. */
export const foundAll = (field: Field) => field.found === mines;
export const isDone = (field: Field) => field.tries <= 0 || foundAll(field);

/** Понюхал клетку. null — уже нюхали или поле пройдено. */
export function sniff(field: Field, at: number): Find | 'nothing' | null {
  const cell = field.cells[at];
  if (!cell || cell.open || isDone(field)) return null;
  cell.open = true;
  // Найденная мина попытки не стоит, а косточка ещё и добавляет.
  if (cell.find === 'mine') field.found++;
  else if (cell.find === 'bone') field.tries++;
  else field.tries--;
  return cell.find ?? 'nothing';
}

/** Поле пройдено. share — какую долю мин нашёл игрок. Возвращает, что за это дали. Нашёл все — ещё и доход на минуту сильнее. */
export function clearField(state: GameState, field: Field | null): { money: number; points: number } {
  const share = field ? field.found / mines : 0;
  if (field && foundAll(field)) {
    state.stats.fields++;
    state.timers.sapper = B.FIELD.seconds;
  }
  const money = state.minute * B.FIELD.minutes * share;
  const points = Math.round(nextNeed(state, 'nezlamnist') * B.FIELD.reward * share);
  earn(state, money);
  state.nezlamnist += points;
  return { money, points };
}
