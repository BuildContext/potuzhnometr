// Верх экрана: счёт, портреты открытых героев и таймер, который не меняется.
import { SCENES } from '../data/scenes.ts';
import { SCENE_TEXTS, T, UNITS } from '../data/texts.ts';
import { nezlamnistOpen } from '../game/actions.ts';
import { autoIncome, hasSomethingToBuy, isLast, pendingBonuses, totalAuto, unit } from '../game/economy.ts';
import type { GameState } from '../game/state.ts';
import { art } from './art.ts';
import { calm, h, replay, setText } from './dom.ts';
import { full, power, short } from './format.ts';
import { play } from './sound.ts';

export class Hud {
  readonly el: HTMLElement;
  readonly balance = h('b', { class: 'score__num' }, '0');
  private unitName = h('span', { class: 'score__unit' });
  private auto = h('span', { class: 'score__auto' });
  private grit = h('span', { class: 'score__grit', hidden: true });
  private gritNum = h('b');
  private faces = h('nav', { class: 'faces', 'aria-label': 'Герої' });
  private buttons: { el: HTMLButtonElement; farm: HTMLElement }[] = [];
  private flaps: HTMLElement[];
  private timer: HTMLElement;
  private nextFlip = performance.now() + 25_000;
  private shownBalance = 0;
  private onFace: (index: number) => void;

  constructor(onFace: (index: number) => void) {
    this.onFace = onFace;
    this.flaps = [...T.timerNumber].map((c) => h('span', { class: 'flap' }, c));
    this.timer = h('button', {
      class: 'timer', type: 'button', 'aria-label': `${T.timerTop}: ${T.timerNumber} ${T.timerWord}`,
      onclick: () => this.flip(),
    }, h('small', {}, T.timerTop), h('span', { class: 'timer__row' }, ...this.flaps, h('b', {}, T.timerWord)));
    this.grit.append(h('img', { src: art('icon_nezlamnist'), alt: '' }), this.gritNum, h('span', { class: 'wide' }, T.nezlamnist));
    this.el = h('header', { class: 'hud' },
      h('div', { class: 'score' },
        h('img', { class: 'score__icon', src: art('icon_potuzhnist'), alt: '' }),
        h('div', { class: 'score__text' }, this.balance, this.unitName,
          h('div', { class: 'score__more' }, this.auto, this.grit))),
      this.faces, this.timer);
  }

  /** Табло честно перебирает варианты и каждый раз приходит к тем же 2-3. */
  flip(): void {
    this.nextFlip = performance.now() + 40_000 + Math.random() * 30_000;
    if (calm.matches) return;
    this.flaps.forEach((flap, i) => {
      const last = T.timerNumber[i]!;
      if (!/\d/.test(last)) return;
      for (let step = 0; step < 7; step++) {
        setTimeout(() => {
          setText(flap, step === 6 ? last : String(1 + Math.floor(Math.random() * 9)));
          replay(flap, 'is-flip');
          play('flap');
        }, step * 85 + i * 60);
      }
    });
  }

  bump(): void { replay(this.balance, 'is-bump'); }

  /** Счётчик не прыгает, а быстро догоняет: покупку и транш видно глазами. */
  frame(state: GameState, dt: number): void {
    const target = state.balance / unit(state.view);
    const gap = target - this.shownBalance;
    this.shownBalance = Math.abs(gap) < 1 ? target : this.shownBalance + gap * Math.min(1, dt * 14);
    setText(this.balance, full(this.shownBalance));
    if (performance.now() > this.nextFlip) this.flip();
  }

  snap(state: GameState): void {
    this.shownBalance = state.balance / unit(state.view);
  }

  update(state: GameState): void {
    const { view } = state;
    setText(this.unitName, UNITS[view]!.name);
    const auto = totalAuto(state);
    setText(this.auto, auto > 0 ? `+${power(auto)}/с` : '');
    const open = nezlamnistOpen(state);
    this.grit.hidden = !open;
    if (open) setText(this.gritNum, short(Math.floor(state.nezlamnist)));

    while (this.buttons.length < state.scenes.length) this.addFace(this.buttons.length);
    while (this.buttons.length > state.scenes.length) this.buttons.pop()!.el.remove();
    this.buttons.forEach(({ el, farm }, i) => {
      const income = autoIncome(state, i);
      setText(farm, income > 0 ? `+${power(income * unit(i))}/с` : '—');
      el.classList.toggle('is-on', i === view);
      el.classList.toggle('has-buy', hasSomethingToBuy(state, i));
      el.classList.toggle('has-bonus', i !== view && isLast(state, i) && pendingBonuses(state, i) > 0);
    });
  }

  private addFace(index: number): void {
    const farm = h('span', { class: 'face__farm' });
    const el = h('button', {
      class: 'face', type: 'button', 'aria-label': SCENE_TEXTS[index]!.hero, title: SCENE_TEXTS[index]!.hero,
      onclick: () => this.onFace(index),
    },
    h('span', { class: 'face__pic' }, h('img', { src: art(`${SCENES[index]!.hero}_idle`), alt: '', draggable: 'false' })),
    farm, h('i', { class: 'face__dot' }), h('span', { class: 'face__tip' }, T.hintBack));
    this.buttons.push({ el, farm });
    this.faces.append(el);
  }

  /** Подсказка под портретом: к прошлому герою стоит вернуться. */
  tip(index: number, on: boolean): void {
    this.buttons[index]?.el.classList.toggle('has-tip', on);
  }
}
