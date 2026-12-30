// Всё, что меняет состояние: клик, время, покупка, бонус, переход.
// Случайность приходит снаружи, поэтому бот и тесты повторяемы.
import * as B from '../data/balance.ts';
import type { RowDef } from '../data/scenes.ts';
import { addCase, repealLaw, tickCases } from './cases.ts';
import { earn } from './earn.ts';
import {
  autoIncome, bonusSize, boost, canBuy, canOpenNext, canTakeStep, clickForce, critChance, force, goalCost, hidnistRate, isMap,
  makers, nextNeed, nezlamnistRate, pendingBonuses, pointsOpen, price, sourceOf, totalAuto, unit, wearStage, worn, type Points,
} from './economy.ts';
import {
  lastScene, level, newScene, sceneAt, sceneDef, type BonusId, type GameState,
} from './state.ts';

export type Random = () => number;

/** Обычный доход, клики и автофарм: попадает и в счёт последней минуты. */
function income(state: GameState, amount: number, shown = amount): void {
  earn(state, amount, shown);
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
 *  а «клики ×3» ждут: кликать в это время нельзя. own: новый герой только вышел, стрелку двигает он сам. */
export function tick(state: GameState, dt: number, choosing = false, own = false): void {
  state.minute *= Math.exp(-dt / B.BONUS_TRANCHE_SECONDS);
  const i = lastScene(state);
  const all = totalAuto(state);
  income(state, all * dt, (own ? autoIncome(state, i) * unit(i) : all) * dt);
  state.stats.seconds += dt;
  state.nezlamnist += nezlamnistRate(state) * dt;
  feedHidnist(state, dt);
  tickCases(state, dt);
  if (!choosing) {
    state.still += dt;
    state.stats.still = Math.max(state.stats.still, state.still);
    unwind(state, dt);
  }
  reveal(state);
}

/** Временное у героев: «клики ×3» и свежий ремонт. */
function unwind(state: GameState, dt: number): void {
  for (const scene of state.scenes) {
    scene.rush = Math.max(0, scene.rush - dt);
    scene.fresh = Math.max(0, scene.fresh - dt);
  }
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
  unwind(state, seconds);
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
  if (row.kind === 'concern') state.stats.worriedAt = state.stats.seconds;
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

/** Первая группа — сила самого героя, вторая — очки, деньги и всё, что на время. */
const STRONGER: BonusId[] = ['more', 'quote', 'record'];
const OTHER: BonusId[] = ['nezlamnist', 'hidnist', 'tranche', 'rush', 'sale'];
/** Кот ходит с того героя, у которого появились первые очки: раньше скидывать со стола почти нечего. */
export const CAT_FROM = sourceOf('nezlamnist');

/** Есть ли от бонуса толк прямо сейчас. */
function useful(state: GameState, index: number, id: BonusId): boolean {
  switch (id) {
    case 'quote': return level(sceneAt(state, index), 'auto') > 0;
    // Герои до телемарафона про гідність не говорят. А пока её почти нет, рекорд достался бы даром.
    case 'record': return index >= sourceOf('hidnist') && state.hidnist >= B.SHAME_ENDS_AT;
    // Ускорять можно только то, что уже капает: без пунктов и волонтеров прибавка ничего не даёт.
    case 'nezlamnist': return nextNeed(state, id) > 0 && makers(state, id) > 0;
    case 'hidnist': return index >= sourceOf(id) && nextNeed(state, id) > 0 && makers(state, id) > 0;
    default: return true;
  }
}

/** Готовит варианты бонуса, если заполненная шкала ждёт. Среди них всегда есть
 *  один на силу героя и один из другой группы. */
export function makeOffer(state: GameState, index: number, random: Random): boolean {
  const scene = sceneAt(state, index);
  if (scene.offer) return true;
  if (pendingBonuses(state, index) === 0) return false;

  const take = (pool: BonusId[]) => pool.splice(Math.floor(random() * pool.length), 1)[0]!;
  const stronger = STRONGER.filter((id) => useful(state, index, id));
  const other = OTHER.filter((id) => useful(state, index, id));
  // Мест в окне три. Кот попадается в rare раз реже, чем в среднем любая из остальных карточек.
  const cat = index < CAT_FROM ? 0 : 3 / (B.CAT.rare * (stronger.length + other.length) + 1);
  const options = [take(stronger), take(other)];
  if (state.offersTaken >= B.SMALL_OFFERS) options.push(random() < cat ? 'cat' : take([...stronger, ...other]));
  options.sort(() => random() - 0.5);

  scene.offer = { options, tranche: state.minute * bonusSize(B.BONUS_TRANCHE_SHARE, index) };
  return true;
}

/** Что бывает у кота. Четыре вида выпадают поровну, а какие именно очки, решается потом. */
export type LootKind = 'click' | 'auto' | Points | 'power';
const LOOT: LootKind[][] = [['click'], ['auto'], ['nezlamnist', 'hidnist'], ['power']];
/** Что кот принёс или скинул. size — сколько на самом деле: уровней строки, очков или единиц сцены. */
export interface Loot { good: boolean; kind: LootKind; size: number }

/** Может ли кот это принести, а если не good, то есть ли что скидывать. */
function handy(state: GameState, index: number, kind: LootKind, good: boolean): boolean {
  switch (kind) {
    case 'click': case 'auto': return good || level(sceneAt(state, index), kind) > 0;
    // Последняя минута бывает пустой: только что вернулись в игру.
    case 'power': return state.minute >= unit(index) && (good || state.balance >= unit(index));
    default: return pointsOpen(state, kind) && index >= sourceOf(kind) && nextNeed(state, kind) > 0 && (good || state[kind] >= 1);
  }
}

/** Мешок открыт. Сначала решается, удача ли это, потом что именно и сколько. Терять нечего — кот что-нибудь приносит. */
function openBag(state: GameState, index: number, random: Random): Loot {
  const pick = <V>(list: readonly V[]) => list[Math.floor(random() * list.length)]!;
  const inBag = (good: boolean) => LOOT.map((kinds) => kinds.filter((kind) => handy(state, index, kind, good))).filter(({ length }) => length);
  const losses = random() < B.CAT.good ? [] : inBag(false);
  const good = !losses.length;
  const kind = pick(pick(good ? inBag(true) : losses));
  let luck = random();
  const { levels, points, minutes } = B.CAT.sizes.find(({ chance }) => (luck -= chance) < 0) ?? B.CAT.sizes[0];
  switch (kind) {
    case 'click': case 'auto': {
      const scene = sceneAt(state, index);
      const had = level(scene, kind);
      const size = good ? levels : Math.min(levels, had);
      scene.levels[kind] = had + (good ? size : -size);
      if (!scene.seen.includes(kind)) scene.seen.push(kind);
      return { good, kind, size };
    }
    case 'power': {
      const amount = good ? state.minute * minutes : Math.min(state.minute * minutes, state.balance);
      if (good) earn(state, amount); else state.balance -= amount;
      return { good, kind, size: amount / unit(index) };
    }
    default: {
      const size = good ? points : Math.min(points, state[kind]);
      state[kind] += good ? size : -size;
      return { good, kind, size };
    }
  }
}

/** Игрок выбрал бонус: он применяется, шкала сдвигается, прибор стареет. null — такого не предлагали.
 *  loot — что сделал кот, если выбрали его. */
export function takeBonus(state: GameState, index: number, id: BonusId, random: Random): { loot: Loot | null } | null {
  const scene = sceneAt(state, index);
  const { offer } = scene;
  if (!offer?.options.includes(id)) return null;
  scene.offer = null;
  scene.shifts++;
  state.offersTaken++;
  let loot: Loot | null = null;
  switch (id) {
    case 'cat': loot = openBag(state, index, random); break;
    case 'more': case 'quote': case 'nezlamnist': case 'hidnist': scene[id]++; break;
    case 'record': scene.record++; state.hidnist *= 1 - B.BONUS_RECORD_COST; break;
    case 'rush': scene.rush += bonusSize(B.BONUS_RUSH_SECONDS, index); break;
    case 'sale': scene.sale += bonusSize(B.BONUS_SALE_BUYS, index); break;
    case 'tranche': earn(state, offer.tranche); break;
  }
  age(state, index);
  return { loot };
}

/** Каждый сдвиг шкалы бьёт по прибору. С новой стадией ремонт дорожает. */
export function age(state: GameState, index: number): void {
  const scene = sceneAt(state, index);
  const stage = wearStage(scene);
  scene.wear++;
  if (wearStage(scene) > stage) scene.fix = repairPrice(state, index);
}

/** Во что обойдётся ремонт на этой стадии, в потугах: доход за столько-то секунд. После паузы последняя минута пуста,
 *  поэтому не меньше автофарма, а пока нет и его — не меньше клика в секунду. */
const repairPrice = (state: GameState, index: number) =>
  Math.max(state.minute / B.BONUS_TRANCHE_SECONDS, totalAuto(state), force(state, index) * unit(index))
    * B.REPAIR.seconds[wearStage(sceneAt(state, index)) - 1]!;

export const canRepair = (state: GameState, index: number) => {
  const scene = sceneAt(state, index);
  return wearStage(scene) > 0 && state.balance >= scene.fix;
};

/** Ремонт: прибор снова как новый, только с ещё одной заплаткой, и клики недолго вдвое сильнее. */
export function repair(state: GameState, index: number): boolean {
  if (!canRepair(state, index)) return false;
  const scene = sceneAt(state, index);
  state.balance -= scene.fix;
  scene.wear = scene.fix = 0;
  scene.repairs++;
  scene.fresh = B.REPAIR.lasts;
  return true;
}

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
    // Пройденному герою разбитый прибор уже не мешает.
    auto: autoIncome(state, i) / worn(state, i),
    legacy: B.LEGACY_PER_LEVEL * levels,
    seconds: state.stats.seconds - (state.stats.openedAt[i] ?? 0),
  };
}

