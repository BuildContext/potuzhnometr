import { lastScene, sceneAt, type GameState } from './state.ts';

/** Деньги в баланс и на стрелку прибора. В счёт последней минуты не идут: иначе подарки растили бы подарки. */
export function earn(state: GameState, amount: number): void {
  state.balance += amount;
  sceneAt(state, lastScene(state)).earned += amount;
}
