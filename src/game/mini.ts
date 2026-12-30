// Миниигра перед каждым новым героем и перед областью на карте: какая ждёт, сколько попыток осталось и что сгорает.
// Сами игры — рядом, по одной в файле, показывает их src/ui/minis.
import * as B from '../data/balance.ts';
import { goalCost, unit } from './economy.ts';
import { lastScene, sceneDef, type GameState } from './state.ts';

/** Какая миниигра стоит перед ближайшей целью. null — никакой: партнёры ждут своей, а свет и поезд дают и так. */
export function miniAhead(state: GameState): B.MiniId | null {
  const { next, mini } = sceneDef(lastScene(state));
  if (next) return mini ?? null;
  return state.step === 0 ? B.REGIONS[state.regions]?.mini ?? null : null;
}

export const triesLeft = (state: GameState, id: B.MiniId) => B.MINI.tries - (state.minis[id]?.fails ?? 0);

/** Насколько игра теперь легче: ступень за каждый пожар. */
export const easeOf = (state: GameState, id: B.MiniId) => Math.min(B.MINI.ease, state.minis[id]?.lost ?? 0);

/** Что стоит на кону, в потугах: у героя весь баланс, на карте цена шага. Очки при этом не тратятся. */
export function atStake(state: GameState): number {
  if (sceneDef(lastScene(state)).next) return state.balance;
  return Math.min(state.balance, (goalCost(state)?.price ?? 0) * unit(lastScene(state)));
}

/** Попытка не удалась. burnt — сколько сгорело вместе с последней, 0 — попытки ещё есть. */
export function failMini(state: GameState, id: B.MiniId): { left: number; burnt: number } {
  const { fails = 0, lost = 0 } = state.minis[id] ?? {};
  if (fails + 1 < B.MINI.tries) {
    state.minis[id] = { fails: fails + 1, lost };
    return { left: triesLeft(state, id), burnt: 0 };
  }
  const burnt = atStake(state);
  state.balance -= burnt;
  state.minis[id] = { fails: 0, lost: lost + 1 };
  return { left: 0, burnt };
}

/** Пройдена: в следующий раз эта игра снова начнётся с трёх попыток и полной силы. */
export function passMini(state: GameState, id: B.MiniId): void {
  delete state.minis[id];
}
