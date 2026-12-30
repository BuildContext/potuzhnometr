// Формулы из раздела 6 плана. Только чтение состояния, никаких изменений.
import * as B from '../data/balance.ts';
import { isFolder, SCENES, type Cost, type RowDef } from '../data/scenes.ts';
import { lastScene, level, sceneAt, sceneDef, type GameState, type SceneState } from './state.ts';

export type Points = 'nezlamnist' | 'hidnist';
/** Какая строка прокачки приносит эти очки. */
export const MAKERS = { nezlamnist: 'point', hidnist: 'volunteer' } as const;

/** Сколько потуг в единице сцены. */
export const unit = (index: number) => B.UNIT_STEP ** index;

/** Бонус этого героя: чем он дальше, тем немного больше. */
export const bonusSize = ({ base, step }: { base: number; step: number }, index: number) => base + step * index;

/** Уровни, купленные у всех других героев. */
export function legacyLevels(state: GameState, index: number): number {
  let sum = 0;
  state.scenes.forEach((scene, i) => {
    if (i === index) return;
    for (const value of Object.values(scene.levels)) sum += value;
  });
  return sum;
}

/** Карта — последняя сцена: у неё нет следующей, вместо этого области. */
export const isMap = (index: number) => sceneDef(index).next === null;

/** Сцена с папками и сцена с траншами: на них действуют плёнки и рычаги. */
export const FOLDER_SCENE = SCENES.findIndex(({ rows }) => rows.some((row) => isFolder(row.kind)));
const PARTNERS = SCENES.findIndex(({ id }) => id === 'partners');

/** Міндіч сидит у себя, пока не довезёт кофе до Монако. Довёз — открылась карта, а за шлагбаумом осталось кресло с табличкой. */
export const hasLeft = (state: GameState) => state.scenes.length > FOLDER_SCENE + 1;

/** Папки, которые ещё при деле. За арестованные уже не платят. */
export const heldCases = (state: GameState) => state.cases.items.filter((item) => item.status !== 'seized');

/** Кто к кому может прийти: номера сцен. */
const VISITS = SCENES.flatMap(({ guest }, host) => (guest ? [{ host, from: SCENES.findIndex(({ id }) => id === guest) }] : []));

/** Кто сейчас в гостях у этой сцены. −1 — никого не звали. */
export const guestOf = (state: GameState, host: number) =>
  state.scenes[host] && level(state.scenes[host], 'guest') > 0 ? VISITS.find((visit) => visit.host === host)!.from : -1;

/** Герой в гостях или с гостем фармит чаще. Если и то и другое, прибавки перемножаются. */
export const visitMult = (state: GameState, index: number) => VISITS.reduce((mult, { host, from }) =>
  mult * ((host === index || from === index) && guestOf(state, host) >= 0 ? B.GUEST_MULT : 1), 1);

/** Временные усиления на всех сценах: события, найденные мины, «Хімпром», Конституція на паузі. */
export function boost({ timers }: GameState): number {
  return (timers.victory > 0 ? B.NEWS.mult : 1)
    * (timers.shashlyk > 0 ? B.SHASHLYK.mult : 1)
    * (timers.sapper > 0 ? B.FIELD.mult : 1)
    * (timers.himprom > 0 ? B.HIMPROM.mult : 1)
    * (timers.pause > 0 ? B.PAUSE.mult : 1);
}

/** Сколько куплено того, что приносит эти очки: пунктов или волонтеров. */
export const makers = (state: GameState, points: Points) =>
  state.scenes.reduce((sum, scene) => sum + level(scene, MAKERS[points]), 0);

/** Во сколько раз быстрее эти очки прибывают: каждый взятый бонус навсегда, чей бы он ни был. */
export const pointsBoost = (state: GameState, points: Points) =>
  1 + B.BONUS_POINTS.rate * state.scenes.reduce((sum, scene) => sum + scene[points], 0);

/** Незламність смягчает потери: доля, которая остаётся от удара. */
export const soften = (state: GameState) => 1 / (1 + B.SOFTEN_PER_POINT * makers(state, 'nezlamnist'));

/** Насколько побит прибор: 0 — целый, 3 — ледве дише. */
export const wearStage = (scene: SceneState) => Math.min(B.REPAIR.seconds.length, Math.floor(scene.wear / B.WEAR.every));

/** Разбитый прибор тянет вниз только нынешнего героя: прошлых чинить не заставляем. */
export const worn = (state: GameState, index: number) =>
  isLast(state, index) && wearStage(sceneAt(state, index)) === B.REPAIR.seconds.length ? 1 - B.WEAR.loss : 1;

