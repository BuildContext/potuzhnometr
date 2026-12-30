// «Навігатор»: трактор тащит танк, полос три. Мины и воронки объезжать, медведей можно догонять.
// Дорога меряется секундами спокойной езды: так на любом экране одинаково трудно.
import { ROUTE } from '../../data/balance.ts';
import type { Random } from '../actions.ts';

export type ThingKind = 'mine' | 'hole' | 'hedgehog' | 'cow' | 'bear';
export const TRAPS = ['mine', 'hole', 'hedgehog', 'cow'] as const satisfies ThingKind[];
/** at — в каком месте дороги с ним встретимся, lane — полоса 0…2. */
export interface Thing { at: number; lane: number; kind: ThingKind; over: boolean }

export interface Route {
  way: number;
  time: number;
  lane: number;
  /** Где сейчас трактор и где танк: он на верёвке и срезает углы. */
  head: number;
  tail: number;
  things: Thing[];
  /** Сколько медведей догнали. */
  loot: number;
  slow: number;
}

export function newRoute(random: Random, ease = 0): Route {
  const things: Thing[] = [];
  let free = 1;
  let last: ThingKind | null = null;
  for (let at = ROUTE.first; at < ROUTE.length - ROUTE.clear; ) {
    const share = at / ROUTE.length;
    // Свободная полоса не дальше соседней: успеть можно всегда.
    const near = [free - 1, free, free + 1].filter((lane) => lane >= 0 && lane <= 2);
    const next = near[Math.floor(random() * near.length)]!;
    const others = [0, 1, 2].filter((lane) => lane !== next);
    // Заняты одна или две полосы из трёх. Если одна, то та, где сейчас едут: иначе и рулить незачем.
    const two = random() < ROUTE.two[0] + (ROUTE.two[1] - ROUTE.two[0]) * share;
    const taken = two ? others : [others.includes(free) ? free : others[Math.floor(random() * 2)]!];
    for (const lane of taken) {
      const kinds = TRAPS.filter((one) => one !== last);
      const kind = kinds[Math.floor(random() * kinds.length)]!;
      things.push({ at, lane, kind, over: false });
      last = kind;
    }
    if (random() < ROUTE.bear) things.push({ at: at + ROUTE.gap[1] * 0.46, lane: next, kind: 'bear', over: false });
    free = next;
    at += ROUTE.gap[0] + (ROUTE.gap[1] - ROUTE.gap[0]) * share;
  }
  return { way: 0, time: 0, lane: 1, head: 1, tail: 1, things, loot: 0, slow: 1 + ROUTE.easier * ease };
}

/** Во сколько раз быстрее, чем в начале. */
export const pace = ({ way, slow }: Route): number => (1 + (ROUTE.pace - 1) * Math.min(1, way / ROUTE.length)) / slow;
/** Сколько осталось до конца, доля. */
export const ahead = ({ way }: Route): number => Math.max(0, 1 - way / ROUTE.length);

export const steer = (route: Route, lane: number): boolean => {
  const to = Math.max(0, Math.min(2, lane));
  if (to === route.lane) return false;
  route.lane = to;
  return true;
};

/** Прошло dt секунд. caught — догнали медведя, end — чем кончилось: наехал трактор, зацепил танк или доехали. */
export function tickRoute(route: Route, dt: number): { caught: Thing[]; end: 'mine' | 'tank' | 'won' | null; at?: Thing } {
  const was = route.way;
  route.time += dt;
  route.way += dt * pace(route);
  const turn = (ROUTE.turn / route.slow) * dt * pace(route);
  route.head += Math.max(-turn, Math.min(turn, route.lane - route.head));
  route.tail += (route.head - route.tail) * Math.min(1, dt * pace(route) * ROUTE.pull);
  const caught: Thing[] = [];
  for (const thing of route.things) {
    if (thing.over) continue;
    const passes = (point: number) => was < point && route.way >= point;
    if (thing.kind === 'bear') {
      if (passes(thing.at) && Math.abs(route.head - thing.lane) < ROUTE.wide) { thing.over = true; route.loot++; caught.push(thing); }
      continue;
    }
    if (passes(thing.at) && Math.abs(route.head - thing.lane) < ROUTE.wide) return { caught, end: 'mine', at: thing };
    if (passes(thing.at + ROUTE.rope) && Math.abs(route.tail - thing.lane) < ROUTE.wide) return { caught, end: 'tank', at: thing };
  }
  return { caught, end: route.way >= ROUTE.length ? 'won' : null };
}

/** После промаха: всё, что рядом, с дороги убрали, и едем дальше с того же места. */
export function clearRoute(route: Route): void {
  route.things = route.things.filter(({ at }) => at + ROUTE.rope < route.way || at > route.way + ROUTE.first * 0.8);
  route.head = route.tail = route.lane;
}
