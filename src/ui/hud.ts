// Верх экрана: счёт, портреты открытых героев и таймер, который не меняется. В новом круге меняется слово: не неділі, а місяці.
import { SCENE_TEXTS, SEASONS, T, UNITS } from '../data/texts.ts';
import { autoIncome, hasSomethingToBuy, isLast, pendingBonuses, pointsOpen, totalAuto, unit, type Points } from '../game/economy.ts';
import type { GameState } from '../game/state.ts';
import { art, faceOf } from './art.ts';
import { calm, h, replay, setText } from './dom.ts';
import { full, power, short } from './format.ts';
import { play } from './sound.ts';

/** Больше этого баланс — просто «купа». */
const HEAP = 1e15;

/** Заголовок из index.html: его в первом круге показывает и вкладка, и Google. Дальше на вкладке срок этого круга. */
const PAGE_TITLE = document.title;

export class Hud {
  readonly el: HTMLElement;
  readonly balance = h('b', { class: 'score__num' }, '0');
  private unitName = h('span', { class: 'score__unit' });
  private score: HTMLElement;
  /** Для какой длины и какого экрана уже решено, влезает ли единица. */
  private fitted = '';
  private auto = h('span', { class: 'score__auto' });
  private points: { id: Points; el: HTMLElement; num: HTMLElement }[];
  private faces = h('nav', { class: 'faces', 'aria-label': 'Герої' });
  private buttons: { el: HTMLButtonElement; farm: HTMLElement; income: HTMLElement; pic: HTMLImageElement; face: string }[] = [];
  private flaps: HTMLElement[];
  private word = h('b');
  private timer: HTMLElement;
  private nextFlip = performance.now() + 25_000;
  private shownBalance = 0;
  private onFace: (index: number) => void;

