// Всё, что меняет состояние: клик, время, покупка, бонус, переход.
// Случайность приходит снаружи, поэтому бот и тесты повторяемы.
import * as B from '../data/balance.ts';
import type { RowDef } from '../data/scenes.ts';
import {
  autoIncome, bonusSize, canBuy, canOpenNext, clickForce, critChance, pendingBonuses, price, totalAuto, unit,
} from './economy.ts';
import {
  lastScene, level, newScene, sceneAt, sceneDef, type BonusId, type GameState,
} from './state.ts';

export type Random = () => number;

function earn(state: GameState, amount: number): void {
  state.balance += amount;
  sceneAt(state, lastScene(state)).earned += amount;
}

/** Обычный доход, клики и автофарм: попадает и в счёт последней минуты. */
function income(state: GameState, amount: number): void {
  earn(state, amount);
  state.minute += amount;
}

/** Клик по прибору. Возвращает, сколько он дал в единицах сцены. */
export function click(state: GameState, random: Random): { gain: number; crit: boolean } {
  const i = state.view;
  const crit = random() < critChance(state, i);
  const gain = clickForce(state, i) * (crit ? B.CRIT_MULT : 1);
  income(state, gain * unit(i));
  state.stats.clicks++;
  if (crit) state.stats.crits++;
  return { gain, crit };
}

/** Прошло dt секунд при открытой игре. choosing: открыт попап бонуса. Автофарм идёт и под ним,
 *  а «клики ×3» ждут: кликать в это время нельзя. */
export function tick(state: GameState, dt: number, choosing = false): void {
  state.minute *= Math.exp(-dt / B.BONUS_TRANCHE_SECONDS);
  income(state, totalAuto(state) * dt);
  state.stats.seconds += dt;
  for (const scene of state.scenes) {
    if (!choosing) scene.rush = Math.max(0, scene.rush - dt);
    state.nezlamnist += level(scene, 'point') * B.POINT_NEZLAMNIST_PER_SEC * dt;
  }
  reveal(state);
}

/** Игра была закрыта: работает только «Стрім 24/7». Возвращает доход в потугах. */
export function offline(state: GameState, seconds: number): number {
  const best = Math.max(...state.scenes.map((scene) => level(scene, 'offline')));
  const share = B.OFFLINE_SHARE[best] ?? 0;
  const gain = totalAuto(state) * share * Math.min(seconds, B.OFFLINE_MAX_HOURS * 3600);
  earn(state, gain);
  state.minute = 0;
  for (const scene of state.scenes) scene.rush = Math.max(0, scene.rush - seconds);
  reveal(state);
  return gain;
}

/** Строка проявляется, когда набрана половина её цены, и больше не прячется. */
export function reveal(state: GameState): void {
  state.scenes.forEach((scene, i) => {
    const earned = scene.earned / unit(i);
    for (const row of sceneDef(i).rows) {
      if (scene.seen.includes(row.kind)) continue;
      const base = 'list' in row.price ? row.price.list[0]! : row.price.base;
      if (earned >= base * B.SCENE_PRICE_MULT[i]! * B.REVEAL_SHARE) scene.seen.push(row.kind);
    }
  });
}

export function buy(state: GameState, index: number, row: RowDef): boolean {
  if (!canBuy(state, index, row)) return false;
  const scene = sceneAt(state, index);
  state.balance -= price(state, index, row) * unit(index);
  scene.levels[row.kind] = level(scene, row.kind) + 1;
  if (scene.sale > 0) scene.sale--;
  state.stats.buys++;
  return true;
}

const PERMANENT: BonusId[] = ['more', 'quote'];
const INSTANT: BonusId[] = ['nezlamnist', 'tranche', 'rush', 'sale'];

/** Готовит варианты бонуса, если заполненная шкала ждёт. Среди них всегда есть
 *  один постоянный и один на очки или время. */
export function makeOffer(state: GameState, index: number, random: Random): boolean {
  const scene = sceneAt(state, index);
  if (scene.offer) return true;
  if (pendingBonuses(state, index) === 0) return false;

  const useful = (id: BonusId) =>
    (id !== 'quote' || level(scene, 'auto') > 0)
    && (id !== 'nezlamnist' || nezlamnistOpen(state));
  const take = (pool: BonusId[]) => pool.splice(Math.floor(random() * pool.length), 1)[0]!;

  const permanent = PERMANENT.filter(useful);
  const instant = INSTANT.filter(useful);
  const options = [take(permanent), take(instant)];
  if (state.offersTaken >= B.SMALL_OFFERS) options.push(take([...permanent, ...instant]));
  options.sort(() => random() - 0.5);

  scene.offer = { options, tranche: state.minute * bonusSize(B.BONUS_TRANCHE_SHARE, index) };
  return true;
}

/** Игрок выбрал бонус: он применяется, шкала сдвигается. */
export function takeBonus(state: GameState, index: number, id: BonusId): boolean {
  const scene = sceneAt(state, index);
  const { offer } = scene;
  if (!offer?.options.includes(id)) return false;
  scene.offer = null;
  scene.shifts++;
  state.offersTaken++;
  switch (id) {
    case 'more': scene.more++; break;
    case 'quote': scene.quote++; break;
    case 'rush': scene.rush += bonusSize(B.BONUS_RUSH_SECONDS, index); break;
    case 'sale': scene.sale += bonusSize(B.BONUS_SALE_BUYS, index); break;
    case 'tranche': earn(state, offer.tranche); break;
    case 'nezlamnist': state.nezlamnist += nezlamnistBonus(index); break;
  }
  return true;
}

/** Сколько незламності даёт бонус этого героя. */
export const nezlamnistBonus = (index: number) =>
  Math.round(B.NEXT_NEZLAMNIST_GOAL * bonusSize(B.BONUS_NEZLAMNIST_SHARE, index));

export const nezlamnistOpen = (state: GameState) =>
  state.scenes.some((_, i) => sceneDef(i).rows.some((row) => row.kind === 'point'));

/** Что игрок получает при переходе. Считается до него, показывается на завесе. */
export function openingSummary(state: GameState) {
  const i = lastScene(state);
  let levels = 0;
  for (const scene of state.scenes) {
    for (const value of Object.values(scene.levels)) levels += value;
  }
  const oldClick = clickForce(state, i) / (sceneAt(state, i).rush > 0 ? B.BONUS_RUSH_MULT : 1);
  return {
    oldClick,
    /** Во сколько раз первый клик нового героя сильнее последнего клика прошлого. */
    times: (B.UNIT_STEP * (1 + B.LEGACY_PER_LEVEL * levels)) / oldClick,
    auto: autoIncome(state, i),
    legacy: B.LEGACY_PER_LEVEL * levels,
    seconds: state.stats.seconds - (state.stats.openedAt[i] ?? 0),
  };
}

/** «Відкрити …»: забирает весь баланс, новый герой начинает с нуля. */
export function openNext(state: GameState): boolean {
  if (!canOpenNext(state)) return false;
  state.balance = 0;
  state.scenes.push(newScene());
  state.view = lastScene(state);
  state.minute = 0;
  state.stats.openedAt.push(state.stats.seconds);
  return true;
}
