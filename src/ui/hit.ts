// Что нарисовано в точке экрана. Вещи на сцене — картинки с прозрачными краями: край нажатий не ловит, а верхнее закрывает нижнее.
import type { LoreId } from '../data/lore.ts';
import { h } from './dom.ts';

/** Слой сцены: вещь, трибуна или герой. */
export interface Layer {
  el: Element;
  /** Что он расскажет, если на него нажать. */
  lore?: LoreId | undefined;
  /** Закрашен ли он в этой точке экрана. */
  hit(x: number, y: number): boolean;
}

/** С какой непрозрачности точка считается закрашенной, из 255. */
const SOLID = 90;
const pen = h('canvas', { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!;

export const inside = ({ left, right, top, bottom }: DOMRect, x: number, y: number) => x >= left && x < right && y >= top && y < bottom;

/** flip — картинка отражена. */
export function painted(img: HTMLImageElement, x: number, y: number, flip = false): boolean {
  const box = img.getBoundingClientRect();
  if (!img.naturalWidth || !inside(box, x, y)) return false;
  const across = (x - box.left) / box.width;
  pen.clearRect(0, 0, 1, 1);
  pen.drawImage(img, (flip ? 1 - across : across) * img.naturalWidth, ((y - box.top) / box.height) * img.naturalHeight, 1, 1, 0, 0, 1, 1);
  return pen.getImageData(0, 0, 1, 1).data[3]! > SOLID;
}
