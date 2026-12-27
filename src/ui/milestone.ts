// Большие моменты карты: область вернулась и финал в Крыму. Автофарм под ними идёт, кликать нельзя.
import { REGIONS } from '../data/balance.ts';
import { SCENES } from '../data/scenes.ts';
import { REGION_TEXTS, T } from '../data/texts.ts';
import type { GameState } from '../game/state.ts';
import { art } from './art.ts';
import { calm, h, replay, setText } from './dom.ts';
import { duration, full, plural } from './format.ts';
import { MapView } from './map.ts';
import { play } from './sound.ts';

/** Кнопка оживает не сразу: азартный клик её не проскочит. */
const LOCK_MS = 1100;
/** Сколько мигают цифры, прежде чем таймер покажет 0. */
const SPIN_MS = 2200;

export class Milestone {
  readonly el = h('div', { class: 'milestone', hidden: true, role: 'dialog', 'aria-modal': 'true' });
  private map = new MapView();
  private button: HTMLButtonElement | null = null;
  private readyAt = 0;
  private timers: ReturnType<typeof setTimeout>[] = [];

  get open(): boolean { return !this.el.hidden; }

  /** Пробел или Enter. */
  press(): void {
    if (performance.now() > this.readyAt) this.button?.click();
  }

  private later(ms: number, run: () => void): void { this.timers.push(setTimeout(run, ms)); }

  private show(name: string, label: string, text: string, onDone: () => void, ...inside: (Node | string)[]): void {
    this.readyAt = performance.now() + LOCK_MS;
    this.button = h('button', {
      class: 'curtain__go', type: 'button',
      onclick: () => {
        if (performance.now() < this.readyAt) return;
        this.hide();
        onDone();
      },
    }, text);
    this.el.className = `milestone milestone--${name}`;
    this.el.setAttribute('aria-label', label);
    this.el.replaceChildren(...inside);
    this.el.hidden = false;
    this.later(LOCK_MS, () => this.el.classList.add('is-ready'));
  }

  hide(): void {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.el.hidden = true;
    this.button = null;
  }

  /** Область только что вернулась: state уже после покупки. */
  region(state: GameState, onDone: () => void): void {
    const text = REGION_TEXTS[REGIONS[state.regions - 1]!.id];
    const left = REGIONS.length - state.regions;
    this.map.update(state.regions - 1);
    this.show('region', T.regionTop, T.regionButton, onDone);
    this.el.append(h('div', { class: 'milestone__card' },
      h('p', { class: 'milestone__top' }, T.regionTop), h('h2', {}, text.title),
      h('div', { class: 'milestone__map' }, this.map.el),
      h('p', { class: 'milestone__said' }, text.said),
      h('p', { class: 'milestone__gain' }, left ? `${T.regionGain}. ${T.regionLeft(left)}` : T.regionLast), this.button!));
    this.later(calm.matches ? 0 : 520, () => { this.map.update(state.regions); play('stamp'); });
  }

  final(state: GameState, onDone: () => void): void {
    const { stats } = state;
    const digits = h('span', { class: 'flap' }, '2-3');
    const word = h('b', {}, T.timerWord);
    const zero = () => { setText(digits, '0'); setText(word, T.timerZero); };
    const line = (name: string, value: string) => h('li', {}, h('span', {}, name), h('b', {}, value));
    const times = (n: number) => `${full(n)} ${plural(n, ['раз', 'рази', 'разів'])}`;
    const crowd = SCENES.slice(0, -1).filter(({ silent }) => !silent).map((scene) => h('img', { src: art(`${scene.hero}_idle`), alt: '', draggable: 'false' }));
    this.show('final', T.finalTitle, T.finalButton, onDone,
      h('img', { class: 'final__bg', src: art('final_coffee'), alt: '', draggable: 'false' }),
      h('div', { class: 'final__crowd', 'aria-hidden': 'true', style: `--n: ${crowd.length}` }, ...crowd,
        h('img', { class: 'final__table', src: art('final_table'), alt: '', draggable: 'false' })));
    this.el.append(h('div', { class: 'milestone__card' },
      h('div', { class: 'final__timer' }, h('small', {}, T.timerTop), h('span', {}, digits, word)),
      h('h2', {}, T.finalTitle), h('p', { class: 'milestone__said' }, T.finalText),
      h('ul', {},
        line(T.finalReal, duration(stats.finishedAt ?? stats.seconds)), line(T.finalPromised, times(stats.promises)),
        line(T.finalClicks, times(stats.clicks)), line(T.finalBuys, times(stats.buys)), line(T.finalShifts, times(state.offersTaken)),
        // Этого могло и не быть.
        stats.recorded >= 1 ? line(T.finalRecorded, T.hours(full(Math.floor(stats.recorded)))) : '',
        stats.paused > 0 ? line(T.finalPaused, duration(stats.paused)) : '',
        state.quiz.asked.length ? line(T.finalQuiz, `${state.quiz.right} з ${state.quiz.asked.length}`) : ''),
      this.button!));
    if (calm.matches) { zero(); return; }
    // Всю игру табло возвращалось к 2-3. Теперь доходит до нуля.
    for (let ms = 0; ms < SPIN_MS; ms += 110) {
      this.later(500 + ms, () => { setText(digits, `${Math.ceil(Math.random() * 9)}-${Math.ceil(Math.random() * 9)}`); replay(digits, 'is-flip'); play('flap'); });
    }
    this.later(500 + SPIN_MS, () => { zero(); replay(digits, 'is-zero'); play('fanfare'); });
  }
}
