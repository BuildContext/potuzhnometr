// «Стіна»: столбики из кирпичей. Касание кладёт кирпич на свой столбик, а если к нему тянется рука — бьёт по руке.
// Чужие уносят верхний кирпич, свой в рукавице кладёт. Надо достроить все столбики до конца срока.
import { WALL } from '../../data/balance.ts';
import type { Random } from '../actions.ts';

/** suit уносит, rich уносит и сдаётся только со второго удара, mason — свой, кладёт. */
export type HandKind = 'suit' | 'rich' | 'mason';
/** Тянется вниз, взялась, несёт вверх, получила по пальцам. */
export type HandStage = 'down' | 'hold' | 'up' | 'ouch';
export interface Hand { id: number; kind: HandKind; col: number; stage: HandStage; time: number; hits: number; brick: boolean }

export interface Wall {
  /** Сколько кирпичей в каждом столбике. */
  cols: number[];
  hands: Hand[];
  time: number;
  /** Когда сдавать стену. */
  due: number;
  /** Когда вылезет следующая рука и какая она по счёту. */
  next: number;
  count: number;
  /** Сколько кирпичей под рукой и когда привезут ещё один. */
  stock: number;
  fresh: number;
  /** Через сколько секунд подвозят кирпич. */
  supply: number;
  /** Во сколько раз руки медленнее: после каждого пожара и у курсора. */
  slow: number;
  /** До какого slow жалеют курсор: каждый украденный кирпич чуть притормаживает руки. 0 — палец, его не жалеют. */
  mercy: number;
}

export const FULL = WALL.cols * WALL.rows;
export const laid = ({ cols }: Wall): number => cols.reduce((sum, n) => sum + n, 0);
/** Готовность, как её пишут в отчёте: 18 из 35 — это 51,4%. */
export const percent = (wall: Wall): number => Math.round((laid(wall) / FULL) * 1000) / 10;

/** cursor — целятся мышью или тачпадом. Палец сразу там, где надо, а курсору ещё ехать, поэтому всё идёт спокойнее. */
export function newWall(random: Random, ease = 0, cursor = false): Wall {
  const cols = Array.from({ length: WALL.cols }, () => Math.floor(WALL.start / WALL.cols));
  // Лишние кирпичи — по одному на разные столбики.
  const order = cols.map((_, i) => ({ i, key: random() })).sort((a, b) => a.key - b.key);
  for (let n = 0; n < WALL.start % WALL.cols; n++) cols[order[n]!.i]!++;
  const pace = cursor ? WALL.cursor.pace : 1;
  const slow = (1 + WALL.easier * ease) * pace;
  const supply = WALL.supply * pace;
  return { cols, hands: [], time: 0, due: WALL.seconds * slow, next: WALL.first, count: 0, stock: WALL.stock, fresh: supply, supply, slow, mercy: cursor ? slow * WALL.cursor.most : 0 };
}

/** Сколько длится каждый шаг руки. К концу срока чужие проворнее, свой не торопится. */
const span = (wall: Wall, { stage, kind }: Hand): number => {
  if (stage === 'ouch') return WALL.ouch;
  const hurry = kind === 'mason' ? 1.15 : 1 - WALL.hurry * Math.min(1, wall.time / WALL.seconds);
  return WALL.hand[stage] * hurry * wall.slow;
};

/** Где середина кирпича в столбике, в столбиках от левого края: нечётные ряды сдвинуты на полкирпича. */
export const spot = (col: number, row: number): number => col + 0.5 + (row % 2 ? 0.5 : 0);
/** За какой ряд взялась рука. С кирпичом — тот, откуда он или куда ляжет, без него — самый верхний. */
export const rowOf = (wall: Wall, { col, brick }: Hand): number => Math.max(0, wall.cols[col]! - (brick ? 0 : 1));

/** Что сделает курсор в точке at (в столбиках от левого края): ударит по чужой руке рядом, по своей — только прямо над ней, или положит
 *  кирпич на место под собой. null — здесь стена уже до верха. */
export function aim(wall: Wall, at: number): { col: number; hand: Hand | null } | null {
  const live = wall.hands.filter(({ stage }) => stage !== 'ouch').map((hand) => ({ hand, off: Math.abs(spot(hand.col, rowOf(wall, hand)) - at) })).sort((a, b) => a.off - b.off);
  const hand = (live.find((one) => one.hand.kind !== 'mason' && one.off < WALL.cursor.near) ?? live.find(({ off }) => off < 0.5))?.hand;
  if (hand) return { col: hand.col, hand };
  const free = wall.cols.map((n, col) => ({ col, off: n < WALL.rows && !live.some((one) => one.hand.col === col) ? Math.abs(spot(col, n) - at) : Infinity })).reduce((a, b) => (b.off < a.off ? b : a));
  return free.off < WALL.cursor.side ? { col: free.col, hand: null } : null;
}

