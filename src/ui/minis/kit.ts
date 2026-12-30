// Мелочи, общие для миниигр: картинка в точках мира, её место и облачко со словами.
import { art } from '../art.ts';
import { calm, h, replay } from '../dom.ts';

/** Картинка. kind — класс: с --foot она стоит серединой низа. */
export const pic = (name: string, kind = '', width = 0): HTMLImageElement =>
  h('img', { class: `mini__pic ${kind}`, src: art(name), alt: '', draggable: 'false', decoding: 'sync', style: width ? `width: ${width}px` : null });

/** Меняет картинку, только если она другая. */
export function swap(img: HTMLImageElement, name: string): void {
  const src = art(name);
  if (img.getAttribute('src') !== src) img.src = src;
}

/** Ставит в точку мира. */
export function put(el: HTMLElement | SVGElement, x: number, y: number, turn = 0, size = 1): void {
  el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)${turn ? ` rotate(${turn.toFixed(2)}deg)` : ''}${size === 1 ? '' : ` scale(${size.toFixed(3)})`}`;
}

export const clamp = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));
export const mix = (from: number, to: number, t: number): number => from + (to - from) * t;
/** Разгон и остановка, 0 → 1. */
export const smooth = (t: number): number => { const v = clamp(t, 0, 1); return v * v * (3 - 2 * v); };

/** Слова в мире: облачко, табличка. */
export function say(el: HTMLElement, text: string): void {
  el.textContent = text;
  el.hidden = !text;
  if (text) replay(el, 'is-pop');
}

/** Показал и исчез: брызги, хлопок, облако. */
export function flash(world: HTMLElement, el: HTMLElement, x: number, y: number): void {
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.addEventListener('animationend', () => el.remove());
  world.append(el);
}

/** Мелочь, что летит сама: купюры, перья, бигуди. drag — как тормозит воздух, weight — как тянет вниз, sway — как качает по пути. */
export interface Bit { el: HTMLElement; x: number; y: number; vx: number; vy: number; turn: number; spin: number; weight: number; drag: number; sway: number; life: number }
export class Bits {
  private list: (Bit & { time: number })[] = [];

  get count(): number { return this.list.length; }

  add(world: HTMLElement, bit: Bit): void {
    // Тому, кто просил поменьше движения, мелочь не нужна.
    if (calm.matches) return;
    world.append(bit.el);
    this.list.push({ ...bit, time: 0 });
  }

  frame(dt: number): void {
    this.list = this.list.filter((bit) => {
      bit.time += dt;
      if (bit.time >= bit.life) { bit.el.remove(); return false; }
      const slow = Math.exp(-bit.drag * dt);
      bit.vx *= slow;
      bit.vy = bit.vy * slow + bit.weight * dt;
      bit.x += bit.vx * dt;
      bit.y += bit.vy * dt;
      bit.turn += bit.spin * dt;
      const rock = Math.sin(bit.time * 3.4 + bit.life * 9) * Math.min(1, bit.time * 2);
      put(bit.el, bit.x + rock * bit.sway, bit.y, bit.turn + rock * bit.sway * 0.7);
      bit.el.style.opacity = clamp((bit.life - bit.time) / 0.25, 0, 1).toFixed(2);
      return true;
    });
  }

  clear(): void {
    for (const { el } of this.list) el.remove();
    this.list = [];
  }
}
