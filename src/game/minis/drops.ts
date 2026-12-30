// «Арестовалол»: стрелка между «спить» и «паніка». Новости толкают её вправо, капли — влево.
// Продержаться до конца и не упереться ни в один край.
import { DROPS } from '../../data/balance.ts';
import type { Random } from '../actions.ts';

export type Size = keyof typeof DROPS.news;

export interface Drops {
  /** Где стрелка: 0 — страна спит, 1 — паника. */
  at: number;
  time: number;
  /** Какие новости и когда ещё выйдут. */
  news: { at: number; size: Size }[];
  /** Толчки: wait — ещё летит, left — сколько секунд давит, speed — как сильно. */
  shoves: { wait: number; left: number; speed: number }[];
  weak: number;
}

const between = ([from, to]: readonly [number, number], share: number) => from + (to - from) * share;

export function newDrops(random: Random, ease = 0): Drops {
  const news: Drops['news'] = [];
  let last: Size | null = null;
  for (let at = 0.7; at < DROPS.seconds - 0.7; at += between(DROPS.every, at / DROPS.seconds) * (0.7 + random() * 0.6)) {
    const roll = random();
    // Две громкие подряд — это уже не игра.
    const size: Size = roll < 0.34 ? 'low' : roll < 0.74 || last === 'big' ? 'mid' : 'big';
    news.push({ at, size });
    last = size;
  }
  return { at: DROPS.start, time: 0, news, shoves: [], weak: 1 - DROPS.easier * ease };
}

/** Капнул. Подействует, когда долетит. */
export function drip(game: Drops): void {
  const { size, flight, shove } = DROPS.drop;
  game.shoves.push({ wait: flight, left: shove, speed: -size / shove });
}

/** Прошло dt секунд. came — какие новости вышли только что. */
export function tickDrops(game: Drops, dt: number): { came: Size[]; end: 'panic' | 'sleep' | 'won' | null } {
  const came: Size[] = [];
  game.time += dt;
  while (game.news.length && game.news[0]!.at <= game.time) {
    const { size } = game.news.shift()!;
    came.push(size);
    game.shoves.push({ wait: 0, left: DROPS.shove, speed: (DROPS.news[size] * game.weak) / DROPS.shove });
  }
  game.at += DROPS.drift * game.weak * dt;
  for (const shove of game.shoves) {
    if (shove.wait > 0) { shove.wait -= dt; continue; }
    game.at += shove.speed * Math.min(dt, shove.left);
    shove.left -= dt;
  }
  game.shoves = game.shoves.filter(({ left }) => left > 0);
  const end = game.at >= 1 ? 'panic' : game.at <= 0 ? 'sleep' : game.time >= DROPS.seconds ? 'won' : null;
  game.at = Math.max(0, Math.min(1, game.at));
  return { came, end };
}

/** Как она себя чувствует: от этого зависит картинка. */
export const mood = ({ at }: Drops): 'sleep' | 'calm' | 'panic' =>
  at < DROPS.calm[0] ? 'sleep' : at > DROPS.calm[1] ? 'panic' : 'calm';
