// Сейф Міндіча на экране: дверь, которая не закрывается, деньги в щели, скотч и печати НАБУ, сверху крышка, снизу цоколь.
// Что где стоит и от чего появляется, решает data/safe.ts.
import { CASH, DOOR, gapOf, SAFE, SAFE_BITS, SEALS, TAPES, type Place, type SafeState } from '../data/safe.ts';
import { art } from './art.ts';
import { h, replay } from './dom.ts';

/** Без этих картинок сейфа нет. */
export const SAFE_ARTS = Object.keys(SAFE);

/** Дверь дёрнулась и вернулась: насколько она шире или уже обычного. */
const SHUDDER = [0, -0.05, 0.018, -0.022, 0.006, 0];

const big = (name: keyof typeof SAFE) => {
  const [x, y, w] = SAFE[name];
  return h('img', { class: name, 'data-art': name, alt: '', draggable: 'false', decoding: 'sync', style: `--x:${x};--y:${y};--w:${w}` });
};
const bit = (name: keyof typeof SAFE_BITS, [x, y, tilt]: Place, kind: string = name) => {
  const [w, height] = SAFE_BITS[name];
  return h('img', { class: `safe__bit ${kind}`, 'data-art': name, alt: '', draggable: 'false', hidden: true, style: `--x:${x - w / 2};--y:${y - height / 2};--w:${w};--tilt:${tilt}deg` });
};

export class Safe {
  private inside = big('safe_inside');
  private door = big('safe_door');
  private cash = CASH.map(([name, ...place]) => bit(name, place, 'safe_cash'));
  private tapes = TAPES.map((place) => bit('safe_tape', place));
  private seals = SEALS.map((place) => bit('safe_seal', place));
  /** Верхние лежат на нижних. */
  private pile = CASH.map(([, , y], i) => ({ y, el: this.cash[i]! })).sort((a, b) => b.y - a.y).map(({ el }) => el);
  private shade = h('i', { class: 'safe__shade' });
  readonly el = h('div', { class: 'safe', hidden: true, 'aria-hidden': 'true' },
    this.inside, ...this.pile, this.shade, this.door, ...this.tapes, ...this.seals, big('safe_lid'), big('safe_base'));
  private filled = -1;
  private open = 1;

  /** Картинки уже скачаны, можно ставить. */
  dress(): void {
    for (const img of this.el.querySelectorAll('img')) if (!img.src) img.src = art(img.dataset.art!);
  }

  /** moved — на сцену только пришли, появляться нечему. Возвращает то, что появилось сейчас. */
  set({ cash, seals }: SafeState, moved: boolean): HTMLElement[] {
    if (cash !== this.filled) {
      this.filled = cash;
      this.open = 1 - gapOf(cash) / (DOOR[1] - DOOR[0]);
      this.el.style.setProperty('--open', this.open.toFixed(4));
    }
    const fresh: HTMLElement[] = [];
    const show = (list: HTMLElement[], count: number) => list.forEach((el, i) => {
      const on = i < count;
      if (on === !el.hidden) return;
      el.hidden = !on;
      if (!on || moved) return;
      replay(el, 'is-new');
      fresh.push(el);
    });
    show(this.cash, cash);
    show(this.tapes, cash >= CASH.length ? this.tapes.length : 0);
    show(this.seals, seals);
    return fresh;
  }

  /** ×10: дверь дёргается, деньги подпрыгивают. */
  shudder(): void {
    if (this.el.hidden) return;
    this.door.animate(SHUDDER.map((more) => ({ transform: `scaleX(${this.open + more})` })), { duration: 360, easing: 'ease-out' });
    for (const [i, el] of this.cash.entries()) {
      if (!el.hidden) el.animate([{ translate: '0' }, { translate: `${9 + (i % 3) * 5}% ${i % 2 ? -6 : 6}%` }, { translate: '0' }], { duration: 240 + (i % 4) * 50, easing: 'ease-out' });
    }
  }

  /** Щель на экране: откуда вылетают купюры. null — дверь закрыта или сейфа тут нет. */
  get slit(): { x: number; top: number; bottom: number } | null {
    if (this.el.hidden || this.filled <= 0) return null;
    const box = this.inside.getBoundingClientRect();
    // Ниже этого места щель чаще всего закрыта списком прокачки.
    return { x: box.right - box.width * 0.2, top: box.top + box.height * 0.06, bottom: box.top + box.height * 0.6 };
  }
}
