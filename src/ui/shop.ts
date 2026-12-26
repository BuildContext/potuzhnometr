// Список прокачки и цель «Відкрити …».
import * as B from '../data/balance.ts';
import { SCENES, type RowDef, type RowKind } from '../data/scenes.ts';
import { SCENE_TEXTS, T } from '../data/texts.ts';
import {
  autoIncome, canBuy, critChance, force, isLast, maxLevel, price, unit,
} from '../game/economy.ts';
import { level, sceneAt, type GameState } from '../game/state.ts';
import { art } from './art.ts';
import { h, replay, setText } from './dom.ts';
import { comma, percent, power, short, withUnit } from './format.ts';

interface Handlers {
  buy(row: RowDef, el: HTMLElement): void;
  open(): void;
  goToLast(): void;
}

interface RowView {
  row: RowDef;
  el: HTMLButtonElement;
  name: HTMLElement;
  effect: HTMLElement;
  brief: HTMLElement;
  price: HTMLElement;
  level: HTMLElement;
  bar: HTMLElement;
}

/** Что изменится после покупки: полно для широкого экрана и коротко для телефона.
 *  Числа считает та же формула, что и игра. */
function effect(state: GameState, index: number, row: RowDef): [wide: string, narrow: string] {
  const scene = sceneAt(state, index);
  const lvl = level(scene, row.kind);
  if (row.kind === 'dash') {
    const look = SCENE_TEXTS[index]!.rows.dash?.levels?.[lvl];
    return [`${look ? `${look}: ` : ''}клік ×${B.DASH_MULT}`, `Клік ×${B.DASH_MULT}`];
  }
  if (row.kind === 'offline') {
    const share = percent(B.OFFLINE_SHARE[lvl + 1]!);
    return [`${share} фарму, поки гра закрита`, `${share} без тебе`];
  }
  if (row.kind === 'point') {
    return [`Незламність +${comma(B.POINT_NEZLAMNIST_PER_SEC)}/с`, 'Незламність'];
  }
  const after: GameState = {
    ...state,
    scenes: state.scenes.map((s, i) => (i === index ? { ...s, levels: { ...s.levels, [row.kind]: lvl + 1 } } : s)),
  };
  if (row.kind === 'crit') {
    const [now, then] = [percent(critChance(state, index)), percent(critChance(after, index))];
    return [`Шанс кліку ×${B.CRIT_MULT}: ${now} → ${then}`, `×${B.CRIT_MULT}: ${then}`];
  }
  const [value, word, tail] = row.kind === 'click' ? [force, 'Клік', ''] as const : [autoIncome, 'Сам', '/с'] as const;
  const [now, then] = [value(state, index) * unit(index), value(after, index) * unit(index)];
  // Прибавку меньше округления видно только с десятыми: 14,1к → 14,6к.
  const digits = power(now) === power(then) ? 1 : 0;
  return [`${word} ${power(now, digits)} → ${power(then, digits)}${tail}`, `${word} +${power(then - now)}${tail}`];
}

export class Shop {
  readonly el: HTMLElement;
  private list = h('div', { class: 'shop__list' });
  private title = h('b');
  private note = h('span', { class: 'shop__note' });
  private goalPic = h('img', { alt: '', draggable: 'false' });
  private goalName = h('b', { class: 'goal__name' });
  private goalSum = h('span', { class: 'goal__sum' });
  private goalBar = h('i');
  private goalNote = h('small', { class: 'goal__note wide' });
  private goal: HTMLButtonElement;
  private empty = h('p', { class: 'shop__empty' }, T.shopEmpty);
  private rows: RowView[] = [];
  private index = -1;
  private handlers: Handlers;

  constructor(handlers: Handlers) {
    this.handlers = handlers;
    this.goal = h('button', { class: 'goal', type: 'button', onclick: () => this.onGoal() },
      h('span', { class: 'goal__pic' }, this.goalPic),
      h('span', { class: 'goal__text' }, this.goalName, h('span', { class: 'goal__bar' }, this.goalBar), this.goalSum, this.goalNote));
    this.el = h('div', { class: 'shop' },
      h('header', { class: 'shop__head' }, this.title, this.note), this.list, this.goal);
  }

  private onGoal(): void {
    if (this.goal.classList.contains('is-done')) this.handlers.goToLast();
    else if (this.goal.classList.contains('is-ready')) this.handlers.open();
    else replay(this.goal, 'is-no');
  }

