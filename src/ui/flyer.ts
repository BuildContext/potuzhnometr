// Подарок с крыльями пролетает через сцену. Поймал — клики сильнее, проспал — прилетит другой.
// Двигает его код, а не анимация CSS: под попапом и в свёрнутой вкладке он замирает, а потом летит с того же места.
import { CATCH } from '../data/balance.ts';
import { T } from '../data/texts.ts';
import { art } from './art.ts';
import { calm, h } from './dom.ts';

const FLIGHT_MS = CATCH.flight * 1000;
/** Кадр не бывает длиннее, мс: дольше — вкладка спала, и подарок спал вместе с ней. */
const FRAME_MS = 250;

export class Flyer {
  private img = h('img', { alt: '', draggable: 'false' });
  private hint = h('span', { class: 'flyer__hint' }, T.catch);
  readonly el = h('button', { class: 'flyer', type: 'button', hidden: true, 'aria-label': T.catch }, this.img, this.hint);
  private name = '';
  /** Сколько ещё лететь, мс. */
  private left = 0;
  private last = 0;
  private toLeft = false;
  private still = false;
  private held = false;
  private onCatch: (name: string, el: HTMLElement) => void;

  constructor(onCatch: (name: string, el: HTMLElement) => void) {
    this.onCatch = onCatch;
    // pointerdown, а не click: пока палец отпустят, оно уже улетит.
    this.el.addEventListener('pointerdown', (e) => { e.preventDefault(); this.take(); });
    this.el.addEventListener('click', (e) => { if (e.detail === 0) this.take(); });
  }

  /** hint — ещё не ловил, поэтому подписано «Лови!». */
  fly(name: string, hint: boolean): void {
    this.dress(name);
    this.hint.hidden = !hint;
    this.left = FLIGHT_MS;
    this.last = performance.now();
    this.toLeft = Math.random() < 0.5;
    // Без тряски не летит, а просто висит у края.
    this.still = calm.matches;
    this.el.className = `flyer ${this.toLeft ? 'to-left' : 'to-right'}${this.still ? ' is-still' : ''}`;
    this.el.style.setProperty('--row', Math.random().toFixed(2));
    this.el.hidden = false;
    this.move();
  }

  /** Игрок ушёл к другому герою, а подарок летит дальше: только теперь это подарок того героя. */
  dress(name: string): void {
    this.name = name;
    this.img.src = art(name);
  }

  private take(): void {
    if (this.el.hidden || this.held) return;
    this.onCatch(this.name, this.el);
    this.hide();
  }

  hide(): void { this.el.hidden = true; }

  /** held — поймать сейчас нельзя, поэтому он ждёт на месте. under — низ полоски события: подарок летит ниже неё. */
  frame(held: boolean, under: () => number): void {
    const now = performance.now();
    const passed = Math.min(FRAME_MS, now - this.last);
    this.last = now;
    if (this.el.hidden) return;
    this.held = held;
    this.el.style.setProperty('--under', `${Math.round(under())}px`);
    if (held) return;
    this.left -= passed;
    if (this.left <= 0) this.hide(); else this.move();
  }

  /** От края до края сцены: в начале и в конце его не видно. */
  private move(): void {
    const done = 1 - this.left / FLIGHT_MS;
    const at = this.toLeft ? 1 - done : done;
    this.el.style.translate = this.still ? '' : `calc(${(120 * at - 110).toFixed(2)}% + ${(100 * at).toFixed(2)}cqw)`;
  }
}
