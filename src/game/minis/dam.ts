// «Боброва гребля»: держишь — колода растёт стоя, отпустил — падает на следующую опору. Коротка или длинна — вода.
import { DAM } from '../../data/balance.ts';
import type { Random } from '../actions.ts';

export interface Dam {
  /** Просвет перед опорой и её ширина. Последняя опора — левый берег, он широкий. */
  spans: { gap: number; pier: number }[];
  /** Сколько пролётов уже лежит. */
  at: number;
  /** Длина колоды, которую сейчас растят. */
  log: number;
}

export function newDam(random: Random, ease = 0): Dam {
  const [near, far] = DAM.gap;
  const [wide, narrow] = DAM.pier;
  const spans = Array.from({ length: DAM.spans }, (_, i) => ({
    gap: Math.round(near + random() * (far - near)),
    pier: Math.round(wide + (narrow - wide) * (i / (DAM.spans - 1)) + DAM.easier * ease),
  }));
  return { spans, at: 0, log: 0 };
}

/** true — выросла, сколько могла: дальше падает сама. */
export function grow(dam: Dam, dt: number): boolean {
  dam.log = Math.min(DAM.max, dam.log + DAM.grow * dt);
  return dam.log === DAM.max;
}

/** Колода легла. perfect — ровно на середину опоры. */
export function land(dam: Dam): 'short' | 'long' | 'ok' | 'perfect' {
  const { gap, pier } = dam.spans[dam.at]!;
  const last = dam.at === dam.spans.length - 1;
  if (dam.log < gap) return 'short';
  // На берегу лишнего не бывает.
  if (dam.log > gap + pier && !last) return 'long';
  return Math.abs(dam.log - gap - pier / 2) <= DAM.perfect ? 'perfect' : 'ok';
}

/** Перешли на следующую опору. true — это уже берег. */
export function cross(dam: Dam): boolean {
  dam.at++;
  dam.log = 0;
  return dam.at === dam.spans.length;
}