/** Сила сцены: сколько единиц сцены даёт один обычный клик. */
export function force(state: GameState, index: number): number {
  const scene = sceneAt(state, index);
  return (1 + level(scene, 'click'))
    * B.DASH_MULT ** level(scene, 'dash')
    * B.SHIFT_MULT ** scene.shifts
    * (1 + B.BONUS_MORE * scene.more + bonusSize(B.BONUS_RECORD, index) * scene.record + B.BONUS_POINTS.side * scene.hidnist)
    * (1 + B.LEGACY_PER_LEVEL * legacyLevels(state, index))
    * (isMap(index) ? B.REGION_MULT ** (state.regions + state.step / B.STEPS.length) : 1)
    * (1 + B.MEDAL_MULT * state.medals.length)
    * B.SEASON_MULT[state.season]!
    * (index === FOLDER_SCENE ? heldCases(state).reduce((mult, { kind }) => mult * B.FOLDERS[kind].mult, 1) : 1)
    * boost(state)
    * (state.shame && sceneDef(index).needsHidnist ? B.SHAME_SHARE : 1);
}

/** Сила клика рукой, с учётом того, что на время: бонуса «клики ×3», свежего ремонта и пойманного на лету. */
export function clickForce(state: GameState, index: number): number {
  const { rush, fresh } = sceneAt(state, index);
  return force(state, index) * worn(state, index)
    * (rush > 0 ? B.BONUS_RUSH_MULT : 1)
    * (fresh > 0 ? B.REPAIR.mult : 1)
    * (state.timers.caught > 0 ? B.CATCH.mult : 1);
}

export const critChance = (state: GameState, index: number) =>
  B.CRIT_CHANCE_PER_LEVEL * level(sceneAt(state, index), 'crit');

/** Сколько раз в секунду герой кликает сам. */
export function autoRate(state: GameState, index: number): number {
  const scene = sceneAt(state, index);
  const lvl = level(scene, 'auto');
  // Партнёры на закон отвечают просто: транши стоят.
  if (lvl === 0 || (state.levers.law > 0 && index === PARTNERS)) return 0;
  return (B.AUTO_RATE_BASE + B.AUTO_RATE_PER_LEVEL * lvl)
    * (1 + bonusSize(B.BONUS_QUOTE, index) * scene.quote + B.BONUS_POINTS.side * scene.nezlamnist)
    * worn(state, index)
    * visitMult(state, index)
    * (state.timers.blackout > 0 ? 1 - B.BLACKOUT.loss * soften(state) : 1);
}

/** Автофарм сцены, единиц сцены в секунду. */
export const autoIncome = (state: GameState, index: number) =>
  autoRate(state, index) * force(state, index);

/** Автофарм всех открытых сцен, потуг в секунду. */
export function totalAuto(state: GameState): number {
  let sum = 0;
  for (let i = 0; i < state.scenes.length; i++) sum += autoIncome(state, i) * unit(i);
  return sum;
}

/** Сколько гідності в секунду съедает одна строка этой сцены. Папки считаются отдельно. */
export function appetite(state: GameState, index: number, row: RowDef): number {
  const scene = sceneAt(state, index);
  if (!row.eats || isFolder(row.kind) || level(scene, 'support') > 0) return 0;
  return row.eats * level(scene, row.kind) * (level(scene, 'bodycam') > 0 ? B.BODYCAM_LEAVES : 1);
}

const volunteers = (state: GameState) =>
  makers(state, 'hidnist') * B.VOLUNTEER_HIDNIST_PER_SEC * pointsBoost(state, 'hidnist');

/** Сколько гідності в секунду уносят папки: каждая свою долю, «монтаж» — двойную. */
export const foldersEat = (state: GameState) => volunteers(state) * B.FOLDER_EATS
  * heldCases(state).reduce((sum, { status }) => sum + (status === 'montage' ? B.MONTAGE_EATS : 1), 0);

/** Гідність в секунду: волонтеры приносят, каналы, бусы, папки и картонки едят. Может быть меньше нуля.
 *  Пока Конституція на паузі, она стоит на месте. */
export function hidnistRate(state: GameState): number {
  if (state.timers.pause > 0) return 0;
  let sum = volunteers(state) - foldersEat(state) - (state.levers.law > 0 ? B.LAW.eats : 0);
  state.scenes.forEach((_, i) => {
    for (const row of sceneDef(i).rows) sum -= appetite(state, i, row);
  });
  return sum;
}

export const nezlamnistRate = (state: GameState) =>
  makers(state, 'nezlamnist') * B.POINT_NEZLAMNIST_PER_SEC * pointsBoost(state, 'nezlamnist');

/** Какая сцена приносит эти очки. */
export const sourceOf = (points: Points) =>
  SCENES.findIndex(({ rows }) => rows.some((row) => row.kind === MAKERS[points]));

/** Очки появляются на экране вместе с ней. */
export const pointsOpen = (state: GameState, points: Points) => state.scenes.length > sourceOf(points);

export const maxLevel = (row: RowDef) =>
  'list' in row.price ? row.price.list.length : row.price.max ?? Infinity;

