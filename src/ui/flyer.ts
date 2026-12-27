// Подарок с крыльями пролетает через сцену. Поймал — клики сильнее, проспал — прилетит другой.
import { CATCH } from '../data/balance.ts';
import { T } from '../data/texts.ts';
import { art } from './art.ts';
import { calm, h, replay } from './dom.ts';

export class Flyer {
  private img = h('img', { alt: '', draggable: 'false' });
  private hint = h('span', { class: 'flyer__hint' }, T.catch);
  readonly el = h('button', { class: 'flyer', type: 'button', hidden: true, 'aria-label': T.catch, style: `--flight: ${CATCH.flight}s` }, this.img, this.hint);
  private name = '';
  private until = 0;
  private onCatch: (name: string, el: HTMLElement) => void;

  constructor(onCatch: (name: string, el: HTMLElement) => void) {
    this.onCatch = onCatch;
    // pointerdown, а не click: пока палец отпустят, оно уже улетит.
    this.el.addEventListener('pointerdown', (e) => { e.preventDefault(); this.take(); });
    this.el.addEventListener('click', (e) => { if (e.detail === 0) this.take(); });
  }

  /** hint — ещё не ловил, поэтому подписано «Лови!». */
  fly(name: string, hint: boolean): void {
    this.name = name;
    this.img.src = art(name);
    this.hint.hidden = !hint;
    this.until = performance.now() + CATCH.flight * 1000;
    this.el.className = `flyer ${Math.random() < 0.5 ? 'to-left' : 'to-right'}${calm.matches ? ' is-still' : ''}`;
    this.el.style.setProperty('--row', Math.random().toFixed(2));
    this.el.hidden = false;
    replay(this.el, 'is-flying');
  }

  private take(): void {
    if (this.el.hidden) return;
    this.onCatch(this.name, this.el);
    this.hide();
  }

  hide(): void { this.el.hidden = true; }

  frame(): void {
    if (!this.el.hidden && performance.now() > this.until) this.hide();
  }
}
