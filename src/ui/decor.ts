// Вещи вокруг героя: что и где стоит, решает data/decor.ts, здесь они встают на места и подпрыгивают, когда появились.
import type { Prop } from '../data/decor.ts';
import { art } from './art.ts';
import { h, replay } from './dom.ts';

interface Shown { el: HTMLElement; img: HTMLImageElement; prop: Prop }

const vars = (names: string, values: readonly (number | undefined)[]) => names.split(' ').map((name, i) => `--${name}:${values[i] ?? 0}`).join(';');

export class Decor {
  /** За спиной героя. */
  readonly back = h('div', { class: 'decor', 'aria-hidden': 'true' });
  /** Перед ним: на крышке трибуны, у ТЦК на дороге. */
  readonly front = h('div', { class: 'decor', 'aria-hidden': 'true' });
  private shown = new Map<string, Shown>();
  private scene = -1;
  private key = '';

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
      const grown = !moved && (!old || old.prop.art !== prop.art || (prop.at ?? [])[2] !== (old.prop.at ?? [])[2] || prop.text !== old.prop.text || prop.glow !== old.prop.glow);
      this.set(now, prop, grown);
      if (grown) fresh.push(now.el);
      return [prop.id, now];
    }));
    const all = [...this.shown.values()];
    const inFront = ({ prop }: Shown) => !!(prop.table || prop.near);
    this.back.replaceChildren(...all.filter((one) => !inFront(one)).map(({ el }) => el));
    this.front.replaceChildren(...all.filter(inFront).map(({ el }) => el));
    return fresh;
  }

  private set(shown: Shown, prop: Prop, grown: boolean): void {
    const { el, img } = shown;
    shown.prop = prop;
    const { at, phone, table, text, glow } = prop;
    el.className = ['prop', `prop--${prop.art}`, table && 'prop--table', prop.tv && 'prop--tv', prop.flip && 'is-flipped', prop.dim && 'is-dim',
      !at && !table && 'no-wide', !phone && !table && 'no-phone'].filter(Boolean).join(' ');
    el.style.cssText = table ? vars('x w up', table) : [at && vars('x y w', at), phone && vars('mx my mw', phone)].filter(Boolean).join(';');
    img.src = art(prop.art);
    el.replaceChildren(img,
      text ? h('b', { style: `--len:${Math.max(4, ...`${text} ${glow ?? ''}`.split(' ').map((word) => word.length))}` }, text, glow ? h('i', {}, ` ${glow}`) : '') : '',
      prop.sealed ? h('img', { class: 'prop__seal', src: art('seal'), alt: '', draggable: 'false' }) : '');
    if (!grown) return;
    // Прыгает уже нарисованная: пустое место прыгать не должно.
    el.classList.add('is-waiting');
    void img.decode().catch(() => {}).then(() => {
      el.classList.remove('is-waiting');
      replay(el, 'is-new');
    });
  }
}

/** Картинки сцены грузятся заранее: купленное должно появиться сразу. */
export function preloadDecor(names: Iterable<string>): void {
  for (const name of new Set(names)) new Image().src = art(name);
}
