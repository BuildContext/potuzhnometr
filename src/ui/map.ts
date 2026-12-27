// Карта: море, все области и флажки над теми, что вернули. Контуры — src/data/map.ts.
import { REGIONS } from '../data/balance.ts';
import { MAP_BOX, MAP_REGIONS, MAP_REST } from '../data/map.ts';
import { svg } from './dom.ts';

const [W, H] = MAP_BOX;

export class MapView {
  readonly el: SVGSVGElement;
  private regions: Element[];
  private shown = -1;

  constructor() {
    const flag = '<path d="M0 0 V-50"/><path d="M0 -50 C10 -56 24 -44 38 -50 V-38 C24 -32 10 -44 0 -38 Z" fill="#4f86ab"/><path d="M0 -38 C10 -44 24 -32 38 -38 V-26 C24 -20 10 -32 0 -26 Z" fill="#ffd45e"/><circle r="4" fill="#2b1c12"/>';
    this.el = svg(`<svg class="map" viewBox="-34 -26 ${W + 68} ${H + 52}" aria-hidden="true">
      <rect class="map__sea" x="-28" y="-20" width="${W + 56}" height="${H + 40}" rx="20"/>
      <g class="map__rest">${MAP_REST.map((d) => `<path d="${d}"/>`).join('')}</g>
      ${REGIONS.map(({ id }) => `<path class="map__region" d="${MAP_REGIONS[id].path}"/>`).join('')}
      ${REGIONS.map(({ id }) => `<g transform="translate(${MAP_REGIONS[id].at.join(' ')})"><g class="map__flag">${flag}</g></g>`).join('')}
    </svg>`);
    const areas = [...this.el.querySelectorAll('.map__region')];
    const flags = [...this.el.querySelectorAll('.map__flag')];
    this.regions = [...areas, ...flags];
  }

  /** Сколько областей уже наши. Следующая мигает. */
  update(count: number): void {
    if (count === this.shown) return;
    this.shown = count;
    this.regions.forEach((el, i) => {
      const n = i % REGIONS.length;
      el.classList.toggle('is-ours', n < count);
      el.classList.toggle('is-next', n === count);
    });
  }
}
