// «Піп»: слова едут по ленте через рамку. Незручні запикать, хорошие не трогать. Всё считается в буквах: ширину букв знает экран.
import { BEEP } from '../../data/balance.ts';
import type { Random } from '../actions.ts';

export interface Word {
  text: string;
  bad: boolean;
  /** Где на ленте середина слова, в буквах от её начала. */
  at: number;
  /** beeped — запикали, passed — ушло в эфир, said — хорошее прошло. */
  done: 'beeped' | 'passed' | 'said' | null;
}

export interface Show {
  words: Word[];
  /** Сколько ленты уже проехало через середину рамки. */
  at: number;
  /** Во сколько раз медленнее и на сколько рамка шире. */
  slow: number;
  frame: number;
}

const shuffled = <V>(list: readonly V[], random: Random): V[] => {
  const all = [...list];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [all[i], all[j]] = [all[j]!, all[i]!];
  }
  return all;
};

export function newShow(random: Random, lists: { good: string[]; bad: string[] }, ease = 0): Show {
  const picked = [
    ...shuffled(lists.good, random).slice(0, BEEP.good).map((text) => ({ text, bad: false })),
    ...shuffled(lists.bad, random).slice(0, BEEP.bad).map((text) => ({ text, bad: true })),
  ];
  let order = shuffled(picked, random);
  // Первое слово хорошее: на нём видно, что его трогать не надо. И не больше трёх одинаковых подряд.
  for (let n = 0; n < 40 && (order[0]!.bad || order.some((_, i) => i > 2 && [1, 2, 3].every((k) => order[i - k]!.bad === order[i]!.bad))); n++) order = shuffled(picked, random);
  let at = BEEP.lead;
  const words = order.map(({ text, bad }, i): Word => {
    if (i) at += (order[i - 1]!.text.length + text.length) / 2 + BEEP.gap;
    return { text, bad, at, done: null };
  });
  return { words, at: 0, slow: 1 - BEEP.easier * ease, frame: BEEP.frame + ease * 0.5 };
}

const inFrame = (show: Show, word: Word) => Math.abs(word.at - show.at) <= show.frame;

/** Нажали «ПІП». good — запикали хорошее, empty — в рамке ничего нет, за это не ругают. */
export function beep(show: Show): { word: Word; what: 'beeped' | 'good' } | null {
  const word = show.words.filter((one) => !one.done && inFrame(show, one)).sort((a, b) => Math.abs(a.at - show.at) - Math.abs(b.at - show.at))[0];
  if (!word) return null;
  word.done = 'beeped';
  return { word, what: word.bad ? 'beeped' : 'good' };
}

export function tickShow(show: Show, dt: number): { passed: Word | null; won: boolean } {
  const all = show.words.at(-1)!.at;
  const [slow, fast] = BEEP.speed;
  show.at += (slow + (fast - slow) * Math.min(1, show.at / all)) * show.slow * dt;
  let passed: Word | null = null;
  for (const word of show.words) {
    if (word.done || word.at > show.at - show.frame) continue;
    word.done = word.bad ? 'passed' : 'said';
    if (word.bad) passed = word;
  }
  return { passed, won: !passed && show.words.every(({ done }) => done) };
}