/** Сколько стоит уровень lvl этой строки. sale — действует ли скидка. */
function priceOf(index: number, row: RowDef, lvl: number, sale: boolean): number {
  if (lvl >= maxLevel(row)) return Infinity;
  const base = 'list' in row.price
    ? row.price.list[lvl]!
    : row.price.base * row.price.growth ** lvl;
  return Math.ceil(base * B.SCENE_PRICE_MULT[sceneDef(index).id] * (sale ? 1 - B.BONUS_SALE_OFF : 1));
}

/** Цена следующего уровня в единицах сцены, целое число. */
export function price(state: GameState, index: number, row: RowDef): number {
  const scene = sceneAt(state, index);
  return priceOf(index, row, level(scene, row.kind), scene.sale > 0);
}

export const canBuy = (state: GameState, index: number, row: RowDef) =>
  state.balance >= price(state, index, row) * unit(index);

/** Сколько раз подряд хватит на эту строку и сколько это стоит в единицах сцены.
 *  Каждый следующий уровень дороже, а скидка может кончиться на полпути. */
export function bulk(state: GameState, index: number, row: RowDef): { times: number; cost: number } {
  const scene = sceneAt(state, index);
  const have = state.balance / unit(index);
  const lvl = level(scene, row.kind);
  let [times, cost] = [0, 0];
  for (;;) {
    const next = cost + priceOf(index, row, lvl + times, scene.sale > times);
    // Бесконечность — уровни кончились. Прибавка меньше точности числа — дальше считать нечего.
    if (!(next <= have) || next === cost) return { times, cost };
    cost = next;
    times++;
  }
}

/** Есть ли герою что купить. Для точки под портретом. */
export const hasSomethingToBuy = (state: GameState, index: number) =>
  sceneDef(index).rows.some((row) =>
    sceneAt(state, index).seen.includes(row.kind) && canBuy(state, index, row));

export const isLast = (state: GameState, index: number) => index === lastScene(state);

/** Ближайшая цель: следующая сцена, а на карте следующий шаг области. null — карта пройдена. */
export const goalCost = (state: GameState): Cost | null =>
  sceneDef(lastScene(state)).next ?? stepCost(state.regions, state.step);

/** Чего стоит шаг области. */
export function stepCost(region: number, step: number): Cost | null {
  const whole = B.REGIONS[region];
  const part = B.STEPS[step];
  if (!whole || !part) return null;
  return { price: Math.round(whole.price * part.price), nezlamnist: whole.nezlamnist * part.nezlamnist, hidnist: whole.hidnist * part.hidnist };
}

/** Хватает ли на цель всех очков. */
export function canReachGoal(state: GameState): boolean {
  const cost = goalCost(state);
  return !!cost
    && state.balance >= cost.price * unit(lastScene(state))
    && state.nezlamnist >= (cost.nezlamnist ?? 0)
    && state.hidnist >= (cost.hidnist ?? 0);
}

export const canOpenNext = (state: GameState) => !isMap(lastScene(state)) && canReachGoal(state);
export const canTakeStep = (state: GameState) => isMap(lastScene(state)) && canReachGoal(state);

/** Сколько этих очков попросит ближайшая цель, которой они вообще нужны. 0 — больше никакая. */
export function nextNeed(state: GameState, kind: Points): number {
  for (let i = lastScene(state); i < SCENES.length; i++) {
    const need = SCENES[i]!.next?.[kind];
    if (need) return need;
  }
  // Эти очки у нынешней области уже взяли: дальше их попросит следующая.
  const paid = B.STEPS.slice(0, state.step).some((step) => step[kind] > 0);
  return B.REGIONS[state.regions + (paid ? 1 : 0)]?.[kind] ?? 0;
}

/** Верхняя отметка шкалы номер n: 100, 250, 1000, 2500… */
export function scaleTop(n: number, index: number): number {
  const marks = isMap(index) ? B.SCALE_MARKS_MAP : B.SCALE_MARKS;
  return B.SCALE_FIRST * 10 ** Math.floor(n / marks.length) * marks[n % marks.length]!;
}

/** Шкала, которую сейчас показывает прибор: от прошлой отметки до следующей. */
export const scaleRange = (shifts: number, index: number): [number, number] =>
  [shifts === 0 ? 0 : scaleTop(shifts - 1, index), scaleTop(shifts, index)];

/** Сколько заполненных шкал ждут выбора бонуса. */
export function pendingBonuses(state: GameState, index: number): number {
  const scene = sceneAt(state, index);
  const earned = scene.earned / unit(index);
  let filled = scene.shifts;
  while (earned >= scaleTop(filled, index)) filled++;
  return filled - scene.shifts;
}

/** Положение стрелки от 0 до 1. */
export function needle(state: GameState, index: number): number {
  const scene = sceneAt(state, index);
  if (!isLast(state, index)) return 1;
  const [from, to] = scaleRange(scene.shifts, index);
  return Math.min(1, Math.max(0, (scene.earned / unit(index) - from) / (to - from)));
}
