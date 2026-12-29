// Карта: море, все области, а над теми, что вернули, — знак области и флажок. Над следующей видно, на каком она шаге:
// мины, столб без света, столб со светом. Контуры — src/data/map.ts.
import { REGIONS } from '../data/balance.ts';
import { MAP_BOX, MAP_REGIONS, MAP_REST } from '../data/map.ts';
import { art } from './art.ts';
import { svg } from './dom.ts';

const [W, H] = MAP_BOX;

/** Картинки карты: знаки областей, мины и столб со светом. */
export const MAP_ARTS = [...REGIONS.map(({ id }) => `emblem_${id}`), 'mine_sign', 'map_light', 'satnav', 'horn'];

/** Карта спрятана почти всю игру, поэтому картинка в ней качается, только когда её пора показать. */
function wake(el: Element): void {
  const name = el.getAttribute('data-art');
  if (!name) return;
  el.removeAttribute('data-art');
  el.setAttribute('href', art(name));
}

export class MapView {
  readonly el: SVGSVGElement;
  private regions: Element[];
  private marks: { mines: Element; light: Element };
  private shown = '';

  constructor() {
    const flag = '<path d="M0 0 V-50"/><path d="M0 -50 C10 -56 24 -44 38 -50 V-38 C24 -32 10 -44 0 -38 Z" fill="#4f86ab"/><path d="M0 -38 C10 -44 24 -32 38 -38 V-26 C24 -20 10 -32 0 -26 Z" fill="#ffd45e"/><circle r="4" fill="#2b1c12"/>';
    this.el = svg(`<svg class="map" viewBox="-34 -26 ${W + 68} ${H + 52}" aria-hidden="true">
      <rect class="map__sea" x="-28" y="-20" width="${W + 56}" height="${H + 40}" rx="20"/>
      <g class="map__rest">${MAP_REST.map((d) => `<path d="${d}"/>`).join('')}</g>
      ${REGIONS.map(({ id }) => `<path class="map__region" d="${MAP_REGIONS[id].path}"/>`).join('')}
      ${REGIONS.map(({ id }) => `<g transform="translate(${MAP_REGIONS[id].at.join(' ')})">
        <image class="map__emblem" data-art="emblem_${id}" x="-34" y="-34" width="68" height="68"/><g class="map__flag" transform="translate(20 -22)">${flag}</g></g>`).join('')}
      <image class="map__mark" data-mark="mines" data-art="mine_sign" x="-26" y="-58" width="52" height="78"/>
      <image class="map__mark" data-mark="light" data-art="map_light" x="-38" y="-74" width="76" height="96"/>
    </svg>`);
    const all = (name: string) => [...this.el.querySelectorAll(`.map__${name}`)];
    this.regions = [...all('region'), ...all('emblem'), ...all('flag')];
    const mark = (name: string) => this.el.querySelector(`[data-mark=${name}]`)!;
    this.marks = { mines: mark('mines'), light: mark('light') };
  }

  /** count — сколько областей уже наши, step — сколько шагов сделано в следующей. Она мигает. */
  update(count: number, step = 0): void {
    const key = `${count} ${step}`;
    if (key === this.shown) return;
    this.shown = key;
    this.regions.forEach((el, i) => {
      const n = i % REGIONS.length;
      if (n < count) wake(el);
      el.classList.toggle('is-ours', n < count);
      el.classList.toggle('is-next', n === count);
    });
    const next = REGIONS[count];
    for (const el of Object.values(this.marks)) if (next) el.setAttribute('transform', `translate(${MAP_REGIONS[next.id].at.join(' ')})`);
    if (next) wake(step ? this.marks.light : this.marks.mines);
    this.marks.mines.classList.toggle('is-on', !!next && step === 0);
    this.marks.light.classList.toggle('is-on', !!next && step > 0);
    this.marks.light.classList.toggle('is-lit', step > 1);
  }
}
