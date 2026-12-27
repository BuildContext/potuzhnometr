// Общее для всех тестов: номера сцен, игра до нужной сцены, сравнение чисел.
import assert from 'node:assert/strict';
import { openNext } from '../src/game/actions.ts';
import { goalCost, unit } from '../src/game/economy.ts';
import { tickEvents, type EventNews } from '../src/game/events.ts';
import { newGame, type GameState } from '../src/game/state.ts';
import { SCENES, type RowKind } from '../src/data/scenes.ts';

export const row = (scene: number, kind: string) => SCENES[scene]!.rows.find((r) => r.kind === kind)!;
export const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);

export const IDS = ['patron', 'arestovych', 'zelensky', 'marathon', 'tck', 'partners', 'mindich', 'border'] as const;
/** Номера сцен: Патрон, Арестович, Зеленский, телемарафон, ТЦК, партнёры, Міндіч, карта. */
export const [P, A, Z, M, K, W, N, D] = IDS.map((_, i) => i) as [number, number, number, number, number, number, number, number];
export const ALL = SCENES.map((_, i) => i);
export const count = <T>(list: T[], item: T) => list.filter((x) => x === item).length;

/** Что куплено у пройденных героев. */
const BOUGHT: Partial<Record<RowKind, number>>[] = [{ click: 6, auto: 4, crit: 1 }, { click: 10, auto: 5, dash: 1 }];

/** Игра, где открыта сцена n и ни одной дальше. Открывается честно, за полную цену. */
export function upTo(n: number): GameState {
  const s = newGame();
  for (let i = 0; i < n; i++) {
    s.scenes[i]!.levels = { ...(BOUGHT[i] ?? { click: 10, auto: 5 }) };
    pay(s);
    assert.ok(openNext(s), `сцена ${i + 1} открывается`);
  }
  return s;
}

/** Ровно столько всего, сколько просит ближайшая цель. */
export function pay(s: GameState): void {
  const cost = goalCost(s)!;
  s.balance = cost.price * unit(s.scenes.length - 1);
  s.nezlamnist = Math.max(s.nezlamnist, cost.nezlamnist ?? 0);
  s.hidnist = Math.max(s.hidnist, cost.hidnist ?? 0);
}

export const third = () => upTo(Z);

/** Одинаковая случайность в каждом прогоне. */
export function seeded(seed = 1): () => number {
  let a = seed;
  return () => { a = (a * 48271) % 2147483647; return a / 2147483647; };
}

/** События без подарков: те летят сами по себе. */
export const eventsOnly = (s: GameState, dt: number, waiting: boolean, random: () => number): EventNews[] =>
  tickEvents(s, dt, waiting, random).filter(({ what }) => what !== 'fly');
