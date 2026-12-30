// ВЛК: черга до столу, на каждого всё меньше времени. Придатні все, кроме тех, кого не трогают.
import { BOARD } from '../../data/balance.ts';
import type { Patient } from '../../data/minis.ts';
import type { Random } from '../actions.ts';

export interface Board {
  queue: Patient[];
  /** Кто сейчас у стола. */
  at: number;
  /** Сколько секунд осталось на него и сколько было. */
  left: number;
  limit: number;
  ease: number;
}

const limitOf = (at: number, all: number, ease: number) => {
  const [first, last] = BOARD.seconds;
  return (first + (last - first) * (at / Math.max(1, all - 1))) * (1 + BOARD.easier * ease);
};

export function newBoard(random: Random, patients: readonly Patient[], ease = 0): Board {
  const some = (fit: boolean, n: number) => patients.filter((one) => one.fit === fit).map((one) => ({ one, key: random() })).sort((a, b) => a.key - b.key).slice(0, n).map(({ one }) => one);
  const [fit, vip] = [some(true, BOARD.fit), some(false, BOARD.vip)];
  // Первые двое показывают правило: одного берут, другого нет.
  const opening = [fit.shift()!, vip.shift()!];
  const rest = [...fit, ...vip].map((one) => ({ one, key: random() })).sort((a, b) => a.key - b.key).map(({ one }) => one);
  const queue = [...opening, ...rest];
  const limit = limitOf(0, queue.length, ease);
  return { queue, at: 0, left: limit, limit, ease };
}

/** Печать поставлена. right — верно, vip — тронули того, кого нельзя, fit — отпустили придатного. */
export function judge(board: Board, yes: boolean): 'right' | 'vip' | 'fit' {
  const { fit } = board.queue[board.at]!;
  return yes === fit ? 'right' : fit ? 'fit' : 'vip';
}

/** Следующий! false — черга кончилась. */
export function callNext(board: Board): boolean {
  board.at++;
  if (board.at >= board.queue.length) return false;
  board.left = board.limit = limitOf(board.at, board.queue.length, board.ease);
  return true;
}

/** true — время вышло. */
export function tickBoard(board: Board, dt: number): boolean {
  board.left = Math.max(0, board.left - dt);
  return board.left === 0;
}
