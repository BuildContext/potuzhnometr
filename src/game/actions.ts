// Всё, что меняет состояние: клик, время, покупка, бонус, переход.
// Случайность приходит снаружи, поэтому бот и тесты повторяемы.
import * as B from '../data/balance.ts';
import type { RowDef } from '../data/scenes.ts';
import { addCase, repealLaw, tickCases } from './cases.ts';
import { earn } from './earn.ts';
import {
  autoIncome, bonusSize, boost, canBuy, canOpenNext, canTakeStep, clickForce, critChance, force, goalCost, hidnistRate,
  nextNeed, nezlamnistRate, pendingBonuses, pointsOpen, price, sourceOf, totalAuto, unit, type Points,
} from './economy.ts';
import {
  lastScene, level, newScene, sceneAt, sceneDef, type BonusId, type GameState,
} from './state.ts';

export type Random = () => number;

/** Обычный доход, клики и автофарм: попадает и в счёт последней минуты. */
function income(state: GameState, amount: number): void {
  earn(state, amount);
  state.minute += amount;
}

/** «Глибоке занепокоєння» созрело: следующий клик на этой сцене в разы сильнее. */
export const concerned = (state: GameState, index: number) =>
  state.still >= B.CONCERN_WAIT && level(sceneAt(state, index), 'concern') > 0;

/** Клик по прибору. Возвращает, сколько он дал в единицах сцены. */
export function click(state: GameState, random: Random): { gain: number; crit: boolean; concern: boolean } {
  const i = state.view;
  const crit = random() < critChance(state, i);
  const concern = concerned(state, i);
  const gain = clickForce(state, i) * (crit ? B.CRIT_MULT : 1) * (concern ? B.CONCERN_MULT : 1);
  income(state, gain * unit(i));
  state.still = 0;
  state.stats.clicks++;
  if (crit) state.stats.crits++;
  const { active } = state.events;
  if (active?.id === 'silence') active.broken = true;
  return { gain, crit, concern };
}

/** Прошло dt секунд при открытой игре. choosing: открыт попап бонуса. Автофарм идёт и под ним,
 *  а «клики ×3» ждут: кликать в это время нельзя. */
export function tick(state: GameState, dt: number, choosing = false): void {
  state.minute *= Math.exp(-dt / B.BONUS_TRANCHE_SECONDS);
  income(state, totalAuto(state) * dt);
  state.stats.seconds += dt;
  state.nezlamnist += nezlamnistRate(state) * dt;
  feedHidnist(state, dt);
  tickCases(state, dt);
  if (!choosing) {
    state.still += dt;
    state.stats.still = Math.max(state.stats.still, state.still);
    for (const scene of state.scenes) scene.rush = Math.max(0, scene.rush - dt);
  }
  reveal(state);
}

/** Гідність тает до нуля, но не ниже. Съели всю — телемарафон и ТЦК сбавляют, пока она не вернётся. */
function feedHidnist(state: GameState, dt: number): void {
  if (state.timers.pause > 0) return;
  const rate = hidnistRate(state);
  state.hidnist = Math.max(0, state.hidnist + rate * dt);
  if (state.hidnist === 0 && rate < 0) state.shame = state.stats.shamed = true;
  else if (state.hidnist >= B.SHAME_ENDS_AT || rate === 0) state.shame = false;
}

/** Игра была закрыта: работает только «Стрім 24/7». Возвращает доход в потугах. */
export function offline(state: GameState, seconds: number): number {
  const best = Math.max(...state.scenes.map((scene) => level(scene, 'offline')));
  const share = B.OFFLINE_SHARE[best] ?? 0;
  const gain = totalAuto(state) * share * Math.min(seconds, B.OFFLINE_MAX_HOURS * 3600);
  earn(state, gain);
  state.minute = 0;
  if (gain > 0) state.stats.away = Math.max(state.stats.away, Math.min(seconds, B.OFFLINE_MAX_HOURS * 3600));
  for (const scene of state.scenes) scene.rush = Math.max(0, scene.rush - seconds);
  // Временное успело пройти, событие никто не ждал. Плёнки и счёт за беседку терпеливее.
  const { timers, levers, events } = state;
  for (const key of Object.keys(timers) as (keyof typeof timers)[]) timers[key] = Math.max(0, timers[key] - seconds);
  levers.pauseIn = Math.max(0, levers.pauseIn - seconds);
  if (levers.law > 0 && levers.law <= seconds) repealLaw(state);
  else levers.law = Math.max(0, levers.law - seconds);
  events.active = null;
  events.next = Math.max(events.next, B.EVENT_SECONDS);
  if (events.bill !== null) events.bill = Math.max(events.bill - seconds, B.EVENT_SECONDS);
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
      if (earned >= base * B.SCENE_PRICE_MULT[sceneDef(i).id] * B.REVEAL_SHARE) scene.seen.push(row.kind);
    }
  });
}

