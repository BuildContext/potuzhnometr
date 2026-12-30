import { lastScene, sceneAt, type GameState } from './state.ts';

/** Деньги в баланс и на стрелку прибора. В счёт последней минуты не идут: иначе подарки растили бы подарки.
 *  shown — сколько из них видит стрелка. */
export function earn(state: GameState, amount: number, shown = amount): void {
  state.balance += amount;
  sceneAt(state, lastScene(state)).earned += shown;
}
