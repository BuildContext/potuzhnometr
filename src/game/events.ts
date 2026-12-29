// События раз в 2-4 минуты и викторина. Случайность, как и везде в логике, приходит снаружи.
import * as B from '../data/balance.ts';
import { QUESTIONS, type Question } from '../data/quotes.ts';
import { hidnistShare } from './cases.ts';
import { earn } from './earn.ts';
import { nextNeed, pointsOpen, soften, sourceOf } from './economy.ts';
import type { Random } from './actions.ts';
import type { EventId, GameState } from './state.ts';

/** Что уже может случиться. События начинаются с Зеленского: до него хватает и своих новостей. */
export function possibleEvents(state: GameState): EventId[] {
  if (!pointsOpen(state, 'nezlamnist')) return [];
  const ids: EventId[] = ['blackout'];
  if (state.events.bill === null) ids.push('shashlyk');
  if (pointsOpen(state, 'hidnist')) {
    ids.push('news', 'beaver');
    if (state.events.silenceIn <= 0) ids.push('silence');
  }
  // Одно и то же дважды подряд не случается.
  return ids.length > 1 ? ids.filter((id) => id !== state.events.last) : ids;
}

/** Что случилось за этот шаг. Экран по нему показывает карточку или убирает её. */
export type EventNews =
  | { what: 'start'; id: EventId }
  | { what: 'gone'; id: EventId }
  /** Счёт за беседку, в потугах. */
  | { what: 'bill'; amount: number }
  /** Темнота кончилась, незламність прибавилась. */
  | { what: 'light'; points: number }
  | { what: 'silence'; points: number }
  /** Мимо летит подарок. */
  | { what: 'fly' };

export function startEvent(state: GameState, id: EventId, random: Random): void {
  const { events } = state;
  events.last = id;
  events.active = { id, left: id === 'silence' ? B.SILENCE.seconds : B.EVENT_SECONDS, variant: Math.floor(random() * 1000) };
  events.next = B.EVENT_EVERY[0] + random() * (B.EVENT_EVERY[1] - B.EVENT_EVERY[0]);
  if (id === 'silence') events.silenceIn = B.SILENCE.every;
  // Свет не спрашивает.
  if (id === 'blackout') state.timers.blackout = B.BLACKOUT.seconds;
}

/** waiting: открыта карточка или попап. Решать в это время нельзя, поэтому новые события ждут,
 *  а то, что уже действует, идёт дальше: автофарм ведь тоже идёт. */
export function tickEvents(state: GameState, dt: number, waiting: boolean, random: Random): EventNews[] {
  const { events, timers } = state;
  const news: EventNews[] = [];
  events.silenceIn = Math.max(0, events.silenceIn - dt);
  timers.victory = Math.max(0, timers.victory - dt);
  timers.shashlyk = Math.max(0, timers.shashlyk - dt);
  timers.sapper = Math.max(0, timers.sapper - dt);
  if (timers.blackout > 0) {
    timers.blackout = Math.max(0, timers.blackout - dt);
    if (timers.blackout === 0) news.push({ what: 'light', points: survive(state) });
  }
  if (events.bill !== null) {
    events.bill -= dt;
    if (events.bill <= 0) {
      events.bill = null;
      state.stats.bills++;
      const amount = Math.min(state.minute * B.SHASHLYK.billMinutes, state.balance * B.SHASHLYK.billMax) * soften(state);
      state.balance -= amount;
      news.push({ what: 'bill', amount });
    }
  }
  if (waiting) return news;
  if (quizOpen(state)) state.quiz.next = Math.max(0, state.quiz.next - dt);
  timers.caught = Math.max(0, timers.caught - dt);
  const { active } = events;
  if (active?.id !== 'silence') {
    events.flyIn -= dt;
    if (events.flyIn <= 0) {
      events.flyIn = B.CATCH.flight + B.CATCH.every[0] + random() * (B.CATCH.every[1] - B.CATCH.every[0]);
      news.push({ what: 'fly' });
    }
  }
  if (active) {
    active.left -= dt;
    if (active.left > 0) return news;
    events.active = null;
    if (active.id === 'silence' && !active.broken) {
      const points = hidnistShare(state, B.SILENCE.reward);
      state.hidnist += points;
      state.stats.silences++;
      news.push({ what: 'silence', points });
    } else news.push({ what: 'gone', id: active.id });
    return news;
  }
  const ids = possibleEvents(state);
  if (!ids.length) return news;
  events.next -= dt;
  if (events.next > 0) return news;
  const id = ids[Math.floor(random() * ids.length)]!;
  startEvent(state, id, random);
  news.push({ what: 'start', id });
  return news;
}

/** Свет вернулся: кто пережил, стал крепче. */
function survive(state: GameState): number {
  const points = Math.round(nextNeed(state, 'nezlamnist') * B.BLACKOUT.reward);
  state.nezlamnist += points;
  return points;
}

/** Ответ на событие. yes — первая кнопка. Возвращает, что вышло: очки или деньги в потугах. */
export function answerEvent(state: GameState, yes: boolean, random: Random):
  { hidnist?: number; nezlamnist?: number; money?: number } | null {
  const { active } = state.events;
  if (!active || active.id === 'silence' || active.id === 'blackout') return null;
  state.events.active = null;
  switch (active.id) {
    case 'news': {
      if (yes) {
        const lost = state.hidnist * B.NEWS.cost * soften(state);
        state.hidnist -= lost;
        state.timers.victory = B.NEWS.seconds;
        return { hidnist: -lost };
      }
      const points = hidnistShare(state, B.NEWS.reward);
      state.hidnist += points;
      return { hidnist: points };
    }
    case 'shashlyk': {
      if (!yes) return {};
      state.timers.shashlyk = B.SHASHLYK.seconds;
      state.events.bill = B.SHASHLYK.billIn;
      return {};
    }
    case 'beaver': {
      state.stats.beavers++;
      const gifts = ['money', 'nezlamnist', 'hidnist'] as const;
      const gift = gifts[Math.floor(random() * gifts.length)]!;
      if (gift === 'money') {
        const money = state.minute * B.BEAVER.minutes;
        earn(state, money);
        return { money };
      }
      const points = Math.round(nextNeed(state, gift) * B.BEAVER.reward);
      state[gift] += points;
      return { [gift]: points };
    }
  }
}

/* ---------- «Було чи вигадали?» ---------- */

export const quizOpen = (state: GameState) => state.scenes.length > sourceOf('hidnist');

/** Есть ли вопрос, который ждёт. Кончились — больше не приходят. */
export const quizWaits = (state: GameState) =>
  quizOpen(state) && state.quiz.next <= 0 && state.quiz.asked.length < QUESTIONS.length;

export function pickQuestion(state: GameState, random: Random): Question | null {
  const left = QUESTIONS.filter(({ id }) => !state.quiz.asked.includes(id));
  return quizWaits(state) ? left[Math.floor(random() * left.length)] ?? null : null;
}

/** believed — игрок сказал «Було». Возвращает прибавку гідності. */
export function answerQuiz(state: GameState, question: Question, believed: boolean): number {
  const right = believed === !!question.source;
  state.quiz.asked.push(question.id);
  state.quiz.next = B.QUIZ.every;
  if (!right) return 0;
  state.quiz.right++;
  const points = hidnistShare(state, B.QUIZ.reward);
  state.hidnist += points;
  return points;
}
