// «Склади мапу»: шесть областей лежат как попало. Касание поворачивает, палец тащит. Пока ты думаешь,
// чужая рука ведёт маркером линию: довела до моря — линию провели без вас.
import { JIGSAW, type RegionId } from '../../data/balance.ts';
import type { Random } from '../actions.ts';

export interface Piece {
  /** Область или лишний кусок: его никуда не поставить. */
  id: RegionId | 'extra';
  /** Сколько четвертей повёрнут. 0 — лежит правильно. */
  turn: number;
  done: boolean;
}
export interface Jigsaw {
  pieces: Piece[];
  /** Докуда дошёл маркер: 0 — только начал, 1 — довёл. */
  line: number;
  time: number;
  /** За сколько секунд он ведёт всю линию. */
  seconds: number;
}

export function newJigsaw(random: Random, ids: readonly RegionId[], ease = 0): Jigsaw {
  // Подряд ровно лежит не больше одной: иначе крутить нечего.
  let straight = 0;
  const pieces: Piece[] = [...ids, 'extra' as const].map((id) => {
    let turn = Math.floor(random() * 4);
    if (!turn && id !== 'extra' && ++straight > 1) turn = 1 + Math.floor(random() * 3);
    return { id, turn, done: false };
  });
  for (let i = pieces.length - 1; i > 0; i--) {
    const k = Math.floor(random() * (i + 1));
    [pieces[i], pieces[k]] = [pieces[k]!, pieces[i]!];
  }
  return { pieces, line: 0, time: 0, seconds: JIGSAW.seconds * (1 + JIGSAW.easier * ease) };
}

export const turnPiece = (piece: Piece): void => { if (!piece.done) piece.turn = (piece.turn + 1) % 4; };

/** Отпустили кусок: off — на сколько точек карты он от своего места. */
export function dropPiece(game: Jigsaw, piece: Piece, off: number): 'done' | 'turn' | 'extra' | 'far' {
  if (piece.id === 'extra') return 'extra';
  if (off > JIGSAW.near) return 'far';
  // Место то, а лежит боком: маркер не ждёт, но и не наказывает.
  if (piece.turn) return 'turn';
  piece.done = true;
  game.line = Math.max(0, game.line - JIGSAW.back);
  return 'done';
}

/** Поставил не туда: рука успевает провести ещё кусочек. */
export const slip = (game: Jigsaw): void => { game.line = Math.min(1, game.line + JIGSAW.slip); };

export function tickJigsaw(game: Jigsaw, dt: number): 'won' | 'line' | null {
  if (game.pieces.every(({ id, done }) => done || id === 'extra')) return 'won';
  game.time += dt;
  game.line = Math.min(1, game.line + dt / game.seconds);
  return game.line >= 1 ? 'line' : null;
}

/** После промаха линию стёрли, а поставленное лежит. Осталось мало — и времени меньше. */
export function wipe(game: Jigsaw): void {
  const left = game.pieces.filter(({ id, done }) => id !== 'extra' && !done).length;
  game.line = Math.max(0, 1 - JIGSAW.again - (left / (game.pieces.length - 1)) * (1 - JIGSAW.again));
}
