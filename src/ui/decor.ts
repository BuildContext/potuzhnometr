// Вещи вокруг героя: что и где стоит, решает data/decor.ts, здесь они встают на места и подпрыгивают, когда появились.
import type { Prop } from '../data/decor.ts';
import { WORDS, type Word } from '../data/words.ts';
import { art } from './art.ts';
import { h, replay } from './dom.ts';
import { inside, painted, type Layer } from './hit.ts';
import { isHere, ready } from './ready.ts';

export interface Shown { el: HTMLElement; img: HTMLImageElement; prop: Prop }

/** Где стоит вещь: за героем, на крышке трибуны или перед трибуной. */
export type Plane = 'back' | 'front' | 'near';
const planeOf = ({ prop }: Shown): Plane => (prop.near ? 'near' : prop.table ? 'front' : 'back');

const vars = (names: string, values: readonly (number | undefined)[]) => names.split(' ').map((name, i) => `--${name}:${values[i] ?? 0}`).join(';');

/** Слова на картинке: место в процентах, поэтому растут вместе с ней. */
export const lettering = (art: string, own = ''): HTMLElement[] => (WORDS[art] ?? []).map(([text, x, y, size, tone, turn]: Word) =>
  h('span', { class: ['word', ...(tone ? tone.split(' ').map((one) => `word--${one}`) : [])].join(' '), style: `left:${x}%;top:${y}%;--size:${size}${turn ? `;rotate:${turn}deg` : ''}` }, ...(text === '#' ? own : text).split('*').map((bit, i) => (i % 2 ? h('span', { class: 'word--red' }, bit) : bit))));

export class Decor {
  /** За спиной героя, на крышке трибуны — за её краем — и перед самой трибуной. */
  readonly planes: Record<Plane, HTMLElement> = {
    back: h('div', { class: 'decor', 'aria-hidden': 'true' }), front: h('div', { class: 'decor', 'aria-hidden': 'true' }), near: h('div', { class: 'decor', 'aria-hidden': 'true' }),
  };
  private shown = new Map<string, Shown>();
  private scene = -1;
  /** Что сейчас расставлено. */
  key = '';

  /** Расставляет вещи. Возвращает те, что появились или подросли только что. */
  update(scene: number, props: Prop[]): HTMLElement[] {
    const key = JSON.stringify([scene, props]);
    if (key === this.key) return [];
    this.key = key;
    const moved = scene !== this.scene;
    this.scene = scene;
    if (moved) this.shown.clear();
    const fresh: HTMLElement[] = [];
    const before = this.shown;
    this.shown = new Map(props.map((prop) => {
      const old = before.get(prop.id);
      const now = old ?? { el: h('div', { class: 'prop' }), img: h('img', { alt: '', draggable: 'false' }), prop };
      const grown = !moved && !prop.quiet && (!old || old.prop.art !== prop.art || (prop.at ?? [])[2] !== (old.prop.at ?? [])[2] || prop.text !== old.prop.text || prop.glow !== old.prop.glow);
      this.set(now, prop, grown);
      if (grown) fresh.push(now.el);
      return [prop.id, now];
    }));
    const all = [...this.shown.values()];
    for (const [plane, el] of Object.entries(this.planes)) el.replaceChildren(...all.filter((one) => planeOf(one) === plane).map((one) => one.el));
    return fresh;
  }

  /** Все вещи, от дальних к ближним. */
  get things(): Shown[] { return [...this.shown.values()]; }

  /** Вещи одного плана, сверху вниз. Та, что ещё едет, не в счёт. */
  layers(plane: Plane): Layer[] {
    return [...this.shown.values()].filter((one) => planeOf(one) === plane && !one.el.classList.contains('is-waiting')).reverse()
      .map(({ el, img, prop }) => ({ el, lore: prop.lore, hit: (x, y) => (prop.tv ? inside(el.getBoundingClientRect(), x, y) : painted(img, x, y, prop.flip)) }));
  }

  private set(shown: Shown, prop: Prop, grown: boolean): void {
    const { el, img } = shown;
    shown.prop = prop;
    const { at, phone, perch, table, text, glow, tag, shade, on } = prop;
    el.className = ['prop', `prop--${prop.art}`, table && 'prop--table', prop.tv && 'prop--tv', prop.flip && 'is-flipped', prop.dim && 'is-dim', shade && 'has-shade', prop.inside && 'is-inside', on && 'is-on',
      perch && 'prop--perch', !at && !table && 'no-wide', !phone && !perch && !table && 'no-phone'].filter(Boolean).join(' ');
    el.style.cssText = table ? vars('x w up', table) : [at && vars('x y w', at), phone && vars('mx my mw', phone), perch && vars('px pw pu', perch), shade && `--shade:${shade}`, on && vars('ox ow', [on[0], on[2]])].filter(Boolean).join(';');
    img.src = art(prop.art);
    el.replaceChildren(img, ...lettering(prop.art, text),
      text && !WORDS[prop.art] ? h('b', { style: `--len:${Math.max(4, ...`${text} ${glow ?? ''}`.split(' ').map((word) => word.length))}` }, text, glow ? h('i', {}, ` ${glow}`) : '') : '',
      tag ? h('small', {}, tag) : '',
      prop.sealed ? h('img', { class: 'prop__seal', src: art('seal'), alt: '', draggable: 'false' }) : '');
    if (!grown && isHere([prop.art])) return;
    // Прыгает уже нарисованная: пустое место прыгать не должно. А что приехало позже сцены, просто встаёт на место.
    el.classList.add('is-waiting');
    void ready([prop.art]).then(() => {
      if (shown.prop !== prop) return;
      el.classList.remove('is-waiting');
      if (grown) replay(el, 'is-new');
    });
  }
}