  private build(state: GameState, index: number): void {
    this.index = index;
    const texts = SCENE_TEXTS[index]!;
    setText(this.title, texts.hero);
    setText(this.goalNote, T.goalTakes(texts.hero));
    this.rows = SCENES[index]!.rows.map((row) => {
      const name = h('b', { class: 'row__name' }, texts.rows[row.kind]?.name ?? row.kind);
      const effectEl = h('span', { class: 'row__effect wide' });
      const brief = h('span', { class: 'row__effect narrow' });
      const priceEl = h('span', { class: 'row__price' });
      const levelEl = h('span', { class: 'row__level', title: T.level });
      const bar = h('i', { class: 'row__bar' });
      const el = h('button', {
        class: 'row', type: 'button', 'data-kind': row.kind, hidden: !sceneAt(state, index).seen.includes(row.kind),
        onclick: () => {
          if (el.classList.contains('is-can')) this.handlers.buy(row, el);
          else if (!el.classList.contains('is-max')) replay(el, 'is-no');
        },
      },
      h('span', { class: 'row__icon' }, h('img', { src: art(row.icon), alt: '', draggable: 'false' }), levelEl),
      name, effectEl, brief, priceEl, bar);
      return { row, el, name, effect: effectEl, brief, price: priceEl, level: levelEl, bar };
    });
    this.list.replaceChildren(this.empty, ...this.rows.map((r) => r.el));
    const next = SCENES[index + 1];
    this.goalPic.src = next ? art(`${next.hero}_idle`) : art('goal_soon');
    this.goal.classList.toggle('is-blank', !next);
    this.list.scrollTop = 0;
  }

  /** Возвращает строки, которые проявились только что. */
  update(state: GameState): RowKind[] {
    const index = state.view;
    const rebuilt = index !== this.index;
    if (rebuilt) this.build(state, index);
    const scene = sceneAt(state, index);
    const fresh: RowKind[] = [];
    for (const view of this.rows) {
      const { row, el } = view;
      if (!scene.seen.includes(row.kind)) { el.hidden = true; continue; }
      if (el.hidden) {
        el.hidden = false;
        if (!rebuilt) { fresh.push(row.kind); replay(el, 'is-new'); }
      }
      const lvl = level(scene, row.kind);
      const maxed = lvl >= maxLevel(row);
      const cost = price(state, index, row);
      const can = !maxed && canBuy(state, index, row);
      el.classList.toggle('is-can', can);
      el.classList.toggle('is-max', maxed);
      el.classList.toggle('is-sale', !maxed && scene.sale > 0);
      const [wide, narrow] = maxed ? [T.max, T.max] : effect(state, index, row);
      setText(view.effect, wide);
      setText(view.brief, narrow);
      setText(view.price, maxed ? '✓' : short(cost));
      setText(view.level, lvl ? String(lvl) : '');
      const share = maxed || can ? 0 : state.balance / (cost * unit(index));
      view.bar.style.transform = `scaleX(${share.toFixed(3)})`;
    }
    this.empty.hidden = scene.seen.length > 0;
    this.updateGoal(state, index);
    return fresh;
  }

  private updateGoal(state: GameState, index: number): void {
    const { next } = SCENES[index]!;
    const target = SCENE_TEXTS[index + 1]!;
    const done = !isLast(state, index);
    const cost = next.price * unit(index);
    const enough = state.balance >= cost;
    const ready = !done && next.ready && enough;
    const soon = !done && !next.ready && enough;
    this.goal.classList.toggle('is-done', done);
    this.goal.classList.toggle('is-ready', ready);
    this.goal.classList.toggle('is-soon', soon);
    this.goalBar.style.transform = `scaleX(${done ? 1 : Math.min(1, state.balance / cost).toFixed(4)})`;
    if (done) {
      setText(this.goalName, target.hero);
      setText(this.goalSum, `${T.goalDone} →`);
      const last = state.scenes.length - 1;
      setText(this.note, `${T.legacyHint} ${SCENE_TEXTS[last]!.whose}`);
      return;
    }
    setText(this.goalName, `${T.open} ${target.whom}`);
    setText(this.goalSum, ready ? T.goalReady : soon ? T.goalSoon
      : `${short(state.balance / unit(index))} / ${withUnit(next.price, index)}`);
    let levels = 0;
    state.scenes.forEach((s, i) => { if (i !== index) for (const v of Object.values(s.levels)) levels += v; });
    setText(this.note, levels ? `${T.legacy}: +${levels}% до кліку` : T.shop);
  }

  /** Подсветка самой первой покупки. */
  hintFirst(on: boolean): void {
    this.rows[0]?.el.classList.toggle('is-hint', on);
  }

  canBuyCount(): number {
    return this.rows.filter((r) => !r.el.hidden && r.el.classList.contains('is-can')).length
      + (this.goal.classList.contains('is-ready') ? 1 : 0);
  }

  rebuild(): void { this.index = -1; }
}