export function buy(state: GameState, index: number, row: RowDef): boolean {
  if (!canBuy(state, index, row)) return false;
  const scene = sceneAt(state, index);
  state.balance -= price(state, index, row) * unit(index);
  scene.levels[row.kind] = level(scene, row.kind) + 1;
  addCase(state, row.kind);
  if (scene.sale > 0) scene.sale--;
  state.stats.buys++;
  return true;
}

/** Покупает строку несколько раз подряд, на сколько хватит. Возвращает, сколько вышло. */
export function buyMany(state: GameState, index: number, row: RowDef, times: number): number {
  let bought = 0;
  while (bought < times && buy(state, index, row)) bought++;
  return bought;
}

const PERMANENT: BonusId[] = ['more', 'quote', 'record'];
const INSTANT: BonusId[] = ['nezlamnist', 'hidnist', 'tranche', 'rush', 'sale'];

/** Есть ли от бонуса толк прямо сейчас. */
function useful(state: GameState, index: number, id: BonusId): boolean {
  switch (id) {
    case 'quote': return level(sceneAt(state, index), 'auto') > 0;
    // Герои до телемарафона про гідність не говорят. А пока её почти нет, рекорд достался бы даром.
    case 'record': return index >= sourceOf('hidnist') && state.hidnist >= B.SHAME_ENDS_AT;
    case 'nezlamnist': return pointsOpen(state, id) && nextNeed(state, id) > 0;
    case 'hidnist': return index >= sourceOf('hidnist') && nextNeed(state, 'hidnist') > 0;
    default: return true;
  }
}

/** Готовит варианты бонуса, если заполненная шкала ждёт. Среди них всегда есть
 *  один постоянный и один на очки или время. */
export function makeOffer(state: GameState, index: number, random: Random): boolean {
  const scene = sceneAt(state, index);
  if (scene.offer) return true;
  if (pendingBonuses(state, index) === 0) return false;

  const take = (pool: BonusId[]) => pool.splice(Math.floor(random() * pool.length), 1)[0]!;
  const permanent = PERMANENT.filter((id) => useful(state, index, id));
  const instant = INSTANT.filter((id) => useful(state, index, id));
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
    case 'record': scene.record++; state.hidnist *= 1 - B.BONUS_RECORD_COST; break;
    case 'rush': scene.rush += bonusSize(B.BONUS_RUSH_SECONDS, index); break;
    case 'sale': scene.sale += bonusSize(B.BONUS_SALE_BUYS, index); break;
    case 'tranche': earn(state, offer.tranche); break;
    case 'nezlamnist': case 'hidnist': state[id] += pointsBonus(state, index, id); break;
  }
  return true;
}

/** Сколько очков даёт бонус этого героя: доля от ближайшей цели, которой они нужны. */
export const pointsBonus = (state: GameState, index: number, id: Points) =>
  Math.round(nextNeed(state, id) * bonusSize(id === 'hidnist' ? B.BONUS_HIDNIST_SHARE : B.BONUS_NEZLAMNIST_SHARE, index));

/** Что усиливает и нового героя с первого же клика: круг и медали. */
const forever = (state: GameState) => B.SEASON_MULT[state.season]! * (1 + B.MEDAL_MULT * state.medals.length);

/** Что игрок получает при переходе. Считается до него, показывается на завесе. */
export function openingSummary(state: GameState) {
  const i = lastScene(state);
  let levels = 0;
  for (const scene of state.scenes) {
    for (const value of Object.values(scene.levels)) levels += value;
  }
  // Временные усиления в сравнение не входят: у нового героя они такие же.
  const oldClick = force(state, i) / boost(state);
  return {
    oldClick,
    /** Во сколько раз первый клик нового героя сильнее последнего клика прошлого. */
    times: (B.UNIT_STEP * (1 + B.LEGACY_PER_LEVEL * levels) * forever(state)) / oldClick,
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

/** Шаг области на карте. В отличие от новой сцены, платит и очками, а сдача остаётся.
 *  Возвращает, какой шаг сделан. После последнего область дома. */
export function takeStep(state: GameState): B.StepId | null {
  if (!canTakeStep(state)) return null;
  const cost = goalCost(state)!;
  const { id } = B.STEPS[state.step]!;
  state.balance -= cost.price * unit(lastScene(state));
  state.nezlamnist -= cost.nezlamnist ?? 0;
  state.hidnist -= cost.hidnist ?? 0;
  state.step++;
  if (state.step === B.STEPS.length) { state.step = 0; state.regions++; }
  if (!goalCost(state)) state.stats.finishedAt = state.stats.seconds;
  return id;
}

/** Поймал то, что летело мимо. */
export function catchIt(state: GameState): void {
  state.timers.caught = B.CATCH.seconds;
  state.stats.caught++;
}