/** «Відкрити …»: забирает весь баланс, новый герой начинает с нуля. sure — миниигра уже пройдена: пока в неё играли,
 *  гідність могла подтаять, но обещанное не отнимаем. */
export function openNext(state: GameState, sure = false): boolean {
  if (sure ? isMap(lastScene(state)) : !canOpenNext(state)) return false;
  state.balance = 0;
  state.scenes.push(newScene());
  state.view = lastScene(state);
  state.minute = 0;
  state.stats.openedAt.push(state.stats.seconds);
  return true;
}

/** Шаг области на карте. В отличие от новой сцены, платит и очками, а сдача остаётся.
 *  Возвращает, какой шаг сделан. После последнего область дома. sure — как у openNext: счёт за беседку мог прийти посреди миниигры. */
export function takeStep(state: GameState, sure = false): B.StepId | null {
  const cost = goalCost(state);
  if (!cost || !isMap(lastScene(state)) || !(sure || canTakeStep(state))) return null;
  const { id } = B.STEPS[state.step]!;
  state.balance = Math.max(0, state.balance - cost.price * unit(lastScene(state)));
  state.nezlamnist = Math.max(0, state.nezlamnist - (cost.nezlamnist ?? 0));
  state.hidnist = Math.max(0, state.hidnist - (cost.hidnist ?? 0));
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
