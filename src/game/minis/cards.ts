// «Карти є»: три карты, тасуют парами. Уследил за тризубом — следующий раунд быстрее.
import { CARDS } from '../../data/balance.ts';
import type { Random } from '../actions.ts';

export interface Round {
  /** Где лежит тризуб до тасовки и где окажется после: место 0, 1 или 2. */
  from: number;
  to: number;
  /** Какие два места меняются, по порядку. */
  swaps: [number, number][];
  /** Сколько секунд на одну пару. */
  seconds: number;
}

const PAIRS: [number, number][] = [[0, 1], [1, 2], [0, 2]];

export function newRound(random: Random, round: number, ease = 0): Round {
  const { swaps: times, seconds } = CARDS.rounds[Math.min(round, CARDS.rounds.length - 1)]!;
  const from = Math.floor(random() * 3);
  const swaps: [number, number][] = [];
  let to = from;
  for (let i = 0; i < Math.max(3, times - ease); i++) {
    // Одну и ту же пару дважды подряд не меняют: выглядело бы как заминка.
    const last = swaps.at(-1);
    const [a, b] = PAIRS.filter((pair) => pair !== last)[Math.floor(random() * (last ? 2 : 3))]!;
    swaps.push(PAIRS.find((pair) => pair[0] === a && pair[1] === b)!);
    to = to === a ? b : to === b ? a : to;
  }
  return { from, to, swaps, seconds: seconds * (1 + CARDS.easier * ease) };
}