  constructor(onFace: (index: number) => void) {
    this.onFace = onFace;
    this.flaps = [...T.timerNumber].map((c) => h('span', { class: 'flap' }, c));
    this.timer = h('button', {
      class: 'timer', type: 'button', onclick: () => this.flip(),
    }, h('small', {}, T.timerTop), h('span', { class: 'timer__row' }, ...this.flaps, this.word));
    this.points = (['nezlamnist', 'hidnist'] as const).map((id) => {
      const num = h('b');
      const el = h('span', { class: `score__points score__points--${id}`, title: T[id], hidden: true },
        h('img', { src: art(`icon_${id}`), alt: T[id] }), num, h('span', { class: 'wide' }, T[id]));
      return { id, el, num };
    });
    this.score = h('div', { class: 'score' },
      h('img', { class: 'score__icon', src: art('icon_potuzhnist'), alt: '' }),
      h('div', { class: 'score__text' }, this.balance, this.unitName,
        h('div', { class: 'score__more' }, this.auto, ...this.points.map(({ el }) => el))));
    this.el = h('header', { class: 'hud' }, this.score, this.faces, this.timer);
    // Свой шрифт приходит позже первого кадра, а он шире запасного.
    document.fonts.addEventListener('loadingdone', () => { this.fitted = ''; });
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

  /** Счётчик не прыгает, а быстро догоняет: покупку и транш видно глазами. covered — табло закрыто миниигрой или завесой: хлопать ему незачем. */
  frame(state: GameState, dt: number, covered = false): void {
    const target = state.balance / unit(state.view);
    const gap = target - this.shownBalance;
    this.shownBalance = Math.abs(gap) < 1 ? target : this.shownBalance + gap * Math.min(1, dt * 14);
    // У первых героев новые деньги — число с двумя десятками нулей. Читать его незачем: хватит на всё.
    const heap = this.shownBalance >= HEAP;
    setText(this.balance, heap ? T.heap : full(this.shownBalance));
    setText(this.unitName, heap ? UNITS[state.view]!.of : UNITS[state.view]!.name);
    this.fit();
    if (covered) this.nextFlip = Math.max(this.nextFlip, performance.now() + 5000);
    else if (performance.now() > this.nextFlip) this.flip();
  }

  /** «41,8 млрд терапотуг» на телефоне вытолкнул бы таймер под кнопку меню. Не помещается — единица прячется. */
  private fit(): void {
    const key = `${innerWidth} ${this.balance.textContent!.length} ${this.unitName.textContent} ${this.el.className}`;
    if (key === this.fitted) return;
    this.fitted = key;
    // Цифры в этом шрифте разной ширины, поэтому меряем по самым широким: иначе «41 290» вылезет там, где влезло «41 251».
    const now = this.balance.textContent!;
    this.balance.textContent = now.replace(/\d/g, '0');
    this.score.classList.remove('is-tight');
    this.score.classList.toggle('is-tight', this.score.scrollWidth > this.score.clientWidth);
    this.balance.textContent = now;
  }

  snap(state: GameState): void {
    this.shownBalance = state.balance / unit(state.view);
  }

  /** Который круг, таким и словом: неділі, місяці, роки. */
  private season(index: number): void {
    const { word } = SEASONS[index]!;
    if (this.word.textContent === word) return;
    this.word.textContent = word;
    this.timer.setAttribute('aria-label', `${T.timerTop}: ${T.timerNumber} ${word}`);
    document.title = index ? `${T.title}: ще ${T.timerNumber} ${word}` : PAGE_TITLE;
  }

  update(state: GameState): void {
    const { view } = state;
    this.season(state.season);
    const auto = totalAuto(state);
    setText(this.auto, auto > 0 ? `+${power(auto)}/с` : '');
    for (const { id, el, num } of this.points) {
      el.hidden = !pointsOpen(state, id);
      setText(num, short(Math.floor(state[id])));
      el.classList.toggle('is-out', id === 'hidnist' && state.shame);
    }
    this.el.classList.toggle('has-both', this.points.every(({ el }) => !el.hidden));

    while (this.buttons.length < state.scenes.length) this.addFace(this.buttons.length);
    while (this.buttons.length > state.scenes.length) this.buttons.pop()!.el.remove();
    this.faces.style.setProperty('--n', String(this.buttons.length));
    this.faces.classList.toggle('is-many', this.buttons.length > 5);
    this.buttons.forEach((button, i) => {
      const { el, farm, income } = button;
      const face = faceOf(state, i);
      if (face !== button.face) { button.face = face; button.pic.src = art(face); }
      const auto = autoIncome(state, i);
      setText(income, auto > 0 ? `+${power(auto * unit(i))}` : '—');
      farm.classList.toggle('is-idle', auto === 0);
      el.classList.toggle('is-on', i === view);
      el.classList.toggle('has-buy', hasSomethingToBuy(state, i));
      el.classList.toggle('has-bonus', i !== view && isLast(state, i) && pendingBonuses(state, i) > 0);
    });
  }

  private addFace(index: number): void {
    const income = h('span');
    const farm = h('span', { class: 'face__farm' }, income, h('span', { class: 'wide' }, '/с'));
    const pic = h('img', { alt: '', draggable: 'false' });
    const el = h('button', {
      class: 'face', type: 'button', 'aria-label': SCENE_TEXTS[index]!.hero, title: SCENE_TEXTS[index]!.hero,
      onclick: () => this.onFace(index),
    },
    h('span', { class: 'face__pic' }, pic),
    farm, h('i', { class: 'face__dot' }), h('span', { class: 'face__tip' }, T.hintBack));
    this.buttons.push({ el, farm, income, pic, face: '' });
    this.faces.append(el);
  }

  /** Картинки этого героя едут: на портрете кольцо. −1 — никого не ждём. */
  wait(index: number): void {
    this.buttons.forEach(({ el }, i) => el.classList.toggle('is-coming', i === index));
  }

  /** Подсказка у портрета: к этому герою стоит вернуться. Она одна: у следующего появилась — у прошлого пропала. −1 — ни у кого. */
  tip(index: number): void {
    this.buttons.forEach(({ el }, i) => el.classList.toggle('has-tip', i === index));
  }
}