/** Касание столбика: ударил, отскочил от недоторканного, прогнал своего, положил кирпич, а положить нечего (empty) или некуда (null). */
export type Tap = { did: 'slap' | 'shield' | 'friend'; hand: Hand } | { did: 'lay' } | { did: 'empty' } | null;

export function tapWall(wall: Wall, col: number): Tap {
  const hand = wall.hands.find((one) => one.col === col && one.stage !== 'ouch');
  if (hand) {
    hand.hits++;
    if (hand.kind === 'rich' && hand.hits < 2) return { did: 'shield', hand };
    // Чужой роняет кирпич на место, свой уносит то, что нёс.
    if (hand.kind !== 'mason' && hand.brick) wall.cols[col]!++;
    hand.brick = false;
    hand.stage = 'ouch';
    hand.time = 0;
    return { did: hand.kind === 'mason' ? 'friend' : 'slap', hand };
  }
  if (wall.cols[col]! >= WALL.rows) return null;
  if (!wall.stock) return { did: 'empty' };
  wall.cols[col]!++;
  wall.stock--;
  return { did: 'lay' };
}

/** Кому и куда тянуться: чужой — к столбику с кирпичом, свой — где есть место. Две руки в один столбик не лезут. */
function reach(wall: Wall, random: Random): Hand | null {
  const roll = random();
  const kind: HandKind = wall.count > 1 && roll < WALL.mason ? 'mason' : wall.count > 2 && roll > 1 - WALL.rich ? 'rich' : 'suit';
  const free = wall.cols.flatMap((n, i) => (wall.hands.some(({ col }) => col === i) || (kind === 'mason' ? n >= WALL.rows : n < 1) ? [] : [i]));
  if (!free.length) return null;
  return { id: wall.count, kind, col: free[Math.floor(random() * free.length)]!, stage: 'down', time: 0, hits: 0, brick: kind === 'mason' };
}

/** Прошло dt секунд. took — у каких столбиков только что утащили кирпич, gave — куда положил свой. */
export function tickWall(wall: Wall, dt: number, random: Random): { took: number[]; gave: number[]; end: 'won' | 'late' | null } {
  const took: number[] = [], gave: number[] = [];
  wall.time += dt;
  // Полный поддон не пополняют, и свой срок он ждёт заново.
  if (wall.stock >= WALL.stock) wall.fresh = wall.time + wall.supply;
  else if (wall.time >= wall.fresh) { wall.stock++; wall.fresh += wall.supply; }
  if (wall.time >= wall.next) {
    const hand = reach(wall, random);
    if (hand) wall.hands.push(hand);
    wall.count++;
    const share = Math.min(1, wall.time / WALL.seconds);
    wall.next = wall.time + (WALL.every[0] + (WALL.every[1] - WALL.every[0]) * share) * (0.8 + random() * 0.4) * wall.slow;
  }
  for (const hand of wall.hands) {
    hand.time += dt;
    if (hand.time < span(wall, hand)) continue;
    hand.time = 0;
    if (hand.stage === 'down') hand.stage = 'hold';
    else if (hand.stage === 'hold') {
      hand.stage = 'up';
      if (hand.kind === 'mason') {
        hand.brick = false;
        if (wall.cols[hand.col]! < WALL.rows) { wall.cols[hand.col]!++; gave.push(hand.col); }
      } else if (wall.cols[hand.col]! > 0) { hand.brick = true; wall.cols[hand.col]!--; took.push(hand.col); }
    } else hand.time = Infinity;
  }
  wall.hands = wall.hands.filter(({ time }) => time !== Infinity);
  if (took.length && wall.slow < wall.mercy) wall.slow = Math.min(wall.mercy, wall.slow * WALL.cursor.pity);
  return { took, gave, end: laid(wall) >= FULL ? 'won' : wall.time >= wall.due ? 'late' : null };
}

/** Срок прошёл, а стена стоит: дают ещё немного, на каждый недостающий кирпич. */
export function extend(wall: Wall): void {
  wall.hands = [];
  wall.next = wall.time + WALL.first;
  wall.due = wall.time + (WALL.again + WALL.each * (FULL - laid(wall))) * wall.slow;
}
