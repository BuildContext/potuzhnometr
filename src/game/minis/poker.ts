// «Мініпокер»: свои три карты видно сразу, его лежат рубашкой вверх. «Відкрити» — сравнить, «Пас» — отдать фишку и ждать новых.
// Решает не удача, а он сам: кричит — у него пусто, говорит спокойно — пара, почти молчит — флеш или стріт.
import { POKER } from '../../data/balance.ts';
import type { Random } from '../actions.ts';

/** rank — от 2 до 14, туз старший. suit — 0…3. */
export interface PlayingCard { rank: number; suit: number }
/** От слабой к сильной. В трёх картах стріт старше флеша: собрать его труднее. */
export const COMBOS = ['none', 'pair', 'flush', 'straight', 'trips', 'both'] as const;
export type Combo = (typeof COMBOS)[number];
export type Mood = 'loud' | 'plain' | 'quiet';

/** Что собралось и сколько это стоит: у кого score больше, тот и выиграл. top — по какой карте называть. */
export function rate(cards: readonly PlayingCard[]): { combo: Combo; score: number; top: number } {
  const ranks = cards.map(({ rank }) => rank).sort((a, b) => b - a) as [number, number, number];
  const [a, b, c] = ranks;
  const suited = cards.every(({ suit }) => suit === cards[0]!.suit);
  // Туз, двойка, тройка — самый младший стріт.
  const low = a === 14 && b === 3 && c === 2;
  const row = low || (a - b === 1 && b - c === 1);
  const pair = a === b ? a : b === c ? b : 0;
  const combo: Combo = a === b && b === c ? 'trips' : row && suited ? 'both' : row ? 'straight' : suited ? 'flush' : pair ? 'pair' : 'none';
  const order = combo === 'pair' ? [pair, a === b ? c : a, 0] : row ? [low ? 3 : a, 0, 0] : ranks;
  return { combo, score: order.reduce((sum, v) => sum * 15 + v, COMBOS.indexOf(combo)), top: combo === 'pair' ? pair : row && low ? 3 : a };
}

/** Расклад: что у него и что у тебя. open — выгодно ли открывать. */
interface Plan { mood: Mood; his: Combo[]; mine: Combo[]; open: boolean }
export const PLANS = {
  bluff: { mood: 'loud', his: ['none'], mine: ['pair', 'pair', 'none'], open: true },
  trap: { mood: 'quiet', his: ['straight', 'flush'], mine: ['pair', 'none'], open: false },
  even: { mood: 'plain', his: ['pair'], mine: ['flush', 'straight'], open: true },
  low: { mood: 'plain', his: ['pair'], mine: ['none'], open: false },
  brave: { mood: 'quiet', his: ['flush'], mine: ['trips', 'both', 'straight'], open: true },
} as const satisfies Record<string, Plan>;
export type PlanId = keyof typeof PLANS;

export interface Deal { plan: PlanId; mood: Mood; open: boolean; mine: PlayingCard[]; his: PlayingCard[] }

const pick = <T>(random: Random, list: readonly T[]): T => list[Math.floor(random() * list.length)]!;
const shuffle = <T>(random: Random, list: readonly T[]): T[] =>
  list.map((one) => ({ one, key: random() })).sort((a, b) => a.key - b.key).map(({ one }) => one);

/** Три карты с такой комбинацией. from и to — в каких пределах её старшая карта. */
function hand(random: Random, combo: Combo, from = 2, to = 14): PlayingCard[] {
  const any = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  for (;;) {
    const suit = any(0, 3);
    const suits = combo === 'flush' || combo === 'both' ? [suit, suit, suit] : shuffle(random, [0, 1, 2, 3]).slice(0, 3);
    const top = any(from, to);
    const ranks = combo === 'trips' ? [top, top, top]
      : combo === 'pair' ? [top, top, any(2, 14)]
        : combo === 'straight' || combo === 'both' ? [top, top - 1, top - 2]
          : [top, any(2, 14), any(2, 14)];
    const cards = ranks.map((rank, i) => ({ rank, suit: suits[i]! }));
    // Случайный добор мог сложиться во что-то другое, а у флеша — повторить ту же карту.
    if (Math.min(...ranks) < 2 || (combo === 'flush' && new Set(ranks).size < 3)) continue;
    const got = rate(cards);
    if (got.combo === combo && got.top >= from && got.top <= to) return shuffle(random, cards);
  }
}

export function newDeal(random: Random, id: PlanId): Deal {
  const plan: Plan = PLANS[id];
  const same = (a: PlayingCard, b: PlayingCard) => a.rank === b.rank && a.suit === b.suit;
  for (;;) {
    const combo = pick(random, plan.mine);
    // Кричит — старше дамы у него ничего нет, а твоя пустая рука тогда с тузом или королём. В западню зовёт красивая пара.
    const his = hand(random, pick(random, plan.his), 2, id === 'bluff' ? 11 : 14);
    const mine = hand(random, combo, combo === 'none' ? 13 : id === 'trap' ? 10 : 2, 14);
    if (mine.some((card) => his.some((other) => same(card, other)))) continue;
    if (rate(mine).score > rate(his).score === plan.open) return { plan: id, mood: plan.mood, open: plan.open, mine, his };
  }
}

export interface Poker {
  deal: Deal;
  /** Какие расклады впереди. */
  plans: PlanId[];
  count: number;
  wins: number;
  chips: number;
  /** Сколько думают над этой раздачей и сколько на неё дано. */
  time: number;
  limit: number;
  slow: number;
}

/** Первые две раздачи учат: сначала он кричит, потом молчит. Дальше как ляжет, но поровну. */
const FIRST: PlanId[] = ['bluff', 'trap'];
const limitOf = (count: number, slow: number) => (POKER.seconds[0] + (POKER.seconds[1] - POKER.seconds[0]) * Math.min(1, count / 5)) * slow;

export function newPoker(random: Random, ease = 0): Poker {
  const slow = 1 + POKER.easier * ease;
  return { deal: newDeal(random, FIRST[0]!), plans: FIRST.slice(1), count: 0, wins: 0, chips: POKER.chips, time: 0, limit: limitOf(0, slow), slow };
}

export function nextDeal(game: Poker, random: Random): void {
  if (!game.plans.length) {
    const last = game.deal.plan;
    do game.plans = shuffle(random, Object.keys(PLANS) as PlanId[]); while (game.plans[0] === last);
  }
  game.deal = newDeal(random, game.plans.shift()!);
  game.count++;
  game.time = 0;
  game.limit = limitOf(game.count, game.slow);
}

/** Решили. won и lost — открыли, fold — пас. end — чем это кончилось для попытки: сложил, проиграл или фишек больше нет. */
export function decide(game: Poker, open: boolean): { did: 'won' | 'lost' | 'fold'; end: 'won' | 'lost' | 'broke' | null } {
  if (!open) {
    if (!game.chips) { game.chips = POKER.chips; return { did: 'fold', end: 'broke' }; }
    game.chips--;
    return { did: 'fold', end: null };
  }
  if (game.deal.open) return { did: 'won', end: ++game.wins >= POKER.wins ? 'won' : null };
  // Проиграл — отдал и то, что успел выиграть: кто открывает всё подряд, далеко не уйдёт.
  game.wins = Math.max(0, game.wins - 1);
  return { did: 'lost', end: 'lost' };
}

/** Прошло dt секунд. true — время вышло, и это пас. */
export function tickPoker(game: Poker, dt: number): boolean {
  const was = game.time;
  game.time += dt;
  return was < game.limit && game.time >= game.limit;
}
