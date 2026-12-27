// Сцена Міндіча: папки, плёнки, «Хімпром», мелкие папки. И два рычага Зеленского, чтобы на плёнки не отвечать.
// Плёнки идут и тогда, когда игрок уже на карте.
import * as B from '../data/balance.ts';
import type { RowKind } from '../data/scenes.ts';
import { isFolder } from '../data/scenes.ts';
import { earn } from './earn.ts';
import { FOLDER_SCENE, nextNeed } from './economy.ts';
import type { CaseItem, GameState } from './state.ts';

/** Прибавка гідності: доля от того, сколько её просит ближайшая цель. */
export const hidnistShare = (state: GameState, share: number) => Math.round(nextNeed(state, 'hidnist') * share);

export const casesOpen = (state: GameState) => state.scenes.length > FOLDER_SCENE;

/** Куплен уровень папки: у него своя плёнка. */
export function addCase(state: GameState, kind: RowKind): void {
  if (!isFolder(kind)) return;
  const { cases } = state;
  cases.items.push({ kind, status: 'quiet' });
  const roofs = cases.items.filter((item) => item.kind === 'carthage').length;
  if (roofs === B.FOLDERS.carthage.price.max && cases.himprom === 'no') cases.himprom = 'offer';
}

/** Плёнка, на которую ещё не ответили: самая старая. */
export const waitingTape = (state: GameState): CaseItem | undefined => state.cases.items.find((item) => item.status === 'tape');

function release(state: GameState): void {
  const item = state.cases.items.find(({ status }) => status === 'quiet');
  if (!item) return;
  item.status = 'tape';
  state.cases.tapes++;
}

/** «Дати НАБУ працювати». За свежую плёнку награда, после «Це монтаж» уже без неё. Возвращает прибавку гідності. */
export function giveToNabu(state: GameState, item: CaseItem): number {
  if (item.status !== 'tape' && item.status !== 'montage') return 0;
  const reward = item.status === 'tape' ? hidnistShare(state, B.TAPE_REWARD) : 0;
  item.status = 'seized';
  state.hidnist += reward;
  return reward;
}

export function callMontage(item: CaseItem): boolean {
  if (item.status !== 'tape') return false;
  item.status = 'montage';
  return true;
}

export function answerHimprom(state: GameState, agree: boolean): boolean {
  const { cases } = state;
  if (cases.himprom !== 'offer') return false;
  cases.himprom = agree ? 'taken' : 'refused';
  if (agree) {
    cases.items.push({ kind: 'himprom', status: 'quiet' });
    state.timers.himprom = B.HIMPROM.seconds;
    state.hidnist *= 1 - B.HIMPROM.cost;
  } else state.hidnist += hidnistShare(state, B.HIMPROM.reward);
  return true;
}

/** Сколько даст мелкая папка, в потугах: доход за несколько последних минут. */
export const pettyMoney = (state: GameState) => state.minute * B.PETTY.minutes;

/** Мелкая папка решается сразу. Возвращает, сколько принесла, в потугах. */
export function answerPetty(state: GameState, take: boolean): number {
  const { cases } = state;
  if (!cases.petty) return 0;
  cases.pettyDone.push(cases.petty);
  cases.petty = null;
  cases.nextPetty = B.PETTY.every;
  if (!take) { state.hidnist += hidnistShare(state, B.PETTY.reward); return 0; }
  const money = pettyMoney(state);
  earn(state, money);
  state.hidnist *= 1 - B.PETTY.cost;
  return money;
}

/* ---------- рычаги ---------- */

export const canPause = (state: GameState) => casesOpen(state) && state.timers.pause <= 0 && state.levers.pauseIn <= 0;

export function pullPause(state: GameState): boolean {
  if (!canPause(state)) return false;
  state.timers.pause = B.PAUSE.seconds;
  state.levers.pauseIn = B.PAUSE.seconds + B.PAUSE.cooldown;
  return true;
}

/** Закон появляется после первой плёнки, один раз за игру. */
export const canPassLaw = (state: GameState) => state.cases.tapes > 0 && !state.levers.lawUsed;

export function passLaw(state: GameState): boolean {
  if (!canPassLaw(state)) return false;
  state.levers.lawUsed = true;
  state.levers.law = B.LAW.seconds;
  return true;
}

/** «Повернути незалежність»: всё, что не вышло, выходит разом. Возвращает, сколько плёнок вышло. */
export function repealLaw(state: GameState): number {
  if (state.levers.law <= 0) return 0;
  state.levers.law = 0;
  const held = state.cases.heldBack;
  state.cases.heldBack = 0;
  for (let i = 0; i < held; i++) release(state);
  return held;
}

/* ---------- время ---------- */

export function tickCases(state: GameState, dt: number): void {
  const { cases, levers, timers } = state;
  if (timers.pause > 0) state.stats.paused += Math.min(dt, timers.pause);
  timers.pause = Math.max(0, timers.pause - dt);
  timers.himprom = Math.max(0, timers.himprom - dt);
  levers.pauseIn = Math.max(0, levers.pauseIn - dt);
  if (levers.law > 0) {
    if (levers.law <= dt) repealLaw(state);
    else levers.law -= dt;
  }
  if (cases.items.length) state.stats.recorded += dt * B.RECORDER_HOURS;

  const quiet = cases.items.filter(({ status }) => status === 'quiet').length;
  if (quiet > cases.heldBack) {
    cases.nextTape -= dt;
    if (cases.nextTape <= 0) {
      cases.nextTape = B.TAPE_EVERY;
      if (levers.law > 0) cases.heldBack++;
      else release(state);
    }
  }

  if (!casesOpen(state) || cases.petty) return;
  const left = B.PETTY_IDS.filter((id) => !cases.pettyDone.includes(id));
  if (!left.length) return;
  cases.nextPetty -= dt;
  if (cases.nextPetty <= 0) cases.petty = left[0]!;
}
